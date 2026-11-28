import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openCompanyRecordStore } from "./company-record-store.mjs";

const CLRO = { symbol: "CLRO", cik: "0000840715" };
const MEDS = { symbol: "MEDS", cik: "0002030763" };

test("deduplicates roster work, survives restart, and independently publishes source recovery", () => {
  const directory = mkdtempSync(join(tmpdir(), "traderlink-company-store-"));
  const path = join(directory, "company.sqlite");
  let store = openCompanyRecordStore(path);
  try {
    assert.equal(store.reconcileRoster(1, [CLRO], 1000), true);
    assert.equal(store.reconcileRoster(1, [CLRO], 1001), false);
    assert.equal(store.read(["UNKNOWN"]).companies[0].state, "pending");
    const originalRevision = store.read(["CLRO"]).revision;

    const jobs = Array.from({ length: 3 }, () => store.claim(1001, 100));
    const metrics = jobs.find(job => job.source === "metrics");
    const profile = jobs.find(job => job.source === "profile");
    const sec = jobs.find(job => job.source === "sec");
    assert.equal(store.defer(metrics, 1002, 2000), true);
    assert.equal(store.complete(profile, 1003, null, "unavailable"), true);
    assert.equal(store.complete(sec, 1004, { period: "2025-12-31", revenue: 0 }), true);
    assert.equal(store.claim(1005, 100), undefined);

    store.close();
    store = openCompanyRecordStore(path);
    const beforeRetry = store.read(["CLRO"]);
    assert.deepEqual(beforeRetry.companies[0].sec.value, { period: "2025-12-31", revenue: 0 });
    assert.equal(beforeRetry.companies[0].metrics.state, "retrying");
    assert.equal(beforeRetry.companies[0].metrics.retryAt, 2000);
    const lease = store.claim(2000, 100);
    assert.equal(lease.attempts, 2);
    assert.equal(store.claim(2099, 100), undefined);
    const replacement = store.claim(2100, 100);
    assert.equal(replacement.attempts, 3);
    assert.equal(store.complete(lease, 2101, { yield: 1 }), false);
    assert.equal(store.complete(replacement, 2102, { yield: 0 }), true);
    assert.equal(store.read(["CLRO"]).companies[0].metrics.value.yield, 0);
    assert.equal(store.read(["CLRO"], { revision: beforeRetry.revision }).companies[0].metrics.state, "retrying");
    assert.equal(store.read(["CLRO"], { asOf: 2101 }).companies[0].metrics.state, "retrying");
    assert.equal(store.read(["CLRO"], { revision: originalRevision }).companies[0].sec.state, "pending");
  } finally {
    store.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("preserves old issuer identity while deduplicating SEC work across ticker aliases", () => {
  const store = openCompanyRecordStore(":memory:");
  try {
    const alias = { ...CLRO, symbol: "CLROB" };
    store.reconcileRoster(1, [CLRO, alias], 1000);
    const jobs = Array.from({ length: 5 }, () => store.claim(1001, 100));
    assert.equal(jobs.filter(job => job.source === "sec").length, 1);
    for (const job of jobs) store.complete(job, 1002, { issuer: CLRO.cik });
    const prior = store.read(["CLRO", "CLROB"]);
    assert.equal(prior.companies[1].sec.value.issuer, CLRO.cik);
    store.enqueue("CLROB/1", "metrics", "next-session", 1002);
    store.reconcileRoster(2, [{ ...MEDS, symbol: "CLRO" }], 1003);
    assert.equal(store.read(["CLRO", "CLROB"]).companies[0].sec.state, "pending");
    assert.equal(store.read(["CLRO", "CLROB"]).companies[1].tracked, false);
    assert.equal(store.read(["CLRO"], { revision: prior.revision }).companies[0].sec.value.issuer, CLRO.cik);
    const newJobs = Array.from({ length: 3 }, () => store.claim(1004, 100));
    assert.ok(newJobs.every(job => job && !job.subject.startsWith("CLROB")));
    assert.equal(store.claim(1004, 100), undefined);
  } finally {
    store.close();
  }
});


test("prioritizes Scanner jobs and preserves saved data when a background ticker moves onto the roster", () => {
  const store = openCompanyRecordStore(":memory:");
  try {
    const now = 1000;
    store.reconcileBackgroundRoster([MEDS], now);
    assert.deepEqual(store.listTracked(), []);
    assert.equal(store.listBackground()[0].symbol, MEDS.symbol);
    const secondary = store.read([MEDS.symbol]).companies[0];
    assert.equal(secondary.tracked, false);
    assert.equal(secondary.background, true);

    store.reconcileRoster(1, [CLRO], now + 1);
    assert.equal(store.claim(now + 2, 60_000, "sec", true), undefined);
    const main = store.claim(now + 2, 60_000, "sec");
    assert.equal(main.subject, CLRO.cik);
    store.complete(main, now + 3, { current: "Scanner" });
    const extra = store.claim(now + 4, 60_000, "sec", true);
    assert.equal(extra.subject, MEDS.cik);
    store.complete(extra, now + 5, { current: "Background" });

    store.reconcileRoster(2, [CLRO, MEDS], now + 6);
    const promoted = store.read([MEDS.symbol]).companies[0];
    assert.equal(promoted.tracked, true);
    assert.equal(promoted.background, undefined);
    assert.equal(promoted.sec.value.current, "Background");
    assert.deepEqual(store.listBackground(), []);
  } finally { store.close(); }
});

test("replays morning and evening profile observations including legacy history and unknown float", () => {
  const store = openCompanyRecordStore(":memory:");
  try {
    store.reconcileRoster(1, [CLRO], 1000);
    const pending = [store.claim(1001,100),store.claim(1001,100),store.claim(1001,100)];
    const legacyProfile = {ticker:"CLRO",name:"ClearOne",currency:"USD",marketCapitalization:12};
    store.complete(pending.find(job => job.source === "profile"), 1002, legacyProfile);
    const legacy = store.readProfileHistory("CLRO",{asOf:1002}).observations[0];
    assert.equal(legacy.capture, "stored-profile");
    assert.equal(legacy.listing.cik, CLRO.cik);
    assert.equal(legacy.observedAt, 1002);

    const morning = {ticker:"BIG",exchange:"NASDAQ",name:"Big Company",ipo:"2002-01-01",currency:"USD",
      marketCapitalization:8600.5,shareOutstanding:100.2,floatingShare:81.04};
    assert.equal(store.recordProfileObservation("BIG", morning, 2000), true);
    assert.equal(store.recordProfileObservation("BIG", morning, 2000), false);
    const pinned = store.readProfileHistory("BIG",{asOf:2000});
    const evening = {...morning, marketCapitalization:8800.6,shareOutstanding:101.3,floatingShare:undefined};
    assert.equal(store.recordProfileObservation("BIG", evening, 3000), true);
    const later = store.readProfileHistory("BIG",{asOf:4000,limit:100});
    assert.equal(later.observations.length, 2);
    assert.equal(later.observations[0].marketCap.value, 8_800_600_000);
    assert.equal(later.observations[0].sharesOutstanding.value, 101_300_000);
    assert.equal(later.observations[0].tradableFloat.value, null);
    assert.equal(later.observations[0].listing.key, later.observations[1].listing.key);
    assert.equal(later.observations[1].tradableFloat.value, 81_040_000);
    assert.deepEqual(store.readProfileHistory("BIG",{asOf:2000}), pinned);
    assert.deepEqual(store.readProfileHistory("BIG",{asOf:4000,revision:pinned.revision}), pinned);
    assert.deepEqual(store.readProfileHistory("BIG",{asOf:1999}).observations, []);
    const liveProfile = {...legacyProfile,marketCapitalization:13};
    assert.ok(store.recordProfileObservation("CLRO", liveProfile, 4000, "scheduled"));
    store.enqueue(pending.find(job => job.source === "profile").subject, "profile", "week/check", 4000);
    const profileJob = [store.claim(4000,100,"finnhub"),store.claim(4000,100,"finnhub")].find(job => job.source === "profile");
    assert.ok(store.complete(profileJob,4001,liveProfile));
    const history = store.readProfileHistory("CLRO",{limit:100}).observations;
    assert.deepEqual(history.map(item => item.capture), ["provider", "stored-profile"]);
    assert.equal(history[0].acquisition, "scheduled");
    assert.equal(history[1].observedAt, 1002);
  } finally { store.close(); }
});


test("keeps empty profiles unknown and excludes a prior issuer from the current ticker observation across restart", () => {
  const folder = mkdtempSync(join(tmpdir(), "traderlink-profile-history-"));
  const path = join(folder, "company.sqlite");
  let store = openCompanyRecordStore(path);
  try {
    const profile = {ticker:"CLRO",name:"First Issuer",exchange:"NASDAQ",currency:"USD",marketCapitalization:15, floatingShare:2};
    store.reconcileRoster(1, [CLRO], 1000);
    const previous = store.activeProfileListing("CLRO");
    assert.ok(store.recordProfileObservation("CLRO", profile, 1001));
    const first = store.readProfileHistory("CLRO", {asOf:1001});
    assert.equal(first.current.marketCap.value, 15_000_000);

    assert.ok(store.recordProfileObservation("CLRO", {}, 1010, "scheduled"));
    assert.equal(store.readProfileHistory("CLRO", {asOf:1010}).current.tradableFloat.value, null);
    assert.equal(store.readProfileHistory("CLRO", {asOf:1010}).current.listing.key, first.current.listing.key);
    assert.equal(store.recordProfileObservation("UNKNOWN", {}, 1010), false);
    assert.ok(store.recordProfileObservation("OUTSIDE", {ticker:"OUTSIDE",name:"Outside",marketCapitalization:750}, 1010));
    assert.ok(store.recordProfileObservation("OUTSIDE", {}, 1011));
    assert.equal(store.readProfileHistory("OUTSIDE", {asOf:1011}).current.marketCap.value, null);

    store.reconcileRoster(2, [{symbol:"CLRO",cik:MEDS.cik}], 1020);
    assert.ok(store.recordProfileObservation("CLRO", profile, 1021, "scheduled", previous));
    const inTransition = store.readProfileHistory("CLRO", {asOf:1021});
    assert.equal(inTransition.current, null);
    assert.equal(inTransition.observations[0].listing.cik, CLRO.cik);

    assert.ok(store.recordProfileObservation("CLRO", {...profile,name:"Second Issuer",marketCapitalization:35}, 1025));
    assert.ok(store.recordProfileObservation("CLRO", profile, 1030, "scheduled", previous));
    const evening = store.readProfileHistory("CLRO", {asOf:1030});
    assert.equal(evening.observations[0].listing.cik, CLRO.cik);
    assert.equal(evening.current.listing.cik, MEDS.cik);
    assert.equal(evening.current.marketCap.value, 35_000_000);
    store.close();
    store = openCompanyRecordStore(path);
    assert.deepEqual(store.readProfileHistory("CLRO", {asOf:1001,revision:first.revision}), first);
    assert.deepEqual(store.readProfileHistory("CLRO", {asOf:1030}), evening);
  } finally {
    store.close();
    rmSync(folder, {recursive:true,force:true});
  }
});

test("reprioritizes comparable profile discrepancies without changing broad company coverage", () => {
  const store = openCompanyRecordStore(":memory:");
  try {
    const clock = Date.parse("2026-11-27T19:30:00Z");
    const backgrounds = [{symbol:"BIG",cik:null},{symbol:"MEGA",cik:null},{symbol:"FOREIGN",cik:null}];
    store.reconcileRoster(1, [CLRO], clock - 60_000);
    store.reconcileBackgroundRoster(backgrounds, clock - 60_000);
    for (let count = 0; count < 2; count++) {
      const job = store.claim(clock - 50_000, 120_000, "finnhub");
      store.complete(job, clock - 49_000, job.source === "profile"
        ? {ticker:"CLRO",name:"ClearOne Inc.",exchange:"NASDAQ",currency:"USD",marketCapitalization:20} : {});
    }
    for (const row of store.listBackground()) {
      store.enqueue(`${row.symbol}/${row.identity}`, "profile", "week/initial", clock - 40_000, -2);
    }
    for (let count = 0; count < 3; count++) {
      const job = store.claim(clock - 39_000, 120_000, "finnhub", true);
      const ticker = job.subject.split("/")[0];
      store.complete(job, clock - 38_000, {ticker,name:ticker,exchange:"NASDAQ NMS",marketCapitalization:3000,
        currency:ticker === "FOREIGN" ? "CAD" : "USD"});
    }
    const snapshot = {
      tradingDate:"2026-11-27", observedAtUtc:new Date(clock - 1000).toISOString(),
      source:"https://api.nasdaq.com/api/screener/stocks",
      listings:[
        {symbol:"CLRO",name:"ClearOne Inc. Common Stock",exchange:"NASDAQ",marketCapUsd:25_000_000,securityType:"COMMON"},
        {symbol:"BIG",name:"BIG Corp",exchange:"NASDAQ",marketCapUsd:900_000_000,securityType:"COMMON"},
        {symbol:"FOREIGN",name:"FOREIGN Corp",exchange:"NASDAQ",marketCapUsd:900_000_000,securityType:"COMMON"},
      ],
    };
    assert.equal(store.reconcileListingEvidence(snapshot, clock), true);
    assert.equal(store.reconcileListingEvidence(snapshot, clock+1), false);
    assert.equal(store.claim(clock, 120_000, "finnhub"), undefined);
    const refresh = store.claim(clock, 120_000, "finnhub", true);
    assert.equal(refresh.workKey, "listing-check/2026-11-27");
    assert.match(refresh.subject, /^BIG\//);
    assert.equal(store.claim(clock, 120_000, "finnhub", true), undefined);
    assert.deepEqual(store.listBackground().map(row=>row.symbol), ["BIG","FOREIGN","MEGA"]);
    assert.equal(store.qualifiedListingEvidence("BIG",clock).marketCapUsd, 900_000_000);
    assert.equal(store.qualifiedListingEvidence("BIG",clock+97*3600_000), null);
  } finally { store.close(); }
});
