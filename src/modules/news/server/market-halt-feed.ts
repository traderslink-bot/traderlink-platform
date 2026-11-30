import "server-only";

import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

const lastSlowFeedTimingAt: Record<MarketHaltSource, number> = { nasdaq: Number.NEGATIVE_INFINITY, nyse: Number.NEGATIVE_INFINITY };

function feedTiming(source: MarketHaltSource) {
  const started = performance.now();
  let bodyBytes = 0;
  let decodeMs = 0;
  let bodyReadMs = 0;
  let byteCountMs = 0;
  let parseMs = 0;
  let status = 0;
  return {
    status(value: number) { status = value; },
    text(body: string, elapsed: number) {
      bodyReadMs = elapsed;
      const before = performance.now();
      bodyBytes = Buffer.byteLength(body, "utf8");
      byteCountMs += performance.now() - before;
    },
    decode(chunks: readonly Buffer[]) {
      const before = performance.now();
      try {
        const buffer = Buffer.concat(chunks);
        bodyBytes = buffer.length;
        return buffer.toString("utf8");
      } finally { decodeMs += performance.now() - before; }
    },
    parse(parser: (body: string) => readonly MarketHalt[], body: string) {
      const before = performance.now();
      try { return parser(body); }
      finally { parseMs += performance.now() - before; }
    },
    finish() {
      try {
        const now = performance.now();
        const elapsed = now - started;
        if (elapsed < 1_000 || now - lastSlowFeedTimingAt[source] < 60_000) return;
        lastSlowFeedTimingAt[source] = now;
        console.info("market_halt_feed_timing", {
          source, http_status: status, total_ms: Math.round(elapsed), body_bytes: bodyBytes,
          body_read_ms: Math.round(bodyReadMs), byte_count_ms: Math.round(byteCountMs), buffer_decode_ms: Math.round(decodeMs), parse_ms: Math.round(parseMs),
        });
      } catch { /* Diagnostics must not change source availability or feed data. */ }
    },
  };
}

export const NASDAQ_TRADE_HALTS_RSS_URL = "https://nasdaqtrader.com/rss.aspx?feed=tradehalts";
export const NYSE_TRADE_HALTS_CSV_URL = "https://www.nyse.com/api/trade-halts/current/download?format=csv";
export type MarketHaltSource = "nasdaq" | "nyse";
export type MarketHaltSourceFailureCode = "connection" | "dns" | "timeout" | "tls";
export type MarketHalt = Readonly<{ haltDateEt: string; haltTimeEt: string; issueName: string; market: string; reasonCode: string; reasonDescription: string; resumptionQuoteTimeEt: string | null; resumptionTradeTimeEt: string | null; source: MarketHaltSource; ticker: string; detectedBy?: "alpaca" | "official" }>;
export function isSupportedMarketHaltMarket(market: string): boolean { return !/^(?:BATS|CBOE(?:\s+BZX)?)$/iu.test(market.trim()); }
export type MarketHaltSourceStatus = Readonly<{
  available: boolean;
  failureCode?: MarketHaltSourceFailureCode;
  httpStatus: number | null;
  source: MarketHaltSource | "alpaca";
}>;
export type OfficialMarketHalts = Readonly<{
  halts: readonly MarketHalt[];
  sources: readonly MarketHaltSourceStatus[];
}>;

const nasdaqReasons: Readonly<Record<string, string>> = Object.freeze({ T1: "News pending", T2: "News released", T5: "Single-stock trading pause", T6: "Extraordinary market activity", T12: "Nasdaq requested additional information", LUDP: "Volatility trading pause", LUDS: "Volatility trading pause — straddle condition", M: "Volatility trading pause" });
const includeNasdaq0750T1Halts = process.env.TRADERLINK_INCLUDE_NASDAQ_0750_T1_HALTS === "true";
const nyseReasonMap: readonly [RegExp, string, string][] = Object.freeze([
  [/news pending/i, "NYSE News Pending", "News pending"], [/news dissemination|news released/i, "NYSE News Dissemination", "News released"],
  [/single.stock trading pause/i, "NYSE Single Stock Pause", "Single-stock trading pause"], [/extraordinary market activity/i, "NYSE Extraordinary Market Activity", "Extraordinary market activity"],
  [/information requested/i, "NYSE Information Requested", "Information requested"], [/straddle/i, "NYSE Volatility Pause Straddle", "Volatility trading pause — straddle condition"], [/limit up.limit down|luld|volatility trading pause/i, "NYSE LULD", "Volatility trading pause"],
]);
export const OFFICIAL_MARKET_EVENTS_HALT_CODES: readonly string[] = Object.freeze([
  ...Object.keys(nasdaqReasons).filter(code => code !== "M"),
  ...nyseReasonMap.map(([, code]) => code),
]);
function clean(value: string): string { return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gu, "$1").replace(/&amp;/gu, "&").replace(/&lt;/gu, "<").replace(/&gt;/gu, ">").replace(/&quot;/gu, '"').replace(/&#39;/gu, "'").replace(/\s+/gu, " ").trim(); }
function xmlTag(item: string, name: string): string | null { const match = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "iu")); return match ? clean(match[1]) || null : null; }
function validTicker(value: string | null): value is string { return !!value && /^[A-Z0-9.-]{1,4}$/u.test(value); }
function isExchangeTradedProduct(issueName: string): boolean { return /\bETFs?\b|\bETNs?\b/iu.test(issueName); }
function errorCode(value: unknown): string | null { return value && typeof value === "object" && "code" in value && typeof value.code === "string" ? value.code : null; }
function networkFailureCode(error: unknown): MarketHaltSourceFailureCode {
  const code = errorCode(error) ?? (error instanceof Error ? errorCode(error.cause) : null) ?? "";
  if (/DNS|ENOTFOUND|EAI_AGAIN/iu.test(code)) return "dns";
  if (/TIMEOUT|ETIMEDOUT/iu.test(code)) return "timeout";
  if (/CERT|SIGNATURE|TLS/iu.test(code)) return "tls";
  return "connection";
}
function nasdaqHaltRelayConfiguration(): Readonly<{ secret: string; url: string }> | null {
  const url = process.env.NASDAQ_HALT_RELAY_URL?.trim();
  const secret = process.env.NASDAQ_HALT_RELAY_SECRET?.trim();
  return url && secret ? Object.freeze({ secret, url }) : null;
}
function canonicalEasternDate(value: string | null): string | null {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/u.exec(value);
  return us ? `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}` : null;
}
function validResumptionTime(haltDate: string, haltTime: string, resumptionDate: string | null, resumptionTime: string | null): string | null {
  if (!resumptionTime || !/^\d{1,2}:\d{2}:\d{2}(?:\.\d+)?$/u.test(resumptionTime)) return null;
  const time=resumptionTime.padStart(8,"0"),date=canonicalEasternDate(resumptionDate)??haltDate;
  return date>haltDate||date===haltDate&&time.slice(0,8)>=haltTime.padStart(8,"0").slice(0,8)?resumptionTime:null;
}
export function parseNasdaqTradeHalts(xml: string): readonly MarketHalt[] { return Object.freeze((xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/giu) ?? []).flatMap((item) => { const ticker = xmlTag(item, "ndaq:IssueSymbol"); const haltDateEt = canonicalEasternDate(xmlTag(item, "ndaq:HaltDate")); const haltTimeEt = xmlTag(item, "ndaq:HaltTime"); const reasonCode = xmlTag(item, "ndaq:ReasonCode"); const description = reasonCode ? nasdaqReasons[reasonCode] : null; const issueName=xmlTag(item, "ndaq:IssueName") ?? ticker ?? ""; const market=xmlTag(item, "ndaq:Market") ?? "NASDAQ"; if (!isSupportedMarketHaltMarket(market) || !validTicker(ticker) || !haltDateEt || !haltTimeEt || !reasonCode || !description || isExchangeTradedProduct(issueName) || (!includeNasdaq0750T1Halts && reasonCode === "T1" && /^07:50:00(?:\.\d+)?$/u.test(haltTimeEt))) return []; const resumptionDate=xmlTag(item,"ndaq:ResumptionDate"); return [Object.freeze({ haltDateEt, haltTimeEt, issueName, market, reasonCode, reasonDescription: description, resumptionQuoteTimeEt: validResumptionTime(haltDateEt,haltTimeEt,resumptionDate,xmlTag(item, "ndaq:ResumptionQuoteTime")), resumptionTradeTimeEt: validResumptionTime(haltDateEt,haltTimeEt,resumptionDate,xmlTag(item, "ndaq:ResumptionTradeTime")), source: "nasdaq" as const, ticker })]; })); }
function csvRows(value: string): readonly string[][] { const rows: string[][] = []; let row: string[] = []; let cell = ""; let quoted = false; for (let index = 0; index < value.length; index++) { const char = value[index]; if (char === '"') { if (quoted && value[index + 1] === '"') { cell += char; index++; } else quoted = !quoted; } else if (char === "," && !quoted) { row.push(clean(cell)); cell = ""; } else if ((char === "\n" || char === "\r") && !quoted) { if (char === "\r" && value[index + 1] === "\n") index++; row.push(clean(cell)); if (row.some(Boolean)) rows.push(row); row = []; cell = ""; } else cell += char; } row.push(clean(cell)); if (row.some(Boolean)) rows.push(row); return Object.freeze(rows); }
function splitEasternDateTime(value: string): Readonly<{ date: string; time: string }> | null { const match = value.match(/(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}(?::\d{2})?)/u); if (!match) return null; const date = canonicalEasternDate(match[1]); return date ? Object.freeze({ date, time: match[2].padStart(8, "0") }) : null; }
export function parseNyseTradeHalts(csv: string): readonly MarketHalt[] { const rows = csvRows(csv); const headers = rows[0]?.map((header) => header.toLowerCase().replace(/[^a-z]/gu, "")) ?? []; const field = (row: readonly string[], ...names: string[]) => { const index = headers.findIndex((header) => names.includes(header)); return index >= 0 ? row[index] ?? "" : ""; }; return Object.freeze(rows.slice(1).flatMap((row) => { const reason = field(row, "reason", "haltreason"); const mapped = nyseReasonMap.find(([pattern]) => pattern.test(reason)); const ticker = field(row, "symbol", "issuesymbol").toUpperCase(); const issueName=field(row, "company", "issuename", "name") || ticker; const market = field(row, "market", "exchange") || "NYSE"; const combined = splitEasternDateTime(field(row, "halt", "haltdatetime", "haltdateandtime")); const haltDateEt = canonicalEasternDate(field(row, "haltdate", "date")) ?? combined?.date ?? ""; const haltTimeEt = field(row, "halttime", "time") || combined?.time || ""; if (!/^NYSE(?:\s|$)/iu.test(market) || !mapped || !validTicker(ticker) || !haltDateEt || !haltTimeEt || isExchangeTradedProduct(issueName)) return []; return [Object.freeze({ haltDateEt, haltTimeEt, issueName, market, reasonCode: mapped[1], reasonDescription: mapped[2], resumptionQuoteTimeEt: field(row, "quotetime", "resumptionquotetime") || null, resumptionTradeTimeEt: field(row, "resumetime", "resumptiontradetime", "nyseresumetime") || null, source: "nyse" as const, ticker })]; })); }
async function fetchMarketHaltSource(input: Readonly<{
  parse: (body: string) => readonly MarketHalt[];
  source: MarketHaltSource;
  url: string;
}>): Promise<Readonly<{ halts: readonly MarketHalt[]; status: MarketHaltSourceStatus }>> {
  const timing = feedTiming(input.source);
  try {
    const response = await fetch(input.url, {
      cache: "no-store",
      headers: {
        Accept: "text/csv, application/octet-stream;q=0.9, */*;q=0.8",
        "User-Agent": "Mozilla/5.0 (compatible; TradersLinkPlatform/1.0; +https://traderslink.pro)",
      },
      signal: AbortSignal.timeout(15_000),
    });
    timing.status(response.status);
    if (!response.ok) {
      return Object.freeze({
        halts: Object.freeze([]),
        status: Object.freeze({ available: false, httpStatus: response.status, source: input.source }),
      });
    }
    const bodyStarted = performance.now();
    const body = await response.text();
    timing.text(body, performance.now() - bodyStarted);
    return Object.freeze({
      halts: timing.parse(input.parse, body),
      status: Object.freeze({ available: true, httpStatus: response.status, source: input.source }),
    });
  } catch (error) {
    return Object.freeze({
      halts: Object.freeze([]),
      status: Object.freeze({ available: false, failureCode: networkFailureCode(error), httpStatus: null, source: input.source }),
    });
  } finally {
    timing.finish();
  }
}

async function fetchNasdaqTradeHalts(): Promise<Readonly<{ halts: readonly MarketHalt[]; status: MarketHaltSourceStatus }>> {
  const relay = nasdaqHaltRelayConfiguration();
  if (relay) return fetchNasdaqTradeHaltsThroughRelay(relay);
  const timing = feedTiming("nasdaq");
  try {
    const response = await new Promise<Readonly<{ body: string; statusCode: number }>>((resolve, reject) => {
      const request = httpsRequest(NASDAQ_TRADE_HALTS_RSS_URL, {
        family: 4,
        headers: {
          Accept: "application/rss+xml, application/xml, text/xml",
          "User-Agent": "TradersLinkPlatform/1.0",
        },
        method: "GET",
        timeout: 15_000,
      }, (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
        incoming.once("error", reject);
        incoming.once("end", () => resolve(Object.freeze({
          body: timing.decode(chunks),
          statusCode: incoming.statusCode ?? 0,
        })));
      });
      request.once("error", reject);
      request.once("timeout", () => request.destroy(new Error("Nasdaq Trade Halt RSS request timed out.")));
      request.end();
    });
    timing.status(response.statusCode);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      return Object.freeze({
        halts: Object.freeze([]),
        status: Object.freeze({ available: false, httpStatus: response.statusCode || null, source: "nasdaq" }),
      });
    }
    return Object.freeze({
      halts: timing.parse(parseNasdaqTradeHalts, response.body),
      status: Object.freeze({ available: true, httpStatus: response.statusCode, source: "nasdaq" }),
    });
  } catch (error) {
    return Object.freeze({
      halts: Object.freeze([]),
      status: Object.freeze({ available: false, failureCode: networkFailureCode(error), httpStatus: null, source: "nasdaq" }),
    });
  } finally {
    timing.finish();
  }
}

async function fetchNasdaqTradeHaltsThroughRelay(input: Readonly<{ secret: string; url: string }>): Promise<Readonly<{ halts: readonly MarketHalt[]; status: MarketHaltSourceStatus }>> {
  const timing = feedTiming("nasdaq");
  try {
    const response = await new Promise<Readonly<{ body: string; statusCode: number }>>((resolve, reject) => {
      const request = httpRequest(input.url, {
        agent: false,
        headers: {
          Accept: "application/rss+xml, application/xml, text/xml",
          Authorization: `Bearer ${input.secret}`,
          Connection: "close",
          "User-Agent": "TradersLinkPlatform/1.0",
        },
        method: "GET",
        timeout: 30_000,
      }, (incoming) => {
        const chunks: Buffer[] = [];
        incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
        incoming.once("error", reject);
        incoming.once("end", () => resolve(Object.freeze({
          body: timing.decode(chunks),
          statusCode: incoming.statusCode ?? 0,
        })));
      });
      request.once("error", reject);
      request.once("timeout", () => request.destroy(new Error("Nasdaq halt relay request timed out.")));
      request.end();
    });
    timing.status(response.statusCode);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      return Object.freeze({
        halts: Object.freeze([]),
        status: Object.freeze({ available: false, httpStatus: response.statusCode || null, source: "nasdaq" }),
      });
    }
    return Object.freeze({
      halts: timing.parse(parseNasdaqTradeHalts, response.body),
      status: Object.freeze({ available: true, httpStatus: response.statusCode, source: "nasdaq" }),
    });
  } catch (error) {
    return Object.freeze({
      halts: Object.freeze([]),
      status: Object.freeze({ available: false, failureCode: networkFailureCode(error), httpStatus: null, source: "nasdaq" }),
    });
  } finally {
    timing.finish();
  }
}

export async function fetchOfficialMarketHalts(): Promise<OfficialMarketHalts> {
  const [nasdaq, nyse] = await Promise.all([
    fetchNasdaqTradeHalts(),
    fetchMarketHaltSource({
      parse: parseNyseTradeHalts,
      source: "nyse",
      url: NYSE_TRADE_HALTS_CSV_URL,
    }),
  ]);
  return Object.freeze({
    halts: Object.freeze([...nasdaq.halts, ...nyse.halts]),
    sources: Object.freeze([nasdaq.status, nyse.status]),
  });
}
