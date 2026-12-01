import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/charts/ticker-search/route";

const { authenticate, hasChartAccess } = vi.hoisted(() => ({
  authenticate: vi.fn(),
  hasChartAccess: vi.fn(),
}));
vi.mock("@/src/modules/platform/server/authentication/require-platform-request-scope", () => ({
  requireTraderLinkPlatformRequestIdentity: authenticate,
}));
vi.mock("@/src/modules/market-data/server/chart-dashboard-access", () => ({
  hasSharedChartDataAccess: hasChartAccess,
}));

const gateway = vi.fn<typeof fetch>();
const search = (query: string) => GET(new Request(`https://app.example.test/api/charts/ticker-search?${query}`));
const spy = { symbol: "SPY", name: "SPDR S&P 500 ETF Trust", exchange: "ARCA", securityType: "ETF" };

describe("Chart ticker search", () => {
  beforeEach(() => {
    authenticate.mockReset().mockReturnValue({ mode: "session" });
    hasChartAccess.mockReset().mockReturnValue(true);
    vi.stubEnv("TRADERLINK_COMPANY_DATA_GATEWAY_URL", "https://gateway.example.test/market/company-data");
    vi.stubEnv("TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN", "test-gateway-token");
    gateway.mockReset().mockResolvedValue(Response.json({ results: [] }));
    vi.stubGlobal("fetch", gateway);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the server-side company lookup and exposes only listing fields", async () => {
    gateway.mockResolvedValueOnce(Response.json({ results: [
      { ...spy, internalId: 42 }, { ...spy, symbol: "spy" }, { ...spy, symbol: "not a ticker" },
    ] }));
    const response = await search("q=SPDR+S%26P");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ results: [spy] });
    const [url, init] = gateway.mock.calls[0];
    expect(String(url)).toBe("https://gateway.example.test/market/company-data?kind=listing-search&key=SPDR+S%26P");
    expect(init).toMatchObject({ headers: { Authorization: "Bearer test-gateway-token" }, redirect: "error", cache: "no-store" });
  });

  it("requires authentication and existing chart access before the gateway call", async () => {
    authenticate.mockImplementationOnce(() => { throw Error("No session"); });
    expect((await search("q=SPY")).status).toBe(401);
    hasChartAccess.mockReturnValueOnce(false);
    expect((await search("q=SPY")).status).toBe(403);
    expect(gateway).not.toHaveBeenCalled();
  });

  it("keeps valid ticker matches when the name or security type is unknown", async () => {
    const listings = [
      { symbol: "ABCD", exchange: "NASDAQ", name: null, securityType: null },
      { symbol: "ABCE", exchange: "NASDAQ", name: "Example Company", securityType: null },
      { symbol: "ABCF", exchange: "NYSE", name: null, securityType: "Stock" },
    ];
    gateway.mockResolvedValueOnce(Response.json({ results: [...listings, { ...spy, exchange: null }] }));
    const response = await search("q=ABC");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ results: listings });
  });

  it("rejects invalid input and returns a generic gateway error", async () => {
    for (const query of ["", "q=%20", "q=spy&q=qqq", "q=s%00py", `q=${"x".repeat(65)}`]) {
      expect((await search(query)).status).toBe(400);
    }
    expect(gateway).not.toHaveBeenCalled();
    gateway.mockResolvedValueOnce(new Response("Private diagnostic", { status: 503 }));
    const response = await search("q=SPY");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "ticker_search_unavailable" });
  });
});
