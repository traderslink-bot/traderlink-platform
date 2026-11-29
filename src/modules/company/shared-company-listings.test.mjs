import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import test from "node:test";
import { parseArcaEtfDirectory } from "./arca-etf-directory.mjs";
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

test("adds official Arca ETFs to search and keeps Scanner uploads unchanged", () => {
  const directory = [
    "ACT Symbol|Security Name|Exchange|CQS Symbol|ETF|Round Lot Size|Test Issue|NASDAQ Symbol",
    "SPY|SPDR S&P 500 ETF Trust|P|SPY|Y|100|N|SPY",
    "TEST|Test ETF|P|TEST|Y|100|Y|TEST",
    "PREF|Preferred Stock|P|PREF|N|100|N|PREF",
    "BATS|Other Venue ETF|Z|BATS|Y|100|N|BATS",
    "File Creation Time: 1127202617:00|||||||",
  ].join("\n");
  const arca = parseArcaEtfDirectory(directory, "2026-11-27");
  assert.deepEqual(arca.listings.map(row => row.symbol), ["SPY"]);
  assert.throws(() => parseArcaEtfDirectory(directory, "2026-12-15"), /stale/);
  const db = new DatabaseSync(":memory:");
  try {
    const store = openSharedCompanyListings(db, operation => {
      db.exec("BEGIN");
      try { const result = operation(); db.exec("COMMIT"); return result; }
      catch (error) { db.exec("ROLLBACK"); throw error; }
    });
    const original = upload("2026-11-27");
    assert.equal(store.publish(snapshot("2026-11-27", first), original, arca), true);
    const exact = [{symbol: "SPY", name: "SPDR S&P 500 ETF Trust", exchange: "ARCA", securityType: "ETF"}];
    assert.deepEqual(store.searchListings("spy").map(row => ({ ...row })), exact);
    assert.deepEqual(store.searchListings("S&P 500").map(row => ({ ...row })), exact);
    assert.deepEqual(store.searchListings("%"), []);
    assert.deepEqual(store.readScannerUpload(), original);
    assert.equal(store.readIdentity("SPY"), null);
    assert.equal(store.readIdentity("STAY").exchange, "NYSE");
    assert.equal(store.readListingEvidence().tradingDate, original.tradingDate);
    assert.equal(store.publish(snapshot("2026-11-30", latest), upload("2026-11-30"), null), true);
    assert.deepEqual(store.readScannerUpload("2026-11-28"), original);
    assert.equal(store.readScannerUpload("2026-11-26"), null);
    assert.deepEqual(store.searchListings("SPY").map(row => ({ ...row })), exact);
  } finally { db.close(); }
});
