"use client";

import InsertChartOutlinedIcon from "@mui/icons-material/InsertChartOutlined";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { createContext, useContext, type ReactNode } from "react";
import { AddToWatchlistButton } from "@/app/(dashboard)/private-watchlist/add-to-watchlist-button";

const WorkspaceWatchlistAccess = createContext(false);

export function WorkspaceWatchlistAccessProvider({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  return <WorkspaceWatchlistAccess.Provider value={allowed}>{children}</WorkspaceWatchlistAccess.Provider>;
}

export function useWorkspaceWatchlistAccess() {
  return useContext(WorkspaceWatchlistAccess);
}

export const ScannerPageTickerSelection = createContext<{
  ticker: string | null;
  select?: (ticker: string) => void;
  openDetails?: (ticker: string) => void;
} | null>(null);

export function ScannerPageTicker({ symbol, halted = false }: { symbol: string; halted?: boolean }): ReactNode {
  const selection = useContext(ScannerPageTickerSelection);
  const canAddToWatchlist = useWorkspaceWatchlistAccess();
  const style = {color:halted?"error.main":"warning.main",font:"inherit",fontWeight:800,whiteSpace:"nowrap"};
  const ticker = selection?.openDetails ? <ButtonBase aria-label={`Open ${symbol} company details`}
    onClick={event=>{event.stopPropagation();selection.openDetails?.(symbol);}}
    onKeyDown={event=>event.stopPropagation()} onKeyUp={event=>event.stopPropagation()}
    sx={{...style,"&:hover":{textDecoration:"underline"},"&.Mui-focusVisible":{outline:"2px solid",outlineOffset:1}}}>
    {symbol}
  </ButtonBase> : <Box component="span" sx={style}>{symbol}</Box>;

  if (!canAddToWatchlist) return ticker;
  return <Box component="span" sx={{display:"inline-flex",alignItems:"center",gap:0.25}}>
    {ticker}
    <Box component="span" sx={{
      display:"inline-flex",
      "& .MuiIconButton-root": {width:{xs:28,md:22},height:{xs:28,md:22},p:0},
      "& .MuiSvgIcon-root": {fontSize:16},
    }} onClick={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}
      onKeyUp={event=>event.stopPropagation()}>
      <AddToWatchlistButton symbol={symbol}/>
    </Box>
  </Box>;
}

export function ScannerPageChartButton({symbol,showOnMobile=false}:{symbol:string;showOnMobile?:boolean}){
  const selection=useContext(ScannerPageTickerSelection);
  const select=selection?.select;
  if(!select)return null;
  return <ButtonBase title="Show in Trading Workspace chart" aria-label={`Show ${symbol} in scanner chart`}
    aria-pressed={selection?.ticker===symbol} onClick={event=>{event.stopPropagation();select(symbol);}}
    onKeyDown={event=>event.stopPropagation()} onKeyUp={event=>event.stopPropagation()}
    sx={{display:{xs:showOnMobile?"inline-flex":"none",md:"inline-flex"},width:20,height:20,flexShrink:0,color:theme=>theme.palette.mode==="dark"?"#7dd3fc":"#0369a1", bgcolor:"action.hover", borderRadius:0.5,
      "&:hover":{"bgcolor":"action.selected"},"&.Mui-focusVisible":{outline:"2px solid",outlineOffset:1}}}>
    <InsertChartOutlinedIcon sx={{fontSize:"0.9rem"}}/>
  </ButtonBase>;
}
