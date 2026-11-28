"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import KeyboardArrowDownRounded from "@mui/icons-material/KeyboardArrowDownRounded";
import { ResultMiniChart } from "./scanner-result-chart-controls";

export function useExpandedScannerCharts() {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (key: string) => setExpanded(current => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  return { expanded, toggle };
}

export function ScannerChartExpansionButton({symbol, open, onToggle}: {
  symbol: string;
  open: boolean;
  onToggle: () => void;
}) {
  return <IconButton size="small" aria-label={(open ? "Collapse " : "Expand ") + symbol + " mini chart"}
    aria-expanded={open} onClick={event => { event.stopPropagation(); onToggle(); }}
    onKeyDown={event => event.stopPropagation()}
    sx={{p:0,minWidth:24,minHeight:24,color:"text.secondary","@media (pointer: coarse)":{minWidth:28,minHeight:28}}}>
    <KeyboardArrowDownRounded sx={{fontSize:16,transform:open?"rotate(180deg)":undefined}}/>
  </IconButton>;
}

export function ScannerPresetMiniChart({symbol, emphasized = false,headerTimeframe=false}: {symbol: string; emphasized?: boolean;headerTimeframe?:boolean}) {
  return <Box sx={{minWidth:0,maxWidth:"100%",pt:0.5,
    ...(emphasized && {"--scanner-result-chart-height":"176px"})}}>
    <ResultMiniChart symbol={symbol} headerTimeframe={headerTimeframe}/>
  </Box>;
}

export function ScannerExpandedChartRow({symbol, columns}: {symbol: string; columns: number}) {
  return <TableRow data-scanner-expanded-chart={symbol}>
    <TableCell colSpan={columns} sx={{bgcolor:"action.hover",p:"0 !important"}}>
      <Box sx={{boxSizing:"border-box",left:0,position:"sticky",width:"100cqw",maxWidth:"100%",p:0.75}}>
        <ScannerPresetMiniChart symbol={symbol}/>
      </Box>
    </TableCell>
  </TableRow>;
}
