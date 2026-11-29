import { chmodSync, lstatSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, isAbsolute } from "node:path";

const sourceUrl = "https://stockanalysis.com/stocks/earnings-calendar/";
const reportTimings = new Map([["Before Open", "before"], ["After Close", "after"], ["-", null]]);
const symbolPattern = /^[A-Z0-9][A-Z0-9./-]{0,23}$/u;

function validDay(day) {
  return typeof day === "string" && /^20\d{2}-\d{2}-\d{2}$/u.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
}

function validateBatch(batch, clock) {
  if (batch?.source !== sourceUrl || !Array.isArray(batch.rows) || !batch.weekday_counts ||
      typeof batch.weekday_counts !== "object" || Array.isArray(batch.weekday_counts)) return null;
  const checkedAt = Date.parse(batch.collected_at_utc);
  if (!Number.isFinite(checkedAt) || checkedAt < Date.UTC(2020, 0, 1) || checkedAt > clock + 60_000) return null;
  const days = new Map();
  for (const [day, count] of Object.entries(batch.weekday_counts)) {
    if (!validDay(day) || [0, 6].includes(new Date(day).getUTCDay()) ||
        !Number.isSafeInteger(count) || count < 0) return null;
    days.set(day, { count, rows: new Map() });
  }
  for (const row of batch.rows) {
    const date = days.get(row?.date);
    if (!date || !symbolPattern.test(row.ticker ?? "") || typeof row.ticker !== "string" || date.rows.has(row.ticker) ||
        typeof row.company_name !== "string" || !row.company_name.trim() || row.company_name.length > 512 ||
        !reportTimings.has(row.reports) ||
        ![row.revenue_est, row.eps_est].every(value => value === null || Number.isFinite(value))) return null;
    date.rows.set(row.ticker, row);
  }
  if ([...days.values()].some(day => day.rows.size !== day.count)) return null;
  return { checkedAt, days };
}

export function openCompanyEarnings(db, transaction) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_earnings_days (
      day TEXT PRIMARY KEY,
      row_count INTEGER NOT NULL CHECK (row_count >= 0)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS company_earnings_entries (
      day TEXT NOT NULL REFERENCES company_earnings_days(day),
      ticker TEXT NOT NULL,
      company_name TEXT NOT NULL,
      reports TEXT NOT NULL,
      revenue_est REAL,
      eps_est REAL,
      PRIMARY KEY (day, ticker)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS company_earnings_refresh (
      singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
      checked_at INTEGER NOT NULL
    ) STRICT;
  `);
  const addDay = db.prepare("INSERT OR IGNORE INTO company_earnings_days VALUES (?, ?)");
  const addRow = db.prepare("INSERT INTO company_earnings_entries VALUES (?, ?, ?, ?, ?, ?)");
  const daysInRange = db.prepare("SELECT day, row_count FROM company_earnings_days WHERE day BETWEEN ? AND ? ORDER BY day");
  const rowsInRange = db.prepare(`
    SELECT day AS date, ticker, company_name, reports, revenue_est, eps_est
    FROM company_earnings_entries WHERE day BETWEEN ? AND ? ORDER BY day, ticker
  `);
  const getRefresh = db.prepare("SELECT checked_at FROM company_earnings_refresh WHERE singleton = 1");
  const saveRefresh = db.prepare(`
    INSERT INTO company_earnings_refresh VALUES (1, ?)
    ON CONFLICT(singleton) DO UPDATE SET checked_at = max(checked_at, excluded.checked_at)
  `);
  const counts = (from, to) =>
    Object.fromEntries(daysInRange.all(from, to).map(({ day, row_count }) => [day, row_count]));

  return {
    ready() { return Boolean(getRefresh.get()); },
    status() {
      const checkedAt = getRefresh.get()?.checked_at;
      return { weekday_counts: counts("2000-01-01", "2099-12-31"),
        collected_at_utc: checkedAt === undefined ? null : new Date(checkedAt).toISOString() };
    },
    verify(from, to) {
      if (!validDay(from) || !validDay(to) || from > to) return null;
      return { weekday_counts: counts(from, to), rows: rowsInRange.all(from, to) };
    },
    append(body, clock = Date.now()) {
      const batch = validateBatch(body, clock);
      if (!batch || (!batch.days.size && !this.ready())) return null;
      return transaction(() => {
        let added_weekdays = 0, added_rows = 0;
        for (const [day, { count, rows }] of batch.days) {
          if (!addDay.run(day, count).changes) continue;
          added_weekdays++;
          for (const row of rows.values()) {
            addRow.run(day, row.ticker, row.company_name, row.reports, row.revenue_est, row.eps_est);
            added_rows++;
          }
        }
        saveRefresh.run(batch.checkedAt);
        return { added_weekdays, added_rows };
      });
    },
    read(range) {
      const rows = rowsInRange.all(range.from, range.to);
      return {
        ...range,
        source: "Stock Analysis",
        coveredDates: Object.keys(counts(range.from, range.to)),
        events: rows.map(row => ({
          date: row.date, symbol: row.ticker, companyName: row.company_name, timing: reportTimings.get(row.reports),
          quarter: null, year: null, epsEstimate: row.eps_est, epsActual: null,
          revenueEstimate: row.revenue_est, revenueActual: null,
        })),
      };
    },
  };
}

export async function startCompanyEarningsWriter(path, earnings) {
  if (!isAbsolute(path)) throw Error("The earnings writer requires an absolute socket path");
  const parent = lstatSync(dirname(path));
  if (!parent.isDirectory() || parent.uid !== process.getuid() || (parent.mode & 0o777) !== 0o700) {
    throw Error("The earnings writer socket requires a private runtime directory");
  }
  const maxBytes = 8_000_000;
  const server = createServer(async (request, response) => {
    response.setHeader("Content-Type", "application/json");
    response.setHeader("Cache-Control", "no-store");
    const reply = (status, body = {}) => { response.writeHead(status); response.end(JSON.stringify(body)); };
    try {
      const url = new URL(request.url, "http://localhost");
      if (request.method === "GET" && url.pathname === "/status") return reply(200, earnings.status());
      if (request.method === "GET" && url.pathname === "/verify") {
        const result = earnings.verify(url.searchParams.get("from"), url.searchParams.get("to"));
        return result ? reply(200, result) : reply(400);
      }
      if (request.method !== "POST" || url.pathname !== "/append") return reply(404);
      if (request.headers["content-type"] !== "application/json") return reply(415);
      const chunks = [];
      let size = 0;
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > maxBytes) {
          response.setHeader("Connection", "close");
          return reply(413);
        }
        chunks.push(chunk);
      }
      const result = earnings.append(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      return result ? reply(200, result) : reply(400);
    } catch (error) {
      return reply(error instanceof SyntaxError ? 400 : 503);
    }
  });
  server.requestTimeout = 15_000;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(path, () => { server.off("error", reject); resolve(); });
  });
  chmodSync(path, 0o600);
  return server;
}
