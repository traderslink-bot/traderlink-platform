import { aggregateCandles, candleBucket, easternDayStart, type Candle, type ChartTimeframe } from "./candles";
import type { AppliedTradeCorrections } from "./durable-trade-corrections";

const lookbackDays = { "1m": 2, "5m": 4, "15m": 7, "30m": 12, "1h": 20, "4h": 32, "1D": 100 } as const;
export type MiniChartFrame = keyof typeof lookbackDays;
export const MINI_CHART_BAR_LIMIT = 61;
const minute = 60_000;
const day = 86_400_000;

export function isMiniChartFrame(timeframe: ChartTimeframe | string): timeframe is MiniChartFrame {
  return Object.hasOwn(lookbackDays, timeframe);
}

export type MiniChartWindow = {
  frame: MiniChartFrame; start: number; end: number; initial: boolean;
};

export type MiniChartHistory = {
  bars: Candle[];
  tail: Candle[];
  tailStart: number;
  start: number;
  through: number;
  basisDate: string;
  complete: boolean;
  refreshUntilMinute?: number;
  corrections?: AppliedTradeCorrections;
};

export function miniChartWindow(query: URLSearchParams, now = Date.now(), allowDailyCatchUp = false): MiniChartWindow {
  const frame = query.get("miniFrame") ?? "";
  const allowed = new Set(["miniFrame", "history", "symbol", "daily", "generation", "catchUpFrom"]);
  if (!isMiniChartFrame(frame) || query.get("history") !== "1" ||
    query.get("daily") !== (frame === "1D" ? "1" : "0") ||
    [...query.keys()].some(key => !allowed.has(key) || query.getAll(key).length !== 1)) throw Error("invalid_mini_history");
  const end = Math.floor(now / minute) * minute - 1;
  const previous = query.get("catchUpFrom");
  if (previous !== null) {
    const from = Number(previous);
    if (!Number.isSafeInteger(from) || from <= 0 || from % minute || from > end ||
      end - from > 30 * minute || frame === "1D" && !allowDailyCatchUp) throw Error("invalid_mini_history");
    const start = frame === "1D" ? easternDayStart(from / 1_000) : candleBucket(from / 1_000, frame);
    return { frame, start: start * 1_000, end, initial: false };
  }
  return { frame, start: easternDayStart((end - lookbackDays[frame] * day) / 1_000) * 1_000, end, initial: true };
}

export function miniChartHistory(bars: readonly Candle[], window: MiniChartWindow, basisDate: string,
  complete: boolean, corrections?: AppliedTradeCorrections): MiniChartHistory {
  const base = bars.filter(bar => bar.time * 1_000 >= window.start && bar.time * 1_000 <= window.end)
    .sort((left, right) => left.time - right.time);
  // Retain two wall-clock buckets worth of base candles so any update in a forming
  // bucket can be applied without fabricating its previous high, low or volume.
  const current = Math.floor((window.end + 1) / 1_000);
  const tailStart = window.frame === "1D"
    ? easternDayStart(easternDayStart(current) - 60)
    : candleBucket(candleBucket(current, window.frame) - 60, window.frame);
  const tail = base.filter(bar => bar.time >= tailStart);
  const aggregated = aggregateCandles(base, window.frame);
  const forming = window.frame === "1D" ? easternDayStart(current) : candleBucket(current,window.frame);
  return {
    bars: aggregated.slice(-(aggregated.at(-1)?.time === forming ? MINI_CHART_BAR_LIMIT : MINI_CHART_BAR_LIMIT - 1)),
    tail, tailStart, start: window.start, through: window.end, basisDate, complete,
    ...(corrections ? { corrections } : {}),
  };
}
