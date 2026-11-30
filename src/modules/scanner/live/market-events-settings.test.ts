import { expect, it } from "vitest";
import {
  DEFAULT_MARKET_EVENTS_SETTINGS as defaults, filterMarketEventsHalts, marketEventsNewsUrl, parseMarketEventsCap,
} from "./market-events-settings";

it("filters halts by listing eligibility, toggle and exact cap boundaries", () => {
  const rows = [
    { ticker: "FAST", chartExchange: "NASDAQ", marketCap: 9_999_999 },
    { ticker: "STOP", chartExchange: "NYSE", marketCap: 10_000_000 },
    { ticker: "OTHER", chartExchange: "NASDAQ", marketCap: 1_000_000 },
    { ticker: "AMEX", chartExchange: "AMEX", marketCap: 1_000_000 },
    { ticker: "UNKW", chartExchange: null, marketCap: 1_000_000 },
  ];
  expect(filterMarketEventsHalts(rows, defaults)).toEqual(rows.slice(0, 2));
  expect(filterMarketEventsHalts(rows, { ...defaults, showHalts: false })).toEqual([]);
  expect(filterMarketEventsHalts(rows, { ...defaults, haltCap: { choice: "10", min: "", max: "" } })).toEqual(rows.slice(0, 1));
  expect(filterMarketEventsHalts(rows, { ...defaults, haltCap: { choice: "custom", min: "10", max: "10" } })).toEqual(rows.slice(1, 2));
});

it("routes all news through the existing headline endpoint and sends filters in millions", () => {
  expect(marketEventsNewsUrl(defaults)).toContain("channel=news_filtered");
  const url = new URL(marketEventsNewsUrl({ ...defaults, scannerOnly: false, newsType: "sec",
    newsCap: { choice: "custom", min: "10.5", max: "500" } }), "http://localhost");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    view: "expanded-summary", channel: "all", newsType: "sec", minCap: "10.5", maxCap: "500",
  });
  expect(parseMarketEventsCap("500.01")).toBeNull();
});

it("filters by the configured feed's codes and keeps all codes visible by default", () => {
  const rows = [
    { ticker: "NEWS", chartExchange: "NASDAQ", reasonCode: "T1" },
    { ticker: "PAUS", chartExchange: "NYSE", reasonCode: "M" },
  ];
  const codes = ["T1", "M"];
  expect(filterMarketEventsHalts(rows, defaults, codes)).toEqual(rows);
  expect(filterMarketEventsHalts(rows, { ...defaults, haltCodes: ["M"] }, codes)).toEqual(rows.slice(1));
  expect(filterMarketEventsHalts(rows, { ...defaults, haltCodes: ["NYSE LULD"] }, codes)).toEqual(rows);
});
