import { afterEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/earnings/route";

const { identity } = vi.hoisted(() => ({ identity: vi.fn() }));
vi.mock("@/src/modules/platform/server/authentication/require-platform-request-scope", () => ({
  requireTraderLinkPlatformRequestIdentity: identity,
}));

afterEach(() => {
  identity.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const reviewUser = "798c4e9a-53f1-4e24-8e32-92a72e17755b";
const secondReviewUser = "68d1c5ea-e44c-42d1-9d83-a0c8ebbbc14f";
const ordinaryUser = "67c7aa50-84a3-4b66-8b52-5387dbb5bb8d";

function signedIn(userId: string) {
  identity.mockReturnValue({ mode: "platform_session", scope: { userId } });
}

const request = (query: string) => new Request("https://test.invalid/api/earnings?" + query);

it("requires platform identity before calling the gateway", async () => {
  identity.mockImplementation(() => { throw Error("no session"); });
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect((await GET(request("month=2026-12"))).status).toBe(401);
  expect(fetcher).not.toHaveBeenCalled();
});

it("denies an ordinary signed-in user and a malformed review roster before reaching the gateway", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("TRADERLINK_MARKET_TOOLS_REVIEW_USER_IDS", [reviewUser, secondReviewUser].join(","));
  signedIn(ordinaryUser);
  expect((await GET(request("month=2026-12"))).status).toBe(404);

  signedIn(reviewUser);
  vi.stubEnv("TRADERLINK_MARKET_TOOLS_REVIEW_USER_IDS", reviewUser);
  expect((await GET(request("month=2026-12"))).status).toBe(404);
  expect(fetcher).not.toHaveBeenCalled();
});

it("sends only a valid calendar month to the authenticated gateway and preserves empty months", async () => {
  vi.stubEnv("TRADERLINK_MARKET_TOOLS_REVIEW_USER_IDS", [reviewUser, secondReviewUser].join(","));
  signedIn(reviewUser);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-29T03:00:00Z"));
  vi.stubEnv("TRADERLINK_COMPANY_DATA_GATEWAY_URL", "https://gateway.invalid/company-data");
  vi.stubEnv("TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN", "test-gateway-token");
  const result = { from: "2026-12-01", to: "2026-12-31", events: [] };
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(result));
  vi.stubGlobal("fetch", fetcher);

  expect((await GET(request("month=2026-12&month=2027-01"))).status).toBe(400);
  expect((await GET(request("month=2026-09"))).status).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
  const response = await GET(request("month=2026-12"));
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toEqual(result);
  const [url, options] = fetcher.mock.calls[0];
  expect(String(url)).toBe("https://gateway.invalid/company-data?kind=earnings&key=2026-12");
  expect(new Headers(options?.headers).get("Authorization")).toBe("Bearer test-gateway-token");

  signedIn(secondReviewUser);
  expect((await GET(request("month=2026-12"))).status).toBe(200);

  fetcher.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  expect((await GET(request("month=2026-12"))).status).toBe(503);
});
