// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

vi.mock("@/app/dashboard-template",()=>({DashboardPanel:({children}:{children:ReactNode})=>createElement("section",null,children)}));
vi.mock("@/app/(dashboard)/press-releases/press-release-actions",()=>({markPressReleaseRead:vi.fn()}));
import { eligibleCompactMarketEvents, pressReleaseMarketCapValue } from "@/src/modules/news/server/market-events-cap";
import { ScreenerPressReleaseBoard, useMarketEventsData, selectCompactArticles, tradeResumeHasPassedToday } from "@/app/(dashboard)/screeners/screener-press-release-board";

beforeAll(()=>{(globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT=true;});
let root:Root|null=null;
afterEach(async()=>{vi.useRealTimers();vi.unstubAllGlobals();if(root)await act(async()=>root!.unmount());root=null;document.body.replaceChildren();});

const article=(id:string,ticker:string,publishedAt:string,routeTag="default")=>({
  id,ticker,headline:`Headline ${id}`,marketCap:"$12M",isRead:false,publishedAt,
  articleText:"Full stored article text.",eventType:"press_release",negatives:[],positives:["Material update"],
  publicPath:`/news/${ticker}/${id}`,riskFlags:[],routeTag,sourceUrl:"https://example.com/source",
  summary:"Short summary.",summaryUnavailable:false,supportResistanceLevels:[],
});

it("distinguishes future and reached trade-resume times in Eastern time",()=>{
  const now=new Date("2026-11-05T16:00:00.000Z");
  expect(tradeResumeHasPassedToday("10:59:59",now)).toBe(true);
  expect(tradeResumeHasPassedToday("11:00:01",now)).toBe(false);
});

it("keeps at most ten compact releases while preferring today",()=>{
  const previous=[article("old-1","OLD1","2026-11-04T15:30:00.000Z"),article("old-2","OLD2","2026-11-04T14:30:00.000Z"),article("old-3","OLD3","2026-11-04T13:30:00.000Z")];
  expect(selectCompactArticles([article("today-1","NEW1","2026-11-05T15:30:00.000Z"),...previous],{today:"2026-11-05",previous:"2026-11-04"}).map(item=>item.id)).toEqual(["today-1","old-1","old-2","old-3"]);
  expect(selectCompactArticles([article("today-3","NEW3","2026-11-05T16:30:00.000Z"),article("today-2","NEW2","2026-11-05T16:00:00.000Z"),article("today-1","NEW1","2026-11-05T15:30:00.000Z"),...previous],{today:"2026-11-05",previous:"2026-11-04"}).map(item=>item.id)).toEqual(["today-3","today-2","today-1","old-1","old-2","old-3"]);
});

it("excludes compact-card releases at or above the configured market-cap boundary",()=>{
  const date="2026-11-05T15:30:00.000Z",dates={today:"2026-11-05",previous:null};
  const low={...article("low","LOW",date),marketCap:"$199.9M"};
  const boundary={...article("boundary","BOUNDARY",date),marketCap:"$200M"};
  const high={...article("high","HIGH",date),marketCap:"1.2B"};
  const unknown={...article("unknown","UNKNOWN",date),marketCap:null};
  expect(pressReleaseMarketCapValue("$12.5M")).toBe(12_500_000);
  expect(selectCompactArticles([low,boundary,high,unknown],dates,new Set(eligibleCompactMarketEvents([low,boundary,high,unknown],200_000_000))).map(item=>item.id)).toEqual(["low","unknown"]);
});

it("settles an unavailable news read while keeping live halts and recovering on the next good response",async()=>{
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-05T15:31:00.000Z"));
  const release=article("recovery","LIVE","2026-11-05T15:30:00.000Z");
  let status=403;
  vi.stubGlobal("fetch",vi.fn(async(input:RequestInfo|URL)=>{
    if(String(input).startsWith("/api/platform/news/workspace-floats?")) return Response.json({});
    return status===200 ? Response.json({
      articles:[release],compactArticleIds:[release.id],easternDate:"2026-11-05",
    }) : Response.json({status:"unavailable"},{status});
  }));
  function MarketEvents() {
    const data=useMarketEventsData();
    return createElement(ScreenerPressReleaseBoard,{data,managedActiveHalts:[{
      id:"halt",ticker:"PAUS",market:"NASDAQ",haltTimeEt:"10:30:00",reasonCode:"T1",
      reason:"News pending",quoteTimeEt:null,tradeTimeEt:null,halted:true,
    }]});
  }
  const container=document.createElement("div");document.body.append(container);root=createRoot(container);
  await act(async()=>root!.render(createElement(MarketEvents)));
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Press releases unavailable.");
  expect(container.querySelector('[aria-label="Loading market events"]')).toBeNull();
  expect(container.querySelector('[aria-label="Current halts"]')?.textContent).toContain("PAUS");
  expect(container.textContent).not.toContain("More news");

  status=200;
  await act(async()=>{await vi.advanceTimersByTimeAsync(30_000);});
  expect(container.textContent).toContain("Headline recovery");
  expect(container.textContent).not.toContain("Press releases unavailable.");

  status=503;
  await act(async()=>{await vi.advanceTimersByTimeAsync(30_000);});
  expect(container.textContent).toContain("Headline recovery");

  status=403;
  await act(async()=>{await vi.advanceTimersByTimeAsync(30_000);});
  expect(container.textContent).not.toContain("Headline recovery");
  expect(container.textContent).toContain("Press releases unavailable.");
  expect(container.querySelector('[aria-label="Current halts"]')?.textContent).toContain("PAUS");
});

it("combines active halts with three PRs and uses one drawer for lists and article reading",async()=>{
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-05T15:31:00.000Z"));
  const scanner=[
    article("today-1","AAA","2026-11-05T15:30:00.000Z"),
    article("today-2","BBB","2026-11-05T14:30:00.000Z"),
    article("today-3","CCC","2026-11-05T13:30:00.000Z"),
    article("today-4","DDD","2026-11-05T12:30:00.000Z"),
    article("previous-1","OLD","2026-11-04T15:30:00.000Z"),
  ];
  const under30=[article("cap-1","CAP","2026-11-05T16:00:00.000Z","market_cap_under_30m")];
  const fetch=vi.fn(async(input:RequestInfo|URL)=>{
    const url=String(input);
    if(url==="/api/market-halts/current")return Response.json({tradingDate:"2026-11-05",updatedAtUtc:"2026-11-05T15:00:00Z",rows:[
      {id:"active",ticker:"HALT",market:"NASDAQ",haltTimeEt:"10:30:00",reasonCode:"LUDP",reason:"Pause",quoteTimeEt:"10:35:00",tradeTimeEt:"10:40:00",chartExchange:null,source:"nasdaq",sourceUrl:"https://example.com/halts"},
      {id:"resumed",ticker:"DONE",market:"NASDAQ",haltTimeEt:"09:30:00",reasonCode:"LUDP",reason:"Pause",quoteTimeEt:"09:35:00",tradeTimeEt:"09:40:00",chartExchange:null,source:"nasdaq",sourceUrl:"https://example.com/halts"},
    ]});
    if(url.includes("channel=market_cap_under_30m"))return Response.json({articles:under30,easternDate:"2026-11-05",previousTradingDate:"2026-11-04"});
    if(url.includes("view=recent"))return Response.json({articles:scanner,since:"2026-11-03T15:31:00.000Z",next:null});
    if(url.includes("view=expanded-summary"))return Response.json({articles:scanner,compactArticleIds:scanner.map(item=>item.id),easternDate:"2026-11-05",previousTradingDate:"2026-11-04"});
    if(url.startsWith("/api/platform/news/workspace-floats?"))return Response.json({exchanges:{AAA:"NASDAQ",BBB:"NYSE",CCC:"NASDAQ"},floats:{AAA:{shares:500000},BBB:{shares:600000},CCC:{shares:700000}}});
    if(url.includes("articleId=cap-1"))return Response.json({article:under30[0]});
    throw Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal("fetch",fetch);
  const onOpenChart=vi.fn();
  function TestMarketEvents() {
    const data=useMarketEventsData(false);
    return createElement(ScreenerPressReleaseBoard,{onOpenChart,data});
  }
  const container=document.createElement("div");document.body.append(container);root=createRoot(container);
  await act(async()=>{root!.render(createElement(TestMarketEvents));});
  await act(async()=>{await Promise.resolve();await Promise.resolve();});

  expect(container.textContent).toContain("Market Events");
  expect(container.textContent).toContain("HALT");
  expect(container.textContent).toContain("HALT · LUDP");
  expect(container.textContent).toContain("Quote 10:35 ET");
  expect(container.textContent).toContain("Trade 10:40 ET");
  expect(container.textContent).not.toContain("DONE");
  expect(container.textContent).toContain("Headline today-1");
  expect(container.textContent).toContain("Headline today-3");
  expect(container.textContent).toContain("Headline today-4");
  expect(container.textContent).toContain("Headline previous-1");
  expect(container.textContent).not.toContain("All News");
  expect(container.textContent).toContain("More news");
  const haltRegion=container.querySelector('[aria-label="Current halts"]') as HTMLElement;
  const prRegion=container.querySelector('[aria-label="Latest News Scanner releases"]') as HTMLElement;
  expect(haltRegion).not.toBeNull();
  expect(prRegion).not.toBeNull();
  expect(getComputedStyle(haltRegion).maxHeight).toBe("90px");
  expect(getComputedStyle(haltRegion).marginBottom).toBe("10px");
  expect(getComputedStyle(container.querySelector('[data-market-events-fill-card]') as HTMLElement).height).toBe("auto");
  expect(getComputedStyle(prRegion).maxHeight).toBe("none");
  expect(getComputedStyle(prRegion).overflowX).toBe("auto");
  expect(getComputedStyle(prRegion).overflowY).toBe("auto");
  expect(prRegion.textContent).not.toMatch(/\d{1,2}:\d{2} (?:AM|PM) ET/u);
  await act(async()=>{(container.querySelector('[aria-label="Open AAA chart only"]') as HTMLElement).click();});
  expect(onOpenChart).toHaveBeenCalledWith({symbol:"AAA",exchange:"NASDAQ",addChart:false});
  expect(container.querySelector('[aria-label="Open SPY chart only"]')).toBeNull();
  expect(container.textContent).toContain("Float 500K");
  const tickerWithoutExchange=container.querySelector('[aria-label="Open DDD chart only"]') as HTMLElement;
  expect(tickerWithoutExchange).not.toBeNull();
  await act(async()=>tickerWithoutExchange.click());
  expect(onOpenChart).toHaveBeenLastCalledWith({symbol:"DDD",addChart:false});

  const viewAll=[...container.querySelectorAll("button")].find(button=>button.textContent==="More news") as HTMLElement;
  expect(viewAll.closest('[aria-label="Latest News Scanner releases"]')).not.toBeNull();
  await act(async()=>viewAll.click());
  const drawer=document.body.querySelector('[role="dialog"][aria-label="Recent News"]')!;
  expect(drawer).not.toBeNull();
  expect(drawer.textContent).toMatch(/\d{1,2}:\d{2} (?:AM|PM) ET/u);
  expect(drawer.querySelector('[aria-label="News Scanner articles"]')?.querySelectorAll("button")).toHaveLength(5);

  const underTab=drawer.querySelector('[role="tab"][aria-label="Under $30M Market Cap"]') as HTMLElement;
  expect(underTab.textContent).toContain("Under $30M");
  expect(underTab.textContent).toContain("Market Cap");
  await act(async()=>underTab.click());
  await act(async()=>{await Promise.resolve();await Promise.resolve();});
  expect(drawer.textContent).toContain("Headline cap-1");
  await act(async()=>([...drawer.querySelectorAll("button")].find(button=>button.textContent?.includes("Headline cap-1")) as HTMLElement).click());
  await act(async()=>{await Promise.resolve();await Promise.resolve();});
  expect(drawer.textContent).not.toContain("Full stored article text.");
  expect(drawer.textContent).toContain("Short summary.");
  expect(drawer.querySelectorAll('[role="dialog"]')).toHaveLength(0);
  await act(async()=>([...drawer.querySelectorAll("button")].find(button=>button.textContent?.includes("Back to list")) as HTMLElement).click());
  expect(drawer.textContent).toContain("Headline cap-1");
});


it("opens Market Events settings from the title and applies all news and hidden halts", async () => {
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("workspace-floats")) return Response.json({});
    const item = article("all-feed", "NEWS", "2026-11-05T15:30:00.000Z");
    return Response.json({ articles: url.includes("channel=all") ? [item] : [], easternDate: "2026-11-05" });
  });
  vi.stubGlobal("fetch", fetch);
  const ownerKey = "market-events-test";
  const key = `traderslink.market-events.v1:${ownerKey}`;
  localStorage.removeItem(key);
  function MarketEvents() {
    const data = useMarketEventsData(true, true, ownerKey, ["T1", "LUDP"]);
    return createElement(ScreenerPressReleaseBoard, { data, managedActiveHalts: [{
      id: "active", ticker: "HALT", market: "NASDAQ", haltTimeEt: "10:30:00", reasonCode: "LUDP",
      reason: "Pause", quoteTimeEt: null, tradeTimeEt: null,
    }] });
  }
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  try {
    await act(async () => root!.render(createElement(MarketEvents)));
    expect(container.querySelector('[aria-label="Current halts"]')).not.toBeNull();
    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label="Market Events settings"]')!;
    expect(trigger.previousElementSibling?.getAttribute("aria-label")).toBe("Explain Market Events");
    await act(async () => trigger.click());
    const drawer = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Market Events settings"]')!;
    expect(drawer).not.toBeNull();
    const definitions = drawer.querySelector<HTMLAnchorElement>('a[aria-label^="Halt Code Definitions"]');
    expect(definitions?.getAttribute("target")).toBe("_blank");
    expect(definitions?.getAttribute("href")).toBe("https://nasdaqtrader.com/Trader.aspx?id=TradeHaltCodes");
    const codes = [...drawer.querySelectorAll<HTMLElement>('[role="combobox"]')]
      .find(element => element.textContent === "All supported codes")!;
    expect(codes).toBeDefined();
    await act(async () => { codes.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 })); });
    const list = document.body.querySelector('[role="listbox"]')!;
    const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map(option => option.textContent)).toEqual(["Select all", "T1", "LUDP"]);
    await act(async () => options[1].click());
    expect(codes.textContent).toBe("LUDP");
    await act(async () => {
      list.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    const switches = drawer.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect(switches).toHaveLength(2);
    await act(async () => { switches[0].click(); switches[1].click(); });
    const apply = [...drawer.querySelectorAll("button")].find(button => button.textContent === "Apply")!;
    await act(async () => apply.click());
    expect(container.querySelector('[aria-label="Current halts"]')).toBeNull();
    expect(container.querySelector('[aria-label="Latest news"]')?.textContent).toContain("Headline all-feed");
    expect(JSON.parse(localStorage.getItem(key) ?? "{}")).toMatchObject({ scannerOnly: false, showHalts: false, haltCodes: ["LUDP"] });
  } finally {
    localStorage.removeItem(key);
  }
});
