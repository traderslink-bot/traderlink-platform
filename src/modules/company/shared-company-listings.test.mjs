import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import test from "node:test";
import { openSharedCompanyListings } from "./shared-company-listings.mjs";

const row = (symbol, exchange) => ({ symbol, exchange, name: symbol, marketCapUsd: 10, securityType: "COMMON" });
const first = [row("OLD","NASDAQ"), row("MOVE","NASDAQ"), row("STAY","NYSE"), row("AMER","AMEX")];
const latest = [row("NEW","NASDAQ"), row("MOVE","NYSE"), row("STAY","NYSE"), row("AMER","AMEX")];
function snapshot(date, listings, broken = false) {
  return { tradingDate: date, observedAtUtc: date + "T17:00:00Z", currency: "USD",
    source: "https://api.nasdaq.com/api/screener/stocks", listings,
    coverage: ["NASDAQ","NYSE","AMEX"].map(exchange => ({ exchange, status: broken && exchange==="NYSE" ? "unavailable" : "complete",
      received: listings.filter(row=>row.exchange===exchange).length, invalid:0 })) };
}
const upload = date => ({ tradingDate: date, metadata: { completeness_status: "complete" } });

test("keeps the last good roster and distinguishes transfers, missing rows and verified actions", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`CREATE TABLE shared_company_listings (
      exchange TEXT NOT NULL, symbol TEXT NOT NULL, name TEXT, market_cap REAL, security_type TEXT,
      first_observed TEXT NOT NULL, last_observed TEXT NOT NULL, state TEXT NOT NULL,
      PRIMARY KEY(exchange,symbol)
    ) STRICT`);
    const store = openSharedCompanyListings(db, operation => {
      db.exec("BEGIN");
      try { const result=operation(); db.exec("COMMIT"); return result; }
      catch(error) { db.exec("ROLLBACK"); throw error; }
    });
    const start = "2026-11-27", next = "2026-11-30";
    assert.equal(store.publish(snapshot(start,first.map(row => ({
      ...row, sector: row.symbol === "OLD" ? "Previous sector" : null,
    }))),upload(start)),true);
    assert.deepEqual(store.readSectors(), ["Previous sector"]);
    assert.throws(() => store.publish(snapshot(next,latest,true),upload(next)),/Incomplete/);
    assert.equal(store.readScannerUpload().tradingDate,start);
    assert.equal(store.publish(snapshot(next,latest.map(row => ({
      ...row, sector: row.symbol === "NEW" ? "New Nasdaq Sector" : null,
    }))),upload(next)),true);
    assert.deepEqual(store.readSectors(), ["New Nasdaq Sector"]);
    assert.equal(store.readSector("NEW"), "New Nasdaq Sector");
    assert.equal(store.readSector("OLD"), null);
    const status = (exchange,symbol) => store.readListings().find(row => row.exchange===exchange && row.symbol===symbol).state;
    assert.equal(status("NASDAQ","OLD"),"unconfirmed");
    assert.equal(status("NASDAQ","MOVE"),"transfer-observed");
    assert.equal(status("NYSE","MOVE"),"listed");
    assert.equal(store.publish(snapshot(start,first),upload(start)),false);
    const action = { exchange:"NASDAQ",symbol:"OLD",kind:"symbol-changed",relatedSymbol:"NEW",
      effectiveDate:"2026-12-01",sourceUrl:"https://www.nasdaqtrader.com/stock/symbol-change" };
    store.recordOfficialAction(action,new Date("2026-11-30T17:00:00Z"));
    assert.equal(status("NASDAQ","OLD"),"unconfirmed");
    store.recordOfficialAction(action,new Date("2026-12-01T17:00:00Z"));
    assert.equal(status("NASDAQ","OLD"),"symbol-changed");
    assert.equal(status("NASDAQ","NEW"),"listed");
  } finally { db.close(); }
});
