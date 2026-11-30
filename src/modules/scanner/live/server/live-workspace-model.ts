import "server-only";

import { ALPACA_MARKET_EVENTS_HALT_CODES, enrichAlpacaResumeSchedule, readActiveAlpacaScannerHalts } from "@/src/modules/scanner/alpaca/scanner-halts";
import { marketHaltSource } from "@/src/modules/scanner/alpaca/halt-source";
import { withReadonlyPlatformDatabase } from "@/src/modules/platform/server/database/open-readonly-platform-database";
import { OFFICIAL_MARKET_EVENTS_HALT_CODES } from "@/src/modules/news/server/market-halt-feed";
import { listMarketHaltDashboard } from "@/src/modules/news/server/market-halt-dashboard";
import { selectActiveScannerHalts } from "@/src/modules/scanner/live/active-halts";
import { readLiveScannerMarketMovements, readLiveScannerRuntime, scannerUniverseStore } from "@/src/modules/scanner/live/server/runtime";
import { readFinnhubExchanges } from "@/src/modules/scanner/live/server/finnhub-exchange";
import { eodhdResumedHaltIds } from "@/src/modules/news/server/eodhd-halt-resumption-monitor";

import type { ScannerActiveHalt } from "@/src/modules/scanner/live/contracts";

type HaltStockFact = { exchange: "NASDAQ" | "NYSE" | "AMEX"; marketCapAtCollection: number };
let haltFactsCache: { date: string; expiresAt: number; facts: Promise<Map<string, HaltStockFact>> } | undefined;

function haltStockFacts(date: string) {
  const now = Date.now();
  if (haltFactsCache?.date === date && now < haltFactsCache.expiresAt) return haltFactsCache.facts;
  const facts = Promise.resolve().then(async () => {
    const universe = await scannerUniverseStore().readLatestOnOrBefore(date);
    return new Map<string, HaltStockFact>(universe?.stocks.map(stock => [stock.symbol, stock]));
  }).catch(() => new Map<string, HaltStockFact>());
  haltFactsCache = { date, expiresAt: now + 60_000, facts };
  return facts;
}

async function withMarketEventHaltFacts(rows: readonly ScannerActiveHalt[], date: string) {
  if (!rows.length) return rows;
  const stockBySymbol = await haltStockFacts(date);
  return rows.map(row => {
    const stock = stockBySymbol.get(row.ticker);
    return stock ? { ...row, chartExchange: stock.exchange, marketCap: stock.marketCapAtCollection } : row;
  });
}

export async function readLiveWorkspaceScannerModel() {
  const alpaca = marketHaltSource() === "alpaca";
  const scanner = {
    ...readLiveScannerRuntime(),
    marketEventsHaltCodes: alpaca ? ALPACA_MARKET_EVENTS_HALT_CODES : OFFICIAL_MARKET_EVENTS_HALT_CODES,
  };
  if (alpaca) {
    try {
      const active = await readActiveAlpacaScannerHalts();
      if (!active.length) return { ...scanner, activeHalts: active };
      try {
        const schedule = withReadonlyPlatformDatabase({}, database => listMarketHaltDashboard(database, new Date(), 50).rows);
        return { ...scanner, activeHalts: await withMarketEventHaltFacts(enrichAlpacaResumeSchedule(active, schedule), scanner.tradingDate) };
      } catch {
        return { ...scanner, activeHalts: await withMarketEventHaltFacts(active, scanner.tradingDate) };
      }
    } catch {
      return { ...scanner, activeHalts: [], activeHaltSourceUnavailable: true };
    }
  }
  try{
    const now=new Date();
    const halts=withReadonlyPlatformDatabase({},database=>listMarketHaltDashboard(database,now,50).rows);
    const universe=await scannerUniverseStore().readLatestOnOrBefore(scanner.tradingDate);
    const universeExchanges=new Map((universe?.stocks??[]).map(stock=>[stock.symbol,stock.exchange] as const));
    const marketCaps=new Map((universe?.stocks??[]).map(stock=>[stock.symbol,stock.marketCapAtCollection] as const));
    const selected=selectActiveScannerHalts(halts,now,readLiveScannerMarketMovements(),universeExchanges,eodhdResumedHaltIds());
    const missing=selected.filter(halt=>halt.chartExchange===null).map(halt=>halt.ticker);
    const resolved=readFinnhubExchanges({tradingDate:scanner.tradingDate,symbols:missing,token:process.env.FINNHUB_API_KEY});
    const activeHalts=selected.map(halt=>halt.chartExchange?halt:{...halt,chartExchange:resolved.get(halt.ticker)??null});
    return {...scanner,activeHalts};
  }catch{return {...scanner,activeHalts:[],activeHaltSourceUnavailable:true};}
}
