const nasdaqPage = "https://www.nasdaq.com/market-activity/stocks/non-compliant-company-list";
const nysePage = "https://www.nyse.com/regulation/noncompliant-issuers";
const nasdaqEndpoint = "https://api.nasdaq.com/api/quote/list-type-extended/listing?queryString=deficient";
const nyseEndpoint = "https://www.nyse.com/api/regulatory/noncompliant-issuers";
export const marketHeaders = { Accept: "application/json", "User-Agent": "Mozilla/5.0" };
export const nasdaqHeaders = { ...marketHeaders, Origin: "https://www.nasdaq.com", Referer: "https://www.nasdaq.com/" };
const symbolPattern = /^[A-Z][A-Z0-9.-]{0,15}$/;
const nysePageSize = 100;

export function calendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : null;
}

export function nasdaqDate(value) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value ?? "");
  return match ? calendarDate(`${match[3]}-${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}`) : null;
}

function symbols(value) {
  if (!Array.isArray(value) || !value.length ||
      value.some(symbol => typeof symbol !== "string" || !symbolPattern.test(symbol.trim().toUpperCase()))) {
    throw Error("Invalid exchange symbol list");
  }
  return [...new Set(value.map(symbol => symbol.trim().toUpperCase()))];
}

function reason(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 1500) throw Error("Invalid exchange deficiency");
  return value.trim();
}

export function parseNasdaqDeficiencies(payload) {
  const table = payload?.data?.noncomplaintCompanyList;
  if (payload?.status?.rCode !== 200 || payload.status.bCodeMessage || !Array.isArray(table?.rows) ||
      table.headers?.AffectedIssues !== "Symbol" || table.headers.Deficiency !== "Deficiency") {
    throw Error("Nasdaq deficiency list unavailable");
  }
  return table.rows.flatMap(issuer => {
    if (!Array.isArray(issuer?.companies) || !issuer.companies.length) throw Error("Invalid Nasdaq issuer row");
    return issuer.companies.flatMap(row => {
      const deficiency = {
        exchange: "Nasdaq", reason: reason(row?.Deficiency), notificationDate: nasdaqDate(row.NotificationDate),
        href: nasdaqPage,
      };
      return symbols(row.AffectedIssues).map(symbol => ({ symbol, ...deficiency }));
    });
  });
}

function parseNysePage(payload) {
  if (payload?.error || !Number.isSafeInteger(payload?.totalCount) || payload.totalCount < 0 ||
      payload.totalCount > 1000 || !Array.isArray(payload.results)) throw Error("NYSE deficiency list unavailable");
  return payload;
}

export async function readNyseDeficiencies(fetchText) {
  async function readPage(index) {
    const url = new URL(nyseEndpoint);
    url.search = new URLSearchParams({ max: String(nysePageSize), offset: String(index * nysePageSize), pageNumber: String(index + 1) });
    return parseNysePage(JSON.parse(await fetchText(url.href, marketHeaders)));
  }

  const first = await readPage(0);
  if (first.results.length !== Math.min(first.totalCount, nysePageSize)) throw Error("Incomplete NYSE deficiency list");
  const remaining = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(first.totalCount / nysePageSize) - 1) },
    (_, i) => readPage(i + 1)));
  const issuers = [...first.results, ...remaining.flatMap(page => page.results)];
  if (remaining.some((page, i) => page.totalCount !== first.totalCount ||
      page.results.length !== Math.min(nysePageSize, first.totalCount - (i + 1) * nysePageSize)) ||
      new Set(issuers.map(row => JSON.stringify([row?.issuerName, row?.market, row?.affectedSymbols]))).size !== first.totalCount) throw Error("Incomplete NYSE deficiency list");

  return issuers.flatMap(issuer => {
    if (typeof issuer?.issuerName !== "string" || !issuer.issuerName.trim() || !/^NYSE(?: (?:American|Arca|Bonds|Texas|National))?$/.test(issuer.market) ||
        !Array.isArray(issuer.symbolUrlList) || !Array.isArray(issuer.savedIndicators) || !issuer.savedIndicators.length) {
      throw Error("Invalid NYSE issuer row");
    }
    const listed = symbols(issuer.symbolUrlList.map(entry => entry?.symbol));
    return issuer.savedIndicators.flatMap(indicator => {
      const deficiency = {
        exchange: issuer.market, reason: reason(indicator?.deficiencyText),
        notificationDate: calendarDate(indicator.formattedNotificationDate), href: nysePage,
      };
      return listed.map(symbol => ({ symbol, ...deficiency }));
    });
  });
}

export async function readNasdaqDeficiencies(fetchText) {
  return parseNasdaqDeficiencies(JSON.parse(await fetchText(nasdaqEndpoint, nasdaqHeaders)));
}
