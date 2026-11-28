import type { LiveScannerRow } from "@/src/modules/scanner/live/contracts";
import { scannerPercent } from "./scanner-number-format";
import { scannerPrice } from "./scanner-price";

const price = (value:number|null) => value === null ? "—" : scannerPrice(value);
const shares = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function presetChartMetrics(screen: string,
  row: { dayHigh: number | null; dayLow: number | null; offHighPercent: number | null;
    activity: LiveScannerRow["activity"]; postMarketGain?: number | null } | null,
): readonly (readonly [string, string])[] {
  if (!row) return [];
  if (screen === "gainers") {
    return [["HOD price", price(row.dayHigh)], ["Below HOD", scannerPercent(row.offHighPercent)], ["Session low", price(row.dayLow)]];
  }
  if (screen !== "momentum") return [];
  const { activity } = row;
  return [
    ["1min %", scannerPercent(activity.oneMinuteGain)], ["5min %", scannerPercent(activity.fiveMinuteGain)],
    ["1min Vol", activity.oneMinuteVolume == null ? "—" : shares.format(activity.oneMinuteVolume)],
    ["5min Vol", activity.fiveMinuteVolume == null ? "—" : shares.format(activity.fiveMinuteVolume)],
    ...(row.postMarketGain == null ? [] : [["Post %", scannerPercent(row.postMarketGain)] as const]),
    ...(activity.episodeSeconds == null ? [] : [["Episode time", shares.format(activity.episodeSeconds) + "s"] as const]),
    ...(activity.episodeShares == null ? [] : [["Episode volume", shares.format(activity.episodeShares)] as const]),
    ...(activity.episodeDollarVolume == null ? [] : [["Episode $ volume", "$" + shares.format(activity.episodeDollarVolume)] as const]),
  ];
}
