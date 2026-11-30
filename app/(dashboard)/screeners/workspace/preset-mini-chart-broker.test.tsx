// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { easternClock } from "@/src/modules/scanner/live/sessions";
import { miniChartHistory, miniChartWindow } from "@/src/modules/scanner/alpaca/mini-chart-history";
import { sharedChartStream, type ChartStreamHandle } from "../../charts/shared-chart-data";
import { WorkspaceBrokerChartProvider } from "../../charts/workspace-broker-chart-context";
import { ScanChartScope } from "../scanner-result-chart-controls";
import { ScannerPresetMiniChart } from "../scanner-preset-chart-view";

it("loads only broker history for visible Workspace minis and borrows a matching primary stream", async () => {
  const generation = "a".repeat(64);
  const requests: string[] = [];
  const sockets: Socket[] = [];
  const observerCallbacks: IntersectionObserverCallback[] = [];
  const targets = new Set<Element>();
  const now = Date.now();
  class Observer {
    constructor(callback: IntersectionObserverCallback) { observerCallbacks.push(callback); }
    observe(element: Element) { targets.add(element); }
    unobserve(element: Element) { targets.delete(element); }
    disconnect() {}
  }
  class Socket extends EventTarget {
    close = vi.fn();
    constructor(readonly url: string) { super(); sockets.push(this); }
  }
  const context = vi.spyOn(HTMLCanvasElement.prototype,"getContext").mockImplementation(function(this:HTMLCanvasElement) {
    return new Proxy({canvas:this,measureText:()=>({width:12,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2})},{
      get: (object,key) => Reflect.has(object,key) ? Reflect.get(object,key) : ()=>{},
    }) as unknown as CanvasRenderingContext2D;
  });
  vi.stubGlobal("matchMedia", (media:string)=>Object.assign(new EventTarget(), {
    media,matches:false,addListener:()=>{},removeListener:()=>{},
  }));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  vi.stubGlobal("ResizeObserver",class {observe() {} unobserve() {} disconnect() {}});
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("EventSource", Socket);
  vi.stubGlobal("fetch", vi.fn(async input => {
    const url = new URL(String(input),location.href);
    requests.push(url.pathname+url.search);
    if (url.pathname.endsWith("/provider")) return Response.json({generation});
    const window = miniChartWindow(url.searchParams,now);
    const minute = Math.floor(window.end/60_000)*60;
    return Response.json(miniChartHistory([{time:minute,open:2,high:3,low:1,close:2.5,volume:100}],
      window,easternClock(now).date,true));
  }));
  const element = document.body.appendChild(document.createElement("div"));
  const root = createRoot(element);
  let primary: ChartStreamHandle|undefined;
  let closedByMiniRemoval=0;
  const chart = (symbol:string) => element.querySelector('[data-scanner-mini-chart="'+symbol+'"]');
  try {
    await act(async()=>root.render(
      <WorkspaceBrokerChartProvider><ScanChartScope scanId="workspace:broker-test" initialFrame="5m">
        <ScannerPresetMiniChart symbol="POM"/><ScannerPresetMiniChart symbol="BENF" headerTimeframe/>
      </ScanChartScope></WorkspaceBrokerChartProvider>,
    ));
    await vi.waitFor(async()=>{await act(async()=>{});expect(targets.size).toBe(2);});
    expect(requests.every(url=>url.endsWith("/broker/charts/provider"))).toBe(true);
    expect(sockets).toHaveLength(0);
    const overlay = element.querySelector('[aria-label="POM mini chart timeframe"]')?.parentElement?.parentElement;
    expect(overlay && getComputedStyle(overlay).position).toBe("absolute");
    expect(element.querySelector('[aria-label="BENF mini chart timeframe"]')).toBeNull();
    await act(async()=>{
      observerCallbacks[0]([...targets].map(target=>({target,isIntersecting:true,intersectionRatio:1} as IntersectionObserverEntry)),
        {} as IntersectionObserver);
    });
    await vi.waitFor(async()=>{
      await act(async()=>{});
      expect(chart("POM")?.textContent).toMatch(/^History\b/);
      expect(chart("BENF")?.textContent).toMatch(/^History\b/);
    });
    const history = requests.filter(url=>url.startsWith("/api/trading-workspace/broker/charts/bars?"));
    expect(history).toHaveLength(2);
    expect(history.every(url=>new URL(url,location.href).searchParams.get("miniLimit")==="36")).toBe(true);
    expect(requests.every(url=>url.startsWith("/api/trading-workspace/broker/charts/"))).toBe(true);
    expect(sockets).toHaveLength(0);
    await act(async()=>{
      primary=sharedChartStream("/api/trading-workspace/broker/charts/stream?symbol=POM&daily=0&generation="+generation);
      sockets[0].dispatchEvent(new MessageEvent("status",{data:JSON.stringify({state:"connected"})}));
    });
    expect(chart("POM")?.textContent).not.toMatch(/^History\b/);
    expect(chart("BENF")?.textContent).toMatch(/^History\b/);
    expect(sockets).toHaveLength(1);
  } finally {
    await act(async()=>root.unmount());
    closedByMiniRemoval=sockets[0]?.close.mock.calls.length??0;
    primary?.close();
    element.remove();
    vi.unstubAllGlobals();
    context.mockRestore();
  }
  expect(closedByMiniRemoval).toBe(0);
  expect(sockets[0]?.close).toHaveBeenCalledOnce();
});
