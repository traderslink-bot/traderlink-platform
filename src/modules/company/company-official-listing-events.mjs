import { calendarDate, marketHeaders, nasdaqDate, nasdaqHeaders } from "./company-exchange-deficiencies.mjs";

const nasdaqPage = "https://www.nasdaq.com/market-activity/stocks/issuers-pending-suspension-delisting";
const nyseDelistingsPage = "https://www.nyse.com/regulation/delistings";
const nyseActionsPage = "https://www.nyse.com/trade/corporate-actions";
const secFeed = "https://www.sec.gov/enforcement-litigation/trading-suspensions/rss";
const symbolPattern = /^[A-Z][A-Z0-9.-]{0,14}$/;
const easternDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const pageSize = 100;
const form25PendingDays = 10;

async function json(fetchText, url, headers = marketHeaders) {
  return JSON.parse(await fetchText(String(url), headers));
}

export async function readNasdaqPendingListings(fetchText, today) {
  const payload = await json(fetchText, "https://api.nasdaq.com/api/quote/list-type-extended/listing?queryString=suspended", nasdaqHeaders);
  const table = payload?.data?.suspendedCompanyList;
  if (payload?.status?.rCode !== 200 || payload.status.bCodeMessage || !Array.isArray(table?.rows) ||
      table.headers?.Status !== "Status" || table.headers.ExchangeSymbolId !== "Symbol") {
    throw Error("Nasdaq pending listing feed unavailable");
  }
  return table.rows.flatMap(row => {
    const symbol = String(row?.ExchangeSymbolId ?? "").trim();
    if (!symbolPattern.test(symbol)) return [];
    const date = nasdaqDate(row.EffectiveDate);
    const filed = nasdaqDate(row.ApplicationDate);
    const reason = row.Reason?.trim() || null;
    const details = {
      symbol, source: "Nasdaq", href: nasdaqPage, label: "Nasdaq pending list",
      reason, sourceStatus: row.Status, published: null, ratio: null,
      referenceDate: filed ? { kind: "form-25", date: filed } : undefined,
    };
    if (row.Status === "Suspended") {
      return [{ ...details, kind: "suspension", status: date && date > today ? "scheduled" : "effective", date }];
    }
    // The table retains old trading rows. A recent filing can qualify a
    // current pending notice even if Nasdaq leaves its reason and date blank.
    const recentFiling = filed && filed <= today &&
      Date.parse(today) - Date.parse(filed) <= form25PendingDays * 86_400_000;
    if (row.Status === "Trading" && (reason || recentFiling || (date && date >= today))) {
      return [{ ...details, kind: "delisting", status: "pending", date: date && date >= today ? date : null }];
    }
    return [];
  });
}

async function readNysePages(load, countKey, identify) {
  async function checked(index) {
    const page = await load(index);
    if (!Number.isInteger(page?.[countKey]) || page[countKey] < 0 || page[countKey] > 1000 ||
        !Array.isArray(page.results)) throw Error("NYSE listing feed unavailable");
    return page;
  }

  const first = await checked(0);
  const count = first[countKey];
  const remaining = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(count / pageSize) - 1) },
    (_, i) => checked(i + 1)));
  const pages = [first, ...remaining];
  const rows = pages.flatMap(page => page.results);
  if (pages.some((page, index) => page[countKey] !== count ||
      page.results.length !== Math.min(pageSize, count - index * pageSize)) ||
      new Set(rows.map(identify)).size !== count) throw Error("Incomplete NYSE listing feed");
  return rows;
}

export async function readNysePendingDelistings(fetchText) {
  const rows = await readNysePages(index => {
    const url = new URL("https://www.nyse.com/api/regulatory/delisting");
    url.search = new URLSearchParams({ market: "", initiation: "", max: String(pageSize),
      offset: String(index * pageSize), pageNumber: String(index + 1) });
    return json(fetchText, url);
  }, "totalCount", row => JSON.stringify([row.issuerName, row.market, row.delistedSymbols, row.delistingDate]));

  return rows.flatMap(row => {
    const date = calendarDate(row.delistingDate);
    const voluntary = row.initiationType === "Voluntary";
    const initiation = voluntary ? "Issuer-initiated" : row.initiationType === "For Cause" ? "Exchange-initiated" : row.initiationType;
    if (!Array.isArray(row.symbolUrlList) || typeof initiation !== "string" || !initiation) throw Error("Invalid NYSE delisting row");
    return row.symbolUrlList.map(entry => entry.symbol?.trim()).filter(symbol => symbolPattern.test(symbol ?? "")).map(symbol => ({
      symbol, kind: "delisting", status: "pending", date: null, published: null, ratio: null,
      reason: initiation, referenceDate: date ? { kind: voluntary ? "notification" :
        row.initiationType === "For Cause" ? "form-25" : "notice-or-filing", date } : undefined,
      source: "NYSE", href: nyseDelistingsPage, label: `${row.market || "NYSE"} pending list`,
    }));
  });
}

export async function readNyseCorporateActions(fetchText, from, through, today) {
  const rows = await readNysePages(index => {
    const url = new URL("https://www.nyse.com/api/nyseservice/v1/corpax/");
    url.search = new URLSearchParams({ action_date__gte: from, action_date__lte: through,
      page: String(index + 1), page_size: String(pageSize) });
    return json(fetchText, url);
  }, "count", row => row.market_event);

  return rows.flatMap(row => {
    const symbol = row.issue_symbol?.trim();
    if (!symbolPattern.test(symbol ?? "")) return [];
    const action = row.action_type;
    const sourceStatus = row.action_status;
    if (typeof action !== "string" || typeof sourceStatus !== "string" || !action || !sourceStatus)
      throw Error("Invalid NYSE corporate action");
    const date = calendarDate(row.action_date);
    const kind = /^reverse stock split$/i.test(action) ? "reverse-split" :
      /^suspend\b/i.test(action) ? "suspension" : "corporate-action";
    const status = /^cancel/i.test(sourceStatus) ? "canceled" :
      /^postpon/i.test(sourceStatus) ? "postponed" :
      /^pending/i.test(sourceStatus) ? (date && date >= today ? "scheduled" : "pending") :
      /^effective/i.test(sourceStatus) ? (date && date > today ? "scheduled" : "effective") : "reported";
    const suspensionReason = /^suspend\s*-\s*voluntary$/i.test(action) ? "Issuer-initiated" :
      /^suspend\s*-\s*for\s*-?\s*cause$/i.test(action) ? "Exchange-initiated" : null;
    return [{
      symbol, kind, status, date, ratio: null, source: "NYSE", href: nyseActionsPage, label: "NYSE corporate actions",
      action, sourceStatus, reason: suspensionReason, published: null,
    }];
  });
}

function issuerKey(value) {
  return value.toLowerCase()
    .replace(/&amp;|&/g, " and ")
    .replace(/[.,]/g, " ")
    .replace(/\blimited\b/g, "ltd")
    .replace(/\bincorporated\b/g, "inc")
    .replace(/\bcorporation\b/g, "corp")
    .trim().replace(/\s+/g, " ");
}

export async function readSecOrderedSuspensions(readFeed, readDirectory) {
  const [xml, directory] = await Promise.all([readFeed(secFeed), readDirectory()]);
  if (!/<rss\b/i.test(xml) || !/<\/rss>/i.test(xml) || !/<title>Trading Suspensions<\/title>/i.test(xml))
    throw Error("Invalid SEC suspension feed");
  const issuers = new Map();
  for (const row of Object.values(directory ?? {})) {
    if (typeof row?.title !== "string" || !symbolPattern.test(row.ticker ?? "") || !Number.isInteger(row.cik_str)) continue;
    const key = issuerKey(row.title);
    const previous = issuers.get(key);
    if (!issuers.has(key)) issuers.set(key, row);
    else if (!previous || previous.ticker !== row.ticker || previous.cik_str !== row.cik_str) issuers.set(key, null);
  }
  if (!issuers.size) throw Error("SEC issuer directory unavailable");

  return [...xml.matchAll(/<item>([^]*?)<\/item>/gi)].flatMap(([, entry]) => {
    const name = /<title>([^<]+)<\/title>/i.exec(entry)?.[1]?.trim();
    const href = /<link>([^<]+)<\/link>/i.exec(entry)?.[1]?.trim();
    const recorded = Date.parse(/<pubDate>([^<]+)<\/pubDate>/i.exec(entry)?.[1] ?? "");
    if (!name || !/^https:\/\/www\.sec\.gov\/(?:files\/litigation\/suspensions\/\d{4}\/|litigation\/suspensions\/)[\w.-]+\.(?:pdf|htm|html)$/i.test(href ?? "") ||
        !Number.isFinite(recorded)) return [];
    const ticker = issuers.get(issuerKey(name))?.ticker;
    if (!ticker) return [];
    return [{
      symbol: ticker, kind: "sec-suspension", status: "ordered", date: null, ratio: null,
      published: easternDate.format(recorded), source: "SEC", href, label: "SEC suspension order",
    }];
  });
}
