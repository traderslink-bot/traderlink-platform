import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { openCompanyEarnings, startCompanyEarningsWriter } from "./company-earnings-store.mjs";

const company = { date: "2026-11-30", ticker: "ABC", company_name: "Example Inc.",
  reports: "Before Open", eps_est: 0, revenue_est: null };
const batch = { source: "https://stockanalysis.com/stocks/earnings-calendar/",
  collected_at_utc: "2026-11-29T17:00:00Z", weekday_counts: { "2026-11-30": 1, "2026-12-01": 0 }, rows: [company] };
const range = { from: "2026-11-01", to: "2026-12-31" };

function createStore() {
  const db = new DatabaseSync(":memory:");
  const transaction = action => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const value = action();
      db.exec("COMMIT");
      return value;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  };
  return { db, earnings: openCompanyEarnings(db, transaction) };
}

test("validates whole days and only writes missing dates in the company database", () => {
  const { db, earnings } = createStore();
  try {
    assert.equal(earnings.ready(), false);
    assert.equal(earnings.append({ ...batch, rows: [] }), null);
    assert.equal(earnings.ready(), false);
    db.exec("CREATE TRIGGER block_earnings BEFORE INSERT ON company_earnings_entries BEGIN SELECT RAISE(ABORT, 'fixture'); END");
    assert.throws(() => earnings.append(batch), /fixture/);
    assert.deepEqual(earnings.status().weekday_counts, {});
    db.exec("DROP TRIGGER block_earnings");
    assert.deepEqual(earnings.append(batch), { added_weekdays: 2, added_rows: 1 });
    assert.deepEqual(earnings.append({ ...batch, rows: [{ ...company, company_name: "Replacement" }] }),
      { added_weekdays: 0, added_rows: 0 });
    assert.deepEqual(earnings.status().weekday_counts, batch.weekday_counts);
    assert.deepEqual({ ...earnings.verify(range.from, range.to).rows[0] }, company);
    const month = earnings.read(range);
    assert.deepEqual(month.coveredDates, ["2026-11-30", "2026-12-01"]);
    assert.equal(month.source, "Stock Analysis");
    assert.equal(month.events[0].companyName, "Example Inc.");
    assert.equal(month.events[0].epsEstimate, 0);
  } finally { db.close(); }
});

test("imports and verifies through an owner-only Unix socket", async () => {
  const dir = mkdtempSync(join(tmpdir(), "company-earnings-socket-"));
  const socketPath = join(dir, "db.sock");
  const { db, earnings } = createStore();
  let server;
  function fetch(path, payload) {
    return new Promise((resolve, reject) => {
      const method = payload ? "POST" : "GET";
      const body = payload ? JSON.stringify(payload) : undefined;
      const headers = payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) } : {};
      const req = request({ socketPath, path, method, headers }, res => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", chunk => { data += chunk; });
        res.on("end", () => resolve({ status: res.statusCode, data: JSON.parse(data) }));
      });
      req.on("error", reject);
      req.end(body);
    });
  }
  try {
    server = await startCompanyEarningsWriter(socketPath, earnings);
    assert.equal(statSync(socketPath).mode & 0o777, 0o600);
    assert.equal((await fetch("/append", batch)).status, 200);
    assert.deepEqual((await fetch("/verify?from=2026-11-30&to=2026-12-01")).data.rows, [company]);
    assert.equal((await fetch("/verify?from=bad&to=2026-12-01")).status, 400);
    assert.equal((await fetch("/append", { ...batch, rows: [company, company] })).status, 400);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    db.close();
    rmSync(dir, { recursive: true });
  }
});
