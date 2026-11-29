import { startSharedListingWriter } from "../src/modules/company/shared-company-listing-writer.mjs";
import { earningsMonthRange, normalizeEarnings } from "../src/modules/earnings/calendar.mjs";
import { companyWireResource, encodeCompanyData } from '../src/modules/company/company-data-wire.mjs';
import { createHash, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { isAbsolute } from "node:path";
import { readBackgroundCompanyRoster } from "../src/modules/company/company-background-roster.mjs";
import { readCompanyRosterExport } from "../src/modules/company/company-roster-export.mjs";
import { openCompanyRecordStore } from "../src/modules/company/company-record-store.mjs";
import { readCompanyRoster, startCompanyRefreshWorker } from "../src/modules/company/company-refresh-worker.mjs";

const config = JSON.parse(await readFile(process.argv[2], "utf8"));
if (typeof config.token !== "string" || config.token.length < 32) throw Error("Missing gateway token");
const digest = value => createHash("sha256").update(value).digest();
const authorization = digest(`Bearer ${config.token}`);
const pcAuthorization = typeof config.pcProfileToken === "string" && config.pcProfileToken.length >= 32
  ? digest(`Bearer ${config.pcProfileToken}`) : null;
const requests = new Map();
const backgroundRequests = new Map();
const storePath = config.companyRecordStore;
const rosterPath = config.companyRosterFile;
const rosterExport = config.companyRosterExport;
if ((storePath && !isAbsolute(storePath)) || (rosterPath && (!storePath || !isAbsolute(rosterPath))) ||
    (rosterExport && (!storePath || rosterPath))) {
  throw Error("Invalid company refresh storage configuration");
}
const listingSocket = process.env.TRADERLINK_SHARED_COMPANY_LISTING_SOCKET;
if (listingSocket && !storePath) throw Error("Shared listings require the company record store");
const store = storePath ? openCompanyRecordStore(storePath, { sharedListings: Boolean(listingSocket) }) : null;
const snapshotPath = "/traderslink/v1/company/snapshots";
const profileHistoryPath = "/traderslink/v1/company/profile-history";
const secHeaders = { "User-Agent": "TradersLink company research support@traderslink.pro", Accept: "application/json" };

// Leave headroom for other consumers of the Finnhub account.
const finnhubSpacingMs = 2100;
let nextFinnhubCall = store?.readWorkerState("statisticsNextCall") ?? 0;
let finnhubPausedUntil = store?.readWorkerState("statisticsCooldown") ?? 0;
let nextSecCall = 0;
let secPausedUntil = store?.readWorkerState("secCooldown") ?? 0;
const foregroundUntil = { finnhub: 0, sec: 0 };
function canRunBackground(lane) {
  const next = lane === "sec" ? Math.max(nextSecCall, secPausedUntil) : Math.max(nextFinnhubCall, finnhubPausedUntil);
  return Date.now() >= Math.max(next, foregroundUntil[lane]);
}

function providerPause(result, defaultMs) {
  const retryAfter = result.headers.get("Retry-After");
  const delay = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 :
    Date.parse(retryAfter ?? "") - Date.now();
  return Date.now() + Math.max(defaultMs, Number.isFinite(delay) ? delay : 0);
}

async function fetchSec(target, options) {
  const clock = Date.now();
  if (clock < secPausedUntil) return null;
  const scheduled = Math.max(nextSecCall, clock);
  if (scheduled - clock > 6000) return null;
  nextSecCall = scheduled + 350;
  if (scheduled > clock) await new Promise(resolve => setTimeout(resolve, scheduled - clock));
  if (Date.now() < secPausedUntil) return null;
  const response = await fetch(target, { ...options, signal: AbortSignal.timeout(8000) });
  if (response.status === 429 || response.status === 503) {
    secPausedUntil = providerPause(response, 60_000);
    store?.writeWorkerState("secCooldown", secPausedUntil);
  }
  return response;
}

async function fetchFinnhub(target, options) {
  const now = Date.now();
  const scheduled = Math.max(now, nextFinnhubCall, finnhubPausedUntil);
  if (scheduled - now > 6000) return null;
  nextFinnhubCall = scheduled + finnhubSpacingMs;
  store?.writeWorkerState("statisticsNextCall", nextFinnhubCall);
  if (scheduled > now) await new Promise(resolve => setTimeout(resolve, scheduled - now));
  if (Date.now() < finnhubPausedUntil) return null;
  const result = await fetch(target, { ...options, signal: AbortSignal.timeout(3000) });
  if (result.status === 429) {
    finnhubPausedUntil = providerPause(result, 60_000);
    store?.writeWorkerState("statisticsCooldown", finnhubPausedUntil);
  }
  return result;
}

function providerRequest(kind, key) {
  if (kind === "directory" && !key) return ["https://www.sec.gov/files/company_tickers.json", secHeaders, 86400];
  if (kind === "submissions" && /^CIK\d{10}(?:-submissions-\d+)?\.json$/.test(key))
    return [`https://data.sec.gov/submissions/${key}`, secHeaders, 3600];
  if (kind === "facts" && /^CIK\d{10}\.json$/.test(key))
    return [`https://data.sec.gov/api/xbrl/companyfacts/${key}`, secHeaders, 86400];
  if (kind === "earnings") {
    const range = earningsMonthRange(key);
    if (!range) return;
    return [`https://finnhub.io/api/v1/calendar/earnings?${new URLSearchParams(range)}`,
      { "X-Finnhub-Token": config.finnhubToken ?? "" }, 120, range];
  }
  if (!/^[A-Z][A-Z0-9.-]{0,14}$/.test(key)) return;
  if (kind === "profile" || kind === "metrics") {
    const endpoint = kind === "profile" ? `profile2?symbol=${key}` : `metric?symbol=${key}&metric=all`;
    return [`https://finnhub.io/api/v1/stock/${endpoint}`,
      { "X-Finnhub-Token": config.finnhubToken ?? "" }, 86400];
  }
}

async function readProvider(kind, key, fresh = false, background = false) {
  const provider = providerRequest(kind, key);
  if (!provider) return {status:400, data:"{}"};
  const isFinnhub = kind === "profile" || kind === "metrics" || kind === "earnings";
  if (isFinnhub && !config.finnhubToken) return {status:503, data:"{}"};
  const [target, headers, ttl, range] = provider;
  const lane = isFinnhub ? "finnhub" : "sec";
  const now = Date.now();
  if (!background) foregroundUntil[lane] = now + 10_000;
  const cache = background ? backgroundRequests : requests;
  const maxEntries = background ? 32 : 128;
  const maxCacheBytes = background ? 16 * 1024 * 1024 : 64 * 1024 * 1024;
  let cached = cache.get(target);
  const usable = entry => entry && (entry.pending || (entry.expires > now && (!fresh || now - entry.started < 1000)));
  if (!usable(cached)) {
    const alternate = (background ? requests : backgroundRequests).get(target);
    if (usable(alternate)) return alternate.operation;
    if (background && isFinnhub && !canRunBackground(lane)) return { status: 503, data: "{}" };
    const options = { headers, redirect: "error" };
    let profileListing = null;
    if (kind === "profile" && store) {
      try { profileListing = store.activeProfileListing(key); }
      catch { process.stderr.write("Company profile listing lookup unavailable\n"); }
    }
    const upstream = isFinnhub ? fetchFinnhub(target, options) :
      fetchSec(target, options);
    const operation = upstream.then(async result => {
      if (!result || result.status === 429) return { status: 503, data: "{}", bytes: 2 };
      if (!result.ok) return { status: 502, data: "{}", bytes: 2 };
      const payload = await result.json();
      const data = JSON.stringify(range ? normalizeEarnings(payload, range) : payload);
      const bytes = Buffer.byteLength(data);
      if (bytes > 16 * 1024 * 1024) return { status: 502, data: "{}", bytes: 2 };
      if (kind === "profile" && store) {
        try { store.recordProfileObservation(key, payload, Date.now(), fresh ? "scheduled" : "on-demand", profileListing); }
        catch { process.stderr.write("Company profile history capture unavailable\n"); }
      }
      return { status: 200, data, bytes };
    }).catch(() => ({ status: 502, data: "{}", bytes: 2 }));
    cached = { expires: now + ttl * 1000, operation, bytes: 0, pending: true, started: now };
    const entry = cached;
    cache.delete(target);
    cache.set(target, entry);
    void operation.then(result => {
      entry.bytes = result.bytes;
      entry.pending = false;
      if (result.status !== 200) entry.expires = Date.now() + 60_000;
      while (cache.size > maxEntries || [...cache.values()].reduce((size, item) => size + item.bytes, 0) > maxCacheBytes) {
        cache.delete(cache.keys().next().value);
      }
    });
    while (cache.size > maxEntries) cache.delete(cache.keys().next().value);
  }
  return cached.operation;
}

async function workerProvider(kind, key, fresh, background) {
  const result = await readProvider(kind, key, fresh, background);
  if (result.status !== 200) {
    const failure = new Error("Company source unavailable");
    failure.retryAt = kind === "profile" || kind === "metrics" ? finnhubPausedUntil : secPausedUntil;
    throw failure;
  }
  return JSON.parse(result.data);
}

async function workerSecText(url, allowMissing = false, background = false) {
  if (!background) foregroundUntil.sec = Date.now() + 10_000;
  const response = await fetchSec(url, { headers: { ...secHeaders, Accept: "application/atom+xml,text/plain" }, redirect: "error" });
  if (allowMissing && response?.status === 404) return null;
  if (!response?.ok) throw Error("SEC discovery unavailable");
  const body = await response.text();
  if (Buffer.byteLength(body) > 16 * 1024 * 1024) throw Error("SEC discovery response too large");
  return body;
}

function readSnapshots(url) {
  const symbols = url.searchParams.getAll("symbol");
  const asOf = url.searchParams.get("asOf");
  const revision = url.searchParams.get("revision");
  const view = url.searchParams.get("view");
  const listingEvidence = url.searchParams.get("listing");
  if (symbols.length === 0 || symbols.length > 128 || new Set(symbols).size !== symbols.length ||
      symbols.some(symbol => !/^[A-Z][A-Z0-9.-]{0,15}$/.test(symbol)) ||
      (view !== null && (view !== "detail" || symbols.length !== 1)) ||
      (listingEvidence !== null && (listingEvidence !== "1" || symbols.length !== 1 || asOf !== null || revision !== null)) ||
      ["asOf", "revision", "view", "listing"].some(key => url.searchParams.getAll(key).length > 1) ||
      [...url.searchParams.keys()].some(key => !["symbol", "asOf", "revision", "view", "listing"].includes(key)) ||
      [asOf, revision].some(value => value !== null && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))))) return null;
  return store.read(symbols, {
    asOf: asOf === null ? undefined : Number(asOf),
    revision: revision === null ? undefined : Number(revision),
    includeDetail: view === "detail",
    listingEvidence: listingEvidence === "1",
  });
}

function readProfileHistory(url) {
  const query = url.searchParams;
  const symbol = query.get("symbol");
  if (!symbol || !/^[A-Z][A-Z0-9.-]{0,15}$/.test(symbol) ||
      [...query.keys()].some(key => !["symbol", "asOf", "revision", "limit"].includes(key) || query.getAll(key).length !== 1)) return null;
  const numeric = Object.fromEntries([...query].filter(([key]) => key !== "symbol").map(([key, value]) =>
    [key, /^\d+$/.test(value) ? Number(value) : NaN]));
  if (Object.values(numeric).some(value => !Number.isSafeInteger(value)) ||
      (numeric.limit !== undefined && (numeric.limit < 1 || numeric.limit > 100))) return null;
  return store.readProfileHistory(symbol, numeric);
}

const server = createServer(async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/json");
  const reply = (status, data) => { response.writeHead(status); response.end(data); };
  const presented = digest(request.headers.authorization ?? "");
  const fullAccess = timingSafeEqual(authorization, presented);
  const profileAccess = pcAuthorization && timingSafeEqual(pcAuthorization, presented);
  if (!fullAccess && !profileAccess) return reply(401, "{}");
  const url = new URL(request.url ?? "/", "http://localhost");
  if ((url.pathname === snapshotPath || url.pathname === profileHistoryPath) && request.method === "GET") {
    if (!fullAccess) return reply(403, "{}");
    if (!store) return reply(404, "{}");
    try {
      const snapshot = url.pathname === snapshotPath ? readSnapshots(url) : readProfileHistory(url);
      return snapshot ? reply(200, JSON.stringify(snapshot)) : reply(400, "{}");
    } catch { return reply(503, "{}"); }
  }
  const wireKind=companyWireResource(url.pathname);
  if ((url.pathname !== "/company-data" && !wireKind) || request.method !== "GET") return reply(404, "{}");
  if(wireKind&&([...url.searchParams.keys()].some(key=>key!=="id")||url.searchParams.getAll("id").length>1))return reply(400,"{}");
  const kind = wireKind ?? url.searchParams.get("kind") ?? "";
  if (!fullAccess && kind !== "profile") return reply(403, "{}");
  const key = url.searchParams.get(wireKind?"id":"key") ?? "";
  if (kind === "listing-search") {
    if (!store?.sharedListings) return reply(404, "{}");
    return reply(200, JSON.stringify({ results: store.sharedListings.searchListings(key) }));
  }
  if (kind === "scanner-roster" || kind === "shared-listings" || kind === "listing-sectors" || kind === "listing-sector" ||
      kind === "listing-identity" || kind === "scanner-roster-latest" || kind === "listing-evidence") {
    if (!store?.sharedListings) return reply(404, "{}");
    if (kind === "listing-sector" || kind === "listing-identity") {
      if (!/^[A-Z][A-Z0-9.-]{0,15}$/u.test(key)) return reply(400, "{}");
      const listing = store.sharedListings.readIdentity(key);
      return reply(200, JSON.stringify(kind === "listing-sector" ? { sector: listing?.sector ?? null } : { listing }));
    }
    if ((kind === "scanner-roster" || kind === "scanner-roster-latest") && !/^20\d\d-\d\d-\d\d$/u.test(key)) {
      return reply(400, "{}");
    }
    const body = kind === "listing-evidence" ? store.sharedListings.readListingEvidence()
      : kind === "listing-sectors" ? store.sharedListings.readSectors()
      : kind === "shared-listings" ? store.sharedListings.readListings() : store.sharedListings.readScannerUpload(key);
    if (!body || (kind === "scanner-roster" && key !== body.tradingDate)) return reply(404, "{}");
    return reply(200, JSON.stringify(body));
  }
  const {status, data} = await readProvider(kind, key);
  if(wireKind&&status===200){
    try{return reply(status,JSON.stringify(encodeCompanyData(wireKind,JSON.parse(data))));}
    catch{return reply(502,"{}");}
  }
  return reply(status, data);
});
if (listingSocket) await startSharedListingWriter(listingSocket, store.sharedListings);
server.listen(3043, "127.0.0.1");
if (rosterPath || rosterExport) startCompanyRefreshWorker({
  store,
  loadRoster: async (previous, now, listingObservedAfter) => {
    const shared = store.sharedListings;
    if (rosterExport) {
      return readCompanyRosterExport(rosterExport, previous, now, fetch, shared ? undefined : listingObservedAfter,
        shared ? () => {
          const evidence = listingObservedAfter !== undefined ? shared.readListingEvidence() : null;
          return { ...shared.readCompanyRoster(),
            listingEvidence: evidence && evidence.observedAtUtc > listingObservedAfter ? evidence : undefined };
        } : undefined);
    }
    const file = await readCompanyRoster(rosterPath);
    if (!shared) return file;
    const master = shared.readCompanyRoster();
    if (previous?.authority === "vps-master" && previous.acceptedAt === Date.parse(master.acceptedAtUtc) &&
        JSON.stringify(previous.tradingDates) === JSON.stringify(file.tradingDates)) return null;
    return { revision: (previous?.revision ?? 0) + 1, tickers: master.tickers, tradingDates: file.tradingDates,
      publisher: { authority: "vps-master", sourceDate: master.sourceDate, acceptedAt: Date.parse(master.acceptedAtUtc) } };
  },
  loadBackgroundRoster: store.sharedListings ? () => store.sharedListings.readBackgroundRoster()
    : rosterExport ? readBackgroundCompanyRoster : undefined,
  canRunBackground,
  provider: workerProvider,
  secText: workerSecText,
  onError: phase => process.stderr.write(`Company refresh ${phase} unavailable\n`),
});
