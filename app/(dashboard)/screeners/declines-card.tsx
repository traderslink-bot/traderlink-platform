"use client";

import { ScannerChartExpansionButton, ScannerExpandedChartRow, useExpandedScannerCharts } from "./scanner-preset-chart-view";
import { scannerPercent } from "./scanner-number-format";
import { scannerPrice as price } from "./scanner-price";

import { ScannerPageTicker } from "./scanner-page-ticker";

import { ScannerCountryFlag } from "./scanner-country-flag";
import { scannerVolumeLabel } from "@/src/modules/scanner/live/volume";
import { ScannerStockCards, ScannerViewSettings, useScannerVolumeColumns, type ScannerView } from "./scanner-stock-cards";
import { ScannerRowNews } from "./scanner-news-drawer-context";
import { scannerGainColor } from "./scanner-gain-color";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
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
import { ScannerChartLaunchControls, useSideCardChartControls } from "./scanner-chart-launch-controls";
import OpenInFullRoundedIcon from "@mui/icons-material/OpenInFullRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { Fragment, useState } from "react";
import { DashboardPanel } from "@/app/dashboard-template";
import type { DeclineResults, DeclineRow, ScannerActiveHalt, ScannerSession } from "@/src/modules/scanner/live/contracts";
import { scannerScrollStyles, scannerStickyTickerSx } from "@/src/modules/scanner/live/scroll-styles";
import { ScreenerHaltIndicator } from "./screener-halt-indicator";

const wholePercent=new Intl.NumberFormat("en-US",{maximumFractionDigits:0});
const compact=new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1});
const pct=(value:number|null)=>value===null?"n/a":`${value>0?"+":""}${wholePercent.format(value)}%`;
const shares=(value:number|null)=>value===null?"n/a":compact.format(value);
const floatShares=(value:number|null)=>value===null?"—":compact.format(value);

function ChartButton({row,onOpenChart}:{row:DeclineRow;onOpenChart:(row:DeclineRow)=>void}){
  return <ScannerChartLaunchControls row={row} onOpenChart={onOpenChart}/>;
}

function TopLosersTable({rows,full,twoRows,onOpenChart,haltByTicker}:{rows:readonly DeclineRow[];full:boolean;twoRows:boolean;onOpenChart:(row:DeclineRow)=>void;haltByTicker:ReadonlyMap<string,ScannerActiveHalt>}){
  const { selected } = useScannerVolumeColumns("top-losers");
  const volumes = ["dayVolume", ...selected] as const;
  const allowAdd=useSideCardChartControls();
  const {expanded, toggle: toggleChart}=useExpandedScannerCharts();
  if(!rows.length)return <Alert severity="info">No stocks currently qualify for this list.</Alert>;
  return <TableContainer role="region" aria-label="Top Losers list" tabIndex={0}
    sx={theme=>({...scannerScrollStyles(theme),containerType:"inline-size",maxHeight:full?"calc(100dvh - 190px)":420})}>
    <Table size="small" stickyHeader aria-label="Top Losers stocks"
      sx={{...scannerStickyTickerSx,tableLayout:"fixed",minWidth:(twoRows?370:414) + selected.length * 68,'& td, & th':{px:0.2,py:0.34,fontSize:"0.68rem",fontWeight:500},'& th':{color:"text.secondary",fontSize:"0.6rem",fontWeight:750,lineHeight:1,pb:0.7,whiteSpace:"nowrap"}}}>
      <TableHead><TableRow>{!twoRows&&<><TableCell sx={{width:allowAdd?68:48}} aria-label={allowAdd?"Open or add chart and news":"Chart and news"}/><TableCell sx={{width:28}} aria-label="Mini chart"/></>}<TableCell data-scanner-sticky-ticker sx={{width:48}}>Ticker</TableCell><TableCell sx={{width:54}}>Price</TableCell><TableCell sx={{width:48}}>Change</TableCell>
        {volumes.map(metric => <TableCell key={metric} sx={{minWidth:metric === "postMarketVolume" ? 82 : 54}}>{scannerVolumeLabel(metric)}</TableCell>)}<TableCell>Float</TableCell><TableCell>Spread</TableCell>
      {!twoRows&&<TableCell sx={{width:42}}>Country</TableCell>}
      </TableRow></TableHead>
      <TableBody>{rows.map(row=>{const open=expanded.has(row.symbol);const toggle=()=>toggleChart(row.symbol);
        return <Fragment key={row.symbol}>
          <TableRow hover tabIndex={0} aria-expanded={open} onClick={toggle} onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==="Enter"||event.key===" ")){event.preventDefault();toggle();}}}
            sx={{cursor:"pointer",'&:focus-visible':{outline:"2px solid",outlineColor:"primary.main",outlineOffset:-2}}}>
            {!twoRows&&<><TableCell sx={{px:"0.125rem !important"}}><Stack direction="row" sx={{alignItems:"center",gap:0.4}}><ChartButton row={row} onOpenChart={onOpenChart}/><ScannerRowNews news={row.news}/></Stack></TableCell>
            <TableCell sx={{pr:"0 !important",textAlign:"center"}}><ScannerChartExpansionButton symbol={row.symbol} open={open} onToggle={toggle}/></TableCell></>}
          <TableCell data-scanner-sticky-ticker><Stack direction="row" sx={{alignItems:"center",gap:0.25}}><ScannerPageTicker symbol={row.symbol}/><ScreenerHaltIndicator halt={haltByTicker.get(row.symbol)}/></Stack></TableCell>
            <TableCell sx={{color:scannerGainColor(row.changePercent)}}>{price(row.price)}</TableCell><TableCell sx={{color:scannerGainColor(row.changePercent),fontWeight:750}}>{pct(row.changePercent)}</TableCell>
            {volumes.map(metric => <TableCell key={metric}>{shares(row[metric] ?? null)}</TableCell>)}
            <TableCell>{floatShares(row.float)}</TableCell><TableCell>{scannerPercent(row.spreadPercent)}</TableCell>
          {!twoRows&&<TableCell><ScannerCountryFlag country={row.country}/></TableCell>}
          </TableRow>
          {twoRows&&<TableRow data-two-row-tools={row.symbol}>
            <TableCell data-scanner-sticky-ticker><ScannerCountryFlag country={row.country}/></TableCell>
            <TableCell colSpan={5 + selected.length}><Stack direction="row" sx={{alignItems:"center",gap:0.8,pb:0.3}}>
              <ChartButton row={row} onOpenChart={onOpenChart}/><ScannerRowNews news={row.news}/>
            <ScannerChartExpansionButton symbol={row.symbol} open={open} onToggle={toggle}/></Stack></TableCell>
          </TableRow>}
          {open?<ScannerExpandedChartRow symbol={row.symbol} columns={(twoRows?6:9) + selected.length}/>:null}
        </Fragment>;
      })}</TableBody>
    </Table>
  </TableContainer>;
}

export function DeclinesCard({results,view="table",standalone=false,onViewChange,now=0,notice,session,onOpenChart,haltByTicker=new Map()}:{view?:ScannerView;standalone?:boolean;onViewChange?:(view:ScannerView)=>void;now?:number;results:DeclineResults|undefined;notice:string|null;session:ScannerSession|null;onOpenChart:(row:DeclineRow)=>void;haltByTicker?:ReadonlyMap<string,ScannerActiveHalt>}){
  const [full,setFull]=useState(false);
  const viewSettings=onViewChange&&<ScannerViewSettings viewLocked={standalone} volumeCard="top-losers" label="Top Losers" view={view} onViewChange={onViewChange}/>;
  const losersTitle=session==="after_hours"?"Top Losers Post Market":"Top Losers";
  const title=<Stack direction="row" sx={{alignItems:"flex-start",gap:0.6,minWidth:0}}><Typography component="h2" variant="h2">{losersTitle}</Typography>
    <Tooltip title="Top Losers during premarket and regular hours are calculated from yesterday’s regular-session close. During post-market, they are calculated from today’s regular-session close."><IconButton aria-label="Explain Top Losers" size="small" sx={{p:0.2}}><InfoOutlinedIcon sx={{fontSize:15}}/></IconButton></Tooltip>
  </Stack>;
  const contents=(wide:boolean)=><Stack spacing={1}>
    {results&&!results.controls.enabled?<Alert severity="info">Disabled</Alert>:notice?<Alert severity="info">{notice}</Alert>
      :!results?<Skeleton height={260}/>:(view==="cards"||view==="chart")&&results.losers.length?<ScannerStockCards screen="top-losers" chartView={view==="chart"} standalone={standalone} rows={results.losers} now={now}
        renderHalt={symbol=><ScreenerHaltIndicator halt={haltByTicker.get(symbol)}/>}
        renderTools={row=><><ChartButton row={row} onOpenChart={onOpenChart}/><ScannerRowNews news={row.news}/></>}/>
        :<TopLosersTable twoRows={view==="two-rows"} full={wide} rows={results.losers} haltByTicker={haltByTicker} onOpenChart={onOpenChart}/>}
  </Stack>;
  return <>
    <DashboardPanel hideHeader><Stack direction="row" sx={{alignItems:"flex-start",justifyContent:"space-between",mb:1.25,minHeight:22}}>{title}<Stack direction="row" sx={{alignItems:"center",gap:0.4}}>{viewSettings}{!standalone && <IconButton size="small" aria-label="Open Top Losers full view" onClick={()=>setFull(true)}><OpenInFullRoundedIcon sx={{fontSize:18}}/></IconButton>}</Stack></Stack>{contents(standalone)}</DashboardPanel>
    <Drawer anchor="right" open={full} onClose={()=>setFull(false)} slotProps={{paper:{role:"dialog","aria-label":"Top Losers full view","aria-modal":true,sx:{width:{xs:"100vw",md:"85vw"}}}}}>
      <Stack sx={{p:2,minHeight:0,height:"100dvh"}} spacing={1}>
        <Stack direction="row" sx={{justifyContent:"space-between",alignItems:"center"}}><Typography component="h2" variant="h6">{losersTitle}</Typography><Stack direction="row" sx={{alignItems:"center",gap:0.5}}>{viewSettings}<IconButton aria-label="Close Top Losers full view" onClick={()=>setFull(false)}><CloseRoundedIcon/></IconButton></Stack></Stack>
        <Box sx={theme=>({...scannerScrollStyles(theme),minHeight:0})}>{contents(true)}</Box>
      </Stack>
    </Drawer>
  </>;
}
