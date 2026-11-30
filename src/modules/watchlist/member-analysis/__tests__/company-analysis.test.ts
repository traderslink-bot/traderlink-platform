// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openPristinePlatformTestDatabase } from "@/src/test/pristine-platform-test-database";
import { PlatformDiscordSignInService } from "@/src/modules/platform/server/authentication/platform-discord-sign-in-service";
import { CompanyAnalysisRepository } from "../company-analysis-repository";
import {
  companyAnalysisSnapshot,
  observeCompanyAnalysisPrice,
} from "../company-analysis-service";
import { runCompanyAnalysisJob } from "../company-analysis-worker";
import { companyAnalysisOwner, COMPANY_ANALYSIS_OWNER_USER_IDS } from "../company-analysis-access";
import { companyAnalysisBoundaries } from "../company-analysis-boundaries";
import { parseTradersLinkAiRead } from "@/src/lib/live-watchlist/traderslink-ai-read";
import { watchlistDetailProjection } from "@/src/lib/live-watchlist/watchlist-member-projection";
import type { LiveWatchlistSymbolState } from "@/src/lib/live-watchlist/live-watchlist-types";
import fixture from "./published.fixture.json";
import type Database from "better-sqlite3";

let db: Database.Database;
const session = (n: number) =>
  new PlatformDiscordSignInService(db).signIn(
    {
      authSubject: String(100000 + n),
      username: "Owner",
      globalDisplayName: "Owner",
      avatarHash: null,
      guildId: "100000000000000000",
      roleIds: [],
      guildOwner: false,
      joinedAtUtc: null,
    },
    { deferDemoActivation: true },
  );
function seed() {
  const [one, two, other] = [1, 2, 3].map(session);
  vi.stubEnv(COMPANY_ANALYSIS_OWNER_USER_IDS, [one.userId, two.userId].join(","));
  return { one, two, other };
}
const listing = { symbol: "TGHL", activation: "company" };
const inDb = <T>(work: (database: Database.Database) => T) => work(db);
beforeEach(() => {
  db = openPristinePlatformTestDatabase();
});
afterEach(() => {
  db.close();
  vi.unstubAllEnvs();
});
it("limits spending to the exact active two-account pilot, independent of identical display names and local mode", () => {
  const { one, two, other } = seed();
  for (const who of [one, two])
    expect(companyAnalysisSnapshot(db, who, "OFFLIST", null).capabilities).toEqual({
      read: true,
      request: true,
      aboveFarthestTarget: true,
      belowLowestPullback: true,
    });
  expect(companyAnalysisOwner(db, other)).toBe(false);
  expect(companyAnalysisOwner(db, { ...one, workspaceId: other.workspaceId })).toBe(false);
  vi.stubEnv(COMPANY_ANALYSIS_OWNER_USER_IDS, [one.userId, two.userId, other.userId].join(","));
  expect(companyAnalysisOwner(db, one)).toBe(false);
});
it("coalesces concurrent owners, reconnects after lost acknowledgement and delivers exactly one in-app receipt to each", async () => {
  const { one, two, other } = seed(),
    repo = new CompanyAnalysisRepository(db);
  const job = repo.enqueue({ ...one, ...listing }, "request-a", Date.now());
  expect(repo.enqueue({ ...two, ...listing }, "request-b", Date.now()).id).toBe(job.id);
  let started = 0;
  await runCompanyAnalysisJob(inDb, async (_job, start) => {
    if (start) {
      started++;
      return null;
    }
    return { boot: "a", status: "unknown" };
  });
  await runCompanyAnalysisJob(inDb, async () => ({ boot: "a", status: "running" }));
  await runCompanyAnalysisJob(inDb, async () => ({
    boot: "a",
    status: "succeeded",
    read: { ...fixture, generationId: job.id },
  }));
  expect(started).toBe(1);
  expect(repo.latest({ ...one, ...listing })?.status).toBe("succeeded");
  expect(repo.enqueue({ ...one, ...listing }, "request-a", Date.now()).id).toBe(job.id);
  const notifications = db
    .prepare("SELECT recipient_user_id,destination_path FROM platform_notifications WHERE category='ai_review'")
    .all();
  expect(notifications).toEqual(
    expect.arrayContaining(
      [one, two].map((w) => ({
        recipient_user_id: w.userId,
        destination_path: "/company-details/TGHL?tab=ai-analysis",
      })),
    ),
  );
  expect(notifications).toHaveLength(2);
  expect(companyAnalysisSnapshot(db, other, listing.symbol, null).analysis).toBeNull();
  expect(companyAnalysisSnapshot(db, one, listing.symbol, null).analysis?.kind).toBe("full");
});
it("fails without resubmission after an uncertain Runtime restart or revocation", async () => {
  const { one } = seed(),
    repo = new CompanyAnalysisRepository(db),
    who = { ...one, ...listing };
  for (const mode of ["restart", "revoke"]) {
    const job = repo.enqueue(who, randomUUID(), Date.now());
    await runCompanyAnalysisJob(inDb, async () => ({ boot: "a", status: "unknown" }));
    if (mode === "revoke") vi.stubEnv(COMPANY_ANALYSIS_OWNER_USER_IDS, "");
    const next = vi.fn(async () => ({ boot: "b", status: "unknown" as const }));
    await runCompanyAnalysisJob(inDb, next);
    expect(next).toHaveBeenCalledTimes(mode === "restart" ? 1 : 0);
    expect(repo.latest(who)?.id).toBe(job.id);
    expect(repo.latest(who)?.status).toBe("failed");
  }
});
it("keeps official Premium preview redacted on Company Details", () => {
  const { one, other } = seed();
  const state = {
    symbol: "TGHL",
    cards: {
      tradersLinkAiRead: {
        title: "Analysis",
        body: JSON.stringify(fixture),
        source: "test",
        updatedAt: 3000,
        priceWhenPosted: 1.36,
      },
    },
  } as LiveWatchlistSymbolState;
  const projected = watchlistDetailProjection(state, true, false, false);
  const snapshot = companyAnalysisSnapshot(db, one, "TGHL", projected);
  expect(companyAnalysisSnapshot(db, other, "TGHL", projected)).toMatchObject({
    analysis: null, capabilities: { read: false, request: false },
  });
  expect(snapshot.analysis?.kind).toBe("preview");
  expect(snapshot.capabilities.request).toBe(true);
  expect(snapshot.analysis).not.toHaveProperty("card");
  expect(snapshot.analysis).not.toHaveProperty("read");
});
it("uses only displayed levels and strict independent crossings, ignoring repeats and older trades", async () => {
  const { one } = seed(),
    repo = new CompanyAnalysisRepository(db),
    who = { ...one, ...listing };
  const original = repo.enqueue(who, "seed", Date.now() - 500);
  const read = { ...fixture, generationId: original.id };
  const parsed = parseTradersLinkAiRead(JSON.stringify(read))!;
  expect(companyAnalysisBoundaries(parsed)).toEqual({ farthestTarget: 1.8, lowestPullback: 1.1 });
  const simple = {
    ...parsed,
    analysisFormat: "simple" as const,
    simpleAnalysis: {
      setup: "",
      invalidation: null,
      pullbacks: [
        { low: 1.2, high: 1.3, hidden: true },
        { low: 1.05, high: 1.1 },
      ],
      upside: [
        { low: 2, high: 2.4 },
        { low: 1.8, high: 1.9 },
      ],
    },
  };
  expect(companyAnalysisBoundaries(simple as typeof parsed)).toEqual({
    farthestTarget: 2.4,
    lowestPullback: 1.05,
  });
  db.prepare("UPDATE platform_member_analysis_jobs SET status='succeeded',result_json=? WHERE id=?").run(
    JSON.stringify(read),
    original.id,
  );
  const basis = JSON.stringify([read.generatedAt, 1.8, 1.1]);
  let at = Date.now() - 200;
  repo.savePreferences(who, { aboveFarthestTarget: true }, { basis, price: 1.36, at });
  for (const price of [1.1, 1.09, 1.8, 1.81, 1.9, 1.75, 1.81])
    observeCompanyAnalysisPrice(db, "TGHL", price, ++at, null);
  expect(db.prepare("SELECT COUNT(*) AS n FROM platform_member_analysis_requests").get()).toEqual({ n: 2 });
  repo.savePreferences(who, { belowLowestPullback: true }, { basis, price: 1.81, at });
  observeCompanyAnalysisPrice(db, "TGHL", 1.05, at - 1, null);
  expect(repo.preferences(who)?.previous_price).toBe(1.81);
  observeCompanyAnalysisPrice(db, "TGHL", 1.05, ++at, null);
  expect(db.prepare("SELECT COUNT(*) AS n FROM platform_member_analysis_requests").get()).toEqual({ n: 3 });
  expect(repo.preferences(who)).toMatchObject({ above: 1, below: 1 });
});

it("monitors one symbol when both owners subscribe and drops it when both turn their switches off", async () => {
  const { subscribedCompanySymbols } = await import("../company-analysis-monitor");
  const { one, two, other } = seed(),
    repo = new CompanyAnalysisRepository(db);
  const baseline = { basis: "", price: null, at: Date.now() };
  for (const user of [one, two])
    repo.savePreferences({ ...user, ...listing }, { aboveFarthestTarget: true }, baseline);
  repo.savePreferences({ ...other, ...listing, symbol: "UNRELATED" }, { belowLowestPullback: true }, baseline);
  expect(subscribedCompanySymbols(db)).toEqual([listing.symbol]);
  for (const user of [one, two])
    repo.savePreferences({ ...user, ...listing }, { aboveFarthestTarget: false }, baseline);
  expect(subscribedCompanySymbols(db)).toEqual([]);
});

it("refuses a result with the wrong ticker or generation and creates no notification", async () => {
  const { one } = seed(),
    repo = new CompanyAnalysisRepository(db),
    who = { ...one, ...listing };
  for (const mismatch of ["symbol", "id"]) {
    const job = repo.enqueue(who, randomUUID(), Date.now());
    const read = {
      ...fixture,
      symbol: mismatch === "symbol" ? "WRNG" : listing.symbol,
      generationId: mismatch === "id" ? randomUUID() : job.id,
    };
    await runCompanyAnalysisJob(inDb, async () => ({ boot: "a", status: "succeeded", read }));
    expect(repo.latest(who)).toMatchObject({ status: "failed", result_json: null });
  }
  expect(
    db.prepare("SELECT COUNT(*) AS n FROM platform_notifications WHERE category='ai_review'").get(),
  ).toEqual({ n: 0 });
});
