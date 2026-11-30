"use client";

import { createContext, memo, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { Box, Button } from "@mui/material";
import { type ChartTimeframe } from "@/src/modules/scanner/alpaca/candles";
import { MINI_CHART_FRAMES as frames, isMiniChartFrame, type MiniChartFrame } from "@/src/modules/scanner/alpaca/mini-chart-history";
import { scanRules, type ScanDefinition } from "@/src/modules/scanner/custom/definition";
import dynamic from "next/dynamic";

const ScannerMiniChart = dynamic(() => import("../charts/scanner-mini-chart").then(module=>module.ScannerMiniChart), {ssr:false});

const allowed = (value: unknown): value is MiniChartFrame => typeof value === "string" && isMiniChartFrame(value);
const Scope = createContext({scanId:"scanner", initialFrame:"1m" as MiniChartFrame});
const prefix = "traderslink.scanner.mini-chart.";
const overrides = new Map<string, Map<string, MiniChartFrame>>();
const preferred = new Map<string, MiniChartFrame | undefined>();
const listeners = new Set<() => void>();
function notify() { for (const listener of listeners) listener(); }
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function savedFrame(id: string) {
  if (!preferred.has(id)) {
    try {
      const saved = window.localStorage.getItem(prefix + id);
      preferred.set(id,allowed(saved) ? saved : undefined);
    } catch { /* Browser storage is optional. */ }
  }
  return preferred.get(id);
}
const fixedFrames: Partial<Record<ScanDefinition["sort"]["metric"], ChartTimeframe>> = {
  confirmed4hBreak: "4h",
  closedDailyReturn: "1D", dailyCloseVsSma20: "1D", dailyRelativeToSpy: "1D",
  closedWeeklyReturn: "1W", weeklyCloseVsSma4: "1W", weeklyRelativeToSpy: "1W",
};
export function defaultResultTimeframe(definition: ScanDefinition): MiniChartFrame {
  const used = new Set([...scanRules(definition).flatMap(rule => [rule.frame,rule.studyFrame,fixedFrames[rule.metric]]),definition.sort.frame,fixedFrames[definition.sort.metric]]
    .filter(frame => frame !== undefined));
  const [single] = used;
  return used.size === 1 && allowed(single) ? single : "1m";
}
export function ScanChartScope({scanId,initialFrame,children}:{scanId:string;initialFrame?:ChartTimeframe;children:ReactNode}) {
  const value = useMemo(()=>({scanId,initialFrame:allowed(initialFrame) ? initialFrame : "1m" as const}),[scanId,initialFrame]);
  return <Scope.Provider value={value}>{children}</Scope.Provider>;
}
const options = frames.map(frame => <option key={frame} value={frame}>{frame}</option>);
export function ScanChartTimeframe() {
  const {scanId,initialFrame} = useContext(Scope);
  const frame = useSyncExternalStore(subscribe,()=>savedFrame(scanId) ?? initialFrame,()=>initialFrame);
  const mixed = useSyncExternalStore(subscribe,()=>!!overrides.get(scanId)?.size,()=>false);
  function change(value: string) {
    if (!allowed(value)) return;
    preferred.set(scanId,value);
    try { window.localStorage.setItem(prefix+scanId,value); } catch { /* Keep it in this tab. */ }
    overrides.delete(scanId);
    notify();
  }
  return <Box component="label" sx={{display:"inline-flex",alignItems:"center",gap:0.5,fontSize:"0.78rem"}}>
    Timeframe <select aria-label="Timeframe for all mini charts" value={frame} onChange={event=>change(event.target.value)}>{options}</select>
    {mixed && <Button size="small" variant="outlined" onClick={()=>change(frame)}>Apply to all</Button>}
  </Box>;
}
function useResultFrame(symbol:string) {
  const {scanId,initialFrame} = useContext(Scope);
  const base = useSyncExternalStore(subscribe,()=>savedFrame(scanId) ?? initialFrame,()=>initialFrame);
  const override = useSyncExternalStore(subscribe,()=>overrides.get(scanId)?.get(symbol),()=>undefined);
  return {scanId,base,override};
}
export function ResultChartTimeframe({symbol, overlay=false}:{symbol:string;overlay?:boolean}) {
  const {scanId,base,override}=useResultFrame(symbol);
  return (<Box component="span" sx={{display:"inline-grid",position:"relative",verticalAlign:"middle",
      ...(overlay&&{bgcolor:"background.paper",borderRadius:"4px"}),
      "& select":{position:"absolute",inset:0,width:"100%",height:"100%",minWidth:0,opacity:0,cursor:"pointer"},
      "&:focus-within":{outline:"2px solid currentColor",outlineOffset:1}}}>
      <Box component="span" aria-hidden sx={{gridArea:"1 / 1",display:"flex",alignItems:"center",minHeight:24,zoom:0.92,
        gap:"2px",px:"2px",fontVariantNumeric:"tabular-nums",border:"1px solid",borderColor:"text.secondary",borderRadius:"4px",fontSize:"0.78rem",pointerEvents:"none"}}>
        <Box component="span" sx={{display:"inline-grid",textAlign:"right","& > span":{gridArea:"1 / 1"}}}><span style={{visibility:"hidden"}}>15m</span><span>{override ?? base}</span></Box><span>▾</span>
      </Box>
    <select aria-label={symbol+" mini chart timeframe"} value={override ?? ""} onChange={event=>{
      const value = event.target.value;
      const entries = overrides.get(scanId) ?? new Map<string, MiniChartFrame>();
      if (allowed(value)) entries.set(symbol,value); else entries.delete(symbol);
      if (entries.size) overrides.set(scanId,entries); else overrides.delete(scanId);
      notify();
    }}><option value="">Follow scan</option>{options}</select>
    </Box>);
}
export const ResultMiniChart = memo(function ResultMiniChart({symbol,headerTimeframe=false}:{symbol:string;headerTimeframe?:boolean}) {
  const {base,override}=useResultFrame(symbol);
  return <Box component="section" aria-label={symbol+" mini chart"} sx={{position:"relative",minWidth:0,width:"100%"}}>
    {!headerTimeframe && <Box sx={{position:"absolute",top:3,left:4,zIndex:1}}>
      <ResultChartTimeframe symbol={symbol} overlay/>
    </Box>}
    <Box sx={{height:"var(--scanner-result-chart-height, 112px)",minWidth:0}}><ScannerMiniChart symbol={symbol} timeframe={override ?? base}/></Box>
  </Box>;
});
