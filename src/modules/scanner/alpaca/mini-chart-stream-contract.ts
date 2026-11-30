import { chartSymbol } from "./candles";

export const MAX_MINI_CHART_STREAMS = 32;
export const MAX_SHARED_ALPACA_CHARTS = 128;

export function parseMiniChartStreams(value: string) {
  const keys = value.split(",");
  if (keys.length > MAX_MINI_CHART_STREAMS || new Set(keys).size !== keys.length) throw Error("invalid_mini_stream");
  return keys.map(key => {
    const match = /^([A-Z][A-Z0-9.-]{0,14}):([01])$/.exec(key);
    if (!match) throw Error("invalid_mini_stream");
    return { symbol: chartSymbol(match[1]), daily: match[2] === "1" };
  });
}
