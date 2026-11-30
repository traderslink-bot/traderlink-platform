import { isCandleStudy, crossReferences } from "./audited-filters";
import { scanPatterns } from "./candle-patterns";
import { isEventScanMetric, isScanSelectionMetric, scanRules, SCAN_METRICS, type ScanDefinition, type ScanMetric, type ScanResultColumn, type ScanResultRow, type ScanRule } from "./definition";
import { customIndicatorKey, customIndicatorTitle, indicatorComparisons, isIndicatorCross } from "./custom-indicator";
import { scanSignalLabels } from "./signal-filters";
import { SCANNER_SESSION_VOLUME_COLUMNS, SCANNER_VOLUME_LABELS } from "../live/volume";

export const SCAN_BASE_RESULT_COLUMNS = ["price", "dayChange", "dayVolume", "dollarVolume", "float", "marketCap"] as const;
const baseMetrics = new Set<ScanMetric>([...SCAN_BASE_RESULT_COLUMNS, ...SCANNER_SESSION_VOLUME_COLUMNS]);

export function scanResultColumnLabel(metric: typeof SCAN_BASE_RESULT_COLUMNS[number] | typeof SCANNER_SESSION_VOLUME_COLUMNS[number]) {
  if (metric === "dollarVolume") return "$Vol";
  return metric in SCANNER_VOLUME_LABELS
    ? SCANNER_VOLUME_LABELS[metric as keyof typeof SCANNER_VOLUME_LABELS]
    : SCAN_METRICS[metric].label;
}

const contextColumns = {
  listingExchange: "exchange",
  listingCountry: "country",
  listingSector: "sector",
  listingIndustry: "industry",
  listingSecurityType: "securityType",
  tradingSession: "session",
  haltCode: "haltCode",
} as const;
type ContextMetric = keyof typeof contextColumns;
export type MainScanResultColumn = ScanResultColumn & {
  context?: ContextMetric;
  indexes?: number[];
  categorical?: boolean;
  absence?: boolean;
  sort?: boolean;
};

function scanWindowLabel(minutes: number) {
  if (minutes < 60 || minutes % 60 !== 0) return `${Number(minutes.toFixed(2))}m`;
  return `${minutes / 60}h`;
}

export function selectedScanResultColumns(definition: ScanDefinition, standalone = false) {
  const fields = new Map<string, MainScanResultColumn>();
  const select = (rule: Pick<ScanRule, "metric"> & Partial<Omit<ScanRule, "metric">>, index?: number) => {
    const { metric, minutes, frame, studyFrame, period, fastPeriod, signalPeriod, pattern,
      reference, signal, maximum, absence, indicator, comparison, direction, selection } = rule;
    const context = Object.hasOwn(contextColumns, metric) ? metric as ContextMetric : undefined;
    const categorical = isScanSelectionMetric(metric);
    if (baseMetrics.has(metric) || metric === "tickerList" || (categorical && !standalone)) return;
    const cross = Boolean(comparison && isIndicatorCross(comparison));
    const event = isEventScanMetric(metric);
    const key = JSON.stringify([
      metric, minutes, frame, signal, event || cross ? maximum : null, absence,
      indicator ? customIndicatorKey(indicator) : null, comparison,
      metric === "confirmed4hBreak" ? direction : null,
      ...(standalone ? [
        studyFrame, period, fastPeriod, signalPeriod, pattern, reference,
        metric === "crossReference" ? direction : null,
        categorical && !context ? [...(selection ?? [])].sort() : null,
      ] : []),
    ]);
    const existing = fields.get(key);
    if (existing) {
      if (standalone) {
        if (index === undefined) existing.sort = true;
        else existing.indexes!.push(index);
      }
      return;
    }
    const prefix = frame ? frame + " " : minutes ? minutes + "m " : "";
    let label = prefix + SCAN_METRICS[metric].label;
    if (standalone && studyFrame && period !== undefined && isCandleStudy(metric)) {
      const studyLabel = pattern ? scanPatterns[pattern] : SCAN_METRICS[metric].label;
      const periods = metric === "macdHistogram" ? [fastPeriod, period, signalPeriod].join(", ") : period;
      label = `${studyFrame} ${studyLabel} (${periods})`;
    }
    if (indicator && comparison) label = `${prefix}${customIndicatorTitle(indicator)} · ${indicatorComparisons[comparison]}`;
    if (signal) label = prefix + scanSignalLabels[signal];
    if (absence) label = "No visible press release";
    if (metric === "confirmed4hBreak") label = "4H level break · " + direction;
    if (standalone && reference) label = `${crossReferences[reference]} cross ${direction}`;
    if (standalone && maximum != null && (event || cross) && !reference &&
        metric !== "breakPremarketHigh" && metric !== "breakOpeningHigh") {
      const hours = metric === "pressRelease" || metric === "confirmed4hBreak";
      label += " · " + scanWindowLabel(hours ? maximum * 60 : maximum);
    }
    if (!standalone && cross) label += ` · ${maximum}m`;
    if (standalone && categorical && !context && selection?.length) label += " · " + selection.join(", ");
    fields.set(key, {
      metric, index, label, cross,
      ...(standalone ? { indexes: index === undefined ? [] : [index], context, categorical, absence, sort: index === undefined } : {}),
    });
  };
  scanRules(definition).forEach(select);
  const { direction: _order, ...sort } = definition.sort;
  void _order;
  select(sort);
  return [...fields.entries()];
}

export function mainScanColumnReading(row: ScanResultRow, field: MainScanResultColumn) {
  const indexes = field.indexes ?? [];
  const matched = indexes.find(index => row.matchedRuleIndexes?.includes(index) ?? (row.matches[index] != null));
  const secondary = indexes.map(index => row.alternativeReadings?.[index])
    .find(reading => reading?.[0] === "passed" || reading?.[0] === "failed");
  if (field.context) {
    return { value: row[contextColumns[field.context]] ?? null, status: undefined };
  }
  if (matched !== undefined) return { value: row.matches[matched] ?? null, status: "passed" };
  if (secondary && secondary[0] !== "unavailable") return { value: secondary[1], status: secondary[0] };
  if (field.sort) return { value: row.sortValue, status: undefined };
  return { value: null, status: "unavailable" };
}
