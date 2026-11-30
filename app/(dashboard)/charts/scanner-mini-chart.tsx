"use client";

import { Box, useTheme } from "@mui/material";
import { useEffect, useMemo, useRef, useState } from "react";
import type { IChartApi, UTCTimestamp } from "lightweight-charts";
import type { Candle, ChartTimeframe } from "@/src/modules/scanner/alpaca/candles";
import { DEFAULT_CANDLE_SPACING } from "@/src/modules/scanner/alpaca/chart-default-view";
import { isMiniChartFrame, miniChartBarLimit } from "@/src/modules/scanner/alpaca/mini-chart-history";
import { miniChartEntry, type MiniChartSnapshot } from "./scanner-mini-chart-data";
import { useChartMarketData } from "./use-chart-market-data";

type Activity = "hidden" | "near" | "visible";
type Cell = { shown: boolean; near: boolean; notify: (activity: Activity) => void };
const cells = new Map<Element, Cell>();
let viewport: IntersectionObserver | undefined;
let approaching: IntersectionObserver | undefined;
const nearDistance = 250;

function notifyActivity() {
  const active = [...cells].filter(([,cell])=>cell.shown);
  const ordered = [...cells].filter(([,cell])=>!cell.shown&&cell.near);
  const below = ordered
    .map(([element])=>({element,top:element.getBoundingClientRect().top}))
    .filter(({top})=>top>=0).sort((left,right)=>left.top-right.top);
  const next = new Set(active.length ? below.slice(0,2).map(({element})=>element) : []);
  for (const [element,cell] of cells) cell.notify(document.hidden ? "hidden" : cell.shown ? "visible" : next.has(element) ? "near" : "hidden");
}

function observeChart(element: Element, notify: Cell["notify"]) {
  if (!viewport) {
    viewport = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        const cell = cells.get(entry.target);
        if (cell) cell.shown = entry.isIntersecting && entry.intersectionRatio > 0;
      }
      notifyActivity();
    });
    const margins = { rootMargin: `0px 0px ${nearDistance}px 0px`, scrollMargin: `0px 0px ${nearDistance}px 0px` };
    approaching = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        const cell = cells.get(entry.target);
        if (cell) cell.near = entry.isIntersecting;
      }
      notifyActivity();
    },margins);
    document.addEventListener("visibilitychange",notifyActivity);
  }
  cells.set(element,{shown:false,near:false,notify});
  viewport.observe(element); approaching?.observe(element);
  return () => {
    cells.delete(element);
    viewport?.unobserve(element); approaching?.unobserve(element);
    if (cells.size) notifyActivity();
    else {
      viewport?.disconnect(); approaching?.disconnect();
      viewport = approaching = undefined;
      document.removeEventListener("visibilitychange",notifyActivity);
    }
  };
}

const priceFormat = new Intl.NumberFormat("en-US",{maximumFractionDigits:4});
function sameCandle(left: Candle, right: Candle) {
  return left.time===right.time && left.open===right.open && left.high===right.high &&
    left.low===right.low && left.close===right.close && left.volume===right.volume;
}

const exchangeTime = new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"});

export function ScannerMiniChart({ symbol, timeframe }: { symbol: string; timeframe: ChartTimeframe }) {
  const container = useRef<HTMLDivElement>(null);
  const [width,setWidth] = useState<number>();
  const limit = width !== undefined && isMiniChartFrame(timeframe) ? miniChartBarLimit(width,timeframe) : undefined;
  const [activity, setActivity] = useState<Activity>("hidden");
  const [caption, setCaption] = useState<{key:string; text:string}>();
  const provider = useChartMarketData("scanners",activity!=="hidden");
  const { bars, stream } = provider.endpoints;
  const scope = provider.broker ? provider.generation : provider.scope;
  const source = useMemo(()=>provider.ready && scope && limit !== undefined && isMiniChartFrame(timeframe) ? {
    symbol,frame:timeframe,generation:provider.generation,scope,barsEndpoint:bars,streamEndpoint:stream,broker:provider.broker,limit,
  } : undefined,[bars,limit,provider.broker,provider.generation,provider.ready,scope,stream,symbol,timeframe]);
  const sourceKey = source ? JSON.stringify(source) : "";
  const theme = useTheme();
  const color = theme.palette.text.secondary, line = theme.palette.divider;

  useEffect(()=>{
    const element = container.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    return observeChart(element,setActivity);
  },[]);

  useEffect(()=>{
    const element=container.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const measure=()=>setWidth(element.getBoundingClientRect().width || 300);
    const observer=typeof ResizeObserver!=="undefined" ? new ResizeObserver(()=>{
      clearTimeout(timer);
      timer=setTimeout(measure,180);
    }) : undefined;
    observer?.observe(element);
    const initial=requestAnimationFrame(measure);
    return()=>{cancelAnimationFrame(initial);clearTimeout(timer);observer?.disconnect();};
  },[]);

  useEffect(()=>{
    const element = container.current;
    if (!source || !element || activity === "hidden") return;
    const entry = miniChartEntry(source);
    if (activity === "near") return entry.prepare();
    let chart: IChartApi | undefined;
    let disposed = false, lastPaint = -Infinity, latest: MiniChartSnapshot | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let paint: (()=>void) | undefined;
    const schedule = () => {
      if (timer || !paint || disposed) return;
      timer = setTimeout(()=>{
        timer = undefined;
        if (disposed) return;
        paint?.(); lastPaint = performance.now();
      },Math.max(0,500-(performance.now()-lastPaint)));
    };
    const unwatch = entry.watch(value=>{
      latest = value;
      schedule();
      const lastBar = `${exchangeTime.format(value.at*1_000)} ET`;
      const text = value.status === "unavailable" ? "Candles unavailable"
        : value.status === "loading" ? "Loading candles"
        : value.status === "stale" ? value.at ? `Stale · ${lastBar}` : "Waiting for candles"
        : value.status === "history" && value.at ? `History · ${lastBar}`
        : !value.bars.length ? "No candles" : "";
      setCaption(previous=>previous?.key===sourceKey&&previous.text===text?previous:{key:sourceKey,text});
    });
    void import("lightweight-charts").then(({ createChart, CandlestickSeries, ColorType, CrosshairMode })=>{
      if (disposed) return;
      const instance=chart=createChart(element,{
        autoSize:true,layout:{background:{type:ColorType.Solid,color:"transparent"},textColor:color,fontSize:10,attributionLogo:false},
        rightPriceScale:{borderColor:line,scaleMargins:{top:.12,bottom:.10},entireTextOnly:true},
        timeScale:{visible:false,rightOffsetPixels:6,barSpacing:DEFAULT_CANDLE_SPACING[timeframe]},
        handleScroll:false,handleScale:false,crosshair:{mode:CrosshairMode.Hidden,horzLine:{labelVisible:false}},
        grid:{vertLines:{visible:false},horzLines:{color:line}},
      });
      const candles=instance.addSeries(CandlestickSeries,{
        upColor:"#159b82",downColor:"#dd5860",wickUpColor:"#159b82",wickDownColor:"#dd5860",
        borderVisible:false,lastValueVisible:false,priceLineVisible:false,
        priceFormat:{type:"custom",formatter:(price:number)=>priceFormat.format(price)},
      });
      let painted: Candle[] | undefined;
      paint = () => {
        if (!latest || latest.bars===painted) return;
        const previous=painted, next=painted=latest.bars;
        const last=next.at(-1);
        const previousLast=previous?.at(-1);
        if (last && previousLast && next.length===previous!.length && last.time===previousLast.time &&
          previous!.slice(0,-1).every((bar,index)=>sameCandle(bar,next[index]))) {
          if (!sameCandle(previousLast,last)) candles.update({...last,time:last.time as UTCTimestamp});
          return;
        }
        candles.setData(next.map(bar=>({...bar,time:bar.time as UTCTimestamp})));
        if (last && (!previousLast || previous!.length!==next.length || previous![0].time!==next[0].time)) {
          instance.timeScale().resetTimeScale();
          // The library grows its price scale automatically but only shrinks it on a full layout.
          instance.priceScale("right").applyOptions({});
        }
      };
      schedule();
    }).catch(()=>{
      if (!disposed) setCaption({key:sourceKey,text:"Candles unavailable"});
    });
    return () => {
      disposed=true;
      clearTimeout(timer);
      unwatch();
      chart?.remove();
    };
  },[activity,color,line,source,sourceKey,timeframe]);

  const text = activity === "visible" ? provider.message ?? (caption?.key===sourceKey?caption.text:"") : "";
  return <Box data-scanner-mini-chart={symbol} data-mini-timeframe={timeframe} data-mini-activity={activity}
    sx={{position:"relative",height:"100%",minHeight:104,width:"100%",minWidth:0,overflow:"hidden",touchAction:"pan-y"}}>
    <Box ref={container} role="img" aria-label={`${symbol} ${timeframe} candle chart`}
      sx={{position:"absolute",inset:0,pointerEvents:"none"}}/>
    {text && <Box role="status" sx={{position:"absolute",left:4,bottom:3,px:.5,py:.125,fontSize:10,color:"text.secondary",bgcolor:"background.paper",pointerEvents:"none"}}>{text}</Box>}
  </Box>;
}
