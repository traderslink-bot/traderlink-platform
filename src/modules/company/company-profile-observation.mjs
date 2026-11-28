import { createHash } from "node:crypto";

function text(value) {
  return typeof value === "string" && value.trim().length <= 200 ? value.trim() || null : null;
}

function fromMillions(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const total = value * 1_000_000;
  return total <= Number.MAX_SAFE_INTEGER ? Number(total.toFixed(6)) : null;
}

export function unavailableCompanyProfile(symbol, listing, previous) {
  if (!listing && !previous) return null;
  const fromSameListing = previous && (!listing ||
    previous.listing.companyRecordIdentity === listing.identity);
  const prior = fromSameListing ? previous.listing : null;
  return {
    symbol,
    listing: {
      key: prior?.key ?? "company-record:" + listing.identity + "/" + symbol,
      exchange: prior?.exchange ?? null, ipoDate: prior?.ipoDate ?? null, companyName: prior?.companyName ?? null,
      cik: listing?.cik ?? prior?.cik ?? null, companyRecordIdentity: listing?.identity ?? prior?.companyRecordIdentity ?? null,
    },
    source: "finnhub/profile2",
    providerEffectiveAt: null,
    marketCap: { value: null, unit: "currency", currency: previous && fromSameListing ? previous.marketCap.currency : null },
    sharesOutstanding: { value: null, unit: "shares" },
    tradableFloat: { value: null, unit: "shares" },
  };
}

export function companyProfileObservation(symbol, profile, listing) {
  if (!profile || profile.ticker !== symbol) return null;
  const exchange = text(profile.exchange);
  const ipoDate = /^\d{4}-\d{2}-\d{2}$/.test(profile.ipo ?? "") ? profile.ipo : null;
  const companyName = text(profile.name);
  const currency = /^[A-Z]{3}$/.test(profile.currency ?? "") ? profile.currency : null;
  const marketCap = fromMillions(profile.marketCapitalization);
  const sharesOutstanding = fromMillions(profile.shareOutstanding);
  const tradableFloat = fromMillions(profile.floatingShare);
  if (!companyName && !exchange && marketCap === null && sharesOutstanding === null && tradableFloat === null) return null;

  const listingKey = "finnhub:" + createHash("sha256")
    .update(JSON.stringify([symbol, exchange?.toUpperCase(), ipoDate, !ipoDate ? companyName?.toUpperCase() : null]))
    .digest("hex");
  return {
    symbol,
    listing: { key: listingKey, exchange, ipoDate, companyName, cik: listing?.cik ?? null, companyRecordIdentity: listing?.identity ?? null },
    source: "finnhub/profile2",
    providerEffectiveAt: null,
    marketCap: { value: marketCap, unit: "currency", currency },
    sharesOutstanding: { value: sharesOutstanding, unit: "shares" },
    tradableFloat: { value: tradableFloat, unit: "shares" },
  };
}
