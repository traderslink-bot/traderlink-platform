import { searchCompanyListings } from "@/src/lib/news/company-data-gateway";
import { browserDataRead } from "@/src/modules/market-data/server/browser-data-errors";
import { hasSharedChartDataAccess } from "@/src/modules/market-data/server/chart-dashboard-access";
import { requireTraderLinkPlatformRequestIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import { chartSymbol } from "@/src/modules/scanner/alpaca/candles";
import { CHART_TICKER_QUERY_LIMIT, type ChartTickerListing } from "@/src/modules/market-data/chart-ticker-search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function text(value: unknown, maxLength: number) {
  return typeof value === "string" && value.length <= maxLength ? value.trim() : "";
}

export const GET = browserDataRead("ticker_search_unavailable", async (request: Request) => {
  let identity: ReturnType<typeof requireTraderLinkPlatformRequestIdentity>;
  try { identity = requireTraderLinkPlatformRequestIdentity(request.headers); }
  catch { return reply({ error: "not_authenticated" }, 401); }
  if (!hasSharedChartDataAccess(identity)) return reply({ error: "chart_access_denied" }, 403);

  const terms = new URL(request.url).searchParams.getAll("q");
  const query = terms[0]?.trim();
  if (terms.length !== 1 || !query || query.length > CHART_TICKER_QUERY_LIMIT || /[\u0000-\u001f\u007f]/u.test(query))
    return reply({ error: "invalid_ticker_query" }, 400);

  const payload = await searchCompanyListings(query, request.signal);
  if (!payload || typeof payload !== "object" || !("results" in payload) || !Array.isArray(payload.results))
    throw Error("Invalid ticker search response");
  const results = new Map<string, ChartTickerListing>();
  for (const row of payload.results) {
    if (!row || typeof row !== "object" || typeof row.symbol !== "string") continue;
    let symbol: string;
    try { symbol = chartSymbol(row.symbol); } catch { continue; }
    if (results.has(symbol)) continue;
    const exchange = text(row.exchange, 32);
    if (!exchange) continue;
    results.set(symbol, {
      symbol, exchange,
      name: text(row.name, 255) || null,
      securityType: text(row.securityType, 32) || null,
    });
    if (results.size === 12) break;
  }
  return reply({ results: [...results.values()] });
});
