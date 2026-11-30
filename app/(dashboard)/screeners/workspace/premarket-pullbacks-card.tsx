"use client";

import { scannerFallTime } from "../scanner-fall-time";
import { ScannerChartExpansionButton, ScannerExpandedChartRow, useExpandedScannerCharts } from "../scanner-preset-chart-view";
import { type WorkspaceDecline, type WorkspacePullback, type WorkspacePullbackResults, workspacePrice as price } from "./broker-workspace-data";
import { WorkspaceScannerCardHeader, workspaceScannerTableHeaderSx, WorkspaceScannerTitle } from "./workspace-scanner-title";

import { ScannerPageTicker } from "./scanner-page-ticker";
import { useSideCardChartControls } from "../scanner-chart-launch-controls";
import { ScannerRowTools, ScannerTableRowTools, scannerMobileTickerCellSx, scannerToolColumnSx } from "./scanner-row-tools";

import { ScannerCountryFlag } from "../scanner-country-flag";
import { ScannerStockCards, ScannerViewSettings, WorkspaceVolumeHeaders, WorkspaceVolumeCells, useWorkspaceVolumeColumns, type ScannerView } from "./scanner-stock-cards";
import { scannerGainColor } from "../scanner-gain-color";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import CandlestickChartRoundedIcon from "@mui/icons-material/CandlestickChartRounded";
import OpenInFullRoundedIcon from "@mui/icons-material/OpenInFullRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Fragment, useState } from "react";
import { DashboardPanel } from "@/app/dashboard-template";
import type { ScannerActiveHalt } from "@/src/modules/scanner/live/contracts";
import { scannerScrollStyles, scannerStickyTickerSx } from "@/src/modules/scanner/live/scroll-styles";
import { ScreenerHaltIndicator } from "../screener-halt-indicator";

const wholePercent=new Intl.NumberFormat("en-US",{maximumFractionDigits:0});

type DropChartTarget = Pick<WorkspaceDecline, "symbol" | "exchange" | "price">;

function ChartButton<T extends DropChartTarget>({row,onOpenChart}:{row:T;onOpenChart:(row:T)=>void}){
  return <ButtonBase aria-label={`Open ${row.symbol} chart`} onClick={event=>{event.stopPropagation();onOpenChart(row);}}
    onKeyDown={event=>event.stopPropagation()} sx={{alignItems:"center",bgcolor:"rgba(46,125,50,0.13)",borderRadius:0.75,color:"success.main",height:20,justifyContent:"center",minWidth:20,
      '&:hover':{bgcolor:"rgba(46,125,50,0.23)"},'&:focus-visible':{outline:"2px solid",outlineColor:"success.main",outlineOffset:1}}}>
    <CandlestickChartRoundedIcon sx={{fontSize:"0.9rem"}}/>
  </ButtonBase>;
}

const RAPID_DROP_HELP = "By default, a stock qualifies when it falls 30% or more from a recent peak within 5 minutes. The flag clears at 75% recovery of that drop or after 5 minutes, whichever comes first.";

function RapidMarker() {
  return <Tooltip describeChild title={RAPID_DROP_HELP}>
    <BoltRoundedIcon role="img" aria-label="Recent rapid drop"
      sx={{color:"warning.main",fontSize:"0.8rem",flexShrink:0}}/>
  </Tooltip>;
}

function HighDropsTable({rows,full,twoRows,onOpenChart,haltByTicker}:{rows:readonly WorkspacePullback[];full:boolean;twoRows:boolean;onOpenChart:(row:WorkspacePullback)=>void;haltByTicker:ReadonlyMap<string,ScannerActiveHalt>}){
  const volumeColumns=useWorkspaceVolumeColumns();
  const allowAdd=useSideCardChartControls();
  const {expanded, toggle: toggleChart}=useExpandedScannerCharts();
  return <TableContainer role="region" aria-label="HOD Drops list" tabIndex={0} sx={theme=>({...scannerScrollStyles(theme),containerType:"inline-size",maxHeight:full?"calc(100dvh - 150px)":420})}>
    <Table size="small" stickyHeader aria-label="HOD Drops stocks" sx={{...scannerStickyTickerSx,minWidth:(twoRows?336:394)+62*(volumeColumns.length-1),'& td, & th':{px:0.2,py:0.34,fontSize:"0.68rem",fontWeight:500},'& .MuiTableCell-head':workspaceScannerTableHeaderSx}}>
      <TableHead><TableRow>{!twoRows&&<><TableCell sx={scannerToolColumnSx(allowAdd,true)} aria-label="Chart and news"/></>}<TableCell data-scanner-sticky-ticker sx={{width:"1%"}}>Ticker</TableCell><TableCell sx={{width:54}}>Price</TableCell>
        <TableCell sx={{width:48}}>Drop</TableCell><TableCell sx={{width:"5.5rem"}}>High</TableCell><TableCell>Fall time</TableCell><WorkspaceVolumeHeaders columns={volumeColumns}/>
      {!twoRows&&<TableCell sx={{width:42}}>Country</TableCell>}
      </TableRow></TableHead>
      <TableBody>{rows.map(row=>{const open=expanded.has(row.symbol),toggle=()=>toggleChart(row.symbol);
        const source=row.referenceSession==="premarket"?"PRE":row.referenceSession==="regular"?"REG":"POST";
        const rapidDrop = "rapidDrop" in row ? row.rapidDrop : undefined;
        return <Fragment key={row.symbol}><TableRow hover tabIndex={0} aria-expanded={open} onClick={toggle}
          onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==="Enter"||event.key===" ")){event.preventDefault();toggle();}}}
          sx={{cursor:"pointer",'&:focus-visible':{outline:"2px solid",outlineColor:"primary.main",outlineOffset:-2}}}>
          {!twoRows&&<><TableCell sx={{px:"0.125rem !important"}}><ScannerTableRowTools><ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/><ScannerChartExpansionButton symbol={row.symbol} open={open} onToggle={toggle}/></ScannerTableRowTools></TableCell>
          </>}
          <TableCell data-scanner-sticky-ticker sx={scannerMobileTickerCellSx}><Stack direction="row" sx={{display:"inline-flex",alignItems:"center",gap:0.5,whiteSpace:"nowrap"}}><ScannerPageTicker symbol={row.symbol}/>{rapidDrop?<RapidMarker/>:null}<ScreenerHaltIndicator halt={haltByTicker.get(row.symbol)}/></Stack></TableCell>
          <TableCell sx={{color:scannerGainColor(row.changePercent)}}>{price(row.price)}</TableCell><TableCell sx={{color:scannerGainColor(row.belowHighPercent==null?null:-row.belowHighPercent),fontWeight:750}}>{row.belowHighPercent==null?"—":`${wholePercent.format(row.belowHighPercent)}%`}</TableCell><TableCell sx={{whiteSpace:"nowrap", "&&":{pr:0.85}}}><Typography component="span" sx={{font:"inherit"}}>{price(row.referenceHigh)}</Typography><Typography component="span" sx={{color:"warning.main",fontSize:"0.55rem",fontWeight:800,ml:0.4}}>{source}</Typography></TableCell><TableCell>{scannerFallTime(("fallTimeSeconds" in row ? row.fallTimeSeconds : undefined) ?? rapidDrop?.durationSeconds)}</TableCell><WorkspaceVolumeCells row={row} columns={volumeColumns}/>
        {!twoRows&&<TableCell><ScannerCountryFlag country={row.country}/></TableCell>}
          </TableRow>
          {twoRows&&<TableRow data-two-row-tools={row.symbol}>
            <TableCell data-scanner-sticky-ticker><ScannerCountryFlag country={row.country}/></TableCell>
            <TableCell colSpan={4+volumeColumns.length}><ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/><ScannerChartExpansionButton symbol={row.symbol} open={open} onToggle={toggle}/></TableCell>
          </TableRow>}{open?<ScannerExpandedChartRow symbol={row.symbol} columns={(twoRows?5:7)+volumeColumns.length}/>:null}</Fragment>;
      })}</TableBody>
    </Table>
  </TableContainer>;
}

function RecentRapidDrops({ rows, onOpenChart, haltByTicker }: {
  rows: readonly WorkspaceDecline[]; onOpenChart: (row: DropChartTarget) => void;
  haltByTicker: ReadonlyMap<string,ScannerActiveHalt>;
}) {
  if (rows.length===0) return null;
  return <Box component="section" aria-label="Recent Rapid Drops" sx={{minWidth:0}}>
      <Box role="list" sx={theme=>({...scannerScrollStyles(theme),overflowX:"hidden",maxHeight:110})}>
        {rows.map(row=>row.drop&&<Stack key={row.symbol} role="listitem" direction="row"
          sx={{alignItems:"center",gap:0.6,minHeight:25,fontSize:"0.68rem"}}>
          <ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>} showPageChartOnMobile/>
          <ScannerPageTicker symbol={row.symbol}/>
          <RapidMarker/>
          <ScannerCountryFlag country={row.country}/>
          <ScreenerHaltIndicator halt={haltByTicker.get(row.symbol)}/>
          <Typography variant="inherit" sx={{fontWeight:750,color:scannerGainColor(row.drop.maximumDropPercent)}}>{row.drop.maximumDropPercent==null?"—":`${wholePercent.format(row.drop.maximumDropPercent)}%`}</Typography>
          <Typography variant="inherit" color="text.secondary">in {scannerFallTime(row.drop.durationSeconds)}</Typography>
        </Stack>)}
      </Box>
  </Box>;
}

export function PremarketPullbacksCard({results,view="table",onViewChange,now=0,rapid=[],notice,onOpenChart,haltByTicker=new Map()}:{view?:ScannerView;onViewChange?:(view:ScannerView)=>void;now?:number;results:WorkspacePullbackResults|undefined;rapid?:readonly WorkspaceDecline[];notice:string|null;onOpenChart:(row:DropChartTarget)=>void;haltByTicker?:ReadonlyMap<string,ScannerActiveHalt>}){
  const [full,setFull]=useState(false);
  const viewSettings=onViewChange&&<ScannerViewSettings label="HOD Drops" view={view} onViewChange={onViewChange}/>;
  const contents=(wide:boolean)=><Stack data-scanner-results spacing={1}>
    {!notice&&results?.controls.enabled&&<RecentRapidDrops rows={rapid} onOpenChart={onOpenChart} haltByTicker={haltByTicker}/>}
    {results&&!results.controls.enabled?<Alert severity="info">Disabled</Alert>:notice?<Alert severity="info">{notice}</Alert>:!results?<Skeleton height={260}/>
      :results.rows.length?((view==="cards"||view==="chart")?<ScannerStockCards<WorkspacePullback> screen="high-drops" chartView={view==="chart"} rows={results.rows} now={now}
        renderHalt={symbol=><ScreenerHaltIndicator halt={haltByTicker.get(symbol)}/>}
        renderTools={row=><>{"rapidDrop" in row&&row.rapidDrop&&<RapidMarker/>}<ScannerRowTools symbol={row.symbol} news={row.news} chart={<ChartButton row={row} onOpenChart={onOpenChart}/>}/></>}/>
        :<HighDropsTable twoRows={view==="two-rows"} rows={results.rows} full={wide} haltByTicker={haltByTicker} onOpenChart={onOpenChart}/>):<Alert severity="info">No stocks currently qualify for this list.</Alert>}
  </Stack>;
  return <><DashboardPanel hideHeader><WorkspaceScannerCardHeader><Stack direction="row" sx={{alignItems:"center",gap:0.4,minWidth:0}}><WorkspaceScannerTitle><Typography component="h2" variant="h2">HOD Drops</Typography></WorkspaceScannerTitle><Tooltip title={`HOD Drops ranks stocks by how far they are below the session high. The bolt marks a rapid drop. ${RAPID_DROP_HELP}`}><IconButton aria-label="Explain HOD Drops" size="small" sx={{p:0.2}}><InfoOutlinedIcon sx={{fontSize:15}}/></IconButton></Tooltip></Stack><Stack direction="row" sx={{alignItems:"center",gap:0.4}}>{viewSettings}<IconButton size="small" sx={{p:0.25}} aria-label="Open HOD Drops full view" title="Open full view" onClick={()=>setFull(true)}><OpenInFullRoundedIcon sx={{fontSize:18}}/></IconButton></Stack></WorkspaceScannerCardHeader>{contents(false)}</DashboardPanel>
    <Drawer anchor="right" open={full} onClose={()=>setFull(false)} slotProps={{paper:{role:"dialog","aria-label":"HOD Drops full view","aria-modal":true,sx:{width:{xs:"100vw",md:"85vw"}}}}}>
      <Stack spacing={1} sx={{p:2,height:"100dvh",minHeight:0}}><Stack direction="row" sx={{justifyContent:"space-between",alignItems:"center"}}><Typography component="h2" variant="h6">HOD Drops</Typography><Stack direction="row" sx={{alignItems:"center",gap:0.5}}>{viewSettings}<IconButton aria-label="Close HOD Drops full view" onClick={()=>setFull(false)}><CloseRoundedIcon/></IconButton></Stack></Stack>
        <Box sx={theme=>({...scannerScrollStyles(theme),minHeight:0})}>{contents(true)}</Box></Stack>
    </Drawer></>;
}
