import { parseMarketEventsCap } from "@/src/modules/scanner/live/market-events-settings";
import { hasPressReleaseDashboardAccess } from "@/src/modules/news/server/press-release-dashboard-access";
import { PressReleaseDashboardRepository } from "@/src/modules/news/server/press-release-dashboard-repository";
import { requireTraderLinkPlatformRequestIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import { withReadonlyPlatformDatabase } from "@/src/modules/platform/server/database/open-readonly-platform-database";
import { isTraderLinkPlatformError } from "@/src/modules/platform/server/database/platform-migration-contract";
import type Database from "better-sqlite3";
import { readScannerHeadlinesInChild } from "@/src/modules/news/server/press-release-unread-child";
import { resolvePlatformDatabaseConfig } from "@/src/modules/platform/server/database/platform-database-config";
import type { PressReleaseChannel } from "@/src/modules/news/contracts/press-release-dashboard-contracts";
import { recentMarketNewsWindows, recentScannerTradingDates, scannerNewsEasternDate } from "@/src/modules/news/contracts/scanner-news-trading-dates";
import { eligibleCompactMarketEvents } from "@/src/modules/news/server/market-events-cap";
import { scannerSettingsStore } from "@/src/modules/scanner/live/server/runtime";
import { DEFAULT_MARKET_EVENTS_PR_MAXIMUM_MARKET_CAP, marketEventsPressReleaseMaximumMarketCap } from "@/src/modules/scanner/live/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "cache-control": "private, no-store, max-age=0" };
const workspaceChannels = new Set<PressReleaseChannel>([
  "news_filtered", "market_cap_under_30m", "market_cap_30m_to_50m", "market_cap_50m_to_100m",
]);

type ScannerPhase = "identity" | "readonly_open" | "repository_access" | "sql" | "list" | "mapping" | "serialization"
  | "child_total" | "child" | "queue" | "revalidation_identity" | "revalidation_open" | "revalidation_access";
type ScannerMode = "unknown" | "detail" | "summary" | "expanded_summary" | "full" | "expanded";
let lastSlowScannerTimingAt = Number.NEGATIVE_INFINITY;

function scannerTiming() {
  const started = performance.now();
  const phases: Partial<Record<ScannerPhase, number>> = {};
  let mode: ScannerMode = "unknown";
  let execution: "main" | "readonly_child" = "main";
  const record = (phase: ScannerPhase, duration: number) => { phases[phase] = (phases[phase] ?? 0) + duration; };
  return {
    record,
    mode(value: ScannerMode) { mode = value; },
    execution(value: "main" | "readonly_child") { execution = value; },
    measure<T>(phase: ScannerPhase, operation: () => T): T {
      const before = performance.now();
      try { return operation(); }
      finally { record(phase, performance.now() - before); }
    },
    async measureAsync<T>(phase: ScannerPhase, operation: () => Promise<T>): Promise<T> {
      const before = performance.now();
      try { return await operation(); }
      finally { record(phase, performance.now() - before); }
    },
    database<T>(operation: (database: Database.Database) => T, phase: "readonly_open" | "revalidation_open" = "readonly_open"): T {
      const before = performance.now();
      let opened = false;
      try {
        return withReadonlyPlatformDatabase({}, database => {
          record(phase, performance.now() - before);
          opened = true;
          return operation(database);
        });
      } finally {
        if (!opened) record(phase, performance.now() - before);
      }
    },
    finish() {
      try {
        const now = performance.now();
        if (now - started < 250 || now - lastSlowScannerTimingAt < 60_000) return;
        lastSlowScannerTimingAt = now;
        console.info("workspace_scanner_timing", {
          timestamp_utc: new Date().toISOString(), mode, execution,
          total_ms: Number((now - started).toFixed(1)),
          phases: Object.fromEntries(Object.entries(phases).map(([name, duration]) => [name, Number(duration.toFixed(1))])),
        });
      } catch { /* Diagnostics cannot change the response. */ }
    },
  };
}

function untilAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error("scanner_temporarily_unavailable"));
    signal.addEventListener("abort", abort, { once: true });
    promise.then(value => { signal.removeEventListener("abort", abort); resolve(value); },
      error => { signal.removeEventListener("abort", abort); reject(error); });
    if (signal.aborted) abort();
  });
}

export async function GET(request: Request): Promise<Response> {
  const timing = scannerTiming();
  try {
    const identity = timing.measure("identity", () => requireTraderLinkPlatformRequestIdentity(request.headers));
    if (!hasPressReleaseDashboardAccess(identity)) {
      return timing.measure("serialization", () => Response.json({ status: "unavailable" }, { headers, status: 403 }));
    }
    const parameters = new URL(request.url).searchParams;
    const articleId = parameters.get("articleId");
    if (articleId !== null) {
      timing.mode("detail");
      if (!articleId || articleId.length > 128) {
        return timing.measure("serialization", () => Response.json({ status: "unavailable" }, { headers, status: 400 }));
      }
      const article = timing.database(database =>
        timing.measure("list", () => new PressReleaseDashboardRepository(database).find({
          articleId, channel: "all", scope: identity.scope,
        })));
      return timing.measure("serialization", () => Response.json({ article, status: article ? "ready" : "unavailable" }, {
        headers, status: article ? 200 : 404,
      }));
    }
    const view = parameters.get("view");
    const requestedChannel = parameters.get("channel") ?? "news_filtered";
    if (!workspaceChannels.has(requestedChannel as PressReleaseChannel) &&
      !(requestedChannel === "all" && (view === "recent" || view === "expanded-summary"))) {
      return timing.measure("serialization", () => Response.json({ status: "unavailable" }, { headers, status: 400 }));
    }
    const channel=requestedChannel as PressReleaseChannel;
    const newsType = parameters.get("newsType");
    const customCap = parameters.has("minCap") || parameters.has("maxCap");
    const minimum = parseMarketEventsCap(parameters.get("minCap") ?? "0");
    const maximum = parseMarketEventsCap(parameters.get("maxCap") ?? "500");
    if ((newsType !== null && newsType !== "press" && newsType !== "sec") ||
      (customCap && (minimum === null || maximum === null || minimum > maximum))) {
      return Response.json({ status: "unavailable" }, { headers, status: 400 });
    }
    const cap = customCap && minimum !== null && maximum !== null
      ? { min: minimum, max: maximum, under: parameters.get("under") === "1" } : undefined;
    const recent = view === "recent";
    const cursorTime = parameters.get("before");
    const cursorId = parameters.get("beforeId");
    if (recent && ((cursorTime === null) !== (cursorId === null) ||
      (cursorTime !== null && (cursorTime.length > 40 || !Number.isFinite(Date.parse(cursorTime)) || !cursorId || cursorId.length > 128)))) {
      return Response.json({ status: "unavailable" }, { headers, status: 400 });
    }
    const windows = recent ? recentMarketNewsWindows(new Date()) : undefined;
    const since = windows?.at(-1)?.from;
    const expanded = recent || view === "expanded" || view === "expanded-summary";
    const summary = recent || view === "summary" || view === "expanded-summary";
    timing.mode(summary ? expanded ? "expanded_summary" : "summary" : expanded ? "expanded" : "full");
    if (summary) {
      timing.execution("readonly_child");
      const limit = recent ? 60 : expanded ? 150 : 6;
      const input = { channel, limit, since, windows,
        before: recent && cursorTime && cursorId ? { publishedAt: cursorTime, id: cursorId } : undefined,
        scope: identity.scope, includePublishedAt: expanded, newsType: newsType ?? undefined, cap } as const;
      const plan = timing.database(database => timing.measure("repository_access", () =>
        new PressReleaseDashboardRepository(database).headlineQueryPlan(input)));
      if (request.signal.aborted) throw new Error("scanner_temporarily_unavailable");
      const result = await timing.measureAsync("child_total", () => untilAbort(readScannerHeadlinesInChild(
        resolvePlatformDatabaseConfig().databasePath, plan,
        { limit, includePublishedAt: expanded }), request.signal));
      timing.record("queue", result.queueMs);
      timing.record("child", result.childMs);
      timing.record("sql", result.durationMs);
      if (request.signal.aborted) throw new Error("scanner_temporarily_unavailable");
      const current = timing.measure("revalidation_identity", () => requireTraderLinkPlatformRequestIdentity(request.headers));
      if (current.scope.userId !== identity.scope.userId || current.scope.workspaceId !== identity.scope.workspaceId ||
        current.sessionId !== identity.sessionId || current.mode !== identity.mode) throw new Error("scanner_temporarily_unavailable");
      if (!hasPressReleaseDashboardAccess(current)) {
        return timing.measure("serialization", () => Response.json({ status: "unavailable" }, { headers, status: 403 }));
      }
      const currentPlan = timing.database(database => timing.measure("revalidation_access", () =>
        new PressReleaseDashboardRepository(database).headlineQueryPlan({ ...input, scope: current.scope })), "revalidation_open");
      if (JSON.stringify(currentPlan) !== JSON.stringify(plan)) throw new Error("scanner_temporarily_unavailable");
      const responseArticles = timing.measure("mapping", () => result.rows.map(row => ({
        id: row.id, ticker: row.ticker, headline: row.headline, isRead: row.is_read === 1, marketCap: row.market_cap,
        ...(expanded ? { publishedAt: row.published_at! } : {}),
      })));
      if (recent) {
        const articles = responseArticles.slice(0, 59);
        const last = articles.at(-1);
        const next = responseArticles.length === 60 && last ? { publishedAt:last.publishedAt, id:last.id } : null;
        return Response.json({ articles, since, next, status:"ready" }, { headers });
      }
      const easternDate=scannerNewsEasternDate(new Date());
      const previousTradingDate=recentScannerTradingDates(easternDate).dates.find(date=>date<easternDate)??null;
      let marketEventsPrMaximumMarketCap=DEFAULT_MARKET_EVENTS_PR_MAXIMUM_MARKET_CAP;
      try{marketEventsPrMaximumMarketCap=marketEventsPressReleaseMaximumMarketCap(await scannerSettingsStore().configuration());}catch{/* Keep news available with the approved default. */}
      const compactArticleIds = channel === "all" || cap
        ? responseArticles.map(article => article.id)
        : eligibleCompactMarketEvents(responseArticles, marketEventsPrMaximumMarketCap);
      return timing.measure("serialization", () => Response.json({
        articles: responseArticles, easternDate, previousTradingDate, compactArticleIds, status: "ready",
      }, { headers }));
    }
    const responseArticles = timing.database(database => {
      const repository = new PressReleaseDashboardRepository(database);
      const limit = recent ? 60 : expanded ? 150 : 6;
      const input = { channel, limit, since,
        before: recent && cursorTime && cursorId ? { publishedAt: cursorTime, id: cursorId } : undefined, scope: identity.scope };
      return timing.measure("list", () => repository.list(input));
    });
    return timing.measure("serialization", () => Response.json({ articles: responseArticles, status: "ready" }, { headers }));
  } catch (error) {
    return timing.measure("serialization", () => Response.json(
      { status: "unavailable" },
      { headers, status: isTraderLinkPlatformError(error) ? 400 : 500 },
    ));
  } finally {
    timing.finish();
  }
}
