import { timingSafeEqual } from "node:crypto";
import { dirname, join } from "node:path";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";

import { NYSE_TRADE_HALTS_CSV_URL, NASDAQ_TRADE_HALTS_RSS_URL, fetchOfficialMarketHalts } from "@/src/modules/news/server/market-halt-feed";
import { MarketHaltAlertRepository } from "@/src/modules/news/server/market-halt-alert-repository";
import { MarketHaltSchedulerHealthRepository } from "@/src/modules/news/server/market-halt-scheduler-health-repository";
import { openPlatformDatabase } from "@/src/modules/platform/server/database/open-platform-database";
import { createCanonicalUtcTimestamp } from "@/src/modules/platform/server/database/platform-migration-contract";
import { loadPlatformWebPushConfiguration } from "@/src/modules/platform/server/notifications/platform-web-push-configuration";
import { PlatformWebPushDeliveryService } from "@/src/modules/platform/server/notifications/platform-web-push-delivery-service";
import { MarketHaltWebPushRepository } from "@/src/modules/news/server/market-halt-web-push-repository";
import { loadMarketHaltDiscordConfiguration } from "@/src/modules/news/server/market-halt-discord-configuration";
import { MarketHaltDiscordRepository } from "@/src/modules/news/server/market-halt-discord-repository";
import { MarketHaltDiscordDeliveryService } from "@/src/modules/news/server/market-halt-discord-delivery";
import { marketHaltDirection } from "@/src/modules/news/server/market-halt-direction";
import { filterMarketHaltsToUniverse } from "@/src/modules/news/server/market-halt-universe-filter";
import { openScannerUniverseStore } from "@/src/modules/scanner/live/server/universe-store";
import { resolvePlatformDatabaseConfig } from "@/src/modules/platform/server/database/platform-database-config";
import { listMarketHaltDashboard } from "@/src/modules/news/server/market-halt-dashboard";
import { eodhdHaltResumptionMonitor } from "@/src/modules/news/server/eodhd-halt-resumption-monitor";
import { readMarketHaltDetectionSettings } from "@/src/modules/news/server/market-halt-detection-settings";
import { marketHaltEventAllowed, marketHaltWindowOpen } from "@/src/modules/news/server/market-halt-session-gate";
import { ALPACA_HALT_SOURCE_URL, fetchSelectedMarketHalts } from "@/src/modules/news/server/market-halt-selected-feed";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type TimingPhase = "open" | "health_begin" | "source_fetch" | "direction" | "reconcile" | "delivery" | "health_complete";
let lastSlowTimingAt = Number.NEGATIVE_INFINITY;

function requestTiming() {
  const started = performance.now();
  const durations: Record<TimingPhase, number> = { open: 0, health_begin: 0, source_fetch: 0, direction: 0, reconcile: 0, delivery: 0, health_complete: 0 };
  let phase: TimingPhase = "open";
  let phaseStarted = started;
  let delay: ReturnType<typeof monitorEventLoopDelay> | undefined;
  try {
    delay = monitorEventLoopDelay({ resolution: 20 });
    delay.enable();
  } catch { /* Diagnostics must not prevent a scheduler run. */ }
  return {
    phase(next: TimingPhase) {
      const now = performance.now();
      durations[phase] += now - phaseStarted;
      phase = next;
      phaseStarted = now;
    },
    finish() {
      try {
        const now = performance.now();
        durations[phase] += now - phaseStarted;
        delay?.disable();
        const total = now - started;
        if (total < 1_000 || now - lastSlowTimingAt < 60_000) return;
        lastSlowTimingAt = now;
        console.info("market_halt_request_timing", {
          total_ms: Math.round(total),
          open: Math.round(durations.open),
          health_begin: Math.round(durations.health_begin),
          source_fetch: Math.round(durations.source_fetch),
          direction: Math.round(durations.direction),
          reconcile: Math.round(durations.reconcile),
          delivery: Math.round(durations.delivery),
          health_complete: Math.round(durations.health_complete),
          event_loop_delay_max_ms: Math.round((delay?.max ?? 0) / 1_000_000),
        });
      } catch { /* Diagnostics must not change the response or original failure. */ }
    },
  };
}

type MarketHaltSchedulerStage =
  | "database_open"
  | "health_begin"
  | "source_fetch"
  | "reconcile"
  | "push_configuration"
  | "push_delivery"
  | "health_complete";

function boundedErrorCode(error: unknown): string {
  const values = [
    error && typeof error === "object" && "code" in error ? error.code : null,
    error instanceof Error && error.cause && typeof error.cause === "object" && "code" in error.cause
      ? error.cause.code
      : null,
  ];
  const code = values.find((value): value is string => typeof value === "string" && /^(?:E|SQLITE_)[A-Z0-9_]{1,55}$/u.test(value));
  if (code) return code;
  if (error instanceof DOMException && error.name === "TimeoutError") return "TIMEOUT";
  return "UNCLASSIFIED";
}

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  const supplied = request.headers.get("authorization");
  if (!secret || !supplied) return false;
  const expectedBuffer = Buffer.from(`Bearer ${secret}`, "utf8");
  const suppliedBuffer = Buffer.from(supplied, "utf8");
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export async function GET(request: Request): Promise<Response> {
  if (!authorized(request)) return Response.json({ ok: false }, { status: 401 });
  const timing = requestTiming();
  let database: ReturnType<typeof openPlatformDatabase> | null = null;
  let schedulerHealth: MarketHaltSchedulerHealthRepository | null = null;
  let schedulerRunId: string | null = null;
  let sources: Awaited<ReturnType<typeof fetchOfficialMarketHalts>>["sources"] | undefined;
  let stage: MarketHaltSchedulerStage = "database_open";
  try {
    const selected = readMarketHaltDetectionSettings();
    if (!marketHaltWindowOpen(selected, Date.now())) return Response.json({ ok: true, enabled: selected.enabled, detectionSource: selected.source, state: "inactive", created: 0, queued: 0, delivered: 0 });
    const runtimeDatabase = openPlatformDatabase({ mode: "runtime" });
    database = runtimeDatabase;
    timing.phase("health_begin");
    stage = "health_begin";
    const health = new MarketHaltSchedulerHealthRepository(runtimeDatabase);
    const runId = health.begin();
    schedulerHealth = health;
    schedulerRunId = runId;
    timing.phase("source_fetch");
    stage = "source_fetch";
    const fetched = await fetchSelectedMarketHalts(selected);
    sources = fetched.sources;
    const unavailableSources = fetched.sources.filter((source) => !source.available);
    for (const source of unavailableSources) {
      console.warn("market_halt_source_unavailable", {
        failureCode: source.failureCode ?? null,
        httpStatus: source.httpStatus,
        source: source.source,
      });
    }
    if (unavailableSources.length === fetched.sources.length) {
      health.fail({ runId, sources: fetched.sources });
      return Response.json({ ok: false, sources: fetched.sources }, { status: 503 });
    }
    const universeStore=openScannerUniverseStore(join(dirname(resolvePlatformDatabaseConfig({}).databasePath),"scanner-live-v1"));
    const dates=[...new Set(fetched.halts.map(halt=>halt.haltDateEt))];
    const universes=new Map(await Promise.all(dates.map(async date=>[date,await universeStore.readLatestOnOrBefore(date)] as const)));
    const eligibleHalts=filterMarketHaltsToUniverse(fetched.halts,universes);
    timing.phase("direction");
    const directionObservedAtUtc = createCanonicalUtcTimestamp();
    const eligibility = new MarketHaltAlertRepository(runtimeDatabase);
    const directionCandidates = new Map<string, (typeof fetched.halts)[number]>();
    for (const halt of eligibleHalts) {
      const key = `${halt.haltDateEt}:${halt.haltTimeEt}:${halt.ticker}`;
      if (!eligibility.initialAlertAlreadyIssued(halt) && !directionCandidates.has(key)) {
        directionCandidates.set(key, halt);
      }
    }
    const directions = new Map(await Promise.all([...directionCandidates].map(async ([key, halt]) =>
      [key, await marketHaltDirection(halt, directionObservedAtUtc)] as const)));
    const observedAtUtc = createCanonicalUtcTimestamp();
    const latestSelection = readMarketHaltDetectionSettings();
    if (latestSelection.revision !== selected.revision || latestSelection.source !== selected.source
      || !marketHaltWindowOpen(latestSelection, Date.now())) {
      health.fail({ runId, sources: fetched.sources });
      return Response.json({ ok: true, state: "settings_changed", created: 0, queued: 0, delivered: 0 });
    }
    let created = 0;
    let queued = 0;
    let discordConfiguration: ReturnType<typeof loadMarketHaltDiscordConfiguration> = null;
    let discordConfigurationError = false;
    try {
      discordConfiguration = loadMarketHaltDiscordConfiguration();
    } catch {
      discordConfigurationError = true;
      console.warn("market_halt_discord_configuration_invalid");
    }
    stage = "reconcile";
    timing.phase("reconcile");
    runtimeDatabase.transaction(() => {
      const repository = new MarketHaltAlertRepository(runtimeDatabase, discordConfiguration?.channelId ?? null);
      for (const resumed of fetched.resumed) repository.observeConfirmedResumption(resumed, observedAtUtc);
      const observedHaltIds = new Set<string>();
      const haltDirectionsById = new Map<string, Awaited<ReturnType<typeof marketHaltDirection>>>();
      const eligibleKeys=new Set(eligibleHalts.map(halt=>`${halt.haltDateEt}:${halt.haltTimeEt}:${halt.ticker}`));
      for (const halt of fetched.halts) {
        if (!marketHaltEventAllowed(halt, latestSelection, Date.now())) continue;
        const eligible=eligibleKeys.has(`${halt.haltDateEt}:${halt.haltTimeEt}:${halt.ticker}`);
        if(!eligible&&!repository.hasStoredLifecycle(halt))continue;
        const result = repository.upsert({
          halt,
          observedAtUtc,
          sourceUrl: fetched.detectedBy === "alpaca" ? ALPACA_HALT_SOURCE_URL : halt.source === "nyse" ? NYSE_TRADE_HALTS_CSV_URL : NASDAQ_TRADE_HALTS_RSS_URL,
        });
        if (result.inserted) created += 1;
        if(eligible)observedHaltIds.add(result.haltId);
        const key = `${halt.haltDateEt}:${halt.haltTimeEt}:${halt.ticker}`;
        const direction = directions.get(key) ?? null;
        if (!haltDirectionsById.has(result.haltId) || direction) {
          haltDirectionsById.set(result.haltId, direction);
        }
      }
      for (const haltId of observedHaltIds) {
        queued += repository.reconcileDeliveryLifecycle({
          haltId,
          observedAtUtc,
          direction: haltDirectionsById.get(haltId) ?? null,
        });
      }
    }).immediate();
    const currentHalts=listMarketHaltDashboard(runtimeDatabase,new Date(),50).rows;
    eodhdHaltResumptionMonitor().sync(currentHalts.map(halt=>({id:halt.id,ticker:halt.ticker})));
    // Each transport settles independently, including configuration failures.
    timing.phase("delivery");
    const [pushResult, discordResult] = await Promise.allSettled([
      (async () => {
        stage = "push_configuration";
        const configuration = loadPlatformWebPushConfiguration();
        stage = "push_delivery";
        return new PlatformWebPushDeliveryService(
          new MarketHaltWebPushRepository(runtimeDatabase, configuration.encryption), configuration,
        ).runAvailable(100);
      })(),
      discordConfiguration
        ? new MarketHaltDiscordDeliveryService(new MarketHaltDiscordRepository(runtimeDatabase), discordConfiguration).runAvailable()
        : Promise.resolve({ attempted: 0, delivered: 0, failureCode: discordConfigurationError ? "configuration_invalid" : null }),
    ]);
    const discord = discordResult.status === "fulfilled" ? discordResult.value
      : { attempted: 0, delivered: 0, failureCode: "delivery_unavailable" };
    if (discord.failureCode) console.warn("market_halt_discord_delivery_failed", { failureCode: discord.failureCode });
    if (pushResult.status === "rejected") throw pushResult.reason;
    const delivered = pushResult.value;
    stage = "health_complete";
    timing.phase("health_complete");
    health.complete({ runId, sources: fetched.sources });
    return Response.json({ created, delivered, discord: { ...discord, configured: discordConfiguration !== null }, eligible:eligibleHalts.length, ok: true, queued, sources: fetched.sources });
  } catch (error) {
    console.error("market_halt_scheduler_failed", {
      errorCode: boundedErrorCode(error),
      stage,
    });
    if (schedulerHealth && schedulerRunId) schedulerHealth.fail({ runId: schedulerRunId, sources });
    return Response.json({ ok: false }, { status: 503 });
  } finally {
    try {
      database?.close();
    } finally {
      timing.finish();
    }
  }
}
