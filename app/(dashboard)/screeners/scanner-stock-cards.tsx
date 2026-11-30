"use client";

import { scannerFallTime } from "./scanner-fall-time";
import { presetChartMetrics } from "./scanner-preset-chart-metrics";
import { ScanChartTimeframe, ResultChartTimeframe } from "./scanner-result-chart-controls";
import { ScannerPresetMiniChart } from "./scanner-preset-chart-view";
import { scannerPercent, scannerRelativeVolume } from "./scanner-number-format";
import { scannerPrice as price } from "./scanner-price";

import { ScannerPageTicker } from "./scanner-page-ticker";

import { scannerGainColor } from "./scanner-gain-color";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import IconButton from "@mui/material/IconButton";
import CloseRounded from "@mui/icons-material/CloseRounded";
import FormControlLabel from "@mui/material/FormControlLabel";
import KeyboardArrowDownRounded from "@mui/icons-material/KeyboardArrowDownRounded";
import Popover from "@mui/material/Popover";
import Typography from "@mui/material/Typography";
import { startTransition, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { scannerScrollStyles } from "@/src/modules/scanner/live/scroll-styles";
import { formatScannerFloatTurnover, scannerFloatTurnoverTitle, scannerPrimaryVolumeField, SCANNER_SESSION_VOLUME_COLUMNS, SCANNER_VOLUME_LABELS, scannerVolumeLabel } from "@/src/modules/scanner/live/volume";
import type { DeclineRow, LiveScannerRow, PremarketPullbackRow, ScannerKind } from "@/src/modules/scanner/live/contracts";

import { momentumSignalText } from "./momentum-signal-text";
import { useSideCardChartControls } from "./scanner-chart-launch-controls";
import { ScannerCountryFlag } from "./scanner-country-flag";
import { scannerCardLabelColor, ScannerIndicatorReads, ScannerIndicatorSettings } from "./scanner-card-indicators";
import { ScannerNewsLink } from "./scanner-news-drawer-context";

const SECTION_LABELS = { stats: "Stats", indicators: "Indicators", catalyst: "Catalyst", chart: "Chart" } as const;
type Section = keyof typeof SECTION_LABELS;
const SECTIONS: readonly Section[] = ["stats", "indicators", "catalyst", "chart"];
const LEGACY_KEY = "traderslink.scanner.ticker-card-sections.v1";
const KEY = "traderslink.scanner.ticker-card-sections.v2";
let storedSections = "stats";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readSections() {
  try { return window.localStorage.getItem(KEY) ?? `stats,${window.localStorage.getItem(LEGACY_KEY) ?? ""}`; }
  catch { return storedSections; }
}

export function useTickerCardSections() {
  const stored = useSyncExternalStore(subscribe, readSections, () => "stats");
  const sections = [...new Set(stored.split(",").filter((value): value is Section => SECTIONS.includes(value as Section)))];
  const update = (next: readonly Section[]) => {
    storedSections = next.join(",");
    try { window.localStorage.setItem(KEY, storedSections); } catch { /* Keep the preference in this tab. */ }
    listeners.forEach(listener => listener());
  };
  return { sections, update };
}

const scannerViews = { table: "Table", cards: "Cards", "two-rows": "Two rows", chart: "Chart" } as const;
export type ScannerView = keyof typeof scannerViews;

export function useScannerVolumeColumns(screen?: ScannerCardScreen) {
  const key = "traderslink.scanner.volume-columns.v1." + screen;
  const read = () => {
    if (!screen) return "";
    try { return window.localStorage.getItem(key) ?? ""; }
    catch { return ""; }
  };
  const stored = useSyncExternalStore(subscribe, read, () => "");
  const selected = SCANNER_SESSION_VOLUME_COLUMNS.filter(metric => stored.split(",").includes(metric));
  const toggle = (metric: typeof SCANNER_SESSION_VOLUME_COLUMNS[number], checked: boolean) => {
    const columns = read().split(",").filter(value => value && value !== metric);
    if (checked) columns.push(metric);
    try { window.localStorage.setItem(key, columns.join(",")); } catch { return; }
    listeners.forEach(listener => listener());
  };
  return { selected, toggle };
}

export function ScannerViewSettings({ label, view, onViewChange, volumeCard, marketEvents = false, viewLocked = false }: {
  label: string; view: ScannerView; onViewChange: (view: ScannerView) => void; volumeCard?: ScannerCardScreen; marketEvents?: boolean; viewLocked?: boolean;
}) {
  const { sections, update } = useTickerCardSections();
  const { selected, toggle } = useScannerVolumeColumns(volumeCard);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const id = useId();
  return <>
    <Button size="small" variant="outlined" aria-label={viewLocked ? label + " result settings" : `${label} view: ${scannerViews[view]}`} endIcon={<KeyboardArrowDownRounded fontSize="small"/>} aria-haspopup="dialog" aria-expanded={Boolean(anchor)} aria-controls={anchor ? id : undefined}
      onClick={event => setAnchor(event.currentTarget)} sx={{
        color:"text.primary",borderColor:"divider",bgcolor:"background.paper",
        fontSize:"0.68rem",lineHeight:1.2,textTransform:"none",whiteSpace:"nowrap",
        px:0.65,py:0.25,minHeight:24,minWidth:0,
        "&:hover":{borderColor:"text.secondary",bgcolor:"action.hover"},
        "& .MuiButton-endIcon":{ml:0.4,mr:0},
      }}>
      {viewLocked ? "Settings" : scannerViews[view]}
    </Button>
    <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
      anchorOrigin={{vertical:"bottom",horizontal:"right"}} transformOrigin={{vertical:"top",horizontal:"right"}}
      slotProps={{paper:{id,role:"dialog","aria-label":`${label} view settings`,sx:{p:1.25,minWidth:228}}}}>
      <IconButton aria-label="Close view settings" size="small" onClick={() => setAnchor(null)}
        sx={{position:"absolute",top:10,right:10,width:32,height:32}}>
        <CloseRounded fontSize="small"/>
      </IconButton>
      {!viewLocked && <Box role="group" aria-label="Display view" sx={{pr:4.5}}>
        {(Object.entries(scannerViews) as [ScannerView,string][]).filter(([value])=>!marketEvents||value==="table"||value==="chart").map(([value,text])=>
          <Button size="small" key={value} aria-pressed={view===value}
            onClick={()=>{onViewChange(value);if(value!=="cards")setAnchor(null);}} sx={{width:"100%",minHeight:32,justifyContent:"flex-start",textTransform:"none",bgcolor:view===value?"action.selected":undefined}}>
            {text}
          </Button>)}
      </Box>}
      {volumeCard && <Box role="group" aria-label="Session volume columns" sx={{borderTop:1,borderColor:"divider",mt:0.75,pt:0.75}}>
        <Typography variant="body2" sx={{fontWeight:700,px:0.5}}>Session volumes</Typography>
        {SCANNER_SESSION_VOLUME_COLUMNS.map(metric => <FormControlLabel key={metric} sx={{m:0,display:"flex"}}
          label={SCANNER_VOLUME_LABELS[metric]} control={<Checkbox size="small" checked={selected.includes(metric)}
            onChange={(_, checked) => toggle(metric, checked)}/>}/>)}
      </Box>}
      <Box sx={{borderTop:1,borderColor:"divider",mt:0.75,pt:0.75}}><ScanChartTimeframe/></Box>
      {!viewLocked&&view==="cards"&&<Box role="group" aria-label="Ticker card sections" sx={{borderTop:1,borderColor:"divider",mt:0.75,pt:0.75}}>
      <Typography variant="body2" sx={{fontWeight:700,px:0.5}}>Card sections</Typography>
      {[...sections, ...SECTIONS.filter(section => !sections.includes(section))].map(section => {
        const position = sections.indexOf(section);
        const enabled = position >= 0;
        const move = (offset: number) => {
          const next = [...sections];
          const target = position + offset;
          [next[position], next[target]] = [next[target], next[position]];
          update(next);
        };
        return <Box key={section} sx={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:1}}>
          <FormControlLabel sx={{m:0}} label={SECTION_LABELS[section]} control={
            <Checkbox size="small" checked={enabled} onChange={(_, checked) => update(
              checked ? [...sections, section] : sections.filter(value => value !== section)
            )}/>
          }/>
          {enabled && sections.length > 1 && <Box sx={{display:"flex"}}>
            <Button size="small" aria-label={`Move ${SECTION_LABELS[section]} up`}
              disabled={position===0} onClick={() => move(-1)} sx={{minWidth:30}}>↑</Button>
            <Button size="small" aria-label={`Move ${SECTION_LABELS[section]} down`}
              disabled={position===sections.length-1} onClick={() => move(1)} sx={{minWidth:30}}>↓</Button>
          </Box>}
        </Box>;
      })}
      {sections.includes("indicators") && <ScannerIndicatorSettings/>}
      </Box>}
    </Popover>
  </>;
}

const compact = new Intl.NumberFormat("en-US", { notation:"compact", maximumFractionDigits:1 });
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits:1 });
const date = new Intl.DateTimeFormat("en-US", { timeZone:"America/New_York", month:"short", day:"numeric" });
const shares = (n: number | null) => n === null ? "—" : compact.format(n);
const percent = (n: number | null, signed = false) => n === null ? "—" : `${signed && n > 0 ? "+" : ""}${decimal.format(n)}%`;

function Reading({ label, value, title }: { label: string; value: string; title?: string }) {
  return <Box sx={{minWidth:0,textAlign:"left"}}>
    <Typography component="dt" title={title} sx={{color:scannerCardLabelColor,fontWeight:700,fontSize:"0.62rem",lineHeight:1.15}}>{label}</Typography>
    <Typography component="dd" sx={{m:0,fontWeight:650,fontSize:"0.72rem",lineHeight:1.25,overflowWrap:"anywhere"}}>{value}</Typography>
  </Box>;
}

type ScannerCardRow = LiveScannerRow | DeclineRow | PremarketPullbackRow;
const isLiveRow = (row: ScannerCardRow): row is LiveScannerRow => "sessionGain" in row;
const isHodRow = (row: ScannerCardRow): row is PremarketPullbackRow => "referenceHigh" in row;
type ScannerCardScreen = ScannerKind | "top-losers" | "high-drops" | "breakouts";
const stockCardLabels: Record<ScannerCardScreen,string> = {
  gainers:"Top Gainers", momentum:"Momentum", "top-losers":"Top Losers", "high-drops":"HOD Drops", breakouts:"Breakouts",
};

export function ScannerStockCards<Row extends ScannerCardRow>({ rows, screen, now, renderTools, renderHalt, renderSignal, chartView = false, standalone = false }: {
  rows: readonly Row[];
  chartView?: boolean;
  standalone?: boolean;
  screen: ScannerCardScreen;
  now: number;
  renderSignal?: (row: Row) => ReactNode;
  renderTools: (row: Row) => ReactNode;
  renderHalt: (symbol: string) => ReactNode;
}) {
  const { sections } = useTickerCardSections();
  const { selected } = useScannerVolumeColumns(screen);
  const displayedSections = chartView ? (["chart", "stats"] as const) : sections;
  const inDrawer = useSideCardChartControls();
  const batchSize = 6;
  const [limit,setLimit]=useState(batchSize);
  const sentinel=useRef<HTMLDivElement>(null);
  const hasMore=inDrawer&&rows.length>limit;
  useEffect(()=>{
    const node=sentinel.current;
    if (!hasMore || !node) return;
    if (typeof IntersectionObserver==="undefined"){
      startTransition(()=>setLimit(rows.length));
      return;
    }
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){
        observer.disconnect();
        startTransition(()=>setLimit(current=>current+batchSize));
      }
    },{root:node.parentElement,rootMargin:"0px 0px 24px"});
    observer.observe(node);
    return ()=>observer.disconnect();
  },[hasMore,limit,rows.length]);
  return <Box role="list" aria-label={stockCardLabels[screen] + (chartView ? " charts" : " stock cards")}
    sx={theme=>({...scannerScrollStyles(theme),minWidth:0,minHeight:0,maxHeight:standalone?"none":420,overflowX:"hidden",flex:"1 1 auto"})}>
    {(inDrawer?rows.slice(0,limit):rows).map(row => {
      const live = isLiveRow(row) ? row : null;
      const hod = isHodRow(row) ? row : null;
      const change = isLiveRow(row) ? row.sessionGain : row.changePercent;
      const movement = hod ? -hod.belowHighPercent : change;
      const catalyst = row.news.find(item => Number.isFinite(Date.parse(item.createdAt)));
      const post = screen === "gainers" && live?.gainBasis === "today_regular_close";
      const mainVolume = scannerPrimaryVolumeField(post);
      const volumeStats = ([mainVolume, ...selected.filter(metric => metric !== mainVolume)] as const)
        .map(metric => [scannerVolumeLabel(metric,mainVolume==="postMarketVolume"), shares(row[metric] ?? null)]);
      const stats = hod ? [
        ...volumeStats,["Float",shares(row.float)],["High",price(hod.referenceHigh)],["Fall time",scannerFallTime(hod.fallTimeSeconds ?? hod.rapidDrop?.durationSeconds)],["Spread",scannerPercent(row.spreadPercent, "—")],
      ] : [
        ...volumeStats,["Float",shares(row.float)],["T/O",formatScannerFloatTurnover(row,mainVolume)],
        live ? ["RVOL",scannerRelativeVolume(live.relativeVolume, "—")] : ["Spread",scannerPercent(row.spreadPercent, "—")],
      ];
      return <Box role="listitem" key={row.symbol} data-scanner-stock-card={row.symbol}
        sx={{border:1,borderColor:"divider",borderRadius:0,mb:0.55,px:0.7,py:0.55,minWidth:0,bgcolor:"background.paper"}}>
        <Box sx={{display:"grid",gridTemplateColumns:"minmax(0,1fr) auto",alignItems:"center",columnGap:0.65,minWidth:0}}>
          <Box sx={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:0.4,minWidth:0}}>
            <ScannerPageTicker symbol={row.symbol}/>
            {renderHalt(row.symbol)}
            <ScannerCountryFlag country={row.country}/>
            {renderTools(row)}{displayedSections.includes("chart") && <ResultChartTimeframe symbol={row.symbol}/>}
          </Box>
          <Box sx={{display:"flex",alignItems:"center",gap:0.6,ml:"auto",fontSize:"0.76rem",fontVariantNumeric:"tabular-nums"}}>
            <Typography component="span" variant="inherit" sx={{fontWeight:750,color:scannerGainColor(change)}}>{price(row.price)}</Typography>
            <Typography component="span" variant="inherit" sx={{fontWeight:800,color:scannerGainColor(movement)}}
              aria-label={`${hod ? "Below session high" : post ? "After-hours change" : "Day change"} ${percent(movement,true)}`}>
              {percent(movement,true)}
            </Typography>
          </Box>
        </Box>
        {screen === "momentum" && live && <Typography sx={{fontSize:"0.65rem",color:theme=>theme.palette.mode==="dark"?"#c4b5fd":"#7c3aed",mt:0.4,overflowWrap:"anywhere"}}>
          {momentumSignalText(live)}
        </Typography>}
        {renderSignal&&<Typography sx={{fontSize:"0.7rem",mt:0.4}}>{renderSignal(row)}</Typography>}
        {displayedSections.map(section => section === "chart" ? <Box key={section} sx={{position:standalone?"relative":"sticky",top:0,zIndex:1,bgcolor:"background.paper"}}><ScannerPresetMiniChart symbol={row.symbol} emphasized={chartView} headerTimeframe/></Box> : section === "stats" ? <Box key={section} component="dl" aria-label="Stats"
          sx={{m:0,mt:0.65,display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:0.55,fontVariantNumeric:"tabular-nums"}}>
          {(chartView ? [...stats, ...presetChartMetrics(screen, live)] : stats).map(([label,value]) => <Reading key={label} label={label} value={value}
            title={label==="T/O"?scannerFloatTurnoverTitle(mainVolume):undefined}/>)}
        </Box> : section === "indicators" || catalyst ? <Box component="section" key={section}
          aria-label={SECTION_LABELS[section]} sx={{minWidth:0,mt:0.65}}>
          {section === "indicators" ? <ScannerIndicatorReads row={row} now={now}/> : catalyst && (
            <Box sx={{display:"flex",alignItems:"baseline",gap:0.6,minWidth:0,overflowWrap:"anywhere",fontSize:"0.68rem","& button":{minWidth:0,textAlign:"left",fontWeight:550,lineHeight:1.25}}}>
              <Typography component="time" dateTime={catalyst.createdAt} variant="inherit" color="text.secondary" sx={{flexShrink:0,whiteSpace:"nowrap"}}>
                {date.format(new Date(catalyst.createdAt))}
              </Typography>
              <ScannerNewsLink item={catalyst} label={catalyst.headline}/>
            </Box>
          )}
        </Box> : null)}
      </Box>;
    })}
    {hasMore&&<Box ref={sentinel} aria-hidden="true" sx={{height:1}}/>}
  </Box>;
}
