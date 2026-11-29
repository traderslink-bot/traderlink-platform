const exchangeDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });
const monthFormat = /^20\d{2}-(0[1-9]|1[0-2])$/u;

export function earningsToday(now = new Date()) {
  return exchangeDate.format(now);
}

export function addDays(day, amount) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function shiftMonth(month, amount) {
  const first = new Date(month + "-01");
  first.setUTCMonth(first.getUTCMonth() + amount);
  return first.toISOString().slice(0, 7);
}

export function calendarBounds(now = new Date()) {
  const today = earningsToday(now);
  const month = today.slice(0, 7);
  return {
    first: addDays(now.toISOString().slice(0, 10), -30),
    last: addDays(shiftMonth(month, 3) + "-01", -1),
  };
}

export function earningsMonthRange(month, now = new Date()) {
  if (!monthFormat.test(month)) return null;
  const { first, last } = calendarBounds(now);
  if (month < first.slice(0, 7) || month > last.slice(0, 7)) return null;
  const start = month + "-01";
  return {
    from: start < first ? first : start,
    to: addDays(shiftMonth(month, 1) + "-01", -1),
  };
}

export function firstWeekDay(day) {
  return addDays(day, -new Date(day).getUTCDay());
}

export function calendarDays(day, view) {
  if (view === "day") return [day];
  if (view === "week") return Array.from({ length: 7 }, (_, index) => addDays(firstWeekDay(day), index));
  const month = day.slice(0, 7);
  const start = month + "-01";
  const first = firstWeekDay(start);
  const last = addDays(shiftMonth(month, 1) + "-01", -1);
  const end = addDays(firstWeekDay(last), 6);
  const length = (Date.parse(end) - Date.parse(first)) / 86_400_000 + 1;
  return Array.from({ length }, (_, index) => addDays(first, index));
}

const number = value => typeof value === "number" && Number.isFinite(value) ? value : null;
const timing = hour => hour === "bmo" ? "before" : hour === "amc" ? "after" : hour === "dmh" ? "during" : null;

export function normalizeEarnings(payload, range) {
  if (!Array.isArray(payload?.earningsCalendar)) throw Error("Invalid earnings calendar");
  const events = new Map();
  for (const row of payload.earningsCalendar) {
    if (!row || typeof row.symbol !== "string" || !/^[A-Z0-9][A-Z0-9.\/-]{0,23}$/u.test(row.symbol) ||
      typeof row.date !== "string" || !/^20\d{2}-\d{2}-\d{2}$/u.test(row.date) || row.date < range.from ||
      row.date > range.to || !Number.isFinite(Date.parse(row.date)) || addDays(row.date, 0) !== row.date) continue;
    const event = {
      symbol: row.symbol,
      date: row.date,
      timing: timing(row.hour),
      quarter: Number.isInteger(row.quarter) && row.quarter >= 1 && row.quarter <= 4 ? row.quarter : null,
      year: Number.isInteger(row.year) && row.year >= 1900 && row.year <= 2200 ? row.year : null,
      epsEstimate: number(row.epsEstimate),
      epsActual: number(row.epsActual),
      revenueEstimate: number(row.revenueEstimate),
      revenueActual: number(row.revenueActual),
    };
    events.set(JSON.stringify(event), event);
  }
  return { ...range, events: [...events.values()].sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol)) };
}
