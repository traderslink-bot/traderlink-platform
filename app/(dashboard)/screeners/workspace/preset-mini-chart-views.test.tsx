// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { WorkspaceSavedScanCard } from "./workspace-saved-scan-card";
import { WorkspaceCardSections } from "./scanner-stock-cards";
import type { WorkspaceSavedEntry } from "./broker-workspace-data";
import { DEFAULT_MARKET_EVENTS_SETTINGS } from "@/src/modules/scanner/live/market-events-settings";
import { ScreenerPressReleaseBoard } from "./screener-press-release-board";

vi.mock("@/app/dashboard-template", () => ({ DashboardPanel: ({children}:{children:ReactNode})=><section>{children}</section> }));
vi.mock("../../press-releases/press-release-actions", () => ({markPressReleaseRead:vi.fn()}));
vi.mock("../../press-releases/press-release-article-drawer", () => ({PressReleaseDrawer:()=>null,PressReleaseArticleContent:()=>null}));
vi.mock("../scanner-country-flag", () => ({ ScannerCountryFlag: () => null }));
vi.mock("../scanner-result-chart-controls", () => ({
  ResultChartTimeframe: ({symbol}:{symbol:string})=><select aria-label={symbol+" mini chart timeframe"}/>,
  ScanChartTimeframe: ()=><label>Scan timeframe<select aria-label="Timeframe for all mini charts"><option>1m</option></select></label>,
  ResultMiniChart: ({symbol}:{symbol:string})=><section aria-label={symbol+" mini chart"}/>,
}));

const rows = ["POM", "BENF"].map(symbol=>({
  symbol, exchange:"NYSE" as const, price:7.41, dayChange:12, belowHigh:null, volume:200_000,
  dayVolume:220_000, dollarVolume:24_000, marketCap:2_400_000, float:1_000_000, sortValue:null, matches:[-2.75],
}));
const entry: WorkspaceSavedEntry = {
  state:"ready", columns:[{metric:"rollingMove",label:"5m Price move",index:0}],
  result:{status:"open",total:2,eligible:2,incomplete:0,updatedAt:0,rows},
};

function click(root: HTMLElement, label: string) {
  const button = Array.from(root.querySelectorAll("button")).find(item=>item.getAttribute("aria-label")===label);
  expect(button).toBeDefined();
  return act(async()=>button!.click());
}

it("mounts only explicitly expanded Table charts and supports independent collapse in Two rows", async () => {
  const node = document.body.appendChild(document.createElement("div"));
  const root = createRoot(node);
  const draw = (view:"table"|"two-rows")=>act(async()=>root.render(
    <WorkspaceSavedScanCard label="Fixture" entry={entry} unavailable={false} retrying={false}
      view={view} onViewChange={()=>{}} now={0} onOpenChart={()=>{}}/>,
  ));
  const charts = () => [...node.querySelectorAll("[data-scanner-expanded-chart]")].map(row=>row.getAttribute("data-scanner-expanded-chart"));
  try {
    await draw("table");
    expect(charts()).toEqual([]);
    await click(node,"Expand POM mini chart");
    await click(node,"Expand BENF mini chart");
    expect(charts()).toEqual(["POM","BENF"]);
    await draw("two-rows");
    await click(node,"Collapse POM mini chart");
    expect(charts()).toEqual(["BENF"]);
    expect(node.textContent).toContain("5m Price move");
  } finally {
    await act(async()=>root.unmount());
    node.remove();
  }
});

it("keeps preset readings in Chart mode and honors the ordered optional Cards section", async () => {
  const node = document.body.appendChild(document.createElement("div"));
  const root = createRoot(node);
  const draw = (view:"cards"|"chart",sections:("chart"|"stats")[])=>act(async()=>root.render(
    <WorkspaceCardSections.Provider value={{sections,update:()=>{}}}>
      <WorkspaceSavedScanCard label="Fixture" entry={entry} unavailable={false} retrying={false}
        view={view} onViewChange={()=>{}} now={0} onOpenChart={()=>{}}/>
    </WorkspaceCardSections.Provider>,
  ));
  const chart = () => node.querySelector('[aria-label="POM mini chart"]');
  const stats = () => node.querySelector('dl[aria-label="Stats"]');
  try {
    await draw("cards",["stats"]);
    expect(chart()).toBeNull();
    await draw("cards",["stats","chart"]);
    expect(chart()!.compareDocumentPosition(stats()!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    await draw("cards",["chart","stats"]);
    expect(chart()!.compareDocumentPosition(stats()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await draw("chart",[]);
    expect(chart()).toBeTruthy();
    const timeframe = node.querySelector('[aria-label="POM mini chart timeframe"]');
    const news = timeframe?.previousElementSibling;
    expect(news?.hasAttribute("data-scanner-row-news")).toBe(true);
    expect(stats()?.textContent).toContain("5m Price move");
    expect(stats()?.textContent).toContain("-2.75%");
  } finally {
    await act(async()=>root.unmount());
    node.remove();
  }
});


it("shows previous-session Market Events headlines and times without a relative day label", async () => {
  const node = document.body.appendChild(document.createElement("div"));
  const root = createRoot(node);
  const articles = [{id:"news-pom",ticker:"POM",headline:"Company announces financing",isRead:false,
    marketCap:"$8M",publishedAt:"2026-11-27T14:00:00Z"}];
  const data = {
    articles,compactArticles:articles,headlineStatus:"ready" as const,setArticles:vi.fn(),dates:{today:"2026-11-30",previous:"2026-11-27"},setDates:vi.fn(),
    floatByTicker:{POM:1_200_000},exchangeByTicker:{POM:"NYSE" as const},halts:null,
    settings:{value:DEFAULT_MARKET_EVENTS_SETTINGS,change:vi.fn(),customized:false,reset:vi.fn()},haltCodeOptions:[],
  };
  const chart = () => node.querySelector('[aria-label="POM mini chart"]');
  try {
    await act(async()=>root.render(<ScreenerPressReleaseBoard data={data}/>));
    expect(chart()).toBeNull();
    expect(node.textContent).toContain("Company announces financing");
    expect(node.textContent).toContain("Market cap $8M");
    expect(node.textContent).toContain("9:00 AM");
    expect(node.textContent).not.toContain("Yesterday");
    await click(node,"Expand POM mini chart");
    expect(chart()).toBeTruthy();
    expect(node.textContent).toContain("Company announces financing");
    expect(node.textContent).toContain("More news");
  } finally {
    await act(async()=>root.unmount());
    node.remove();
  }
});
