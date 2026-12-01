export const CHART_TICKER_QUERY_LIMIT = 64;

export type ChartTickerListing = {
  symbol: string;
  name: string | null;
  exchange: string;
  securityType: string | null;
};
