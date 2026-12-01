import type { UniverseStock, UniverseUpload } from "../contracts";
import { ListingHistory, type ExchangeCoverage, type ListingObservation, type ListingSnapshot } from "./listing-history";
import { scannerSector } from "../sectors";
import { encodeUniverseCsvCell, scannerUniverseSymbolEligible, validDate, validateUniverseUpload } from "../universe-validation";
import { readNasdaqSecurityTypes } from "./nasdaq-security-types";
import { coalescedMetadata } from "./coalesced-cache";

const SOURCE_URL="https://api.nasdaq.com/api/screener/stocks" as const;
const MAX_MARKET_CAP=500_000_000 as const;
const exchanges = ["NASDAQ", "NYSE", "AMEX"] as const;
const MAX_RESPONSE_BYTES=3_000_000;
const SYMBOL=/^[A-Z][A-Z0-9.-]{0,15}$/u;
const RETRY_MS=15*60_000;

type ObjectValue=Record<string,unknown>;
const object=(value:unknown):value is ObjectValue=>Boolean(value&&typeof value==="object"&&!Array.isArray(value));

async function rowsFor(exchange:"NASDAQ"|"NYSE"|"AMEX",request:typeof fetch, marketCapCeiling: number) {
  const url=new URL(SOURCE_URL);
  url.searchParams.set("exchange",exchange.toLowerCase());
  url.searchParams.set("download","true");
  const response=await request(url,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20_000),headers:{
    Accept:"application/json, text/plain, */*",Referer:"https://www.nasdaq.com/","User-Agent":"TraderLink scanner universe/1.0",
  }});
  if(!response.ok)throw Error("scanner_nasdaq_universe_http_unavailable");
  const text=await response.text();
  if(Buffer.byteLength(text)>MAX_RESPONSE_BYTES)throw Error("scanner_nasdaq_universe_response_invalid");
  let payload:unknown;
  try{payload=JSON.parse(text);}catch{throw Error("scanner_nasdaq_universe_response_invalid");}
  if(!object(payload)||!object(payload.data)||!Array.isArray(payload.data.rows)||payload.data.rows.length<1||payload.data.rows.length>10_000)throw Error("scanner_nasdaq_universe_response_invalid");
  const reported = payload.data.totalrecords;
  if (reported != null && Number(reported) !== payload.data.rows.length) throw Error("scanner_listing_truncated");
  const stocks:UniverseStock[]=[];
  const listings:ListingObservation[]=[];
  const allListings:ListingObservation[]=[];
  const coverage:ExchangeCoverage={exchange,status:"complete",received:payload.data.rows.length,invalid:0,aboveCeiling:0,missingCap:0,unknownType:0,knownNonCommon:0};
  const seen=new Set<string>();
  for(const value of payload.data.rows){
    if(!object(value)||typeof value.symbol!=="string"){coverage.invalid++;continue;}
    const symbol=value.symbol.trim().toUpperCase(),cap=typeof value.marketCap==="string"?Number(value.marketCap):value.marketCap;
    if (!SYMBOL.test(symbol)) { coverage.invalid++; continue; }
    if (seen.has(symbol)) throw Error("scanner_listing_duplicate");
    seen.add(symbol);
    const validCap = typeof cap === "number" && Number.isFinite(cap) && cap > 0 && cap <= Number.MAX_SAFE_INTEGER;
    if (!validCap) coverage.missingCap++;
    const sector = scannerSector(value.sector);
    const listing = { symbol, exchange, name: typeof value.name === "string" ? value.name : null,
      marketCapUsd: validCap ? cap : null, sector: sector ?? null, securityType: null };
    allListings.push(listing);
    if (validCap && cap > 2_000_000_000) coverage.aboveCeiling++;
    else listings.push(listing);
    if(!scannerUniverseSymbolEligible(symbol)||!validCap||cap>marketCapCeiling)continue;
    const marketCapAtCollection=Math.round(cap);
    if(!Number.isSafeInteger(marketCapAtCollection)||marketCapAtCollection<=0)continue;
    stocks.push({symbol,exchange,marketCapAtCollection,...(sector ? { sector } : {})});
  }
  return {stocks,listings,allListings,coverage};
}

function mergeStocks(batches: readonly (readonly UniverseStock[])[]) {
  const bySymbol = new Map<string, UniverseStock>();
  for (const stock of batches.flat()) {
    const previous = bySymbol.get(stock.symbol);
    if (previous && previous.exchange !== stock.exchange) throw Error("scanner_nasdaq_universe_exchange_conflict");
    bySymbol.set(stock.symbol, stock);
  }
  return [...bySymbol.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
}

/** Archive coverage can follow an owner-selected cap above the live listing ceiling. */
async function collectArchiveCensus(request: typeof fetch) {
  const stocks = mergeStocks((await Promise.all(exchanges.map(exchange => rowsFor(exchange, request, Number.MAX_SAFE_INTEGER)))).map(batch=>batch.stocks));
  if (stocks.length < 100 || stocks.length > 12_000) throw Error("scanner_nasdaq_universe_population_invalid");
  return stocks;
}

const cachedArchiveCensus = coalescedMetadata(() => collectArchiveCensus(fetch), 300_000);

export async function collectNasdaqCandleHistoryRoster(ceiling: number, request?: typeof fetch) {
  const stocks = request ? await collectArchiveCensus(request) : await cachedArchiveCensus();
  return stocks.filter(stock => stock.marketCapAtCollection <= ceiling)
    .map(({ symbol, marketCapAtCollection }) => ({ symbol, marketCap: marketCapAtCollection }));
}

export async function collectNasdaqUniverseUpload(input:Readonly<{tradingDate:string;request?:typeof fetch;now?:()=>number;history?:ListingHistory; shared?: (snapshot: ListingSnapshot, upload: UniverseUpload) => void}>):Promise<UniverseUpload>{
  const request=input.request??fetch,started=(input.now??Date.now)();
  const saved = input.history?.uploadForDate(input.tradingDate);
  if (saved && !input.shared) return saved;
  const [pulls, securityTypes] = await Promise.all([
    Promise.allSettled(exchanges.map(exchange => rowsFor(exchange, request, MAX_MARKET_CAP))),
    readNasdaqSecurityTypes(input.tradingDate, request),
  ]);

  const finished=(input.now??Date.now)();
  const batches = pulls.flatMap(pull => pull.status === "fulfilled" ? [pull.value] : []);
  const listings = batches.flatMap(batch => batch.listings.map(row => {
    const securityType = securityTypes.get(row.exchange + "/" + row.symbol) ?? null;
    if (!securityType) batch.coverage.unknownType++;
    else if (!["COMMON","ORDINARY","DEPOSITARY","SUBORDINATE_VOTING"].includes(securityType)) batch.coverage.knownNonCommon++;
    return {...row, securityType};
  }));
  const coverage = pulls.map((pull,i): ExchangeCoverage => pull.status === "fulfilled" ? pull.value.coverage : {
    exchange:exchanges[i],status:"unavailable",received:0,invalid:0,aboveCeiling:0,missingCap:0,unknownType:0,knownNonCommon:0
  });
  const snapshot = { tradingDate: input.tradingDate, observedAtUtc:new Date(finished).toISOString(), currency:"USD" as const, source:SOURCE_URL, coverage, listings };
  if (batches.length !== exchanges.length) {
    input.history?.save(snapshot,null);
    throw Error("scanner_nasdaq_universe_exchange_incomplete");
  }
  const stocks = mergeStocks(batches.map(batch=>batch.stocks));
  if(stocks.length<100||stocks.length>4000)throw Error("scanner_nasdaq_universe_population_invalid");
  const upload:UniverseUpload = {tradingDate:input.tradingDate,csv:["symbol,exchange,market_cap,sector,security_type",...stocks.map(stock=>
    [stock.symbol, stock.exchange, stock.marketCapAtCollection, encodeUniverseCsvCell(stock.sector ?? ""), securityTypes.get(stock.exchange + "/" + stock.symbol) ?? ""].join(","),
  )].join("\n"),metadata:{
    completeness_status:"complete",source_url:SOURCE_URL,collection_started_at_utc:new Date(started).toISOString(),collection_finished_at_utc:new Date(finished).toISOString(),
    displayed_total:stocks.length,extracted_unique_count:stocks.length,applied_filters:{exchanges:["NASDAQ","NYSE","AMEX"],market_cap_max:MAX_MARKET_CAP},
  }};
  validateUniverseUpload(upload, finished);
  input.shared?.({ ...snapshot, listings: batches.flatMap(batch => batch.allListings.map(row => ({
    ...row, securityType: securityTypes.get(row.exchange + "/" + row.symbol) ?? null,
  }))) }, upload);
  input.history?.save(snapshot,upload);
  return input.history?.uploadForDate(input.tradingDate) ?? upload;
}

async function readSharedListingData(kind: "scanner-roster" | "listing-sectors" | "listing-sector" | "listing-identity" | "scanner-roster-latest" | "listing-evidence", key: string, environment: NodeJS.ProcessEnv, request: typeof fetch) {
  const { TRADERLINK_COMPANY_DATA_GATEWAY_URL: base, TRADERLINK_COMPANY_DATA_GATEWAY_TOKEN: token } = environment;
  if (!base || !token) throw Error("Shared Scanner roster is not configured");
  const url = new URL(base);
  if (url.protocol !== "https:" || url.username || url.password || url.hash || url.search) throw Error("Invalid shared Scanner roster URL");
  url.pathname = url.pathname.replace(/\/company-data\/?$/u, "").replace(/\/$/u, "") + "/company-data";
  url.search = new URLSearchParams({ kind, key }).toString();
  const result = await request(url, { headers: { Authorization: `Bearer ${token}` },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(kind === "listing-identity" || kind === "listing-sector" || kind === "listing-sectors" ? 2500 : 10_000) });
  if (!result.ok) throw Error("Shared Scanner roster unavailable");
  const body = await result.text();
  if (Buffer.byteLength(body) > 8_000_000) throw Error("Shared listing data too large");
  return JSON.parse(body);
}

export const sharedStockMasterEnabled = (environment: NodeJS.ProcessEnv = process.env) =>
  environment.TRADERLINK_SCANNER_SHARED_VPS_ROSTER === "1";

export async function readSharedListingEvidence(environment = process.env, request = fetch): Promise<ListingSnapshot> {
  return readSharedListingData("listing-evidence", "", environment, request);
}

export async function readSharedListingSectors(environment: NodeJS.ProcessEnv, request = fetch): Promise<string[]> {
  const labels: unknown = await readSharedListingData("listing-sectors", "", environment, request);
  if (!Array.isArray(labels) || labels.some(label => !scannerSector(label))) throw Error("Invalid shared listing sectors");
  return labels;
}

export async function readSharedListingIdentity(symbol: string, environment: NodeJS.ProcessEnv, request = fetch) {
  const data = await readSharedListingData("listing-identity", symbol, environment, request);
  const row = data?.listing;
  if (row?.symbol !== symbol || !exchanges.some(exchange => exchange === row.exchange)) return;
  return { symbol, exchange: row.exchange as UniverseStock["exchange"],
    name: typeof row.name === "string" ? row.name : undefined, sector: scannerSector(row.sector) };
}

export async function readLatestSharedScannerRoster(tradingDate: string, environment: NodeJS.ProcessEnv, request = fetch) {
  const upload: UniverseUpload = await readSharedListingData("scanner-roster-latest", tradingDate, environment, request);
  if (!validDate(upload?.tradingDate) || upload.tradingDate > tradingDate) throw Error("Shared Scanner roster trading date mismatch");
  return upload;
}

export async function readSharedScannerRoster(tradingDate: string, environment: NodeJS.ProcessEnv, request = fetch) {
  const upload: UniverseUpload = await readSharedListingData("scanner-roster", tradingDate, environment, request);
  if (upload.tradingDate !== tradingDate) throw Error("Shared Scanner roster trading date mismatch");
  return upload;
}

export class NasdaqUniverseRefresher{
  private completedDate:string|null=null;
  private nextAttemptAt=0;
  private running:Promise<void>|null=null;
  constructor(private readonly input:Readonly<{store:{import:(value:unknown,now:number)=>Promise<unknown>};request?:typeof fetch;history?:ListingHistory;
    now?:()=>number; sharedRead?: (tradingDate: string) => Promise<UniverseUpload>; afterImport?: (tradingDate: string) => Promise<void>}>){ }
  async refresh(tradingDate:string):Promise<void>{
    const now=(this.input.now??Date.now)();
    if(this.completedDate===tradingDate||now<this.nextAttemptAt)return;
    if(this.running)return this.running;
    this.running=(async()=>{
      try{
        const upload = this.input.sharedRead
          ? await this.input.sharedRead(tradingDate)
          : await collectNasdaqUniverseUpload({tradingDate,request:this.input.request,now:this.input.now,history:this.input.history});
        await this.input.store.import(upload,(this.input.now??Date.now)());
        this.completedDate=tradingDate;
        this.nextAttemptAt=0;
        void this.input.afterImport?.(tradingDate).catch(() => {});
      }catch(error){this.nextAttemptAt=(this.input.now??Date.now)()+RETRY_MS;throw error;}
      finally{this.running=null;}
    })();
    return this.running;
  }
}
