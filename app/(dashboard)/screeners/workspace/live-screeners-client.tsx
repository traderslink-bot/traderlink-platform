"use client";

import dynamic from "next/dynamic";
import { ResultMiniChart, ScanChartScope } from "../scanner-result-chart-controls";
import { GAINER_EXTREMES_COLUMNS, GAINER_EXTREMES_WIDTH, GainerExtremesCells } from "../gainer-extremes-columns";
import { ScannerChartExpansionButton, ScannerExpandedChartRow, useExpandedScannerCharts } from "../scanner-preset-chart-view";
import { scannerPercent, scannerRelativeVolume } from "../scanner-number-format";
import {WorkspaceChartReplacement} from './workspace-chart-replacement';
import {useWorkspaceChartLayout} from './use-workspace-chart-layout';
import type { WorkspaceChartLayout } from "./workspace-chart-arrangement";
import {useWorkspaceMobileOrientation} from './use-workspace-mobile-orientation';
import {MOBILE_STACKED_CARD_LIMIT,toggleMobileCard} from './scanner-mobile-layout';
import {useMobileWorkspaceLayout} from './use-mobile-workspace-layout';
import {MobileWorkspaceLayoutEditor,MobileCardResizeHandles} from './scanner-mobile-layout-editor';
import {mobileWorkspaceStyles} from './scanner-mobile-layout-styles';
import {useMobileWorkspaceViewport} from './use-mobile-workspace-viewport';
import { useBrokerQuoteNotice, workspaceGainerResults, workspacePrice, type WorkspaceScannerModel, type WorkspaceScreenResults, type WorkspaceStock } from "./broker-workspace-data";

import { ScannerLayoutHandles, ScannerLayoutToolbar, type NewWorkspaceCard, type CardViews, type NamedLayout } from "./scanner-layout-editor";
import { MAX_WORKSPACE_CARDS, nextExtraWorkspaceCard, validPositions, widgets, type DesktopPositions } from "./scanner-desktop-layout";
import { defaultTile, fromGrid, minimum, validTile } from "./scanner-split-layout";
import { cardEntries, layoutSize, placeAddedCard, removePresetSpacing, replaceDefaultBreakouts, sameCardPositions, tileToCards, validCardLayout, type CardLayout } from "./scanner-free-layout";
import { defaultScannerForSlot, readScannerChoice, isScannerCardSlot, readCardSavedScanIds, readCardScanners, scannerSlots, scannerTitles, WorkspaceScannerCardHeader, workspaceScannerTableHeaderSx, WorkspaceScannerTitle, WorkspaceScannerTitleContext, workspaceScannerKind, type CardSavedScanIds, type CardScanners, type BaseScannerCardSlot, type ScannerCardKind, type ScannerCardSlot } from "./workspace-scanner-title";
import { useWorkspaceSavedScans } from "./use-workspace-saved-scans";
import { WorkspaceSavedScanCard } from "./workspace-saved-scan-card";
import { GainerSwitchControl } from "./gainer-switch-control";
import { gainerCardTitle, gainerCardView, isGainerCard, readGainerSwitchPreferences, type GainerSwitchPreferences } from "@/src/modules/scanner/live/gainer-card-policy";
import { ScannerPageTicker, ScannerPageTickerSelection, useWorkspaceWatchlistAccess } from "./scanner-page-ticker";
import { ScannerRowTools, ScannerTableRowTools, scannerMobileTickerCellSx, scannerToolColumnSx } from "./scanner-row-tools";

import { scannerGainColor } from "../scanner-gain-color";
import { formatScannerFloatTurnover, scannerFloatTurnoverTitle } from "@/src/modules/scanner/live/volume";

import { ChartMultiviewCharts } from "../../charts/chart-multiview";
import { ChartMultiviewMenu } from "../../charts/chart-multiview-menu";
import { ChartPreferencesContext, useChartPreferences } from "../../charts/use-chart-preferences";
import type { ChartTimeframe } from "@/src/modules/scanner/alpaca/candles";
import { useChartMultiview } from "../../charts/use-chart-multiview";
import { chartCount, reconcileChartTickers, selectedChart, singleChart, type ChartMultiview } from "@/src/modules/scanner/alpaca/chart-multiview";

import CandlestickChartRounded from "@mui/icons-material/CandlestickChartRounded";
import ButtonBase from "@mui/material/ButtonBase";
import Portal from "@mui/material/Portal";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Drawer from "@mui/material/Drawer";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import ViewDayOutlined from "@mui/icons-material/ViewDayOutlined";
import ViewStreamOutlined from "@mui/icons-material/ViewStreamOutlined";
import { scannerChartActionSx, ScannerChartLaunchControls, SideCardChartControls, useSideCardChartControls } from "../scanner-chart-launch-controls";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import OpenInFullRoundedIcon from "@mui/icons-material/OpenInFullRounded";
import { Fragment, memo, startTransition, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useReducer, useId, type ComponentProps, type ReactNode } from "react";

import { PressReleaseArticleDrawer } from "@/app/(dashboard)/press-releases/press-release-article-drawer";
import { DashboardPanel, DashboardPrimaryAction } from "@/app/dashboard-template";
import { ScreenerPressReleaseBoard, useMarketEventsData } from "./screener-press-release-board";
import { keepSelectedWorkspaceChart, singleWorkspaceChart } from "./workspace-chart-panels";
import { ScannerCompanyDrawer } from "./scanner-company-drawer";
import { ScannerCompactChart, ScannerCompactChartCovered } from "./scanner-compact-chart";
import { ScannerBreakoutsCard } from "./scanner-breakouts-card";
import { ScannerWorkspaceCard } from "../scanner-workspace-card";
import { DEFAULT_SCANNER_WORKSPACE_LAYOUT, extraWorkspaceCardSlots, type WorkspaceCardWidget } from "../scanner-workspace-layout";
import { DeclinesCard } from "./declines-card";
import { ScannerCountryFlag } from "../scanner-country-flag";
import { scannerVolumeAlignment, scannerVolumeLabel } from "@/src/modules/scanner/live/volume";
import { ScannerStockCards, ScannerViewSettings, WorkspaceCardSections, WorkspaceVolumeCells, useWorkspaceVolumeColumns, type ScannerView } from "./scanner-stock-cards";
import { readCardVolumePreferences, volumeColumnWidth, type CardVolumePreferences, type OptionalVolumeColumn, type VolumeRow } from "./workspace-volume";
import { readCardSectionPreferences, type CardSection, type CardSectionPreferences } from "./scanner-card-sections";
import { ScannerProviderControls } from "../scanner-provider-controls";
import { ScannerTickerDetails } from "../scanner-ticker-details";
import { EMPTY_CHART_WORKSPACE, scannerChartWorkspace,replaceScannerChartPanel,scannerChartWorkspaceFromLayout, type ScannerChartTarget } from "../scanner-chart-workspace";
import { PremarketPullbacksCard } from "./premarket-pullbacks-card";
import { ScreenerHaltIndicator } from "../screener-halt-indicator";
import { ScannerNewsDrawerProvider, ScannerRowNews } from "../scanner-news-drawer-context";
import { PLATFORM_MUTATION_REQUEST_HEADER } from "@/src/modules/platform/contracts/platform-request-security";
import type { LiveScannerRow, ScannerActiveHalt, ScannerConfiguration, ScannerKind, ScannerReadModel,
  ScannerNewsItem, ScannerSession, ScreenFilters } from "@/src/modules/scanner/live/contracts";
import type { PressReleaseArticle } from "@/src/modules/news/contracts/press-release-dashboard-contracts";
import type { GainerView } from "@/src/modules/scanner/live/gainer-view";
import { selectActiveScannerHalts } from "@/src/modules/scanner/live/active-halts";
import { memberScannerStatus, scannerOutsideActiveHours, SCANNER_ACTIVE_HOURS_MESSAGE, SCANNER_UNAVAILABLE_MESSAGE } from "@/src/modules/scanner/live/member-status";
import { scannerScrollStyles, scannerStickyTickerSx } from "@/src/modules/scanner/live/scroll-styles";
import { useLiveScannerModel } from "../use-live-scanner-model";
import { ScannerConnectionIndicator } from "../scanner-connection-indicator";

import { MomentumSections } from "../momentum-sections";
import { momentumSignalText } from "../momentum-signal-text";

const scannerDefaultRectangles = tileToCards(defaultTile);
const watchlistDefaultRectangles = replaceDefaultBreakouts(scannerDefaultRectangles);
const PersonalWatchlistCard = dynamic(() =>
  import("@/app/(dashboard)/private-watchlist/personal-watchlist-card").then(module => module.PersonalWatchlistCard),
  { loading: () => <Skeleton variant="rounded" height={64}/> },
);
const renderWatchlistMiniChart = (symbol: string) => <ResultMiniChart symbol={symbol}/>;
const renderWatchlistPressRelease = (_symbol: string, news: readonly ScannerNewsItem[]) => <ScannerRowNews news={news}/>;
const scannerToolbar = () => document.getElementById("dashboard-scanner-toolbar");

const workspaceSlots={...DEFAULT_SCANNER_WORKSPACE_LAYOUT.assignments,...extraWorkspaceCardSlots};
const SCREEN_LABELS: Record<ScannerKind,string> = { gainers: "Top Gainers", momentum: "Momentum" };
const MOBILE_SCANNER_LAYOUT_KEY = "traderslink.scanner.mobile-layout.v1";
const MOBILE_SCANNER_TABS = [
  {widget:"gainers", label:"Gainers", accessibleLabel:"Top Gainers"},
  {widget:"momentum", label:"Momentum", accessibleLabel:"Momentum"},
  {widget:"top-losers", label:"Losers", accessibleLabel:"Top Losers"},
  {widget:"high-drops", label:"HOD Drops", accessibleLabel:"HOD Drops"},
  {widget:"market-events", label:"Events", accessibleLabel:"Market Events"},
  {widget:"breakouts", label:"Breakouts", accessibleLabel:"Breakouts"},
  {widget:"watchlist", label:"Watchlist", accessibleLabel:"Watchlist"},
  {widget:"ticker-workspace", label:"Chart", accessibleLabel:"Chart"},
  {widget:"scanner-8", label:"Top Gainers", accessibleLabel:"Top Gainers"},
  {widget:"scanner-9", label:"Momentum", accessibleLabel:"Momentum"},
] as const;
type MobileScannerTab = typeof MOBILE_SCANNER_TABS[number]["widget"];

function readMobileScannerLayout() {
  try { return typeof window !== "undefined" && window.localStorage.getItem(MOBILE_SCANNER_LAYOUT_KEY)==="tabs"; }
  catch { return false; }
}

const SESSION_LABELS: Record<ScannerSession,string> = { premarket: "Premarket", regular: "Regular hours", after_hours: "After hours" };
export const GAINERS_EXPLANATION = "This gainer list is not a standard list where percentage increase determines inclusion. The scanner qualifies candidates according to total vol, dollar vol, min gain and max spread. Day Gainers are ranked by gain from yesterday’s regular session close. Post market Gainers are ranked by gain from today’s regular close.";
const number = new Intl.NumberFormat("en-US",{ maximumFractionDigits: 2 });
const wholePercent = new Intl.NumberFormat("en-US",{ maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-US",{ notation: "compact",maximumFractionDigits: 1 });
const MIN_DESKTOP_GRID_HEIGHT=452;
export function availableScannerGridHeight(viewportHeight:number,gridTop:number):number{return Math.max(MIN_DESKTOP_GRID_HEIGHT,Math.floor(viewportHeight-gridTop-8));}
function value(input: number | null | undefined, suffix = ""): string {
  return input == null ? "n/a" : `${suffix==="%"?wholePercent.format(input):number.format(input)}${suffix}`;
}
function time(input: string | null): string { return input ? new Date(input).toLocaleTimeString([],{ hour: "numeric",minute: "2-digit",second: "2-digit" }) : "n/a"; }
function floatValue(input: number | null): string {
  if (input === null) return "—";
  if (input >= 1_000_000) return `${number.format(input/1_000_000)}M`;
  if (input >= 1_000) return `${number.format(input/1_000)}K`;
  return number.format(input);
}
function statusMessage(model: WorkspaceScannerModel): string {
  if (model.status === "disabled") return "Live scanners are currently disabled.";
  if (model.status === "universe_missing") return "Today’s stock universe has not arrived yet.";
  if (model.status === "closed") return SCANNER_ACTIVE_HOURS_MESSAGE;
  if (model.status === "warming") return "The scanner is collecting enough recent activity to calculate momentum.";
  if (model.status === "unavailable") return "Live scanner data is temporarily unavailable.";
  return model.status === "partial" ? "Some provider data is missing. Available rows are shown below." : "";
}

function NumberField({ label,current,nullable=false,onChange }: { label: string; current: number|null; nullable?: boolean; onChange: (next:number|null)=>void }) {
  return <TextField fullWidth label={label} size="small" type="number" value={current ?? ""}
    onChange={event => { const raw=event.target.value; onChange(raw === "" && nullable ? null : Number(raw)); }} />;
}

function ChartButton({expanded=false,row,onOpenChart}:{expanded?:boolean;row:WorkspaceStock;onOpenChart:(row:WorkspaceStock)=>void}) {
  return <ScannerChartLaunchControls row={row} onOpenChart={onOpenChart} expanded={expanded}/>;
}

function usePriceMovement(rows: readonly WorkspaceStock[]): Readonly<Record<string,"up"|"down">> {
  const [movement,setMovement]=useState<Record<string,"up"|"down">>({});
  const previousPrices=useRef(new Map<string,number>());
  useEffect(()=>{
    const next=new Map<string,number>(),changed:Record<string,"up"|"down">={};
    for(const row of rows){if(row.price==null)continue;const previous=previousPrices.current.get(row.symbol);next.set(row.symbol,row.price);if(previous!==undefined&&row.price!==previous)changed[row.symbol]=row.price>previous?"up":"down";}
    previousPrices.current=next;
    if(!Object.keys(changed).length)return;
    let clearTimer:ReturnType<typeof setTimeout>|undefined;
    const startTimer=setTimeout(()=>{setMovement(changed);clearTimer=setTimeout(()=>setMovement({}),900);},0);
    return()=>{clearTimeout(startTimer);if(clearTimer)clearTimeout(clearTimer);};
  },[rows]);
  return movement;
}

const movementTableSx={
  '@keyframes scanner-price-up':{ from:{ backgroundColor:"rgba(46,125,50,0.22)" },to:{ backgroundColor:"transparent" } },
  '@keyframes scanner-price-down':{ from:{ backgroundColor:"rgba(211,47,47,0.18)" },to:{ backgroundColor:"transparent" } },
};
function movementRowSx(direction:"up"|"down"|undefined) {
  return { animation:direction?`scanner-price-${direction} 900ms ease-out`:"none",'@media (prefers-reduced-motion: reduce)':{ animation:"none" } };
}
function MomentumSignalRow({row,colSpan,leftOffset}:{row:WorkspaceStock;colSpan:number;leftOffset:string}){
  const label=momentumSignalText(row as LiveScannerRow);
  return <TableRow data-momentum-signals={row.symbol}><TableCell colSpan={colSpan} sx={{borderBottom:1,borderColor:"divider",pl:`${leftOffset} !important`,pr:0.5,pt:"0 !important",pb:"0.3rem !important"}}>
    <Typography noWrap title={label} sx={{color:theme=>theme.palette.mode==="dark"?"#c4b5fd":"#7c3aed",fontSize:"0.58rem",fontWeight:400,lineHeight:1.15}}>{label}</Typography>
  </TableCell></TableRow>;
}

function CompactStockTable({ rows,screen,onOpenChart,haltByTicker,compactDesktop=false,twoRows=false }: { rows: readonly WorkspaceStock[]; screen: ScannerKind; onOpenChart:(row:WorkspaceStock)=>void; haltByTicker:ReadonlyMap<string,ScannerActiveHalt>; compactDesktop?:boolean; twoRows?:boolean }) {
  const allowAdd=useSideCardChartControls();
  const volumeColumns=useWorkspaceVolumeColumns();
  const [mainVolume]=volumeColumns;
  const primaryPost=screen==="gainers"&&mainVolume==="postMarketVolume";
  const volumeHeaders=volumeColumns.map(key=>({
    label:scannerVolumeLabel(key,primaryPost),align:scannerVolumeAlignment(key,primaryPost),width:volumeColumnWidth(key),
  }));
  const {expanded: expandedSymbols, toggle}=useExpandedScannerCharts();
  const movement=usePriceMovement(rows);
  const showPostGain=screen==="momentum" && rows.some(row=>row.postMarketGain!==undefined);
  const allHeaders=screen==="gainers"
    ? [{label:"",width:allowAdd?140:112},{label:"Ticker",width:48},{label:"Price",width:54},{label:"Gain %",width:48},...volumeHeaders,{label:"Float",width:50},{label:"T/O",width:58},{label:"RVOL",width:44},...GAINER_EXTREMES_COLUMNS]
    : [{label:"",width:allowAdd?140:112},{label:"Ticker",width:48},{label:"Price",width:54},{label:"Day %",width:48},...(showPostGain?[{label:"Post %",width:48}]:[]),{label:"1min %",width:48},{label:"5min %",width:48},{label:"1min Vol",width:58},{label:"5min Vol",width:58},{label:"1min ↑",width:48},{label:"5min ↑",width:48},...volumeHeaders,{label:"Float",width:50},{label:"Spread",width:50}];
  const headers=twoRows?allHeaders.slice(1):[...allHeaders,{label:"Country",width:44}];
  return <TableContainer aria-label={compactDesktop?`${SCREEN_LABELS[screen]} compact list`:undefined}
    role={compactDesktop?"region":undefined} tabIndex={compactDesktop?0:undefined}
    sx={theme=>({ ...scannerScrollStyles(theme),containerType:"inline-size",maxHeight:compactDesktop?420:undefined,overflow:"auto",width:"100%" })}>
    <Table aria-label={twoRows?`${SCREEN_LABELS[screen]} two-row stocks`:compactDesktop?`${SCREEN_LABELS[screen]} compact stocks`:"Screener stocks"} stickyHeader={compactDesktop} size="small" sx={{ ...movementTableSx,...scannerStickyTickerSx,tableLayout:"fixed",width:headers.reduce((total,header)=>total+header.width,0),minWidth:headers.reduce((total,header)=>total+header.width,0),'& .MuiTableCell-root':{ fontSize:"0.68rem",px:0.2,py:0.34 },'& .MuiTableCell-head':workspaceScannerTableHeaderSx }}>
      <colgroup>{headers.map((header,index)=><Box component="col" key={index} sx={!header.label?scannerToolColumnSx(allowAdd,true):{width:header.width}}/>)}</colgroup>
      <TableHead><TableRow>{headers.map((header,index)=><TableCell data-scanner-sticky-ticker={header.label==="Ticker"?true:undefined} align={"align" in header ? header.align : "left"} aria-label={header.label||(index===0?"Chart, news and details":undefined)} title={header.label==="T/O"?scannerFloatTurnoverTitle(mainVolume):undefined} key={`${header.label}-${index}`} sx={!header.label?scannerToolColumnSx(allowAdd,true):{width:header.width}}>{header.label}</TableCell>)}</TableRow></TableHead>
      <TableBody>{rows.map(row=>{const expanded=expandedSymbols.has(row.symbol);const traded=formatScannerFloatTurnover(row,mainVolume);const secondRowTools=<><ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/><ScannerChartExpansionButton symbol={row.symbol} open={expanded} onToggle={()=>toggle(row.symbol)}/></>;return <Fragment key={row.symbol}>
        <TableRow aria-expanded={expanded} hover onClick={()=>toggle(row.symbol)} onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();toggle(row.symbol);}}} sx={{ ...movementRowSx(movement[row.symbol]),cursor:"pointer",'& > td':{borderBottom:twoRows||screen==="momentum"?"none":undefined},'&:focus-visible':{ outline:"2px solid",outlineColor:"primary.main",outlineOffset:-2 } }} tabIndex={0}>
          {!twoRows?<TableCell sx={{px:"0.125rem !important"}}><ScannerTableRowTools><ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/><ScannerChartExpansionButton symbol={row.symbol} open={expanded} onToggle={()=>toggle(row.symbol)}/></ScannerTableRowTools></TableCell>:null}
          <TableCell data-scanner-sticky-ticker sx={scannerMobileTickerCellSx}><Stack direction="row" sx={{alignItems:"center",gap:0.25,minWidth:0}}><ScannerPageTicker symbol={row.symbol}/><ScreenerHaltIndicator halt={haltByTicker.get(row.symbol)}/></Stack></TableCell>
          <TableCell><Typography noWrap sx={{fontSize:"0.68rem",fontWeight:500,color:scannerGainColor(row.sessionGain)}}>{workspacePrice(row.price)}</Typography></TableCell>
          {screen==="gainers"?<>
            <TableCell sx={{color:scannerGainColor(row.sessionGain)}}>{value(row.sessionGain,"%")}</TableCell>
            <WorkspaceVolumeCells row={row} columns={volumeColumns} primaryPost={primaryPost}/><TableCell>{floatValue(row.float)}</TableCell>
            <TableCell>{traded}</TableCell><TableCell>{scannerRelativeVolume(row.relativeVolume)}</TableCell>
            <GainerExtremesCells row={row}/>
          </>:<>
            <TableCell sx={{color:scannerGainColor(row.sessionGain)}}>{value(row.sessionGain,"%")}</TableCell>{showPostGain && <TableCell sx={{color:scannerGainColor(row.postMarketGain)}}>{value(row.postMarketGain,"%")}</TableCell>}<TableCell sx={{color:scannerGainColor(row.activity.oneMinuteGain)}}>{scannerPercent(row.activity.oneMinuteGain)}</TableCell>
            <TableCell sx={{color:scannerGainColor(row.activity.fiveMinuteGain)}}>{scannerPercent(row.activity.fiveMinuteGain)}</TableCell>
            <TableCell>{row.activity.oneMinuteVolume==null?"n/a":compact.format(row.activity.oneMinuteVolume)}</TableCell><TableCell>{row.activity.fiveMinuteVolume==null?"n/a":compact.format(row.activity.fiveMinuteVolume)}</TableCell>
            <TableCell>{row.activity.volumeAcceleration==null?"n/a":`${number.format(row.activity.volumeAcceleration)}×`}</TableCell><TableCell>{row.activity.fiveMinuteVolumeSpike==null?"n/a":`${number.format(row.activity.fiveMinuteVolumeSpike)}×`}</TableCell>
            <WorkspaceVolumeCells row={row} columns={volumeColumns} primaryPost={primaryPost}/><TableCell>{floatValue(row.float)}</TableCell><TableCell>{scannerPercent(row.spreadPercent)}</TableCell>
          </>}
          {!twoRows?<TableCell><ScannerCountryFlag country={row.country}/></TableCell>:null}
        </TableRow>
        {twoRows?<TableRow data-two-row-tools={row.symbol}><TableCell data-scanner-sticky-ticker sx={{py:"0.15rem !important"}}><ScannerCountryFlag country={row.country}/></TableCell><TableCell colSpan={headers.length-1} sx={{py:"0.15rem !important"}}>
          <Box sx={{width:"calc(100cqw - 48px)",display:"flex",alignItems:"center",gap:1,pt:0.15,pb:"4px"}}>{secondRowTools}
            {screen==="momentum"?<Typography noWrap title={momentumSignalText(row as LiveScannerRow)} sx={{fontSize:"0.58rem",color:theme=>theme.palette.mode==="dark"?"#c4b5fd":"#7c3aed",minWidth:0}}>{momentumSignalText(row as LiveScannerRow)}</Typography>:null}
          </Box>
        </TableCell></TableRow>:null}
        {!twoRows&&screen==="momentum"?<MomentumSignalRow row={row} colSpan={headers.length} leftOffset="4.5rem"/>:null}
        {expanded?<ScannerExpandedChartRow symbol={row.symbol} columns={headers.length}/>:null}
      </Fragment>})}</TableBody>
    </Table>
  </TableContainer>;
}

function Results({ results,screen,onOpenChart,haltByTicker }: { results: WorkspaceScreenResults; screen: ScannerKind; onOpenChart:(row:WorkspaceStock)=>void; haltByTicker:ReadonlyMap<string,ScannerActiveHalt> }) {
  const allowAdd=useSideCardChartControls();
  const volumeColumns=useWorkspaceVolumeColumns();
  const [mainVolume]=volumeColumns;
  const primaryPost=screen==="gainers"&&mainVolume==="postMarketVolume";
  const volumeHeaders=volumeColumns.map(key=>scannerVolumeLabel(key,primaryPost));
  const {expanded: expandedDesktopSymbols, toggle: toggleDesktopChart}=useExpandedScannerCharts();
  const movement=usePriceMovement(results.rows);
  const showPostGain=screen==="momentum"&&results.rows.some(row=>row.postMarketGain!==undefined);
  if (!results.rows.length) return <Alert severity="info">No stocks currently qualify for this list.</Alert>;
  const desktopTableSx={
    ...movementTableSx,...scannerStickyTickerSx,tableLayout:"fixed",
    width:"100%",
    minWidth:(screen==="gainers"?417+GAINER_EXTREMES_WIDTH:710)+volumeColumns.reduce((width,column)=>width+volumeColumnWidth(column),0),
    '& .MuiTableCell-root':{ overflow:"hidden",px:0.25,py:0.42,fontSize:"0.68rem",textOverflow:"ellipsis",whiteSpace:"nowrap" },
    '& .MuiTableCell-head':{ color:"text.secondary",fontSize:"0.6rem",fontWeight:750,lineHeight:1,pb:0.85 },
  };
  return <>
    <TableContainer sx={theme=>({ ...scannerScrollStyles(theme),containerType:"inline-size",display:{ xs:"none",md:"block" },maxHeight:"calc(100dvh - 210px)" })}>
      {screen==="gainers"?<Table stickyHeader size="small" sx={desktopTableSx}><TableHead><TableRow>
        <TableCell aria-label="Chart and news" sx={{ px:"0 !important",...scannerToolColumnSx(allowAdd,true) }}/>
        {['Ticker','Price','Gain%',...volumeHeaders,'Float','T/O','RVOL',...GAINER_EXTREMES_COLUMNS.map(column=>column.label),'Country'].map(label => <TableCell data-scanner-sticky-ticker={label==="Ticker"?true:undefined} key={label} title={label==="T/O"?scannerFloatTurnoverTitle(mainVolume):undefined} align={label!=="Vol"&&label!=="POST VOL"&&volumeHeaders.includes(label) ? "right" : "left"}>{label}</TableCell>)}
      </TableRow></TableHead><TableBody>{results.rows.map(row=><Fragment key={row.symbol}><TableRow hover tabIndex={0}
        aria-expanded={expandedDesktopSymbols.has(row.symbol)} onClick={()=>toggleDesktopChart(row.symbol)}
        onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==="Enter"||event.key===" ")){event.preventDefault();toggleDesktopChart(row.symbol);}}}
        sx={{...movementRowSx(movement[row.symbol]),cursor:"pointer"}}>
        <TableCell sx={{ px:"0 !important",...scannerToolColumnSx(allowAdd,true) }}><ScannerTableRowTools><ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/><ScannerChartExpansionButton symbol={row.symbol} open={expandedDesktopSymbols.has(row.symbol)} onToggle={()=>toggleDesktopChart(row.symbol)}/></ScannerTableRowTools></TableCell>
        <TableCell data-scanner-sticky-ticker sx={{ fontWeight:800,pl:"0.5rem !important",...scannerMobileTickerCellSx }}><Stack direction="row" sx={{alignItems:"center",gap:0.25}}><ScannerPageTicker symbol={row.symbol}/><ScreenerHaltIndicator halt={haltByTicker.get(row.symbol)}/></Stack></TableCell>
        <TableCell sx={{color:scannerGainColor(row.sessionGain)}}>{workspacePrice(row.price)}</TableCell><TableCell sx={{ color:scannerGainColor(row.sessionGain),fontWeight:750 }}>{value(row.sessionGain,"%")}</TableCell>
        <WorkspaceVolumeCells row={row} columns={volumeColumns} primaryPost={primaryPost}/><TableCell>{floatValue(row.float)}</TableCell>
        <TableCell>{formatScannerFloatTurnover(row,mainVolume)}</TableCell><TableCell>{scannerRelativeVolume(row.relativeVolume)}</TableCell>
        <GainerExtremesCells row={row}/><TableCell><ScannerCountryFlag country={row.country}/></TableCell>
      </TableRow>
        {expandedDesktopSymbols.has(row.symbol)&&<ScannerExpandedChartRow symbol={row.symbol} columns={volumeColumns.length+8+GAINER_EXTREMES_COLUMNS.length}/>}
      </Fragment>)}</TableBody></Table>:<Table stickyHeader size="small" sx={desktopTableSx}><TableHead><TableRow>
        <TableCell aria-label="Chart and news" sx={{ px:"0.125rem !important",...scannerToolColumnSx(allowAdd,true) }}/>
        {['Ticker','Price','Day %',...(showPostGain?['Post %']:[]),'1min','5min','1min Vol','5min Vol','1min ↑','5min ↑',...volumeHeaders,'Float','Spread','Country'].map(label => <TableCell data-scanner-sticky-ticker={label==="Ticker"?true:undefined} key={label} align={label!=="Vol"&&label!=="POST VOL"&&volumeHeaders.includes(label) ? "right" : "left"} title={label==='Day %'?"Change from the previous trading day's regular close":label==='Post %'?"After-hours change from today's regular close":undefined}>{label}</TableCell>)}
      </TableRow></TableHead><TableBody>{results.rows.map(row=>{const expanded=expandedDesktopSymbols.has(row.symbol);return <Fragment key={row.symbol}>
        <TableRow aria-expanded={expanded} hover onClick={()=>toggleDesktopChart(row.symbol)}
          onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();toggleDesktopChart(row.symbol);}}}
          sx={{ ...movementRowSx(movement[row.symbol]),cursor:"pointer",'& > td':{borderBottom:"none"},'&:focus-visible':{ outline:"2px solid",outlineColor:"primary.main",outlineOffset:-2 } }} tabIndex={0}>
          <TableCell sx={{ px:"0.125rem !important",...scannerToolColumnSx(allowAdd,true) }}><ScannerTableRowTools><ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/><ScannerChartExpansionButton symbol={row.symbol} open={expanded} onToggle={()=>toggleDesktopChart(row.symbol)}/></ScannerTableRowTools></TableCell>
          <TableCell data-scanner-sticky-ticker sx={{ fontWeight:800,pl:"0.3rem !important",...scannerMobileTickerCellSx }}><Stack direction="row" sx={{alignItems:"center",gap:0.25}}><ScannerPageTicker symbol={row.symbol}/><ScreenerHaltIndicator halt={haltByTicker.get(row.symbol)}/></Stack></TableCell>
          <TableCell sx={{color:scannerGainColor(row.sessionGain)}}>{workspacePrice(row.price)}</TableCell><TableCell sx={{ color:scannerGainColor(row.sessionGain),fontWeight:750 }}>{value(row.sessionGain,"%")}</TableCell>
          {showPostGain?<TableCell sx={{ color:scannerGainColor(row.postMarketGain),fontWeight:750 }}>{value(row.postMarketGain,"%")}</TableCell>:null}
          <TableCell sx={{color:scannerGainColor(row.activity.oneMinuteGain)}}>{scannerPercent(row.activity.oneMinuteGain)}</TableCell><TableCell sx={{color:scannerGainColor(row.activity.fiveMinuteGain)}}>{scannerPercent(row.activity.fiveMinuteGain)}</TableCell>
          <TableCell>{row.activity.oneMinuteVolume==null?"n/a":compact.format(row.activity.oneMinuteVolume)}</TableCell><TableCell>{row.activity.fiveMinuteVolume==null?"n/a":compact.format(row.activity.fiveMinuteVolume)}</TableCell>
          <TableCell>{row.activity.volumeAcceleration==null?"n/a":`${number.format(row.activity.volumeAcceleration)}×`}</TableCell><TableCell>{row.activity.fiveMinuteVolumeSpike==null?"n/a":`${number.format(row.activity.fiveMinuteVolumeSpike)}×`}</TableCell>
          <WorkspaceVolumeCells row={row} columns={volumeColumns} primaryPost={primaryPost}/><TableCell>{floatValue(row.float)}</TableCell><TableCell>{scannerPercent(row.spreadPercent)}</TableCell>
          <TableCell><ScannerCountryFlag country={row.country}/></TableCell>
        </TableRow>
        <MomentumSignalRow row={row} colSpan={(showPostGain?14:13)+volumeColumns.length} leftOffset="3.4rem"/>
        {expanded?<ScannerExpandedChartRow symbol={row.symbol} columns={(showPostGain?14:13)+volumeColumns.length}/>:null}
      </Fragment>})}</TableBody></Table>}
    </TableContainer>
    <Box sx={{ display:{ xs:"block",md:"none" },mb:-2,mx:-2 }}><CompactStockTable haltByTicker={haltByTicker} onOpenChart={onOpenChart} rows={results.rows} screen={screen}/></Box>
  </>;
}

function ScannerResultView({ results,screen,onOpenChart,haltByTicker,now,compactDesktop=false,displayMode="table" }: { results: WorkspaceScreenResults | undefined; screen: ScannerKind; onOpenChart:(row:WorkspaceStock)=>void; haltByTicker:ReadonlyMap<string,ScannerActiveHalt>; now:number; compactDesktop?:boolean; displayMode?:ScannerView }) {
  if (!results) return <Skeleton height={440} variant="rounded"/>;
  if(displayMode==="cards"||displayMode==="chart")return results.rows.length?<ScannerStockCards<WorkspaceStock> rows={results.rows} screen={screen} now={now} chartView={displayMode==="chart"}
    renderHalt={symbol=><ScreenerHaltIndicator halt={haltByTicker.get(symbol)}/>}
    renderTools={row=><ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/>}/>:<Alert severity="info">No stocks currently qualify for this list.</Alert>;
  if(displayMode==="two-rows")return results.rows.length?<CompactStockTable twoRows compactDesktop haltByTicker={haltByTicker} rows={results.rows} screen={screen} onOpenChart={onOpenChart}/>
    :<Alert severity="info">No stocks currently qualify for this list.</Alert>;
  if(compactDesktop)return results.rows.length?<CompactStockTable compactDesktop haltByTicker={haltByTicker} rows={results.rows} screen={screen} onOpenChart={onOpenChart}/>
    :<Alert severity="info">No stocks currently qualify for this list.</Alert>;
  return <Results haltByTicker={haltByTicker} onOpenChart={onOpenChart} results={results} screen={screen}/>;
}

function ScannerContents(props: Parameters<typeof ScannerResultView>[0]) {
  const sections = props.results?.momentumSections;
  if (props.screen !== "momentum" || !sections) return <ScannerResultView {...props}/>;
  // The shared section renderer uses labels and counts, then passes rows through unchanged.
  return <MomentumSections sections={sections as ComponentProps<typeof MomentumSections>["sections"]} compact={props.compactDesktop}
    renderResults={(rows,total) => <ScannerResultView {...props} results={{ rows, total, focus: [] }}/>}/>;
}

/** Compact scanner styling with the table scrolling inside its grid cell. */
function SidebarScreenerCard({children}:{children:ReactNode}) {
  return <Box data-sidebar-screener-card sx={{height:{xs:300,md:"100%"},minHeight:0,minWidth:0,overflow:"hidden",
    '& > [data-traderlink-platform-dashboard-card="panel"]':{height:"100%",minHeight:0},
    '& .MuiCardContent-root':{height:"100%",minHeight:0,display:"flex",flexDirection:"column",overflow:"hidden",p:0.5,'&:last-child':{pb:0.5}},
    '& h2, & .MuiTab-root':{fontSize:"0.9375rem !important",fontWeight:"700 !important",lineHeight:1.2},
    '& .MuiTabs-root, & .MuiTab-root':{minHeight:"18px !important"},
    '& .MuiCardContent-root > .MuiStack-root':{flexShrink:0,mb:0.5,minHeight:0},
    '& .MuiCardContent-root > .MuiBox-root:last-child':{mt:0.5,flex:"1 1 auto",minHeight:0,display:"flex",flexDirection:"column",overflow:"hidden"},
    '& .MuiCardContent-root > .MuiBox-root:last-child > .MuiStack-root':{flex:"1 1 auto",minHeight:0},
    '& .MuiTableContainer-root':{overscrollBehaviorY:"auto",flex:"1 1 auto",minHeight:0,maxHeight:"none !important",overflow:"auto"}}}>{children}</Box>;
}

function ScannerChartDrawer({open,temporary,onBack,onSaveTemporary,charts,row,onClose,onSelect,onRemove,onAdd,screeners,section,onSectionChange,stocks,fallbackQuotes,savedVolumeRows,postMarket,broker=false,layout,onLayoutChange,layoutReady,layoutMessage,defaultTimeframe}: {
  open:boolean;temporary:boolean;onBack:()=>void;onSaveTemporary:()=>void;
  layout:ChartMultiview;onLayoutChange:(next:ChartMultiview)=>void;layoutReady:boolean;layoutMessage:string;defaultTimeframe:ChartTimeframe;
  charts:readonly ScannerChartTarget[];row:ScannerChartTarget|null;onClose:()=>void;onSelect:(symbol:string)=>void;onRemove:(symbol:string)=>void;onAdd:(symbol:string)=>void;
  screeners:ReactNode;section:"details"|"screeners";onSectionChange:(section:"details"|"screeners")=>void;stocks:readonly WorkspaceStock[];fallbackQuotes:readonly (VolumeRow&{price:number|null;changePercent:number|null})[];savedVolumeRows:readonly VolumeRow[];postMarket:boolean;broker?:boolean;
}) {
  const tabsId=useId();

  const [newChartSymbol,setNewChartSymbol]=useState("");
  const addChart=()=>{const symbol=newChartSymbol.trim().toUpperCase();if(/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)){onAdd(symbol);setNewChartSymbol("");}};
  const [levelsActionTarget,setLevelsActionTarget]=useState<HTMLDivElement|null>(null);
  const [detailsReady,setDetailsReady]=useState(false);
  const [visitedDetails,setVisitedDetails]=useState<ReadonlySet<string>>(()=>new Set());
  const detailSymbol=section==="details"&&row?.showDetails?row.symbol:null;
  useEffect(()=>{
    if (!open || !detailsReady || !detailSymbol) return;
    startTransition(()=>setVisitedDetails(previous=>previous.has(detailSymbol)?previous:new Set([...previous,detailSymbol])));
  },[open,detailsReady,detailSymbol]);
  return <Drawer anchor="right" onClose={onClose} open={open&&charts.length>0} slotProps={{transition:{
    onEntered:()=>setDetailsReady(true),
    onExited:()=>{setDetailsReady(false);setVisitedDetails(new Set());},
  },paper:{role:"dialog","aria-modal":true,"aria-label":"Chart workspace",sx:{borderRadius:0,'& [data-traderlink-platform-dashboard-card="panel"]':{borderRadius:0},maxWidth:"100vw",width:row?.showDetails?"100vw":{xs:"100vw",md:"78vw",xl:1180}}}}}>
    <Stack sx={{height:"100dvh",minHeight:0}}>
      <Stack direction="row" sx={{alignItems:"center",borderBottom:1,borderColor:"divider",justifyContent:"space-between",flexShrink:0,px:{xs:1.5,md:2},py:0}}>
        <Box sx={{minWidth:0}}>
          <Stack direction="row" data-chart-header-controls sx={{alignItems:"center",flexWrap:"wrap",gap:0.75}}>
            {temporary?(broker?null:<><Button size="small" onClick={onBack}>Back to saved charts</Button>
              <Button size="small" onClick={onSaveTemporary}>Add to saved charts</Button></>):<>
            <Box component="form" onSubmit={event=>{event.preventDefault();addChart();}} sx={{display:"flex",alignItems:"center",gap:0.5}}>
              <TextField value={newChartSymbol} onChange={event=>setNewChartSymbol(event.target.value)} placeholder="Ticker" slotProps={{htmlInput:{"aria-label":"Add chart ticker",maxLength:15}}} size="small" sx={{width:82,'& input':{py:0.4,px:0.75,fontSize:12}}}/>
              <Button type="submit" size="small" disabled={!/^[A-Z][A-Z0-9.-]{0,14}$/.test(newChartSymbol.trim().toUpperCase())} sx={{minWidth:0,px:0.5,fontSize:11}}>Add chart</Button>
            </Box>
            <ChartMultiviewMenu layout={layout} defaultTimeframe={defaultTimeframe} onChange={onLayoutChange} disabled={!layoutReady}/>{layoutMessage?<Typography role="status" variant="caption">{layoutMessage}</Typography>:null}
            {charts.map(chart=><Box key={chart.symbol} sx={{display:"inline-flex",alignItems:"center",borderRadius:1,bgcolor:row?.symbol===chart.symbol?"action.selected":undefined}}>
              <Button size="small" aria-pressed={row?.symbol===chart.symbol} aria-label={`Show ${chart.symbol} details`} onClick={()=>{onSelect(chart.symbol);onSectionChange("details");}} sx={{px:0.5,py:0,minHeight:24,minWidth:0,color:"warning.main",fontWeight:800,textTransform:"none"}}>{chart.symbol}</Button>
              <IconButton size="small" aria-label={`Close ${chart.symbol} chart`} onClick={()=>onRemove(chart.symbol)} sx={{p:0.5}}><CloseRoundedIcon sx={{fontSize:16}}/></IconButton>
            </Box>)}</>}
          </Stack>
        </Box>
        <IconButton aria-label="Close chart" onClick={onClose} sx={{p:"5px",flexShrink:0}}><CloseRoundedIcon/></IconButton>
      </Stack>
      <Box data-chart-workspace-scroll sx={{flex:1,minHeight:0,display:{xs:"block",md:"grid"},gridTemplateColumns:row?.showDetails?{xs:"1fr",md:"minmax(0,2fr) minmax(380px,1fr)"}:"1fr",overflowY:{xs:"auto",md:"hidden"},overscrollBehaviorY:"auto"}}>
        <Box data-workspace-charts sx={{display:"flex",minWidth:0,minHeight:0,height:{xs:"65dvh",md:"auto"},p:{xs:0,md:0.5}}}>
          {(!broker||open)&&<ChartMultiviewCharts key={temporary?"temporary":"saved"} plain={temporary} viewPrefix={temporary?"temporary-":""} workspace="scanner" defaultTimeframe={defaultTimeframe} layout={layout} onChange={onLayoutChange} activeSymbol={row?.symbol} allowEmpty ready={layoutReady}/>}
        </Box>
        {row?.showDetails?<Stack component="aside" aria-label="Chart workspace details" spacing={0.5} sx={{minWidth:0,minHeight:0,pl:2,pr:0.5,py:0.5,borderLeft:{md:1},borderColor:"divider",overflow:{xs:"visible",md:"hidden"}}}>
          <Stack direction="row" sx={{alignItems:"center",gap:0.75,minWidth:0,flexShrink:0,borderBottom:1,borderColor:"divider"}}>
          <Tabs value={section==="screeners"?"screeners":row.symbol} onChange={(_,value:string)=>{if(value==="screeners")onSectionChange("screeners");else{onSelect(value);onSectionChange("details");}}} variant="scrollable" scrollButtons="auto" aria-label="Open stock details" sx={{minHeight:34,flex:1,minWidth:0,'& .MuiTab-root':{minHeight:34,minWidth:0,px:1.25,py:0.5,fontSize:"0.8rem",textTransform:"none"},'& .MuiTab-root.Mui-selected':{color:"warning.main",bgcolor:"action.selected",fontWeight:800},'& .MuiTabs-indicator':{bgcolor:"warning.main",height:3}}}>
            {charts.map(chart=><Tab key={chart.symbol} value={chart.symbol} label={chart.symbol} id={`${tabsId}-${chart.symbol}-tab`} aria-controls={`${tabsId}-${chart.symbol}-panel`}/>)}
            {!temporary&&<Tab value="screeners" label="Scanners" id={`${tabsId}-screeners-tab`} aria-controls={`${tabsId}-screeners-panel`}/>}
          </Tabs>
            <Box data-levels-action-slot ref={setLevelsActionTarget} sx={{flexShrink:0}}/>
          </Stack>
          {charts.map(chart=><Box key={chart.symbol} role="tabpanel" id={`${tabsId}-${chart.symbol}-panel`} aria-labelledby={`${tabsId}-${chart.symbol}-tab`} hidden={section!=="details"||row.symbol!==chart.symbol} sx={{flex:{xs:"0 0 auto",md:1},minHeight:0,overflowY:{xs:"visible",md:"auto"}}}>
            {visitedDetails.has(chart.symbol)&&<ScannerTickerDetails symbol={chart.symbol} stock={stocks.find(stock=>stock.symbol===chart.symbol)??chart.stock} quote={fallbackQuotes.find(quote=>quote.symbol===chart.symbol)}
              broker={broker} volumeBreakdown={savedVolumeRows.find(saved=>saved.symbol===chart.symbol)} postMarket={postMarket} actionTarget={levelsActionTarget} active={row.symbol===chart.symbol} onGenerate={()=>onSectionChange("details")}/>}
          </Box>)}
          <Box role="tabpanel" id={`${tabsId}-screeners-panel`} aria-labelledby={`${tabsId}-screeners-tab`} hidden={section!=="screeners"} sx={{flex:{xs:"0 0 auto",md:1},minHeight:0}}>{section==="screeners"?screeners:null}</Box>
        </Stack>:null}
      </Box>
    </Stack>
  </Drawer>;
}

type AdminScannerConfiguration = ScannerConfiguration & Required<Pick<ScannerConfiguration,
  "momentumDetection" | "momentumLiquidityBypass" | "declines" | "premarketPullbacks" | "marketEventsPressReleaseMaximumMarketCap"
>>;

const RAPID_DROP_RETENTION_LIMIT_MINUTES = 5;

function readAdminScannerConfiguration(configuration: ScannerConfiguration | undefined): AdminScannerConfiguration {
  if (!configuration?.momentumDetection || !configuration.momentumLiquidityBypass ||
      !configuration.declines || !configuration.premarketPullbacks ||
      !Number.isFinite(configuration.marketEventsPressReleaseMaximumMarketCap)) {
    throw Error("scanner_settings_incomplete");
  }
  return configuration as AdminScannerConfiguration;
}

function AdminControls({ configuration,onSaved }: { configuration: AdminScannerConfiguration; onSaved:(next:AdminScannerConfiguration)=>void }) {
  const [draft,setDraft]=useState(configuration), [screen,setScreen]=useState<ScannerKind>("gainers"), [session,setSession]=useState<ScannerSession>("premarket");
  const [saving,setSaving]=useState(false), [message,setMessage]=useState<string|null>(null);
  const controls=draft[screen], filters=controls.filters[session];
  const momentumDetection=draft.momentumDetection[session];
  const allowEarlyLiquidityBypass=draft.momentumLiquidityBypass[session];
  const updateMomentumDetection=(next:Partial<typeof momentumDetection>)=>setDraft(current=>({...current,momentumDetection:{
    ...current.momentumDetection,[session]:{...current.momentumDetection[session],...next},
  }}));
  const updateMomentumLiquidityBypass=(enabled:boolean)=>setDraft(current=>({...current,momentumLiquidityBypass:{
    ...current.momentumLiquidityBypass,[session]:enabled,
  }}));
  const declines=draft.declines;
  const updateDeclines=(next:Partial<typeof declines>)=>setDraft(current=>({...current,declines:{...current.declines,...next}}));
  const pmPullbacks=draft.premarketPullbacks;
  const updatePmPullbacks=(next:Partial<typeof pmPullbacks>)=>setDraft(current=>({...current,premarketPullbacks:{...current.premarketPullbacks,...next}}));
  const updateControls=(next:Partial<typeof controls>)=>setDraft(current=>({ ...current,[screen]:{ ...current[screen],...next } }));
  const updateFilter=(next:Partial<ScreenFilters>)=>updateControls({ filters:{ ...controls.filters,[session]:{ ...filters,...next } } });
  const save=async()=>{ setSaving(true);setMessage(null);try{
    const response=await fetch('/api/admin/screeners/settings',{ method:'POST',credentials:'same-origin',headers:{ 'content-type':'application/json',[PLATFORM_MUTATION_REQUEST_HEADER]:'1' },body:JSON.stringify({ expectedRevision:configuration.revision,configuration:draft }) });
    const payload=await response.json(); if(!response.ok) throw Error(payload.code||'save_failed');
    const saved=readAdminScannerConfiguration(payload.configuration);
    setDraft(saved);onSaved(saved);setMessage('Scanner settings saved.');
  }catch(error){setMessage(error instanceof Error&&error.message==='scanner_settings_conflict'?'Settings changed. Reload the page before saving.':'Scanner settings were not saved.');}finally{setSaving(false);}};
  return <DashboardPanel title="Scanner controls" action={<DashboardPrimaryAction disabled={saving} onClick={()=>void save()}>{saving?'Saving…':'Save settings'}</DashboardPrimaryAction>}>
    <Stack spacing={2}>
      {message?<Alert severity={message.endsWith('saved.')?'success':'error'}>{message}</Alert>:null}
      <ScannerProviderControls/>
      <FormControlLabel control={<Switch checked={draft.enabled} onChange={event=>setDraft(current=>({ ...current,enabled:event.target.checked }))} />} label="Enable live scanners" />
      <Box sx={{maxWidth:{xs:"100%",sm:320}}}><NumberField label="Market Events PR maximum market cap ($)" current={draft.marketEventsPressReleaseMaximumMarketCap} onChange={next=>next!==null&&setDraft(current=>({...current,marketEventsPressReleaseMaximumMarketCap:next}))}/></Box>
      <Tabs aria-label="Scanner settings" onChange={(_,next:ScannerKind)=>setScreen(next)} value={screen} variant="scrollable"><Tab label="Top Gainers" value="gainers"/><Tab label="Momentum" value="momentum"/></Tabs>
      <Box sx={{ display:"grid",gridTemplateColumns:{ xs:"1fr",sm:"repeat(2,minmax(0,1fr))",lg:"repeat(4,minmax(0,1fr))" },gap:1.5 }}>
        <NumberField label="List stocks" current={controls.displayLimit} onChange={next=>next!==null&&updateControls({ displayLimit:next })}/>
        <NumberField label="Focused stocks" current={controls.focus.maximumStocks} onChange={next=>next!==null&&updateControls({ focus:{ ...controls.focus,maximumStocks:next } })}/>
        <TextField select fullWidth label="Session filters" size="small" value={session} onChange={event=>setSession(event.target.value as ScannerSession)}>{Object.entries(SESSION_LABELS).map(([key,label])=><MenuItem key={key} value={key}>{label}</MenuItem>)}</TextField>
        <NumberField label="Maximum market cap ($)" current={filters.maximumMarketCap} onChange={next=>next!==null&&updateFilter({ maximumMarketCap:next })}/>
        <NumberField label="Minimum price" current={filters.minimumPrice} onChange={next=>next!==null&&updateFilter({ minimumPrice:next })}/>
        <NumberField label="Maximum price" current={filters.maximumPrice} nullable onChange={next=>updateFilter({ maximumPrice:next })}/>
        <NumberField label="Maximum float (shares)" current={filters.maximumFloat} nullable onChange={next=>updateFilter({ maximumFloat:next })}/>
        <NumberField label="Minimum volume (shares)" current={filters.minimumVolume} onChange={next=>next!==null&&updateFilter({ minimumVolume:next })}/>
        <NumberField label="Minimum dollar volume ($)" current={filters.minimumDollarVolume} onChange={next=>next!==null&&updateFilter({ minimumDollarVolume:next })}/>
        <NumberField label="Minimum session gain %" current={filters.minimumSessionGain} nullable onChange={next=>updateFilter({ minimumSessionGain:next })}/>
        <NumberField label="Maximum spread %" current={filters.maximumSpreadPercent} nullable onChange={next=>updateFilter({ maximumSpreadPercent:next })}/>
        <NumberField label="Confirmation scans" current={controls.focus.confirmationScans} onChange={next=>next!==null&&updateControls({ focus:{ ...controls.focus,confirmationScans:next } })}/>
        <NumberField label="Replacement improvement %" current={controls.focus.replacementImprovementPercent} onChange={next=>next!==null&&updateControls({ focus:{ ...controls.focus,replacementImprovementPercent:next } })}/>
        <NumberField label="Minimum 1-minute gain %" current={controls.focus.minimumOneMinuteGain} onChange={next=>next!==null&&updateControls({ focus:{ ...controls.focus,minimumOneMinuteGain:next } })}/>
        <NumberField label="Minimum 5-minute gain %" current={controls.focus.minimumFiveMinuteGain} onChange={next=>next!==null&&updateControls({ focus:{ ...controls.focus,minimumFiveMinuteGain:next } })}/>
        <NumberField label="Minimum volume acceleration" current={controls.focus.minimumVolumeAcceleration} onChange={next=>next!==null&&updateControls({ focus:{ ...controls.focus,minimumVolumeAcceleration:next } })}/>
        <NumberField label="Minimum 1-minute dollar volume" current={controls.focus.minimumOneMinuteDollarVolume} onChange={next=>next!==null&&updateControls({ focus:{ ...controls.focus,minimumOneMinuteDollarVolume:next } })}/>
      </Box>
      {screen==="momentum"?<><Typography component="h3" sx={{fontWeight:800}}>Early momentum detection</Typography>
      <FormControlLabel control={<Switch checked={allowEarlyLiquidityBypass} onChange={event=>updateMomentumLiquidityBypass(event.target.checked)}/>} label={`Allow early signals to bypass ${SESSION_LABELS[session].toLowerCase()} cumulative volume minimums`}/>
      <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"repeat(2,minmax(0,1fr))",lg:"repeat(4,minmax(0,1fr))"},gap:1.5}}>
        <NumberField label="Immediate volume rate ×" current={momentumDetection.immediateVolumeRateMultiple} onChange={next=>next!==null&&updateMomentumDetection({immediateVolumeRateMultiple:next})}/>
        <NumberField label="Building volume rate ×" current={momentumDetection.buildingVolumeRateMultiple} onChange={next=>next!==null&&updateMomentumDetection({buildingVolumeRateMultiple:next})}/>
        <NumberField label="Episode minimum shares" current={momentumDetection.minimumEpisodeShares} onChange={next=>next!==null&&updateMomentumDetection({minimumEpisodeShares:next})}/>
        <NumberField label="Episode minimum $ volume" current={momentumDetection.minimumEpisodeDollarVolume} onChange={next=>next!==null&&updateMomentumDetection({minimumEpisodeDollarVolume:next})}/>
        <NumberField label="Episode minimum turnover %" current={momentumDetection.minimumEpisodeFloatTurnoverPercent} onChange={next=>next!==null&&updateMomentumDetection({minimumEpisodeFloatTurnoverPercent:next})}/>
        <NumberField label="Price burst %" current={momentumDetection.priceBurstPercent} onChange={next=>next!==null&&updateMomentumDetection({priceBurstPercent:next})}/>
        <NumberField label="Price burst max seconds" current={momentumDetection.maximumPriceBurstSeconds} onChange={next=>next!==null&&updateMomentumDetection({maximumPriceBurstSeconds:next})}/>
        <NumberField label="Building confirmation scans" current={momentumDetection.buildingConfirmationScans} onChange={next=>next!==null&&updateMomentumDetection({buildingConfirmationScans:next})}/>
        <NumberField label="Quiet scans to close episode" current={momentumDetection.episodeQuietScans} onChange={next=>next!==null&&updateMomentumDetection({episodeQuietScans:next})}/>
        <NumberField label="Episode quiet expiry seconds" current={momentumDetection.episodeQuietSeconds} onChange={next=>next!==null&&updateMomentumDetection({episodeQuietSeconds:next})}/>
      </Box></>:null}
      <Typography component="h3" sx={{fontWeight:800}}>Top Losers and Rapid Drop Detection</Typography>
      <FormControlLabel control={<Switch checked={declines.enabled} onChange={event=>updateDeclines({enabled:event.target.checked})}/>} label="Enable Top Losers and Rapid Drop detection"/>
      <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"repeat(2,minmax(0,1fr))",lg:"repeat(4,minmax(0,1fr))"},gap:1.5}}>
        <NumberField label="List stocks" current={declines.displayLimit} onChange={next=>next!==null&&updateDeclines({displayLimit:next})}/>
        <NumberField label="Minimum rapid drop %" current={declines.minimumDropPercent} onChange={next=>next!==null&&updateDeclines({minimumDropPercent:next})}/>
        <NumberField label="Drop within (minutes)" current={declines.windowMinutes} onChange={next=>next!==null&&updateDeclines({windowMinutes:next})}/>
        <NumberField label="Keep after detection (max 5 min)" current={Math.min(declines.retentionMinutes,RAPID_DROP_RETENTION_LIMIT_MINUTES)} onChange={next=>next!==null&&updateDeclines({retentionMinutes:Math.min(next,RAPID_DROP_RETENTION_LIMIT_MINUTES)})}/>
      </Box>
      <Typography component="h3" sx={{fontWeight:800}}>HOD Drops</Typography>
      <FormControlLabel control={<Switch checked={pmPullbacks.enabled} onChange={event=>updatePmPullbacks({enabled:event.target.checked})}/>} label="Enable HOD Drops"/>
      <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",sm:"repeat(2,minmax(0,1fr))",lg:"repeat(3,minmax(0,1fr))"},gap:1.5}}>
        <NumberField label="List stocks" current={pmPullbacks.displayLimit} onChange={next=>next!==null&&updatePmPullbacks({displayLimit:next})}/>
        <NumberField label="Minimum drop from a session high %" current={pmPullbacks.minimumPullbackPercent} onChange={next=>next!==null&&updatePmPullbacks({minimumPullbackPercent:next})}/>
        <NumberField label="Remove when drop is below %" current={pmPullbacks.removeWithinPercent} onChange={next=>next!==null&&updatePmPullbacks({removeWithinPercent:next})}/>
      </Box>
    </Stack>
  </DashboardPanel>;
}

type ManualTicker=Readonly<{symbol:string;exchange:"NASDAQ"|"NYSE"|"AMEX";addedAtUtc:string}>;
function ManualTickersAdmin(){
  const [tickers,setTickers]=useState<readonly ManualTicker[]>([]),[symbol,setSymbol]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState<string|null>(null);
  useEffect(()=>{let active=true;void fetch("/api/admin/screeners/manual-tickers",{cache:"no-store",credentials:"same-origin"}).then(async response=>{if(!response.ok)throw Error();return response.json();}).then(payload=>{if(active)setTickers(payload.tickers??[]);}).catch(()=>{if(active)setMessage("Added tickers could not be loaded.");});return()=>{active=false;};},[]);
  const mutate=async(method:"POST"|"DELETE",ticker:string)=>{setBusy(true);setMessage(null);try{const url=method==="DELETE"?`/api/admin/screeners/manual-tickers?symbol=${encodeURIComponent(ticker)}`:"/api/admin/screeners/manual-tickers";const response=await fetch(url,{method,credentials:"same-origin",headers:{...(method==="POST"?{"content-type":"application/json"}:{}),[PLATFORM_MUTATION_REQUEST_HEADER]:"1"},...(method==="POST"?{body:JSON.stringify({symbol:ticker})}:{})});const payload=await response.json();if(!response.ok)throw Error(payload.code??"save_failed");setTickers(payload.tickers??[]);setSymbol("");}catch(error){setMessage(error instanceof Error&&error.message==="ticker_not_found"?"Ticker was not found on Nasdaq or NYSE.":"Ticker was not changed.");}finally{setBusy(false);}};
  return <DashboardPanel title="Added tickers"><Stack spacing={1.25} sx={{maxWidth:420}}>
    <Stack direction="row" spacing={1}><TextField fullWidth label="Ticker" onChange={event=>setSymbol(event.target.value.toUpperCase())} size="small" slotProps={{htmlInput:{maxLength:16}}} value={symbol}/><Button disabled={busy||!symbol.trim()} onClick={()=>void mutate("POST",symbol)} variant="contained">Add</Button></Stack>
    {message?<Alert severity="error">{message}</Alert>:null}
    {tickers.length?<Stack>{tickers.map(ticker=><Stack direction="row" key={ticker.symbol} sx={{alignItems:"center",borderTop:1,borderColor:"divider",justifyContent:"space-between",minHeight:38}}><Box><Typography sx={{fontWeight:850}}>{ticker.symbol}</Typography><Typography color="text.secondary" variant="caption">{ticker.exchange}</Typography></Box><Button color="error" disabled={busy} onClick={()=>void mutate("DELETE",ticker.symbol)} size="small">Remove</Button></Stack>)}</Stack>:<Typography color="text.secondary" variant="body2">No tickers added.</Typography>}
  </Stack></DashboardPanel>;
}

// The modal owns focus while open. Keep the covered grid mounted at its last
// render so opening, switching and live publications do not rebuild both grids.
const ScannerPageSurface = memo(function ScannerPageSurface({ children }: {
  covered: boolean; children: ReactNode;
}) {
  return children;
}, (_, next) => next.covered);

export function LiveScreenersClient({ admin=false, sample, scannersOnly=false, broker=false, brokerConnected=true }: { admin?: boolean; sample?:ScannerReadModel; scannersOnly?:boolean; broker?:boolean; brokerConnected?:boolean }) {
  const desktopLayout=!admin&&!scannersOnly;
  const watchlistAccess=useWorkspaceWatchlistAccess();
  const watchlistDefault=desktopLayout&&watchlistAccess;
  const defaultRectangles=watchlistDefault?watchlistDefaultRectangles:scannerDefaultRectangles;
  const workspaceLayout=DEFAULT_SCANNER_WORKSPACE_LAYOUT;
  const mobile = useMediaQuery('(max-width:899.95px), (pointer:coarse) and (max-width:1400px)') && !admin;
  const orientation=useWorkspaceMobileOrientation(mobile);
  const landscape=orientation==='landscape';
  const chartPreferenceState=useChartPreferences();
  const {preferences:chartPreferences,ready:preferencesReady,message:preferencesMessage,ownerKey}=chartPreferenceState;
  const mobileEditor=useMobileWorkspaceLayout(ownerKey,orientation,watchlistDefault);
  const mobileLayout=mobileEditor.layout;
  const desktopStorageKey=ownerKey?`traderslink.scanner.desktop-layout.v4:${ownerKey}`:"traderslink.scanner.desktop-layout.v3";
  const [desktopState,setStored]=useState<{key:string;active:string;layouts:NamedLayout[]}>();
  const stored=desktopState?.key===desktopStorageKey?desktopState:{active:"",layouts:[] as NamedLayout[]};
  const desktopStorageReady=desktopState?.key===desktopStorageKey&&(Boolean(ownerKey)||Boolean(preferencesMessage));
  const [draftViews,setDraftViews]=useState<CardViews>({});
  const [draftSections,setDraftSections]=useState<CardSectionPreferences>({});
  const [draftVolumeColumns,setDraftVolumeColumns]=useState<CardVolumePreferences>({});
  const [draftGainerSwitch,setDraftGainerSwitch]=useState<GainerSwitchPreferences>({});
  const [draftScanners,setDraftScanners]=useState<CardScanners>({});
  const [draftSavedIds,setDraftSavedIds]=useState<CardSavedScanIds>({});
  const [draftKey,setDraftKey]=useState<string>();
  const [desktopDraft,setDraft]=useState<CardLayout|null>(null);
  const draft=draftKey===desktopStorageKey?desktopDraft:null;
  const [undo,setUndo]=useState<(NamedLayout&{sourceName:string})[]>([]);
  const [visibilityMessage,setVisibilityMessage]=useState("");
  const [layoutName,setLayoutName]=useState("");
  const [draftSourceName,setDraftSourceName]=useState("");
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      setDraft(null);
      setUndo([]);
      try {
        const scoped=ownerKey?localStorage.getItem(desktopStorageKey):null;
        const value=JSON.parse(scoped??localStorage.getItem("traderslink.scanner.desktop-layout.v3")??
          localStorage.getItem("traderslink.scanner.desktop-layout.v2")??
          localStorage.getItem("traderslink.scanner.desktop-layout.v1")??"null");
        if(!Array.isArray(value?.layouts)){setStored({key:desktopStorageKey,active:"",layouts:[]});return;}
        const layouts:NamedLayout[]=value.layouts.flatMap((item:NamedLayout&{positions?:DesktopPositions;tile?:unknown;visible?:typeof widgets})=>{
          if(!item||typeof item.name!=="string")return [];
          if(validCardLayout(item.rectangles))return [{name:item.name,rectangles:removePresetSpacing(item.rectangles),scanners:readCardScanners(item.scanners),gainerAutoSwitch:readGainerSwitchPreferences(item.gainerAutoSwitch,scannerSlots),sections:readCardSectionPreferences(item.sections),volumeColumns:readCardVolumePreferences(item.volumeColumns),
            ...(scoped!==null?{savedScanIds:readCardSavedScanIds(item.savedScanIds)}:{}),views:Object.fromEntries(
            Object.entries(item.views??{}).filter(([slot,view])=>isScannerCardSlot(slot)&&
              (view==="table"||view==="two-rows"||view==="cards"||view==="chart")))}];
          if(validTile(item.tile))return [{name:item.name,rectangles:tileToCards(item.tile)}];
          const visible=item.visible??widgets;
          if(!Array.isArray(visible)||!visible.length||new Set(visible).size!==visible.length||
            !visible.every(widget=>widgets.includes(widget))||!validPositions(item.positions,visible))return [];
          return [{name:item.name,rectangles:tileToCards(fromGrid(item.positions,visible))}];
        });
        setStored({key:desktopStorageKey,layouts,active:layouts.some(item=>item.name===value.active)?value.active:""});
      }catch{setStored({key:desktopStorageKey,active:"",layouts:[]});}
    });
    return ()=>cancelAnimationFrame(frame);
  },[desktopStorageKey,ownerKey]);
  const saveLayouts=(active:string,layouts:NamedLayout[])=>{
    if(!desktopStorageReady)return false;
    const next={active,layouts};
    try{localStorage.setItem(desktopStorageKey,JSON.stringify(next));setStored({key:desktopStorageKey,...next});setVisibilityMessage("");return true;}
    catch{setVisibilityMessage("Changes could not be saved. Your saved layout is unchanged. Try again.");return false;}
  };
  const rectanglesFor=(layout:NamedLayout|undefined)=>{
    if(!layout)return defaultRectangles;
    if(watchlistDefault&&!layout.name&&sameCardPositions(layout.rectangles,scannerDefaultRectangles)&&
      ![layout.scanners,layout.savedScanIds,layout.views,layout.sections,layout.volumeColumns,layout.gainerAutoSwitch]
        .some(settings=>settings&&Object.keys(settings).length)){
      return watchlistDefaultRectangles;
    }
    return layout.rectangles;
  };
  const activeLayout=stored.layouts.find(item=>item.name===stored.active);
  const activeRectangles=rectanglesFor(activeLayout);
  const cardViews=mobile&&desktopLayout?mobileLayout.views:draft?draftViews:activeLayout?.views;
  const scannerChoices=mobile&&desktopLayout?mobileLayout.scanners:draft?draftScanners:activeLayout?.scanners;
  const cardGainerSwitch=mobile&&desktopLayout?mobileLayout.gainerAutoSwitch:draft?draftGainerSwitch:activeLayout?.gainerAutoSwitch;
  const cardSections=mobile&&desktopLayout?mobileLayout.sections:draft?draftSections:activeLayout?.sections;
  const cardVolumeColumns=mobile&&desktopLayout?mobileLayout.volumeColumns:draft?draftVolumeColumns:activeLayout?.volumeColumns;
  const savedScanIds=mobile&&desktopLayout?mobileLayout.savedScanIds:draft?draftSavedIds:activeLayout?.savedScanIds;
  const rememberDesktop=()=>{if(draft)setUndo(previous=>[...previous.slice(-19),{name:layoutName,sourceName:draftSourceName,rectangles:draft,scanners:draftScanners,savedScanIds:draftSavedIds,views:draftViews,sections:draftSections,volumeColumns:draftVolumeColumns,gainerAutoSwitch:draftGainerSwitch}]);};
  const saveScannerChoice=(scanners:CardScanners,ids:CardSavedScanIds)=>{
    if(mobile&&desktopLayout){mobileEditor.update({...mobileLayout,scanners,savedScanIds:ids});return;}
    if(draft){rememberDesktop();setDraftScanners(scanners);setDraftSavedIds(ids);return;}
    const next={name:stored.active,rectangles:activeRectangles,
      scanners,savedScanIds:ids,views:cardViews,sections:cardSections,volumeColumns:cardVolumeColumns,gainerAutoSwitch:cardGainerSwitch};
    saveLayouts(stored.active,[...stored.layouts.filter(item=>item.name!==stored.active),next]);
  };
  const selectScanner=(slot:ScannerCardSlot,scanner:NonNullable<CardScanners[ScannerCardSlot]>)=>{
    const ids={...savedScanIds};
    delete ids[slot];
    saveScannerChoice({...scannerChoices,[slot]:scanner},ids);
  };
  const rectangles=draft??activeRectangles;
  const visible=mobile&&desktopLayout?mobileLayout.order:Object.keys(rectangles) as WorkspaceCardWidget[];
  const [desktopBounds,setDesktopBounds]=useState({x:0,y:0,w:0,h:0});
  // Mobile edits visibility in the same saved layout. Its stacked cards do not have desktop geometry.
  const layoutBounds=mobile?{w:1280,h:720}:desktopBounds;
  const changeLayout=(next:CardLayout)=>{
    if(draft&&next!==draft)rememberDesktop();
    setDraft(next);
  };
  const toggleWidget=(widget:WorkspaceCardWidget)=>{
    if(!draft)return;
    setVisibilityMessage("");
    if(visible.includes(widget)){
      if(visible.length===1){setVisibilityMessage("Keep at least one card visible.");return;}
      const next={...draft};
      delete next[widget];
      changeLayout(next);
      return;
    }
    if(visible.length>=MAX_WORKSPACE_CARDS){
      setVisibilityMessage("This layout already has nine cards.");
      return;
    }
    const min=minimum(widget);
    if(layoutBounds.w<min.w||layoutBounds.h<min.h){
      setVisibilityMessage("Make space in the layout to show this card.");
      return;
    }
    const next=placeAddedCard(draft,widget,{w:Math.ceil(min.w/layoutBounds.w*layoutSize),h:Math.ceil(min.h/layoutBounds.h*layoutSize)});
    if(next)changeLayout(next);
    else setVisibilityMessage("Make space in the layout to show this card.");
  };
  const [preferTabs,setPreferTabs]=useState(readMobileScannerLayout);
  const [activeScanner,setActiveScanner]=useState<MobileScannerTab>("gainers");
  const mobileTabs = mobile && (desktopLayout?mobileLayout.mode==="tabs":preferTabs);
  const mobileTabsId = useId();
  const canStackMobile=mobileLayout.order.length<=MOBILE_STACKED_CARD_LIMIT;
  const hydratedSelection=useRef<string|null>(null);
  useEffect(()=>{
    if(!mobile||!desktopLayout||!mobileEditor.ready||!ownerKey)return;
    const selectionScope=JSON.stringify([ownerKey,orientation,mobileEditor.selectedName]);
    if(hydratedSelection.current===selectionScope)return;
    const frame=requestAnimationFrame(()=>{hydratedSelection.current=selectionScope;setActiveScanner(mobileLayout.selected);});
    return()=>cancelAnimationFrame(frame);
  },[mobile,desktopLayout,mobileEditor.ready,ownerKey,orientation,mobileEditor.selectedName,mobileLayout.selected]);

  const defaultTimeframe=chartPreferences.timeframe;
  const {layout:pageCharts,change:setPageCharts,ready:pageChartsReady,openTicker:openPageTicker}=useWorkspaceChartLayout(ownerKey,broker);
  const [pageChartsFull,setPageChartsFull]=useState(false);
  const [pageReplacement,setPageReplacement]=useState<{symbol:string;layout:ChartMultiview}|null>(null);
  const activePageReplacement=pageReplacement?.layout===pageCharts?pageReplacement:null;
  const [arrangeChartsFor,setArrangeChartsFor]=useState<WorkspaceChartLayout|null>(null);
  const workspaceMultiviewButton=useRef<HTMLButtonElement>(null);
  const revealWorkspaceChart=()=>{
    if(mobileTabs){setActiveScanner("ticker-workspace");return;}
    requestAnimationFrame(()=>gridRef.current?.querySelector('[data-scanner-workspace-card="ticker-workspace"]')
      ?.scrollIntoView?.({block:"nearest"}));
  };
  const endChartArrangement=()=>{
    setArrangeChartsFor(null);
    requestAnimationFrame(()=>workspaceMultiviewButton.current?.focus({preventScroll:true}));
  };
  const pendingPageTicker=useRef<{symbol:string;owner:string|undefined}|null>(null);
  const pageTicker=pageCharts?selectedChart(pageCharts)?.group.symbol??null:null;
  const selectPageTicker=useCallback((symbol:string,replacePanel?:string)=>{
    if(!pageChartsReady){pendingPageTicker.current={symbol,owner:ownerKey};return;}
    pendingPageTicker.current=null;
    const result=openPageTicker(symbol,defaultTimeframe,replacePanel);
    setPageReplacement(result==="choose"&&pageCharts?{symbol,layout:pageCharts}:null);
    setPageChartsFull(result==="full");
    if(result!=="opened")return;
    if(mobileTabs)setActiveScanner("ticker-workspace");
    else if(mobile){
      gridRef.current?.querySelector('[data-scanner-workspace-card="ticker-workspace"]')
        ?.scrollIntoView({block:"nearest"});
    }
  },[defaultTimeframe,mobile,mobileTabs,openPageTicker,pageCharts,pageChartsReady,ownerKey]);
  useEffect(()=>{
    if(!pageChartsReady||!pendingPageTicker.current)return;
    const frame=requestAnimationFrame(()=>{
      const pending=pendingPageTicker.current;pendingPageTicker.current=null;
      if(pending&&(!pending.owner||pending.owner===ownerKey))selectPageTicker(pending.symbol);
    });
    return()=>cancelAnimationFrame(frame);
  },[pageChartsReady,ownerKey,selectPageTicker]);
  const [companySymbol,setCompanySymbol]=useState<string|null>(null);
  const openCompanyDetails=useCallback((symbol:string)=>{
    setCompanySymbol(symbol);
  },[]);
  const showWorkspaceChart=desktopLayout&&visible.includes("ticker-workspace");
  const pageTickerSelection=useMemo(()=>({
    ticker:pageTicker,
    select:showWorkspaceChart?selectPageTicker:undefined,
    openDetails:desktopLayout?openCompanyDetails:undefined,
  }),[pageTicker,showWorkspaceChart,selectPageTicker,desktopLayout,openCompanyDetails]);

  const includeWidget = (widget: WorkspaceCardWidget) => desktopLayout?visible.includes(widget):widgets.some(base=>base===widget)&&(!scannersOnly||(widget!=="market-events"&&widget!=="ticker-workspace"));
  const scannerKindFor=(slot:ScannerCardSlot)=>workspaceScannerKind(slot,desktopLayout?scannerChoices?.[slot]:undefined);
  const mobileScannerTabs=MOBILE_SCANNER_TABS.filter(({widget})=>includeWidget(widget)).map(tab=>{
    const kind=isScannerCardSlot(tab.widget)&&scannerChoices?.[tab.widget]?scannerKindFor(tab.widget):undefined;
    return kind?{...tab,label:kind==="gainers"?"Top Gainers":scannerTitles[kind],accessibleLabel:scannerTitles[kind]}:tab;
  }).sort((a,b)=>mobile&&desktopLayout?mobileLayout.order.indexOf(a.widget)-mobileLayout.order.indexOf(b.widget):0);
  const selectedScanner=activeScanner;
  const displayedTab=includeWidget(selectedScanner)?selectedScanner:mobileScannerTabs[0]?.widget;
  const showScanner = (widget: WorkspaceCardWidget) => includeWidget(widget) && (!mobileTabs || widget===displayedTab);
  const [workspaceSection,setWorkspaceSection]=useState<"details"|"screeners">("details");
  const [drawerOpen,setDrawerOpen]=useState(false);
  const [workspaceScreenersSelected,setWorkspaceScreenersSelected]=useState({gainers:true,momentum:false,declines:false,pullbacks:false,events:false});
  const activeSavedIds=scannerSlots.filter(showScanner).flatMap(slot=>{
    const id=savedScanIds?.[slot];
    return id?[id]:[];
  });
  const savedScans=useWorkspaceSavedScans(desktopLayout?ownerKey:undefined,activeSavedIds,broker);
  const scanName=(id:string)=>savedScans.catalogue?.scans.find(scan=>scan.id===id)?.name;
  const underCardLimit=visible.length<MAX_WORKSPACE_CARDS;
  const extraSlot=underCardLimit?nextExtraWorkspaceCard(visible):undefined;
  const breakoutsAvailable=underCardLimit&&!visible.includes("breakouts");
  const watchlistAvailable=watchlistDefault&&underCardLimit&&!visible.includes("watchlist");
  const placeNewDesktopCard=(widget:WorkspaceCardWidget)=>{
    if(!draft)return false;
    const size=minimum(widget);
    const next=layoutBounds.w>=size.w&&layoutBounds.h>=size.h?placeAddedCard(draft,widget,{
      w:Math.ceil(size.w/layoutBounds.w*layoutSize),h:Math.ceil(size.h/layoutBounds.h*layoutSize),
    }):null;
    if(!next){setVisibilityMessage("Make a larger opening to add this card.");return false;}
    changeLayout(next);
    setVisibilityMessage("");
    return true;
  };
  const addWorkspaceCard=(card:NewWorkspaceCard)=>{
    if("watchlist" in card){
      if(!watchlistAvailable)return;
      if(mobile)mobileEditor.update(toggleMobileCard(mobileLayout,"watchlist"));
      else placeNewDesktopCard("watchlist");
      return;
    }
    const slot="scanner" in card&&card.scanner==="breakouts"&&breakoutsAvailable?"breakouts":extraSlot;
    if(!slot||("savedScanId" in card&&!scanName(card.savedScanId)))return;
    const scanners={...scannerChoices,[slot]:"scanner" in card?readScannerChoice(card.scanner):undefined};
    const ids={...savedScanIds,[slot]:"savedScanId" in card?card.savedScanId:undefined};
    const views={...cardViews,[slot]:undefined};
    const sections={...cardSections,[slot]:undefined};
    const volumeColumns={...cardVolumeColumns,[slot]:undefined};
    const gainerAutoSwitch={...cardGainerSwitch,[slot]:undefined};

    if(mobile&&desktopLayout){
      const heights={...mobileLayout.heights};
      const placement={...mobileLayout.placement};
      delete heights[slot];
      delete placement[slot];
      mobileEditor.update({...toggleMobileCard(mobileLayout,slot),scanners,savedScanIds:ids,views,sections,volumeColumns,gainerAutoSwitch,
        heights,placement,wide:mobileLayout.wide.filter(widget=>widget!==slot)});
      return;
    }
    if(!placeNewDesktopCard(slot))return;
    setDraftScanners(scanners);
    setDraftSavedIds(ids);
    setDraftViews(views);
    setDraftSections(sections);
    setDraftVolumeColumns(volumeColumns);
    setDraftGainerSwitch(gainerAutoSwitch);
  };
  const addCard={available:Boolean(extraSlot),breakoutsAvailable,watchlistAvailable,scans:savedScans.catalogue?.scans,onOpen:savedScans.refreshCatalogue,onAdd:addWorkspaceCard};
  const scanUnavailable=(id:string)=>savedScans.phase==="unavailable"||savedScans.results?.[id]?.state==="unavailable"||
    Boolean(savedScans.catalogue&&!scanName(id));
  const savedScanLabel=(id:string)=>scanUnavailable(id)?"Saved scan unavailable":scanName(id)??"Saved scan";
  const toggleMobileLayout = () => {
    if(desktopLayout&&mobile){
      if(canStackMobile)mobileEditor.update({...mobileLayout,mode:mobileTabs?"stacked":"tabs"});
      return;
    }
    const next = !preferTabs;
    setPreferTabs(next);
    try { window.localStorage.setItem(MOBILE_SCANNER_LAYOUT_KEY,next?"tabs":"stacked"); }
    catch { /* Keep this choice for the current page. */ }
  };
  const brokerCards = broker ? new Set(
    scannerSlots.filter(showScanner).flatMap(slot => {
      const kind = scannerKindFor(slot);
      if (savedScanIds?.[slot] || kind === "market-events") return [];
      return [kind === "gainers" && cardGainerSwitch?.[slot] === false ? "day-gainers" : kind];
    }),
  ) : undefined;
  if (brokerCards && drawerOpen && workspaceSection === "screeners") {
    if (workspaceScreenersSelected.gainers) brokerCards.add("gainers");
    if (workspaceScreenersSelected.momentum) brokerCards.add("momentum");
    if (workspaceScreenersSelected.declines) brokerCards.add("top-losers");
    if (workspaceScreenersSelected.pullbacks) brokerCards.add("high-drops");
  }
  const {model,loadError,checkedAt,failedAt,phase,retry}=useLiveScannerModel(
    sample, broker, brokerCards && [...brokerCards].sort().join(","),
  );
  const legacyModel = model && !("brokerQuoteStatus" in model) ? model : null;
  const [configuration,setConfiguration]=useState<AdminScannerConfiguration|null>(null);
  const momentumSections = model?.momentum.momentumSections;
  const momentumStocks = momentumSections ? [...momentumSections.confirmed,...momentumSections.early] : model?.momentum.rows ?? [];
  const [chartState,dispatchChart]=useReducer(scannerChartWorkspace,EMPTY_CHART_WORKSPACE);
  const chartView=useChartMultiview("scanner");
  const chartOpeningReady=(preferencesReady||Boolean(preferencesMessage))&&(chartView.ready||Boolean(chartView.message));
  const pendingChart=useRef<ScannerChartTarget|null>(null);
  const chartLayout=chartView.layout;
  const chartWorkspace=scannerChartWorkspaceFromLayout(chartLayout,chartState.charts);
  const chartRow=chartWorkspace.charts.find(chart=>chart.symbol===chartWorkspace.selectedSymbol)??null;
  const [temporary,setTemporary]=useState<{chart:ScannerChartTarget;layout:ChartMultiview}|null>(null);
  const canReopenChart = Boolean(temporary) || chartWorkspace.charts.length > 0;
  const [replacement,setReplacement]=useState<ScannerChartTarget|null>(null);
  const selectSavedChart=(symbol:string)=>{
    const group=chartLayout.groups.find(item=>item.symbol===symbol);
    if(group&&!group.panels.some(panel=>panel.id===chartLayout.selectedPanel))
      chartView.change({...chartLayout,selectedPanel:group.panels[0].id});
    dispatchChart({type:"select",symbol});
  };
  const saveCharts=(next:ChartMultiview,chart?:ScannerChartTarget)=>{
    chartView.change(next);
    dispatchChart({type:"configure",selectedSymbol:selectedChart(next)?.group.symbol??null,
      charts:next.groups.map(group=>chart?.symbol===group.symbol?chart:
        chartWorkspace.charts.find(item=>item.symbol===group.symbol)??{symbol:group.symbol,showDetails:true})});
  };
  const openChart=(request:ScannerChartTarget)=>{
    const chart={...request,showDetails:true,stock:request.stock??[...(legacyModel?.gainers.rows??[]),...(legacyModel?.dayGainers?.rows??[]),...(legacyModel?.momentum.rows??[])].find(stock=>stock.symbol===request.symbol)};
    if(broker){setTemporary({chart,layout:singleChart(chart.symbol,defaultTimeframe)});setDrawerOpen(true);return;}
    if(chartLayout.groups.some(group=>group.symbol===chart.symbol)){
      dispatchChart({type:"configure",selectedSymbol:chart.symbol,
        charts:chartWorkspace.charts.map(item=>item.symbol===chart.symbol?chart:item)});
      setTemporary(null);selectSavedChart(chart.symbol);setWorkspaceSection("details");setDrawerOpen(true);return;
    }
    if(!request.addChart&&chartLayout.groups.length){
      setTemporary({chart,layout:singleChart(chart.symbol,defaultTimeframe)});setDrawerOpen(true);return;
    }
    if(chartCount(chartLayout)>=4){setReplacement(chart);return;}
    const next=reconcileChartTickers(chartLayout,[...chartWorkspace.charts.map(item=>item.symbol),chart.symbol],defaultTimeframe);
    saveCharts({...next,selectedPanel:next.groups.find(group=>group.symbol===chart.symbol)?.panels[0].id??next.selectedPanel},chart);
    setTemporary(null);setWorkspaceSection("details");setDrawerOpen(true);
  };
  const replaceChart=(panelId:string)=>{
    if(!replacement)return;
    const next=replaceScannerChartPanel(chartLayout,panelId,replacement.symbol,defaultTimeframe);
    if(next===chartLayout)return;
    saveCharts(next,replacement);
    setReplacement(null);setTemporary(null);setWorkspaceSection("details");setDrawerOpen(true);
  };
  const openPendingChart=useEffectEvent(()=>{
    const chart=pendingChart.current;
    pendingChart.current=null;
    if(chart)openChart(chart);
  });
  useEffect(()=>{
    if(chartOpeningReady)openPendingChart();
  },[chartOpeningReady]);
  const setChartRow=(chart:ScannerChartTarget)=>{
    if(chartOpeningReady)openChart(chart);
    else pendingChart.current=chart;
  };
  const configureCharts=(next:ChartMultiview)=>{
    if(temporary){setTemporary({...temporary,layout:next});return;}
    saveCharts(next);
  };
  const [newsArticle,setNewsArticle]=useState<PressReleaseArticle|null>(null);
  const [fullScanner,setFullScanner]=useState<ScannerKind|null>(null);
  const [displayModes,setDisplayModes]=useState<Record<ScannerKind|"top-losers"|"high-drops"|"market-events",ScannerView>>({gainers:"table",momentum:"table","top-losers":"table","high-drops":"table","market-events":"table"});
  const [settingsError,setSettingsError]=useState(false);
  const gridRef=useRef<HTMLDivElement|null>(null);
  const mobileHeight=useMobileWorkspaceViewport(gridRef,mobile&&desktopLayout,mobileTabs);
  const tiled=desktopLayout&&!mobile&&desktopBounds.w>0&&desktopBounds.h>0;
  const positionStyles=tiled?Object.fromEntries(cardEntries(rectangles).map(([widget,r])=>[
    `& > [data-scanner-workspace-card="${widget}"]`,
    {position:"absolute",left:`${r.x/10}%`,top:`${r.y/10}%`,width:`${r.w/10}%`,height:`${r.h/10}%`,gridArea:"auto"},
  ])):undefined;
  useEffect(()=>{
    if(scannersOnly)return;
    let frame=0;
    const measure=()=>{
      const grid=gridRef.current;
      if(!grid||window.innerWidth<900)return;
      const w=grid.clientWidth;
      const h=Math.max(0,Math.floor(window.innerHeight-grid.getBoundingClientRect().top-8));
      setDesktopBounds(previous=>previous.w===w&&previous.h===h?previous:{x:0,y:0,w,h});
    };
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
    const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(schedule);
    if(observer&&gridRef.current?.parentElement)observer.observe(gridRef.current.parentElement);
    window.addEventListener("resize",schedule);
    window.visualViewport?.addEventListener("resize",schedule);
    schedule();
    return()=>{cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);};
  },[scannersOnly]);

  useEffect(()=>{if(!admin)return;const controller=new AbortController();void fetch('/api/admin/screeners/settings',{ cache:'no-store',credentials:'same-origin',signal:controller.signal }).then(async response=>{if(!response.ok)throw Error();return response.json();}).then(payload=>{if(controller.signal.aborted)return;setConfiguration(readAdminScannerConfiguration(payload.configuration));setSettingsError(false);}).catch(()=>{if(!controller.signal.aborted)setSettingsError(true);});return()=>controller.abort();},[admin]);
  const gainerView:GainerView=model?.session==="after_hours"?"post_market":"day";
  const selectedGainers=workspaceGainerResults(model,gainerView);
  const compactChartSymbol=!model&&!loadError ? null : scannerOutsideActiveHours(model as ScannerReadModel | null,checkedAt) ? "IWM"
    : selectedGainers?.rows[0]?.symbol ?? momentumStocks[0]?.symbol ?? "SPY";
  const arrangingCharts=arrangeChartsFor!==null&&pageCharts===arrangeChartsFor&&!draft&&!drawerOpen&&!companySymbol;
  const marketEventsVisible=scannerSlots.some(slot=>showScanner(slot)&&
    !savedScanIds?.[slot]&&scannerKindFor(slot)==="market-events");
  const marketEventsData=useMarketEventsData(true,!scannersOnly&&(!desktopLayout||marketEventsVisible||(drawerOpen&&workspaceScreenersSelected.events)),ownerKey,model?.marketEventsHaltCodes);
  const activeHalts=selectActiveScannerHalts(model?.activeHalts??[],new Date(checkedAt));
  const haltWindow=model?{date:model.tradingDate,closed:model.status==="closed",checkedAt}:undefined;
  const haltByTicker=useMemo(()=>new Map(activeHalts.map(halt=>[halt.ticker,halt])),[activeHalts]);
  const gainerKindFor=(slot?:ScannerCardSlot)=>{
    const choice=slot?scannerKindFor(slot):undefined;
    return choice&&isGainerCard(choice)?choice:"gainers";
  };
  const gainerViewFor=(slot?:ScannerCardSlot)=>gainerCardView(gainerKindFor(slot),model?.session,slot?cardGainerSwitch?.[slot]!==false:true);
  const resultsFor=(kind:ScannerKind,slot?:ScannerCardSlot)=>kind==="gainers"
    ?workspaceGainerResults(model,gainerViewFor(slot)):model?.momentum;
  const memberNotice=admin&&model?.status!=="closed"?null:memberScannerStatus(model as ScannerReadModel | null,loadError,checkedAt,failedAt);
  const openNews=async(item:ScannerNewsItem)=>{try{const response=await fetch(`/api/platform/news/workspace-scanner?articleId=${encodeURIComponent(item.id)}`,{cache:"no-store"});if(!response.ok)throw Error();const payload=await response.json() as {article?:PressReleaseArticle};if(payload.article)setNewsArticle(payload.article);}catch{/* Keep the scanner usable when article detail is unavailable. */}};
  const gainerTitleFor=(slot?:ScannerCardSlot)=>gainerCardTitle(gainerKindFor(slot),model?.session,slot?cardGainerSwitch?.[slot]!==false:true);
  const renderGainerTitle=(switchable=false,slot?:ScannerCardSlot)=><Stack direction="row" sx={{alignItems:"center",gap:0.4,minWidth:0}}>{switchable?<WorkspaceScannerTitle label={gainerTitleFor(slot)}/>:
    <Typography component="h2" data-gainer-title sx={{fontSize:"0.9rem",fontWeight:850,lineHeight:1.2}}>{gainerTitleFor(slot)}</Typography>}<Tooltip title={GAINERS_EXPLANATION}>
    <IconButton aria-label="Explain Top Gainers" size="small" sx={{p:0.2}}><InfoOutlinedIcon sx={{fontSize:15}}/></IconButton>
  </Tooltip></Stack>;
  const [fullScannerSlot,setFullScannerSlot]=useState<ScannerCardSlot>();
  const chartScopeId=(slot:ScannerCardSlot|undefined, kind:ScannerCardKind, savedId?:string)=>["workspace",slot??kind,savedId??kind].join(":");
  const modeFor=(kind:BaseScannerCardSlot,slot?:ScannerCardSlot)=>
    slot ? cardViews?.[slot]??"table" : kind==="breakouts"?"table":displayModes[kind];
  const changeMode=(kind:BaseScannerCardSlot,view:ScannerView,slot?:ScannerCardSlot)=>{
    if(!slot){
      if(kind!=="breakouts")setDisplayModes(previous=>({...previous,[kind]:view}));
      return;
    }
    const views={...cardViews,[slot]:view};
    if(mobile&&desktopLayout){mobileEditor.update({...mobileLayout,views});return;}
    if(draft){rememberDesktop();setDraftViews(views);return;}
    const next={name:stored.active,rectangles:activeRectangles,
      scanners:scannerChoices,savedScanIds,views,sections:cardSections,volumeColumns:cardVolumeColumns,gainerAutoSwitch:cardGainerSwitch};
    saveLayouts(stored.active,[...stored.layouts.filter(item=>item.name!==stored.active),next]);
  };
  const changeGainerSwitch=(slot:ScannerCardSlot,automatic:boolean)=>{
    const gainerAutoSwitch={...cardGainerSwitch,[slot]:automatic};
    if(mobile&&desktopLayout){mobileEditor.update({...mobileLayout,gainerAutoSwitch});return;}
    if(draft){rememberDesktop();setDraftGainerSwitch(gainerAutoSwitch);return;}
    const next={name:stored.active,rectangles:activeRectangles,
      scanners:scannerChoices,savedScanIds,views:cardViews,sections:cardSections,volumeColumns:cardVolumeColumns,gainerAutoSwitch};
    saveLayouts(stored.active,[...stored.layouts.filter(item=>item.name!==stored.active),next]);
  };
  const sectionsFor=(slot:ScannerCardSlot|undefined)=>{
    if(!slot)return null;
    const setVolumeColumns=(columns:readonly OptionalVolumeColumn[])=>{
      const volumeColumns={...cardVolumeColumns,[slot]:columns};
      if(mobile&&desktopLayout){mobileEditor.update({...mobileLayout,volumeColumns});return;}
      if(draft){rememberDesktop();setDraftVolumeColumns(volumeColumns);return;}
      const next={name:stored.active,rectangles:activeRectangles,
        scanners:scannerChoices,savedScanIds,views:cardViews,sections:cardSections,volumeColumns,gainerAutoSwitch:cardGainerSwitch};
      saveLayouts(stored.active,[...stored.layouts.filter(item=>item.name!==stored.active),next]);
    };
    return {sections:cardSections?.[slot],volumeColumns:cardVolumeColumns?.[slot],updateVolumeColumns:setVolumeColumns,
      afterHoursVolume:!savedScanIds?.[slot]&&isGainerCard(scannerKindFor(slot))&&gainerViewFor(slot)==="post_market",update:(value:readonly CardSection[])=>{
      const sections={...cardSections,[slot]:value};
      if(mobile&&desktopLayout){mobileEditor.update({...mobileLayout,sections});return;}
      if(draft){rememberDesktop();setDraftSections(sections);return;}
      const next={name:stored.active,rectangles:activeRectangles,
        scanners:scannerChoices,savedScanIds,views:cardViews,sections,volumeColumns:cardVolumeColumns,gainerAutoSwitch:cardGainerSwitch};
      saveLayouts(stored.active,[...stored.layouts.filter(item=>item.name!==stored.active),next]);
    }};
  };
  const viewSettings=(kind:ScannerKind,slot?:ScannerCardSlot)=><ScannerViewSettings label={kind==="gainers"?gainerTitleFor(slot):SCREEN_LABELS[kind]} view={modeFor(kind,slot)}
    onViewChange={view=>changeMode(kind,view,slot)}>
      {kind==="gainers"&&slot&&gainerKindFor(slot)==="gainers"?<GainerSwitchControl automatic={cardGainerSwitch?.[slot]!==false} onChange={value=>changeGainerSwitch(slot,value)}/>:null}
    </ScannerViewSettings>;
  const contents=(kind:ScannerKind,compactDesktop=false,inWorkspace=false,slot?:ScannerCardSlot)=><>
    {memberNotice?<Alert severity={memberNotice===SCANNER_UNAVAILABLE_MESSAGE?"warning":"info"}>{memberNotice}</Alert>
      :kind==="gainers"&&gainerViewFor(slot)==="post_market"&&model&&model.session!=="after_hours"
      ?<Typography color="text.secondary">Post-market gainers begin after the regular session closes.</Typography>
      :<>
        <ScannerContents now={checkedAt} displayMode={modeFor(kind,slot)} compactDesktop={compactDesktop} haltByTicker={haltByTicker} onOpenChart={row=>setChartRow({...row,showDetails:inWorkspace||kind==="gainers"})} results={resultsFor(kind,slot)} screen={kind}/></>}
  </>;
  const workspaceScreeners=<SideCardChartControls value={true}><ScannerNewsDrawerProvider onOpen={item=>{
    const stock=[...(selectedGainers?.rows??[]),...momentumStocks,
      ...(model?.declines?.losers??[]),...(model?.declines?.rapid??[]),...(model?.premarketPullbacks?.rows??[])].find(row=>row.news.some(news=>news.id===item.id));
    if(stock){setChartRow({...stock,showDetails:true});setWorkspaceSection("details");}
  }}><Stack spacing={0.5} sx={{height:{md:"100%"},minHeight:0}}>
    <Box role="group" aria-label="Visible scanners" sx={{display:"flex",flexWrap:"wrap",columnGap:0.5,flexShrink:0}}>
      {([['gainers','Top Gainers'],['momentum','Momentum'],['declines','Top Losers'],['pullbacks','HOD Drops'],['events','Market Events']] as const).filter(([key])=>!scannersOnly||key!=="events").map(([key,label])=><FormControlLabel key={key} label={label}
        control={<Checkbox size="small" checked={workspaceScreenersSelected[key]} onChange={(_,checked)=>setWorkspaceScreenersSelected(previous=>({...previous,[key]:checked}))}/>}
        sx={{m:0,'& .MuiFormControlLabel-label':{fontSize:"0.75rem"}}}/>)}
    </Box>
    <Box sx={{display:"grid",gridTemplateColumns:{xs:"minmax(0,1fr)",md:"repeat(2,minmax(0,1fr))"},gap:0.5,flex:{md:1},minHeight:0,gridTemplateRows:{md:`repeat(${Math.max(2,Math.ceil(Object.values(workspaceScreenersSelected).filter(Boolean).length/2))},minmax(0,1fr))`},alignItems:"stretch",'& > *':{minWidth:0}}}>
    {(['gainers','momentum'] as const).filter(kind=>workspaceScreenersSelected[kind]).map(kind=><SidebarScreenerCard key={kind}><ScanChartScope scanId={"workspace:sidebar:" + kind}><DashboardPanel hideHeader><WorkspaceScannerCardHeader><Box component="h2" sx={{fontSize:"0.9rem",fontWeight:850,lineHeight:1.2,m:0}}>{SCREEN_LABELS[kind]}</Box>{viewSettings(kind)}</WorkspaceScannerCardHeader>{contents(kind,true,true)}</DashboardPanel></ScanChartScope></SidebarScreenerCard>)}
    {workspaceScreenersSelected.declines?<SidebarScreenerCard><ScanChartScope scanId="workspace:sidebar:top-losers"><DeclinesCard now={checkedAt} view={displayModes["top-losers"]} onViewChange={view=>setDisplayModes(previous=>({...previous,"top-losers":view}))} results={model?.declines} notice={memberNotice} session={model?.session??null} haltByTicker={haltByTicker} onOpenChart={row=>setChartRow({...row,showDetails:true})}/></ScanChartScope></SidebarScreenerCard>:null}
    {workspaceScreenersSelected.pullbacks?<SidebarScreenerCard><ScanChartScope scanId="workspace:sidebar:high-drops"><PremarketPullbacksCard now={checkedAt} view={displayModes["high-drops"]} onViewChange={view=>setDisplayModes(previous=>({...previous,"high-drops":view}))} rapid={model?.declines?.rapid} results={model?.premarketPullbacks} notice={memberNotice} haltByTicker={haltByTicker} onOpenChart={row=>setChartRow({...row,showDetails:true})}/></ScanChartScope></SidebarScreenerCard>:null}
    {!scannersOnly&&workspaceScreenersSelected.events?<SidebarScreenerCard><ScanChartScope scanId="workspace:sidebar:market-events"><ScreenerPressReleaseBoard compact data={marketEventsData} ownerKey={ownerKey} managedActiveHalts={activeHalts} haltWindow={haltWindow} haltSourceUnavailable={model?.activeHaltSourceUnavailable} onOpenChart={row=>setChartRow({...row,showDetails:true})}/></ScanChartScope></SidebarScreenerCard>:null}
    </Box>
    {Object.values(workspaceScreenersSelected).some(Boolean)?null:<Typography color="text.secondary" sx={{fontSize:"0.75rem"}}>Select scanners to display their cards.</Typography>}
  </Stack></ScannerNewsDrawerProvider></SideCardChartControls>;
  const quoteStatus = model && "brokerQuoteStatus" in model ? model.brokerQuoteStatus : null;
  const connectionRequired = quoteStatus === "connection_required" || (!brokerConnected && quoteStatus === null);
  const builtInQuotesExpected = Boolean(brokerCards?.size && model?.session);
  const quoteNotice = useBrokerQuoteNotice(builtInQuotesExpected ? quoteStatus : null);

  return <Stack spacing={2.5} sx={{ mt:0, '& [data-traderlink-platform-dashboard-card="panel"]':{borderRadius:0} }}>
    {broker && connectionRequired && <Alert severity="info"
      action={<Button component="a" href="/account/trading" size="small">Connect Moomoo</Button>}>
      Connect Moomoo to see live prices in this Workspace.
    </Alert>}
    {quoteNotice === "unavailable" && <Alert severity="warning">Moomoo quotes are temporarily unavailable.</Alert>}
    {quoteNotice === "connecting" && <Alert severity="info">Connecting to Moomoo…</Alert>}

    {admin&&settingsError?<Alert severity="error">Scanner settings could not be loaded.</Alert>:null}
    {admin?<ManualTickersAdmin/>:null}
    {admin&&configuration?<AdminControls configuration={configuration} onSaved={setConfiguration}/>:admin&&!settingsError?<Skeleton height={220} variant="rounded"/>:null}
    {admin?<DashboardPanel action={model?<Stack direction="row" spacing={1} sx={{ alignItems:"center",flexWrap:"wrap" }}><Chip label={model.session?SESSION_LABELS[model.session]:"Session closed"} size="small"/><Typography color="text.secondary" variant="caption">Updated {time(model.updatedAtUtc)}</Typography></Stack>:null} title="Live market activity">
      <Stack spacing={2}>
        {loadError?<Alert severity="error">The latest scanner update could not be loaded.</Alert>:null}
        {!model?<Skeleton height={180} variant="rounded"/>:statusMessage(model)?<Alert severity={model.status==='unavailable'?'error':'info'}>{statusMessage(model)}</Alert>:null}
        {model?.universeSourceDate&&model.universeSourceDate!==model.tradingDate?<Alert severity="warning">Today’s universe refresh is missing. Scanning continues with the {model.universeSourceDate} list.</Alert>:null}
        {model&&model.status!=='disabled'?<Stack direction="row" sx={{ flexWrap:"wrap",gap:1 }}><Chip label={`${model.receivedCount}/${model.universeCount} quotes`} size="small"/><Chip label={`${model.missingFloatCount} missing float`} size="small"/>{model.missingSymbols.length?<Chip color="warning" label={`${model.missingSymbols.length} missing quotes`} size="small"/>:null}</Stack>:null}
      </Stack>
    </DashboardPanel>:null}
    {!admin&&<Portal container={scannerToolbar}>
      <Stack direction="row" sx={{justifyContent:desktopLayout?"flex-start":"flex-end",alignItems:"center",minWidth:0}}>
        <ScannerConnectionIndicator phase={phase} onRetry={retry}/>
      {desktopLayout&&mobile&&<MobileWorkspaceLayoutEditor key={orientation} addCard={addCard} editor={mobileEditor} orientation={orientation}/>}{desktopLayout&&!mobile&&desktopStorageReady&&<ScannerLayoutToolbar addCard={addCard} mobile={mobile} editing={draft!==null} name={layoutName} active={stored.active} sourceName={draft?draftSourceName:stored.active}
        onEdit={()=>{setDraftKey(desktopStorageKey);setDraftSourceName(stored.active);setLayoutName(stored.active);setUndo([]);setVisibilityMessage("");setDraftScanners(scannerChoices??{});setDraftSavedIds(savedScanIds??{});setDraftViews(cardViews??{});setDraftSections(cardSections??{});setDraftVolumeColumns(cardVolumeColumns??{});setDraftGainerSwitch(cardGainerSwitch??{});setDraft(rectangles);}}
        setName={setLayoutName} saved={stored.layouts.filter(item=>item.name)} visible={visible} onToggle={toggleWidget} message={visibilityMessage}
        onSelect={name=>{
          const selected=stored.layouts.find(item=>item.name===name);
          setDraftSourceName(name);setLayoutName(name);
          setDraftScanners(selected?.scanners??{});setDraftSavedIds(selected?.savedScanIds??{});
          setDraftViews(selected?.views??{});setDraftSections(selected?.sections??{});setDraftVolumeColumns(selected?.volumeColumns??{});setDraftGainerSwitch(selected?.gainerAutoSwitch??{});
          changeLayout(rectanglesFor(selected));
          setVisibilityMessage("");
        }}
        onCancel={()=>setDraft(null)}
        onReset={()=>{setDraftScanners({});setDraftSavedIds({});setDraftViews({});setDraftSections({});setDraftVolumeColumns({});setDraftGainerSwitch({});changeLayout(defaultRectangles);setVisibilityMessage("");}}
        onPreset={next=>{
          const required=minimum(next,0);
          if(required.w>layoutBounds.w||required.h>layoutBounds.h){
            setVisibilityMessage("This preset needs a larger workspace.");
            return;
          }
          changeLayout(tileToCards(next));
          setVisibilityMessage("");
        }}
        canUndo={undo.length>0}
        onUndo={()=>{const previous=undo.at(-1);if(previous){setDraft(previous.rectangles);setLayoutName(previous.name);setDraftSourceName(previous.sourceName);setDraftScanners(previous.scanners??{});setDraftSavedIds(previous.savedScanIds??{});setDraftViews(previous.views??{});setDraftSections(previous.sections??{});setDraftVolumeColumns(previous.volumeColumns??{});setDraftGainerSwitch(previous.gainerAutoSwitch??{});setUndo(undo.slice(0,-1));}}}
        onSave={name=>{
          if(!draft||!name)return;
          const saved=saveLayouts(name,[...stored.layouts.filter(item=>item.name!==name),{name,rectangles:draft,scanners:draftScanners,savedScanIds:draftSavedIds,views:draftViews,sections:draftSections,volumeColumns:draftVolumeColumns,gainerAutoSwitch:draftGainerSwitch}]);
          if(saved)setDraft(null);return saved;
        }}/>}
        {!broker&&showWorkspaceChart&&pageCharts&&chartCount(pageCharts)>1&&
          <ChartMultiviewMenu layout={pageCharts} openingPanelId={pageCharts.selectedPanel??undefined} defaultTimeframe={defaultTimeframe}
            onChange={setPageCharts} launcherRef={workspaceMultiviewButton} disabled={arrangingCharts||draft!==null}
            onArrange={()=>{setArrangeChartsFor(pageCharts);revealWorkspaceChart();}} resolveEmptyLayout={draft=>singleWorkspaceChart(draft,compactChartSymbol,defaultTimeframe)}
            onCloseView={()=>setPageCharts(current=>current?keepSelectedWorkspaceChart(current):null)}
            closeViewLabel="Return to one chart" chartTabs iconOnly workspaceFullGrid/>}
        {!broker&&((desktopLayout&&mobile)||(!drawerOpen&&canReopenChart))&&
          <Tooltip title={drawerOpen?"Chart drawer is open":canReopenChart?"Reopen chart drawer":"No chart to reopen"}>
            <Box component="span" sx={{display:"inline-flex",mx:0.25,flexShrink:0,"@media(max-width:359px)":{mx:0}}}>
              <ButtonBase aria-label="Reopen chart drawer" disabled={drawerOpen||!canReopenChart}
                onClick={()=>setDrawerOpen(true)}
                sx={{...scannerChartActionSx,width:36,height:36,"@media(max-width:359px)":{width:34},"&.Mui-disabled":{opacity:0.6}}}>
                <CandlestickChartRounded fontSize="small"/>
              </ButtonBase>
            </Box>
          </Tooltip>}
        {desktopLayout&&mobile&&<Tooltip title={!canStackMobile?"Stacked view supports up to seven cards":mobileTabs?"Use stacked layout":"Use tabs"}>
          <Box component="span" sx={{display:"inline-flex"}}>
            <IconButton aria-label={mobileTabs?"Use stacked layout":"Use tabs"} disabled={!mobileEditor.ready||!canStackMobile}
              onClick={toggleMobileLayout} sx={{"@media(max-width:359px)":{"&&":{minWidth:34,width:34,p:0}}}}>
              {mobileTabs?<ViewStreamOutlined fontSize="small"/>:<ViewDayOutlined fontSize="small"/>}
            </IconButton>
          </Box>
        </Tooltip>}
      </Stack>
    </Portal>}
    <ScannerPageTickerSelection value={admin?null:pageTickerSelection}>
    <ScannerCompactChartCovered value={drawerOpen||companySymbol!==null}>
    <ScannerPageSurface covered={drawerOpen||companySymbol!==null}>
    <ScannerNewsDrawerProvider onOpen={item=>void openNews(item)}><Box>
      {mobile&&(mobileTabs||!desktopLayout||showWorkspaceChart)&&<Stack direction="row" sx={{alignItems:"center",gap:0.4,minWidth:0,mb:0.6}}>
        {mobileTabs?<Tabs value={displayedTab??false} onChange={(_,value:MobileScannerTab)=>{setActiveScanner(value);if(desktopLayout)mobileEditor.update({...mobileLayout,selected:value});}}
          aria-label="Scanner cards" variant="scrollable" scrollButtons={false}
          sx={{flex:1,minWidth:0,minHeight:36,"& .MuiTab-root":{minWidth:0,minHeight:36,px:0.85,py:0.3,
            textTransform:"none",fontSize:"0.71rem",fontWeight:700,whiteSpace:"nowrap"}}}>
          {mobileScannerTabs.map(({widget,label,accessibleLabel})=>{
            const savedId=isScannerCardSlot(widget)?savedScanIds?.[widget]:undefined;
            const savedLabel=savedId?savedScanLabel(savedId):undefined;
            return <Tab key={widget} value={widget} label={savedLabel??label} id={`${mobileTabsId}-${widget}`}
              aria-label={savedLabel??accessibleLabel} aria-controls={`${mobileTabsId}-panel`}/>;
          })}
        </Tabs>:<Box sx={{flex:1}}/>}
        {!desktopLayout&&(mobileTabs?<Tooltip title="Use stacked layout">
          <IconButton size="small" aria-label="Use stacked layout" onClick={toggleMobileLayout}
            sx={{width:36,height:36,flexShrink:0,border:1,borderColor:"divider",borderRadius:1}}>
            <ViewStreamOutlined fontSize="small"/>
          </IconButton>
        </Tooltip>:<Button size="small" variant="outlined" aria-label="Use tabs" onClick={toggleMobileLayout}
          startIcon={<ViewDayOutlined fontSize="small"/>} sx={{height:36,textTransform:"none",fontSize:"0.71rem"}}>
          Tabs
        </Button>)}
      </Stack>}
      <Box data-scanner-grid ref={gridRef} role={mobileTabs?"tabpanel":undefined}
        id={mobileTabs?`${mobileTabsId}-panel`:undefined} aria-labelledby={mobileTabs?`${mobileTabsId}-${displayedTab}`:undefined} sx={scannersOnly?{
      display:"grid", gap:1.5, gridTemplateColumns:{xs:"minmax(0,1fr)",md:"repeat(2,minmax(0,1fr))",xl:"repeat(3,minmax(0,1fr))"},
      gridAutoRows:{md:"minmax(320px,40dvh)"}, "& > [data-scanner-workspace-card]":{gridArea:"auto"},
    }:{
      position:"relative",
      alignItems:"start",
      display:"grid",
      gap:desktopLayout?0:1.5,
      gridTemplateAreas:{
        xs:mobileTabs?"none":workspaceLayout.mobileAreas,
        md:desktopLayout?"none":workspaceLayout.desktopAreas,
      },
      height:{xs:"auto",md:tiled?desktopBounds.h:desktopLayout?"auto":"calc(100dvh - 76px)"},
      gridTemplateColumns:{xs:"minmax(0,1fr)",md:"repeat(4,minmax(0,1fr))"},
      gridTemplateRows:{xs:mobileTabs?"auto":"repeat(7,auto)",md:desktopLayout?"none":"repeat(2,minmax(0,1fr))"},
      ...(desktopLayout&&!tiled?{"& > [data-scanner-workspace-card]":{gridArea:{md:"auto"},height:{md:300}},gridTemplateColumns:{xs:"minmax(0,1fr)",md:"repeat(2,minmax(0,1fr))"}}:{}),
      ...positionStyles,
      ...(mobile&&desktopLayout?mobileWorkspaceStyles(mobileLayout,mobileHeight,landscape,mobileTabs):{}),
      '& .MuiTypography-h2':{ color:"text.primary",fontSize:"0.9rem",fontWeight:850,lineHeight:1.2 },
    }}>
      {scannerSlots.filter(showScanner).filter(slot=>!admin||slot!=="breakouts").map(slot=>{
        const kind=scannerKindFor(slot);
        const viewSlot=desktopLayout?slot:undefined;
        const isGainer=isGainerCard(kind);
        const screen:ScannerKind=isGainer?"gainers":"momentum";
        const savedId=desktopLayout?savedScanIds?.[slot]:undefined;
        const savedLabel=savedId?savedScanLabel(savedId):undefined;
        const scanId=chartScopeId(viewSlot,kind,savedId);
        const panel=savedId&&savedLabel?<WorkspaceSavedScanCard label={savedLabel} entry={savedScans.results?.[savedId]}
          unavailable={scanUnavailable(savedId)} retrying={savedScans.phase==="retrying"} view={modeFor(defaultScannerForSlot(slot),slot)}
          onViewChange={view=>changeMode(defaultScannerForSlot(slot),view,slot)} now={checkedAt} onOpenChart={setChartRow}/>
        :kind==="market-events"?<ScreenerPressReleaseBoard view={modeFor("market-events",viewSlot)} onViewChange={view=>changeMode("market-events",view,viewSlot)} data={marketEventsData} ownerKey={ownerKey} managedActiveHalts={activeHalts}
          haltWindow={haltWindow} haltSourceUnavailable={model?.activeHaltSourceUnavailable} onOpenChart={setChartRow}/>
        :isGainer||kind==="momentum"?(<DashboardPanel hideHeader>
          <WorkspaceScannerCardHeader>
            {kind==="momentum"?<WorkspaceScannerTitle><Box component="h2" sx={{fontSize:"0.9rem",fontWeight:850,lineHeight:1.2,m:0}}>Momentum</Box></WorkspaceScannerTitle>:renderGainerTitle(desktopLayout,viewSlot)}
            <Stack direction="row" spacing={0.5} sx={{alignItems:"center",flexShrink:0}}>
          {viewSettings(screen,viewSlot)}
          {admin&&resultsFor(screen,viewSlot)?<Chip label={`${resultsFor(screen,viewSlot)!.total}`} size="small" aria-label={`${resultsFor(screen,viewSlot)!.total} qualifying`}/>:null}
          <IconButton size="small" sx={{p:0.25}} aria-label={`Open ${scannerTitles[kind]} full view`} title={`Open ${scannerTitles[kind]} full view`} onClick={()=>{setFullScannerSlot(viewSlot);setFullScanner(screen);}}><OpenInFullRoundedIcon sx={{fontSize:18}}/></IconButton>
            </Stack>
          </WorkspaceScannerCardHeader>
          {contents(screen,true,false,viewSlot)}
        </DashboardPanel>):
          kind==="top-losers"?<DeclinesCard now={checkedAt} view={modeFor("top-losers",viewSlot)} onViewChange={view=>changeMode("top-losers",view,viewSlot)} results={model?.declines}
        notice={memberNotice??(model&&["disabled","closed","unavailable","universe_missing"].includes(model.status)?statusMessage(model):null)}
        session={model?.session??null} haltByTicker={haltByTicker} onOpenChart={setChartRow}/>:
          kind==="high-drops"?<PremarketPullbacksCard now={checkedAt} view={modeFor("high-drops",viewSlot)} onViewChange={view=>changeMode("high-drops",view,viewSlot)} rapid={model?.declines?.rapid} results={model?.premarketPullbacks}
        notice={memberNotice??(model&&["disabled","closed","unavailable","universe_missing"].includes(model.status)?statusMessage(model):null)} haltByTicker={haltByTicker} onOpenChart={setChartRow}/>:
          <ScannerBreakoutsCard view={viewSlot?modeFor("breakouts",viewSlot):undefined} onViewChange={viewSlot?view=>changeMode("breakouts",view,viewSlot):undefined} rows={model?.breakouts??(model?[]:undefined)} now={checkedAt} notice={memberNotice}
          haltByTicker={haltByTicker} onOpenChart={row=>setChartRow({symbol:row.symbol,exchange:row.exchange,stock:row.breakoutLevel==null?undefined:row as LiveScannerRow})}/>;
        return <ScannerWorkspaceCard key={slot} slot={workspaceSlots[slot]} widget={slot}>
          <WorkspaceScannerTitleContext.Provider value={desktopLayout?{
            slot,scanner:kind,onChange:scanner=>selectScanner(slot,scanner),
            savedScanId:savedId,savedLabel,savedScans:savedScans.catalogue?.scans,onOpen:savedScans.refreshCatalogue,
            onSelectSavedScan:id=>{if(scanName(id))saveScannerChoice(scannerChoices??{},{...savedScanIds,[slot]:id});},
          }:null}>
            <WorkspaceCardSections.Provider value={sectionsFor(viewSlot)}><ScanChartScope scanId={scanId} key={scanId}>{panel}</ScanChartScope></WorkspaceCardSections.Provider>
          </WorkspaceScannerTitleContext.Provider>
        </ScannerWorkspaceCard>;
      })}
      {desktopLayout&&showScanner("watchlist")&&<ScannerWorkspaceCard slot="slot-7" widget="watchlist">
        {watchlistAccess
          ? <DashboardPanel hideHeader><ScanChartScope scanId={broker?"watchlist:connected-workspace":"watchlist:trading-workspace"} initialFrame={defaultTimeframe}>
              <PersonalWatchlistCard
                onOpenChartDrawer={symbol=>setChartRow({symbol})}
                onOpenWorkspaceChart={showWorkspaceChart?selectPageTicker:undefined}
                onOpenCompanyDetails={openCompanyDetails}
                renderMiniChart={renderWatchlistMiniChart}
                renderPressRelease={renderWatchlistPressRelease}
              />
            </ScanChartScope></DashboardPanel>
          : <DashboardPanel title="Watchlist"><Alert severity="info">Watchlist unavailable.</Alert></DashboardPanel>}
      </ScannerWorkspaceCard>}
      {!admin&&showScanner("ticker-workspace")&&<ChartPreferencesContext.Provider value={chartPreferenceState}><ScannerCompactChart onOpenCompanyDetails={openCompanyDetails} singlePanel={broker} slot={workspaceLayout.assignments["ticker-workspace"]} symbol={pageChartsReady?compactChartSymbol:null} layout={pageCharts} onLayoutChange={setPageCharts} defaultTimeframe={defaultTimeframe} fillMobile={mobile&&desktopLayout} keepMounted={!mobile&&draft!==null} arrange={arrangingCharts} onEndArrange={endChartArrangement}/></ChartPreferencesContext.Provider>}
      {mobile&&desktopLayout&&mobileEditor.editing&&!mobileTabs&&<MobileCardResizeHandles rootRef={gridRef} layout={mobileLayout} viewport={mobileHeight} onChange={mobileEditor.update}/>}{draft&&tiled&&<ScannerLayoutHandles rectangles={draft} onChange={changeLayout} onMessage={setVisibilityMessage}/>}
    </Box></Box></ScannerNewsDrawerProvider>
    </ScannerPageSurface>
    </ScannerCompactChartCovered>

    <ScannerCompanyDrawer broker={broker} symbol={companySymbol} onClose={()=>setCompanySymbol(null)}/>
    <PressReleaseArticleDrawer article={newsArticle} onClose={()=>setNewsArticle(null)}/>
    <Drawer anchor="right" open={fullScanner!==null} onClose={()=>setFullScanner(null)}
      slotProps={{paper:{role:"dialog","aria-modal":true,"aria-label":fullScanner?`${fullScanner==="gainers"?gainerTitleFor(fullScannerSlot):SCREEN_LABELS[fullScanner]} full view`:undefined,
        sx:{width:{xs:"100vw",md:"90vw",xl:"85vw"},maxWidth:"100vw"}}}}>
      {fullScanner?<WorkspaceCardSections.Provider value={sectionsFor(fullScannerSlot)}><ScanChartScope scanId={chartScopeId(fullScannerSlot,fullScannerSlot?scannerKindFor(fullScannerSlot):fullScanner)}><Stack sx={{height:"100dvh",minHeight:0}}>
        <Stack direction="row" sx={{alignItems:"center",justifyContent:"space-between",borderBottom:1,borderColor:"divider",px:2,py:1.25}}>
          <Typography component="h2" variant="h6" sx={{fontWeight:800}}>{fullScanner==="gainers"?gainerTitleFor(fullScannerSlot):SCREEN_LABELS[fullScanner]}</Typography>
          <Stack direction="row" sx={{alignItems:"center"}}>{viewSettings(fullScanner,fullScannerSlot)}<IconButton aria-label="Close full scanner view" onClick={()=>setFullScanner(null)}><CloseRoundedIcon/></IconButton></Stack>
        </Stack>
        <Box sx={theme=>({...scannerScrollStyles(theme),minHeight:0,p:2})}>{fullScanner==="gainers"?renderGainerTitle(false,fullScannerSlot):null}{contents(fullScanner,false,false,fullScannerSlot)}</Box>
      </Stack></ScanChartScope></WorkspaceCardSections.Provider>:null}
    </Drawer>
    </ScannerPageTickerSelection>
    <ScannerChartDrawer open={drawerOpen} temporary={Boolean(temporary)} defaultTimeframe={defaultTimeframe}
      layout={temporary?.layout??chartLayout} onLayoutChange={configureCharts} layoutReady={chartView.ready}
      layoutMessage={temporary?"":chartView.message}
      onBack={()=>setTemporary(null)} onSaveTemporary={()=>{if(temporary)openChart({...temporary.chart,addChart:true});}}
      onAdd={symbol=>setChartRow({symbol,exchange:"NASDAQ",showDetails:true,addChart:true})}
      charts={temporary?[temporary.chart]:chartWorkspace.charts} onSelect={temporary?()=>{}:selectSavedChart}
      onRemove={symbol=>{
        const groups=chartLayout.groups.filter(group=>group.symbol!==symbol);
        const selectedPanel=groups.some(group=>group.panels.some(panel=>panel.id===chartLayout.selectedPanel))
          ?chartLayout.selectedPanel:groups[0]?.panels[0].id??null;
        saveCharts({...chartLayout,groups,selectedPanel});
        if(!groups.length)setDrawerOpen(false);
      }}
      onClose={()=>{setDrawerOpen(false);}} row={temporary?.chart??chartRow}
      screeners={workspaceScreeners} section={temporary?"details":workspaceSection}
      onSectionChange={temporary?()=>{}:setWorkspaceSection} stocks={[...(model?.dayGainers?.rows??[]),...(model?.momentum.rows??[]),...(selectedGainers?.rows??[])]}
      savedVolumeRows={drawerOpen?Object.values(savedScans.results??{}).flatMap<VolumeRow>(entry=>entry.state==="ready"?entry.result.rows:[]):[]}
      broker={broker} fallbackQuotes={[...(model?.declines?.losers??[]),...(model?.premarketPullbacks?.rows??[]),...(model?.declines?.rapid??[])]} postMarket={model?.session==="after_hours"}/>
    <Dialog open={Boolean(replacement)} onClose={()=>setReplacement(null)} aria-labelledby="replace-scanner-chart-title">
      <DialogTitle id="replace-scanner-chart-title">Choose a chart to replace</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{mb:1}}>All four chart slots are in use. Choose a slot for {replacement?.symbol}.</Typography>
        <Stack spacing={0.5}>{chartLayout.groups.flatMap(group=>group.panels.map(panel=>
          <Button key={panel.id} onClick={()=>replaceChart(panel.id)} sx={{justifyContent:"flex-start",textTransform:"none"}}>
            Replace {group.symbol} · {panel.timeframe}
          </Button>))}</Stack>
      </DialogContent>
      <DialogActions><Button onClick={()=>setReplacement(null)}>Cancel</Button></DialogActions>
    </Dialog>
    <WorkspaceChartReplacement request={activePageReplacement} onClose={()=>setPageReplacement(null)}
      onReplace={panelId=>{if(activePageReplacement)selectPageTicker(activePageReplacement.symbol,panelId);}}/>
    <Snackbar open={pageChartsFull} onClose={()=>setPageChartsFull(false)} autoHideDuration={5000}
      message="Multiview is full. All four charts were kept." />
  </Stack>;
}
