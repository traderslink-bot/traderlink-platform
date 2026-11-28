import type { ScannerSecurityType } from "../security-types";
import { validDate } from "../universe-validation";

const root = "https://www.nasdaqtrader.com/dynamic/SymDir/";
const types: ReadonlyArray<readonly [RegExp, ScannerSecurityType]> = [
  [/^(?:common stock|common shares?)\b/iu, "COMMON"],
  [/^ordinary shares?\b/iu, "ORDINARY"],
  [/^(?:american deposit[ao]ry (?:shares?|receipts?)|ADSs?|ADRs?)\b/iu, "DEPOSITARY"],
  [/^preferred (?:stock|shares?)\b/iu, "PREFERRED"],
  [/^warrants?\b/iu, "WARRANT"],
  [/^rights?\b/iu, "RIGHT"],
  [/^units?\b/iu, "UNIT"],
];
const equityTypeSuffix = /\b(common stock|common shares?|ordinary shares?|american deposit[ao]ry (?:shares?|receipts?))(?: of beneficial interest)?\s*$/iu;
const underlyingSecurity = /\b(?:warrants?|rights?|units?|options?|notes?)\b.*\b(?:purchase|buy|acquire|subscribe|exercisable|representing|consisting|convertible)\b/iu;

function listingType(name: string, etf: string): ScannerSecurityType | undefined {
  if (etf === "Y") return "ETF";
  if (etf !== "N") return;
  const separator = name.lastIndexOf(" - ");
  if (/\bdepositary receipts evidencing units of limited partnership$/iu.test(name)) return "DEPOSITARY_UNIT";
  if (separator < 0 && underlyingSecurity.test(name)) {
    if (/\b(?:common units?|beneficial unit certificates) representing\b/iu.test(name)) return "UNIT";
    return;
  }
  const description = separator >= 0
    ? name.slice(separator + 3).trim().replace(/^(?:(?:class|series) [A-Z\d-]+ )?(?:non-voting )?/iu, "")
    : equityTypeSuffix.exec(name)?.[1];
  const original = description && types.find(([pattern]) => pattern.test(description))?.[1];
  if (original) return original;
  const label = (separator >= 0 ? name.slice(separator + 3) : name).trim();
  if (/^closed[- ]end fund$/iu.test(label)) return "CLOSED_END_FUND";
  if (/\bnotes?(?: due\b|$)/iu.test(label) || /\bsubordinated notes\b/iu.test(label)) return "NOTE";
  if (/\bpreferred\b/iu.test(label) && !/\b(?:units?|warrants?|rights?)\b/iu.test(label)) return "PREFERRED";
  if (/\bwarrants?$/iu.test(label)) return "WARRANT";
  if (/\b(?:common units?|units? of beneficial interest|beneficial unit certificates)\b|\bunits?$/iu.test(label)) return "UNIT";
  if (/\bamerican deposit[ao]ry shares?\b|\b(?:ADS|ADR)(?: \(Brazil\))?$/iu.test(label)) return "DEPOSITARY";
  const equity = label.replace(/\s*(?:\([^()]*\)|, no par value)$/iu, "").trim();
  if (/\b(?:common shares of beneficial (?:interest|ownership)|common stock)$/iu.test(equity)) return "COMMON";
  if (/\bshares of beneficial interest$|\bcmn shs of bi$/iu.test(equity)) return "BENEFICIAL_INTEREST";
  if (/\bsubordinate voting shares$/iu.test(equity) && !/\bcommon subordinate/iu.test(equity)) return "SUBORDINATE_VOTING";
  if (/\b(?:ordinary|ord) shares?$/iu.test(equity)) return "ORDINARY";
  if (/\bcommon (?:stock(?: stock)?|shares?|subordinate voting shares?)$|^class [A-Z] common$/iu.test(equity)) return "COMMON";
  return undefined;
}

export function parseNasdaqSecurityTypes(body: string, file: "nasdaqlisted" | "otherlisted", date: string) {
  if (Buffer.byteLength(body) > 2_000_000) throw Error("listing_directory_size");
  const lines = body.trim().split(/\r?\n/u);
  const nasdaq = file === "nasdaqlisted";
  const header = nasdaq ? "Symbol|Security Name|Market Category|Test Issue|Financial Status|Round Lot Size|ETF|NextShares"
    : "ACT Symbol|Security Name|Exchange|CQS Symbol|ETF|Round Lot Size|Test Issue|NASDAQ Symbol";
  const footer = /^File Creation Time: (\d{2})(\d{2})(\d{4})\d{2}:\d{2}\|/u.exec(lines.at(-1) ?? "");
  if (lines[0] !== header || !footer || lines.length > 20_000) throw Error("listing_directory_format");
  const created = `${footer[3]}-${footer[1]}-${footer[2]}`;
  const daysOld = (Date.parse(date) - Date.parse(created)) / 86_400_000;
  if (!validDate(created) || !validDate(date) || daysOld < 0 || daysOld > 7) throw Error("listing_directory_stale");
  const entries = new Map<string, ScannerSecurityType | undefined>();
  for (const line of lines.slice(1, -1)) {
    const fields = line.split("|");
    if (fields.length !== 8) throw Error("listing_directory_format");
    if (fields[nasdaq ? 3 : 6] !== "N") continue;
    const exchange = nasdaq ? "NASDAQ" : fields[2] === "A" ? "AMEX" : fields[2] === "N" ? "NYSE" : undefined;
    if (!exchange) continue;
    const type = listingType(fields[1], fields[nasdaq ? 6 : 4]);
    for (const symbol of nasdaq ? [fields[0]] : [fields[3], fields[7]]) {
      if (!/^[A-Z][A-Z0-9.-]{0,15}$/u.test(symbol)) continue;
      const key = exchange + "/" + symbol;
      entries.set(key, entries.has(key) && entries.get(key) !== type ? undefined : type);
    }
  }
  return entries;
}

export async function readNasdaqSecurityTypes(date: string, request: typeof fetch) {
  const names = ["nasdaqlisted", "otherlisted"] as const;
  const sources = await Promise.allSettled(names.map(async file => {
    const response = await request(root + file + ".txt", {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw Error("listing_directory_unavailable");
    return parseNasdaqSecurityTypes(await response.text(), file, date);
  }));
  return new Map(sources.flatMap(source => source.status === "fulfilled" ? [...source.value] : []));
}
