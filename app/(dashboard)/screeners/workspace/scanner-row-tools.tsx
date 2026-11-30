"use client";

import Box from "@mui/material/Box";
import { createContext, useContext, type ReactNode } from "react";

import type { ScannerNewsItem } from "@/src/modules/scanner/live/contracts";

import { ScannerRowNews } from "../scanner-news-drawer-context";
import { ScannerPageChartButton } from "./scanner-page-ticker";

import { ResultChartTimeframe } from "../scanner-result-chart-controls";

export const CardToolsTimeframe = createContext(false);

const mobileWidth = "@media (max-width:899.95px)";
const touchMedia = "@media (max-width:899.95px), (pointer:coarse)";
export const scannerMobileTickerCellSx = { [mobileWidth]: { pl: "0.2rem !important" } };

export function scannerToolColumnSx(allowAdd = false, expand = false) {
  return {
    width: (allowAdd ? 96 : 72) + (expand ? 24 : 0),
    [touchMedia]: { width: (allowAdd ? 112 : 84) + (expand ? 28 : 0) },
    [mobileWidth]: { width: (allowAdd ? 84 : 56) + (expand ? 28 : 0) },
  };
}

export function ScannerTableRowTools({children}:{children:ReactNode}) {
  return <Box sx={{display:"inline-flex",alignItems:"center",whiteSpace:"nowrap"}}>{children}</Box>;
}

const rowToolsSx = {
  "--scanner-tool-size": "20px",
  "--scanner-tool-gap": "3.2px",
  [touchMedia]: {
    "--scanner-tool-size": "24px",
    "--scanner-tool-gap": "4px",
  },
  display: "inline-flex",
  alignItems: "center",
  gap: "var(--scanner-tool-gap)",
  flexShrink: 0,
  verticalAlign: "middle",
  "& [data-scanner-chart-launch-controls]": { gap: "var(--scanner-tool-gap)" },
  "& button, & [data-scanner-row-news]": {
    width: "var(--scanner-tool-size)",
    height: "var(--scanner-tool-size)",
    flexShrink: 0,
  },
};

export function ScannerRowTools({ symbol, news, chart, showPageChartOnMobile }: {
  symbol: string;
  news: readonly ScannerNewsItem[];
  chart: ReactNode;
  showPageChartOnMobile?: boolean;
}) {
  const withTimeframe = useContext(CardToolsTimeframe);
  return <Box data-scanner-row-tools sx={withTimeframe ? {...rowToolsSx,gap:"2px",
    "& > span:has(select)":{marginInlineStart:"var(--timeframe-offset, 4px)"},
    [touchMedia]:{"--timeframe-offset":"8px","--scanner-tool-size":"44px","--scanner-tool-gap":"4px",gap:"4px",
      "& > span:has(select)":{minWidth:44,minHeight:44,alignItems:"center",justifyItems:"center"}}} : rowToolsSx}>
    {chart}
    <ScannerPageChartButton symbol={symbol} showOnMobile={showPageChartOnMobile || withTimeframe}/>
    <ScannerRowNews news={news}/>
    {withTimeframe && <ResultChartTimeframe symbol={symbol}/>}
  </Box>;
}
