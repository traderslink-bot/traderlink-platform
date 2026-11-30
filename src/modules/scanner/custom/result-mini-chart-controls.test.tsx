// @vitest-environment jsdom
import {act} from "react";
import {createRoot} from "react-dom/client";
import {expect,it,vi} from "vitest";
import {EMPTY_SCAN} from "./definition";
import {defaultResultTimeframe, ResultMiniChart, ScanChartScope, ScanChartTimeframe} from "@/app/(dashboard)/screeners/scanner-result-chart-controls";

vi.mock("next/dynamic",()=>({default:()=>({symbol,timeframe}:{symbol:string;timeframe:string})=><output>{symbol}/{timeframe}</output>}));

it("uses the explicit setup timeframe only when rules agree",()=>{
  const rule={metric:"price" as const,minimum:1,maximum:null,studyFrame:"15m" as const};
  expect(defaultResultTimeframe({...EMPTY_SCAN,rules:[rule]})).toBe("15m");
  expect(defaultResultTimeframe({...EMPTY_SCAN,rules:[rule,{...rule,studyFrame:"1W"}]})).toBe("1m");
  expect(defaultResultTimeframe({...EMPTY_SCAN,rules:[{...rule,studyFrame:"4h"}]})).toBe("1m");
});

it("keeps ticker overrides on reorder and scan switches and resets them together",async()=>{
  (globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
  const node=document.createElement("div");
  const root=createRoot(node);
  const render=(id:string,symbols:string[])=>act(()=>root.render(<ScanChartScope scanId={id}><ScanChartTimeframe/>
    {symbols.map(symbol=><ResultMiniChart key={symbol} symbol={symbol}/>)}</ScanChartScope>));
  const choose=(label:string,value:string)=>act(()=>{
    const select=node.querySelector<HTMLSelectElement>('select[aria-label="'+label+'"]')!;
    select.value=value;select.dispatchEvent(new Event("change",{bubbles:true}));
  });
  const values=()=>[...node.querySelectorAll("output")].map(el=>el.textContent);
  try {
    localStorage.setItem("traderslink.scanner.mini-chart.first","4h");
    await render("first",["MEDS","CLRO"]);
    expect(values()).toEqual(["MEDS/1m","CLRO/1m"]);
    const select = node.querySelector<HTMLSelectElement>('select[aria-label="Timeframe for all mini charts"]')!;
    expect([...select.options].map(option=>option.value)).toEqual(["1m","5m","15m"]);
    await choose("Timeframe for all mini charts","5m");
    await choose("MEDS mini chart timeframe","15m");
    await render("other",["MEDS"]); expect(values()).toEqual(["MEDS/1m"]);
    await render("first",["CLRO","MEDS"]);expect(values()).toEqual(["CLRO/5m","MEDS/15m"]);
    await act(()=>node.querySelector("button")!.click());
    expect(values()).toEqual(["CLRO/5m","MEDS/5m"]);
    expect(localStorage.getItem("traderslink.scanner.mini-chart.first")).toBe("5m");
  } finally {await act(()=>root.unmount());localStorage.clear();}
});

it("shows custom result charts in all views while retaining rank and expansion by symbol",async()=>{
  const {CustomScanResults}=await import("@/app/(dashboard)/scanners/custom-scan-results");
  const node=document.createElement("div");
  const root=createRoot(node);
  const render=(mode:"table"|"cards"|"chart"|"two-rows",symbols:string[],cardChart:"off"|"above"|"below"="off")=>
    act(()=>root.render(<ScanChartScope scanId="rows"><CustomScanResults mode={mode} cardChart={cardChart}
      definition={EMPTY_SCAN} result={{status:"open",eligible:2,total:2,incomplete:0,updatedAt:1,rows:symbols.map(symbol=>({
        symbol,exchange:"NASDAQ",dayVolume:1000,price:4,dayChange:35,marketCap:10000000,float:3000000,
        volume:1000,dollarVolume:4000,belowHigh:0,sortValue:35,matches:[],matchSummary:"35% move"
      }))}} error="" onChart={()=>{}}/></ScanChartScope>));
  const tickers=["CLRO","MEDS"];
  const count=()=>node.querySelectorAll("output").length;
  try {
    await render("table",tickers);expect(count()).toBe(0);
    for(const symbol of tickers) await act(()=>node.querySelector<HTMLButtonElement>(`[aria-label="Show ${symbol} chart in results"]`)!.click());
    await render("two-rows",[...tickers].reverse());expect([...node.querySelectorAll("output")].map(el=>el.textContent)).toEqual(["MEDS/1m","CLRO/1m"]);
    await render("cards",tickers);expect(count()).toBe(0);
    await render("cards",tickers,"below");expect(count()).toBe(2);
    await render("chart",tickers);expect(count()).toBe(2);
    expect(node.querySelector("article")?.textContent).toContain("35% move");
  } finally {await act(()=>root.unmount());}
});
