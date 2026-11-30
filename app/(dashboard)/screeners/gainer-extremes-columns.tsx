import TableCell from "@mui/material/TableCell";
import { priceChangePercent } from "@/src/modules/scanner/price-change";
import { scannerGainColor } from "./scanner-gain-color";
import { scannerPrice } from "./scanner-price";

export const GAINER_EXTREMES_COLUMNS = [
  { label: "HOD", width: 56 },
  { label: "FROM HOD", width: 68 },
  { label: "LOD", width: 56 },
  { label: "FROM LOD", width: 68 },
] as const;
export const GAINER_EXTREMES_WIDTH = GAINER_EXTREMES_COLUMNS.reduce((width, column) => width + column.width, 0);

const wholePercent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const validPrice = (price: number | null): price is number => price !== null && Number.isFinite(price) && price > 0;
const formatPrice = (price: number | null) => validPrice(price) ? scannerPrice(price) : "n/a";
const formatPercent = (percent: number | null) =>
  percent === null || !Number.isFinite(percent) ? "n/a" : `${wholePercent.format(percent)}%`;

export function GainerExtremesCells({ row }: {
  row: { price: number | null; dayHigh: number | null; dayLow: number | null; offHighPercent: number | null };
}) {
  const fromLow = validPrice(row.price) && validPrice(row.dayLow) ? priceChangePercent(row.price, row.dayLow) : null;
  return <>
    <TableCell>{formatPrice(row.dayHigh)}</TableCell>
    <TableCell sx={{ color: scannerGainColor(row.offHighPercent) }}>{formatPercent(row.offHighPercent)}</TableCell>
    <TableCell>{formatPrice(row.dayLow)}</TableCell>
    <TableCell sx={{ color: scannerGainColor(fromLow) }}>{formatPercent(fromLow)}</TableCell>
  </>;
}
