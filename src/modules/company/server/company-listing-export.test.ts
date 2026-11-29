// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/internal/company/v1/roster/route";

const fixture = vi.hoisted(() => ({
  readAsOf: vi.fn(),
  acceptedAtUtc: "2026-11-27T14:00:00.000Z",
}));
vi.mock("@/src/modules/scanner/live/server/company-roster-request-authorization", () => ({
  isAuthorizedCompanyRosterRequest: (request: Request, token: string) =>
    request.headers.get("authorization") === "Bearer " + token,
}));
vi.mock("@/src/modules/scanner/live/server/listing-history", () => ({
  ListingHistory: class { readAsOf = fixture.readAsOf; },
}));
vi.mock("@/src/modules/scanner/live/server/universe-store", () => ({
  openScannerUniverseStore: () => ({
    async readLatestOnOrBefore() {
      return { tradingDate: "2026-11-27", acceptedAtUtc: fixture.acceptedAtUtc, stocks: [{symbol:"SMALL"}] };
    },
  }),
}));
vi.mock("@/src/modules/platform/server/database/platform-database-config", () => ({
  resolvePlatformDatabaseConfig: () => ({databasePath:"/fixture/platform.sqlite"}),
}));
vi.mock("@/src/modules/coach/server/market-calendar/coach-us-equities-review-calendar-service", () => ({
  CoachUsEquitiesReviewCalendarService: class {
    metadataForRange() {
      return {coverageStartDate:"2026-11-27",coverageEndDate:"2026-11-30",evidenceDigestSha256:"a".repeat(64)};
    }
    session(date: string) { return {state:["2026-11-27","2026-11-30"].includes(date)?"open":"closed"}; }
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  fixture.readAsOf.mockReset();
});

it("exports only new evidence for the latest session through the existing private roster boundary", async () => {
  const token = "fixture-roster-key-".repeat(3);
  const now = Date.parse("2026-11-28T15:00:00Z");
  vi.stubEnv("TRADERLINK_COMPANY_ROSTER_READ_TOKEN", token);
  vi.spyOn(Date,"now").mockReturnValue(now);
  const request = (observedAfter?: string, credential = token) => new Request("https://fixture.invalid", {
    headers: {
      Authorization:"Bearer " + credential,
      ...(observedAfter === undefined ? {} : {"X-TraderLink-Listing-Observed-After":observedAfter}),
    },
  });
  const snapshot = { tradingDate:"2026-11-27", observedAtUtc:"2026-11-27T15:00:00.000Z",
    listings:[{symbol:"OUTSIDE",exchange:"NYSE"}] };
  fixture.readAsOf.mockReturnValue(snapshot);

  expect((await GET(request("", "wrong"))).status).toBe(401);
  expect((await (await GET(request())).json()).listingEvidence).toBeUndefined();
  expect(fixture.readAsOf).not.toHaveBeenCalled();
  const current = await (await GET(request(""))).json();
  expect(current).toMatchObject({tickers:["SMALL"],listingEvidence:snapshot});
  expect(fixture.readAsOf).toHaveBeenCalledWith("2026-11-28", new Date(now));

  expect((await (await GET(request(snapshot.observedAtUtc))).json()).listingEvidence).toBeUndefined();
  fixture.readAsOf.mockReturnValue({...snapshot,tradingDate:"2026-11-25"});
  expect((await (await GET(request(""))).json()).listingEvidence).toBeUndefined();
  fixture.readAsOf.mockImplementation(() => { throw new Error("unavailable"); });
  expect(await (await GET(request(""))).json()).toMatchObject({tickers:["SMALL"]});
});
