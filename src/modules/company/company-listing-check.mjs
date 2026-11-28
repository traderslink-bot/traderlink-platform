const source = "https://api.nasdaq.com/api/screener/stocks";
const exchanges = ["NASDAQ", "NYSE", "AMEX"];
const symbolPattern = /^[A-Z][A-Z0-9.-]{0,15}$/;
const eastern = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", dateStyle: "short" });
const text = (value, length) => typeof value === "string" && value.trim().length <= length ? value.trim() || null : null;
export const companyListingEvidenceMaxAge = 96 * 60 * 60 * 1000;

export function latestCompanyListingSession(tradingDates, now) {
  const today = eastern.format(now);
  return tradingDates.findLast(date => date <= today);
}

export function qualifyCompanyListingEvidence(value, latestSession, now) {
  const at = Date.parse(value?.observedAtUtc ?? "");
  if (!latestSession || value?.tradingDate !== latestSession || value?.source !== source || value?.currency !== "USD" ||
      !Number.isFinite(at) || at > now || now - at > companyListingEvidenceMaxAge ||
      eastern.format(at) !== latestSession || new Date(at).toISOString() !== value.observedAtUtc ||
      !Array.isArray(value.coverage) || value.coverage.length !== exchanges.length ||
      !exchanges.every(exchange => value.coverage.some(entry => entry?.exchange === exchange && entry.status === "complete")) ||
      !Array.isArray(value.listings) || !value.listings.length || value.listings.length > 12_000) return null;

  const listings = new Map();
  const duplicates = new Set();
  for (const row of value.listings) {
    if (typeof row?.symbol !== "string" || !symbolPattern.test(row.symbol) || !exchanges.includes(row.exchange) ||
        (row.marketCapUsd !== null && (!Number.isFinite(row.marketCapUsd) || row.marketCapUsd <= 0 ||
          row.marketCapUsd > 2_000_000_000))) return null;
    if (listings.has(row.symbol)) duplicates.add(row.symbol);
    listings.set(row.symbol, {
      symbol: row.symbol, exchange: row.exchange, name: text(row.name, 300),
      marketCapUsd: row.marketCapUsd, securityType: text(row.securityType, 32),
    });
  }
  for (const symbol of duplicates) listings.delete(symbol);
  return { tradingDate: latestSession, observedAtUtc: value.observedAtUtc, source, listings: [...listings.values()] };
}

function exchange(value) {
  if (typeof value !== "string") return null;
  const label = value.toUpperCase().trim();
  if (/ARCA|NASDAQ BX|NATIONAL STOCK|NYSE TEXAS/.test(label)) return null;
  if (/\b(AMEX|XASE)\b|AMERICAN STOCK|NYSE AMERICAN|NYSE MKT/.test(label)) return "AMEX";
  if (/\b(NASDAQ|XNAS)\b/.test(label)) return "NASDAQ";
  if (/\b(NYSE|XNYS)\b|NEW YORK STOCK/.test(label)) return "NYSE";
  return null;
}

function companyName(value) {
  return typeof value === "string" ? value.toUpperCase()
    .replace(/\b(COMMON STOCK|ORDINARY SHARES|CLASS [A-Z])\b/g, " ")
    .replace(/\b(INCORPORATED|INC|CORPORATION|CORP|LIMITED|LTD|PLC|COMPANY|CO)\b/g, " ")
    .replace(/[^A-Z0-9]/g, "") : "";
}

export function compareCompanyListing(evidence, profile) {
  const providerExchange = exchange(profile?.exchange);
  const providerName = companyName(profile?.name);
  const listedName = companyName(evidence.name);
  const reportedCap = profile?.currency === "USD" && typeof profile.marketCapitalization === "number"
    ? profile.marketCapitalization * 1_000_000 : null;
  const exchangeMismatch = providerExchange !== null && providerExchange !== evidence.exchange;
  const nameMismatch = Boolean(providerName && listedName && providerName !== listedName &&
    !providerName.startsWith(listedName) && !listedName.startsWith(providerName));
  return {
    exchangeMismatch,
    nameMismatch,
    marketCapDifference: exchangeMismatch || nameMismatch || !evidence.marketCapUsd || !Number.isFinite(reportedCap) || reportedCap <= 0
      ? null : Math.abs(reportedCap - evidence.marketCapUsd) / evidence.marketCapUsd,
  };
}
