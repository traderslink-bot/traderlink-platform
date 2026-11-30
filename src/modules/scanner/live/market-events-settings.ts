export const MARKET_EVENTS_CAP_PRESETS = [10, 20, 50, 100, 200, 500] as const;

export type MarketEventsCap = { choice: string; min: string; max: string };
export type MarketEventsNewsType = "both" | "press" | "sec";
export type MarketEventsSettings = {
  scannerOnly: boolean;
  newsType: MarketEventsNewsType;
  newsCap: MarketEventsCap;
  showHalts: boolean;
  haltCap: MarketEventsCap;
  haltCodes: readonly string[] | null;
};

export const DEFAULT_MARKET_EVENTS_SETTINGS: MarketEventsSettings = {
  scannerOnly: true,
  newsType: "both",
  newsCap: { choice: "default", min: "", max: "" },
  showHalts: true,
  haltCap: { choice: "default", min: "", max: "" },
  haltCodes: null,
};

export function parseMarketEventsCap(value: string): number | null {
  if (!/^\d+(?:\.\d{1,6})?$/u.test(value) || Number(value) > 500) return null;
  return Math.round(Number(value) * 1_000_000);
}

export function marketEventsCapRange(cap: MarketEventsCap) {
  if (cap.choice === "default") return undefined;
  if (cap.choice !== "custom") return { min: 0, max: Number(cap.choice) * 1_000_000, under: true };
  return { min: parseMarketEventsCap(cap.min || "0") ?? 0, max: parseMarketEventsCap(cap.max || "500") ?? 500_000_000, under: false };
}

export function selectedMarketEventsHaltCodes(saved: readonly string[] | null, options: readonly string[]) {
  if (!saved || !options.length) return null;
  const matching = options.filter(code => saved.includes(code));
  return matching.length ? matching : null;
}

export function filterMarketEventsHalts<T extends { ticker: string; reasonCode?: string; chartExchange?: string | null; market?: string; marketCap?: number | null }>(
  rows: readonly T[], settings: MarketEventsSettings, codeOptions: readonly string[] = [],
): readonly T[] {
  if (!settings.showHalts) return [];
  const cap = marketEventsCapRange(settings.haltCap);
  const codes = selectedMarketEventsHaltCodes(settings.haltCodes, codeOptions);
  return rows.filter(row => {
    const exchange = row.chartExchange === undefined ? row.market : row.chartExchange;
    return row.ticker.length > 0 && row.ticker.length <= 4 &&
      (exchange === "NASDAQ" || exchange === "NYSE") &&
      (!codes || codes.includes(row.reasonCode ?? "")) &&
      (!cap || (row.marketCap != null && row.marketCap >= cap.min &&
        (cap.under ? row.marketCap < cap.max : row.marketCap <= cap.max)));
  });
}

export function marketEventsNewsParams(settings: MarketEventsSettings, view: "expanded-summary" | "recent") {
  const channel = settings.scannerOnly ? "news_filtered" : "all";
  const params = new URLSearchParams({ view, channel });
  if (settings.newsType !== "both") params.set("newsType", settings.newsType);
  const cap = marketEventsCapRange(settings.newsCap);
  if (cap) {
    params.set("minCap", String(cap.min / 1_000_000));
    params.set("maxCap", String(cap.max / 1_000_000));
    if (cap.under) params.set("under", "1");
  }
  return params;
}

export function marketEventsNewsUrl(settings: MarketEventsSettings) {
  return `/api/platform/news/workspace-scanner?${marketEventsNewsParams(settings, "expanded-summary")}`;
}
