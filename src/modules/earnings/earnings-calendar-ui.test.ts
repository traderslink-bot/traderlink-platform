import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { EarningsCalendar } from "@/app/(dashboard)/earnings/earnings-calendar";

it("opens a report from the month, shows estimates, and loads both sides of a cross-month week", async () => {
  const today = "2026-11-30";
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const fetcher = vi.fn<typeof fetch>(async input => {
    const november = String(input).endsWith("2026-11");
    return Response.json({
      from: november ? "2026-11-01" : "2026-12-01",
      to: november ? "2026-11-30" : "2026-12-31",
      source: "Stock Analysis",
      coveredDates: november ? [today] : ["2026-12-02"],
      events: [{
        symbol: november ? "ABC" : "XYZ",
        companyName: november ? "Example Holdings Ltd." : undefined,
        date: november ? today : "2026-12-02",
        timing: "after", quarter: 3, year: 2027,
        epsEstimate: -0.3, epsActual: november ? 0 : null,
        revenueEstimate: 2_000_000, revenueActual: november ? 2_600_000 : null,
      }],
    });
  });
  vi.stubGlobal("fetch", fetcher);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  async function click(label: string) {
    const button = [...container.querySelectorAll("button")].find(item =>
      item.textContent === label || item.getAttribute("aria-label") === label);
    expect(button).toBeDefined();
    await act(async () => button!.click());
  }
  try {
    await act(async () => root.render(createElement(EarningsCalendar, {
      today, bounds: { first: "2026-10-31", last: "2027-01-31" },
    })));
    expect(container.querySelectorAll("button[aria-label*='Nov ']")).toHaveLength(30);
    expect(container.textContent).toContain("Stock Analysis");
    expect(container.querySelectorAll("button[aria-label*='outside coverage']")).toHaveLength(29);
    await click("Monday, Nov 30, 2026, 1 ticker");
    expect(container.querySelector("h2")?.textContent).toBe("Monday, Nov 30, 2026");
    expect(document.activeElement).toBe(container.querySelector("h2"));
    expect([...container.querySelectorAll("thead th")].map(cell => cell.textContent)).toEqual([
      "Ticker", "Company name", "EPS est.", "Revenue est.",
    ]);
    expect([...container.querySelectorAll("tbody tr th, tbody tr td")].map(cell => cell.textContent)).toEqual([
      "ABC", "Example Holdings Ltd.", "-0.3", "2M",
    ]);

    await click("Week");
    expect(container.querySelectorAll("section")).toHaveLength(7);
    expect(container.textContent).toContain("XYZ");
    const unknownCompany = [...container.querySelectorAll("tbody tr")].find(row => row.firstElementChild?.textContent === "XYZ");
    expect(unknownCompany?.children[1].textContent).toBe("—");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/earnings?month=2026-11", "/api/earnings?month=2026-12"]);

    await click("Month");
    await click("Next month");
    expect(container.querySelector("h2")?.textContent).toBe("December 2026");
    expect(container.querySelectorAll("button[aria-label*='Dec ']")).toHaveLength(31);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});

it("refreshes a visible day automatically when Finnhub updates an estimate", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-30T20:00:00Z"));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const today = "2026-11-30";
  const calendar = (epsEstimate: number | null) => Response.json({
    from: "2026-11-01", to: today, events: [{
      symbol: "ABC", date: today, timing: "after", quarter: 3, year: 2026,
      epsEstimate, epsActual: null, revenueEstimate: null, revenueActual: null,
    }],
  });
  const fetcher = vi.fn().mockImplementationOnce(async () => calendar(null)).mockImplementation(async () => calendar(0.7));
  vi.stubGlobal("fetch", fetcher);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(EarningsCalendar, {
      today, bounds: { first: "2026-10-31", last: "2027-01-31" },
    })));
    const day = [...container.querySelectorAll("button")].find(button => button.getAttribute("aria-current") === "date")!;
    await act(async () => day.click());
    expect(container.querySelector("tbody tr td:nth-child(3)")?.textContent).toBe("—");
    await act(async () => vi.advanceTimersByTimeAsync(120_000));
    expect(container.querySelector("tbody tr td:nth-child(3)")?.textContent).toBe("0.7");
    expect(fetcher).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
