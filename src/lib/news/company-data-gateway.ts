import { companyWireEnabled, companyWireUrl, decodeCompanyData } from "@/src/modules/company/company-data-wire.mjs";
import "server-only";
import { unstable_cache } from "next/cache";

type CompanyResource = "directory" | "submissions" | "facts" | "profile" | "metrics";

function companyGatewayUrl(base: string): URL {
  const url = new URL(base);
  const local = process.env.NODE_ENV !== "production" && url.protocol === "http:" && url.hostname === "127.0.0.1";
  if (url.username || url.password || url.search || url.hash || (url.protocol !== "https:" && !local))
    throw Error("Invalid company data gateway");
  return url;
}

export async function searchCompanyListings(query: string, signal: AbortSignal): Promise<unknown> {
  const base = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_URL;
  const token = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN;
  if (!base || !token) throw Error("Company data unavailable");
  const url = companyGatewayUrl(base);
  url.pathname = url.pathname.replace(/\/company-data\/?$/u, "").replace(/\/$/u, "") + "/company-data";
  url.search = new URLSearchParams({ kind: "listing-search", key: query }).toString();
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(5_000)]),
  });
  if (!response.ok) throw Error("Company data unavailable");
  return response.json();
}

export async function readCompanyData<T>(kind: CompanyResource, key = "", revalidate = 86_400): Promise<T | null> {
  const base = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_URL;
  const token = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN;
  if (!base || !token) return null;
  const cached = unstable_cache(async () => {
    const url = companyGatewayUrl(base);
    const wire=companyWireEnabled(process.env);
    const requestUrl=wire?companyWireUrl(base,kind,key):url;
    if(!wire)requestUrl.search = new URLSearchParams({kind,key}).toString();
    const response = await fetch(requestUrl,{headers:{Authorization:`Bearer ${token}`},redirect:"error",signal:AbortSignal.timeout(10_000)});
    if (!response.ok) throw Error("Company data unavailable");
    const value=await response.json();return wire?decodeCompanyData(kind,value):value;
  },["company-data-vps-v1",base,kind,key],{revalidate});
  try { return await cached() as T; }
  catch { return null; }
}

export type CompanyRecordReadOptions = {
  asOf?: number;
  revision?: number;
  view?: "detail";
  listingEvidence?: true;
};

async function readStoredCompanyData<T>(resource: "snapshots" | "profile-history", query: URLSearchParams) {
  const base = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_URL;
  const token = process.env.TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN;
  if (!base || !token) return null;
  try {
    const url = companyGatewayUrl(base);
    url.pathname = url.pathname.replace(/\/company-data\/?$/, "").replace(/\/$/, "") + "/traderslink/v1/company/" + resource;
    url.search = query.toString();
    const request: RequestInit = {
      headers: { Authorization: `Bearer ${token}` }, redirect: "error", cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    };
    let response = await fetch(url, request);
    if (response.status === 400 && resource === "snapshots" && query.has("listing")) {
      await response.body?.cancel().catch(() => {});
      url.searchParams.delete("listing");
      response = await fetch(url, request);
    }
    if (!response.ok) return null;
    return await response.json() as T;
  } catch { return null; }
}

/** Reads the durable snapshot directly so source recovery is visible without a Next cache TTL. */
export async function readCompanyRecords<T>(symbols: readonly string[], options: CompanyRecordReadOptions = {}) {
  if (!symbols.length) return null;
  const query = new URLSearchParams();
  for (const symbol of symbols) query.append("symbol", symbol);
  if (options.asOf !== undefined) query.set("asOf", String(options.asOf));
  if (options.revision !== undefined) query.set("revision", String(options.revision));
  if (options.view) query.set("view", options.view);
  if (options.listingEvidence && symbols.length === 1 && options.asOf === undefined && options.revision === undefined) {
    query.set("listing", "1");
  }
  return readStoredCompanyData<T>("snapshots", query);
}

export type CompanyProfileObservation = {
  symbol: string;
  listing: { key: string; exchange: string | null; ipoDate: string | null; companyName: string | null; cik: string | null; companyRecordIdentity: number | null };
  source: "finnhub/profile2";
  providerEffectiveAt: number | null;
  observedAt: number;
  revision: number;
  capture: "provider" | "stored-profile";
  acquisition: "on-demand" | "scheduled";
  marketCap: { value: number | null; unit: "currency"; currency: string | null };
  sharesOutstanding: { value: number | null; unit: "shares" };
  tradableFloat: { value: number | null; unit: "shares" };
};

export function readCompanyProfileHistory(symbol: string, options: { asOf: number; revision?: number; limit?: number }) {
  const query = new URLSearchParams({ symbol, asOf: String(options.asOf) });
  if (options.revision !== undefined) query.set("revision", String(options.revision));
  if (options.limit !== undefined) query.set("limit", String(options.limit));
  return readStoredCompanyData<{ symbol: string; revision: number; current: CompanyProfileObservation | null; observations: CompanyProfileObservation[] }>("profile-history", query);
}
