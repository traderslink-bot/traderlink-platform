import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { GAINER_EXTREMES_COLUMNS, GainerExtremesCells } from "./gainer-extremes-columns";

it("shows day high and low prices beside their signed distances", () => {
  expect(GAINER_EXTREMES_COLUMNS.map(column => column.label)).toEqual(["HOD", "FROM HOD", "LOD", "FROM LOD"]);
  const markup = renderToStaticMarkup(<GainerExtremesCells row={{ price: 0.75, dayHigh: 1, dayLow: 0.5, offHighPercent: -25 }}/>);
  const cells = [...markup.matchAll(/<td[^>]*>(.*?)<\/td>/gu)].map(match => match[1]);
  expect(cells).toEqual(["$1.00", "-25%", "$0.5000", "50%"]);
});

it("handles missing prices and displays zero at the low", () => {
  const cells = (dayLow: number | null) => [...renderToStaticMarkup(
    <GainerExtremesCells row={{ price: 1, dayHigh: null, dayLow, offHighPercent: null }}/>,
  ).matchAll(/<td[^>]*>(.*?)<\/td>/gu)].map(match => match[1]);
  expect(cells(null)).toEqual(["n/a", "n/a", "n/a", "n/a"]);
  expect(cells(1).at(-1)).toBe("0%");
});
