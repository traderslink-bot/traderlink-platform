import { aggregateCandles, candleBucket, easternDayStart, type Candle, type ChartTimeframe } from "./candles";
import { DEFAULT_CANDLE_SPACING } from "./chart-default-view";
import { easternClock } from "../live/sessions";
import { isEarlyScannerTradingClose, recentScannerTradingDates } from "../../news/contracts/scanner-news-trading-dates";
import type { AppliedTradeCorrections } from "./durable-trade-corrections";

export const MINI_CHART_FRAMES = ["1m", "5m", "15m"] as const;
export type MiniChartFrame = typeof MINI_CHART_FRAMES[number];
export const MINI_CHART_BAR_LIMIT = 60;
export const MINI_CHART_BUFFER = 10;
const minute = 60_000;

export function isMiniChartFrame(frame: ChartTimeframe | string): frame is MiniChartFrame {
  return MINI_CHART_FRAMES.some(option => option === frame);
}

export function miniChartBarLimit(width: number, frame: MiniChartFrame) {
  // The price rail uses part of the container width. The buffer absorbs small changes.
  const plotWidth = Math.max(0, width - 40);
  return Math.min(MINI_CHART_BAR_LIMIT, Math.ceil(plotWidth / DEFAULT_CANDLE_SPACING[frame]) + MINI_CHART_BUFFER);
}

export type MiniChartWindow = {
  frame: MiniChartFrame; start: number; end: number; initial: boolean; limit: number;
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

function recentStart(end: number, frame: MiniChartFrame, limit: number) {
  let remaining = limit * parseInt(frame, 10) * minute;
  const { date } = easternClock(end);
  const forming = candleBucket(Math.floor((end + 1) / 1_000), frame) * 1_000;
  let start = forming - remaining;
  // Count the history budget within trading hours so a new day or weekend
  // does not use up the budget on hours in which the provider emits no bars.
  for (const tradingDate of recentScannerTradingDates(date).dates) {
    const midnight = easternDayStart(Date.parse(`${tradingDate}T12:00:00Z`) / 1_000) * 1_000;
    const open = midnight + 4 * 60 * minute;
    const closeHour = isEarlyScannerTradingClose(tradingDate) ? 17 : 20;
    const through = Math.min(midnight + closeHour * 60 * minute, forming);
    if (through <= open) continue;
    start = Math.max(open, through - remaining);
    remaining -= through - start;
    if (remaining <= 0) break;
  }
  return start;
}

export function miniChartWindow(query: URLSearchParams, now = Date.now()): MiniChartWindow {
  const frame = query.get("miniFrame") ?? "";
  const allowed = new Set(["miniFrame", "miniLimit", "history", "symbol", "daily", "generation", "catchUpFrom"]);
  const rawLimit = query.get("miniLimit") ?? String(MINI_CHART_BAR_LIMIT);
  const limit = Number(rawLimit);
  if (!isMiniChartFrame(frame) || query.get("history") !== "1" || query.get("daily") !== "0" ||
    !/^\d{1,2}$/u.test(rawLimit) || limit < MINI_CHART_BUFFER || limit > MINI_CHART_BAR_LIMIT ||
    [...query.keys()].some(key => !allowed.has(key) || query.getAll(key).length !== 1)) throw Error("invalid_mini_history");
  const end = Math.floor(now / minute) * minute - 1;
  const previous = query.get("catchUpFrom");
  if (previous !== null) {
    const from = Number(previous);
    if (!Number.isSafeInteger(from) || from <= 0 || from % minute || from > end ||
      end - from > 30 * minute) throw Error("invalid_mini_history");
  return { frame, start: candleBucket(from / 1_000, frame) * 1_000, end, initial: false, limit };
  }
  return { frame, start: recentStart(end, frame, limit), end, initial: true, limit };
}

export function miniChartHistory(bars: readonly Candle[], window: MiniChartWindow, basisDate: string,
  complete: boolean, corrections?: AppliedTradeCorrections): MiniChartHistory {
  const base = bars.filter(bar => bar.time * 1_000 >= window.start && bar.time * 1_000 <= window.end)
    .sort((left, right) => left.time - right.time);
  // Retain two wall-clock buckets worth of base candles so any update in a forming
  // bucket can be applied without fabricating its previous high, low or volume.
  const current = Math.floor((window.end + 1) / 1_000);
  const tailStart = candleBucket(candleBucket(current, window.frame) - 60, window.frame);
  const tail = base.filter(bar => bar.time >= tailStart);
  const aggregated = aggregateCandles(base, window.frame);
  return {
    bars: aggregated.slice(-window.limit),
    tail, tailStart, start: window.start, through: window.end, basisDate, complete,
    ...(corrections ? { corrections } : {}),
  };
}
