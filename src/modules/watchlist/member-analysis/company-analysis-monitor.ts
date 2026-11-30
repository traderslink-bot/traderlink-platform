import type Database from "better-sqlite3";
import type { LiveWatchlistSymbolState } from "@/src/lib/live-watchlist/live-watchlist-types";
import { AlpacaRuntimeLivePriceProvider } from "@/src/modules/scanner/alpaca/runtime-providers";
import { isErasureWorkerRunning } from "@/src/modules/platform/server/privacy/platform-erasure-worker-supervisor";
import { withPlatformWorkerDatabase } from "@/src/modules/platform/server/database/open-platform-database";
import { companyAnalysisOwner } from "./company-analysis-access";
import { observeCompanyAnalysisPrice } from "./company-analysis-service";
import { runCompanyAnalysisJob } from "./company-analysis-worker";

export function subscribedCompanySymbols(db: Database.Database): string[] {
  const rows = db
    .prepare(
      `SELECT DISTINCT symbol,user_id AS userId,workspace_id AS workspaceId FROM platform_member_analysis_preferences
    WHERE above=1 OR below=1 ORDER BY symbol`,
    )
    .all() as { symbol: string; userId: string; workspaceId: string }[];
  return [...new Set(rows.filter((row) => companyAnalysisOwner(db, row)).map((row) => row.symbol))];
}
export function startCompanyAnalysisMonitor() {
  let working = false,
    feedKey = "",
    providers: AlpacaRuntimeLivePriceProvider[] = [];
  type Observation = { symbol: string; lastPrice: number; timestamp: number };
  const pending: Observation[] = [];
  function receive(quote: Observation) {
    pending.push(quote);
    if (pending.length > 1) return;
    queueMicrotask(() => {
      const batch = pending.splice(0);
      if (isErasureWorkerRunning()) return;
      try {
        withPlatformWorkerDatabase((db) => {
          const select = db.prepare("SELECT state_json FROM live_watchlist_symbols WHERE symbol=?");
          for (const q of batch) {
            const row = select.get(q.symbol) as { state_json: string } | undefined;
            const official: LiveWatchlistSymbolState | null = row ? JSON.parse(row.state_json) : null;
            observeCompanyAnalysisPrice(db, q.symbol, q.lastPrice, q.timestamp, official);
          }
        });
      } catch {
        console.error("Company analysis price observation unavailable.");
      }
    });
  }
  async function tick() {
    if (working || isErasureWorkerRunning()) return;
    working = true;
    try {
      const symbols = withPlatformWorkerDatabase(subscribedCompanySymbols),
        key = symbols.join(",");
      if (key !== feedKey) {
        for (const p of providers) await p.stop();
        providers = [];
        feedKey = "";
        for (let i = 0; i < symbols.length; i += 400) {
          const p = new AlpacaRuntimeLivePriceProvider();
          providers.push(p);
          await p.start(
            symbols.slice(i, i + 400).map((symbol) => ({ symbol, active: true })),
            receive,
          );
        }
        feedKey = key;
      }
    } catch {
      for (const p of providers) await p.stop();
      providers = [];
      feedKey = "";
      console.error("Company analysis price feed unavailable.");
    } finally {
      try {
        if (!isErasureWorkerRunning()) await runCompanyAnalysisJob();
      } catch {
        console.error("Company analysis worker unavailable.");
      }
      working = false;
    }
  }
  void tick();
  setInterval(() => void tick(), 15_000).unref();
}
