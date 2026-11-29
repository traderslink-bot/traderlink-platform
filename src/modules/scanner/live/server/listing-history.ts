import Database from "better-sqlite3";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { UniverseStock, UniverseUpload } from "../contracts";
import type { ScannerSecurityType } from "../security-types";

export type ListingObservation = {
  symbol: string; exchange: UniverseStock["exchange"]; name: string | null;
  sector?: string | null; marketCapUsd: number | null; securityType: ScannerSecurityType | null;
};
export type ExchangeCoverage = {
  exchange: UniverseStock["exchange"]; status: "complete" | "unavailable"; received: number;
  invalid: number; aboveCeiling: number; missingCap: number; unknownType: number; knownNonCommon: number;
};
export type ListingSnapshot = {
  tradingDate: string; observedAtUtc: string; source: string; currency: "USD";
  coverage: ExchangeCoverage[]; listings: ListingObservation[];
};

export function listingCapBand(cap: number | null) {
  if (cap === null || !Number.isFinite(cap) || cap <= 0 || cap >= 2_000_000_000) return null;
  return cap < 50_000_000 ? "nano" : cap < 300_000_000 ? "micro" : "small";
}

// Each complete observation is immutable. Failed exchange pulls retain diagnostics but
// cannot supersede the most recent complete observation available to an edition.
export class ListingHistory {
  constructor(private readonly file: string) {}

  save(snapshot: ListingSnapshot, upload: UniverseUpload | null): void {
    mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 });
    const db = new Database(this.file);
    try {
      db.exec(`CREATE TABLE IF NOT EXISTS captures (
        trading_date TEXT NOT NULL, observed_at TEXT NOT NULL, complete INTEGER NOT NULL,
        snapshot TEXT NOT NULL, upload TEXT, PRIMARY KEY(trading_date, observed_at, complete)
      ); CREATE UNIQUE INDEX IF NOT EXISTS daily_complete ON captures(trading_date) WHERE complete=1;`);
      db.prepare("INSERT OR IGNORE INTO captures VALUES (?,?,?,?,?)").run(snapshot.tradingDate,
        snapshot.observedAtUtc, Number(upload !== null), JSON.stringify(snapshot), upload && JSON.stringify(upload));
    } finally { db.close(); }
  }

  private query<T>(sql: string, ...params: string[]): T | null {
    if (!existsSync(this.file)) return null;
    const db = new Database(this.file, { readonly: true, fileMustExist: true });
    try {
      const value = db.prepare(sql).pluck().get(...params);
      return typeof value === "string" ? JSON.parse(value) as T : null;
    } finally { db.close(); }
  }

  latestAttempt(tradingDate: string, knownAt: Date) {
    return this.query<{ observedAtUtc: string; complete: number; coverage: ExchangeCoverage[] }>(
      `SELECT json_object('observedAtUtc',observed_at,'complete',complete,'coverage',json_extract(snapshot,'$.coverage'))
       FROM captures WHERE trading_date=? AND observed_at<=? ORDER BY observed_at DESC,complete DESC LIMIT 1`,
      tradingDate, knownAt.toISOString());
  }

  uploadForDate(date: string) {
    return this.query<UniverseUpload>("SELECT upload FROM captures WHERE complete=1 AND trading_date=?", date);
  }

  readAsOf(tradingDate: string, knownAt: Date) {
    return this.query<ListingSnapshot>(`SELECT snapshot FROM captures WHERE complete=1
      AND trading_date<=? AND observed_at<=? ORDER BY trading_date DESC, observed_at DESC LIMIT 1`,
    tradingDate, knownAt.toISOString());
  }
}
