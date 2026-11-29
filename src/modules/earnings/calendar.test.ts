import { describe, expect, it } from "vitest";
import { calendarBounds, calendarDays, earningsMonthRange, earningsToday, normalizeEarnings } from "./calendar.mjs";

describe("earnings calendar dates", () => {
  it("uses Eastern dates for the view and the observed UTC history cutoff for Finnhub", () => {
    const now = new Date("2026-11-29T03:00:00Z");
    expect(earningsToday(now)).toBe("2026-11-28");
    expect(calendarBounds(now)).toEqual({ first: "2026-10-30", last: "2027-01-31" });
    expect(earningsMonthRange("2026-10", now)).toEqual({ from: "2026-10-30", to: "2026-10-31" });
    expect(earningsMonthRange("2027-01", now)).toEqual({ from: "2027-01-01", to: "2027-01-31" });
    expect(earningsMonthRange("2026-09", now)).toBeNull();
    expect(earningsMonthRange("2027-02", now)).toBeNull();
    expect(earningsMonthRange("2026-13", now)).toBeNull();
  });

  it("covers every date in a leap month and in a week across New Year's", () => {
    const leap = calendarDays("2028-02-29", "month");
    expect(leap[0]).toBe("2028-01-30");
    expect(leap).toContain("2028-02-29");
    expect(leap.at(-1)).toBe("2028-03-04");
    expect(calendarDays("2026-12-31", "week")).toEqual([
      "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02",
    ]);
  });
});

describe("Finnhub earnings response", () => {
  const range = { from: "2026-12-01", to: "2026-12-31" };

  it("preserves zero and negative numbers, unknown timing, and distinct periods", () => {
    const common = { symbol: "ABC", date: "2026-12-02", year: 2026 };
    const calendar = normalizeEarnings({ earningsCalendar: [
      { ...common, hour: "dmh", quarter: 3, epsEstimate: -0.2, epsActual: 0, revenueActual: 45 },
      { ...common, hour: "dmh", quarter: 3, epsEstimate: -0.2, epsActual: 0, revenueActual: 45 },
      { ...common, hour: "", quarter: 4, epsEstimate: "0.5" },
      { ...common, date: "2027-01-01" },
      { ...common, date: "2026-12-00" },
      null,
    ] }, range);
    expect(calendar).toEqual({ ...range, events: [
      { ...common, timing: "during", quarter: 3, epsEstimate: -0.2, epsActual: 0, revenueEstimate: null, revenueActual: 45 },
      { ...common, timing: null, quarter: 4, epsEstimate: null, epsActual: null, revenueEstimate: null, revenueActual: null },
    ] });
  });

  it("distinguishes an empty response from an invalid one", () => {
    expect(normalizeEarnings({ earningsCalendar: [] }, range)).toEqual({ ...range, events: [] });
    expect(() => normalizeEarnings({ error: "Unavailable" }, range)).toThrow("Invalid earnings calendar");
  });
});
