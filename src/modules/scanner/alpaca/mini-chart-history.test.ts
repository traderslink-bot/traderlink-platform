import { expect, it } from "vitest";
import { miniChartBarLimit, miniChartHistory, miniChartWindow } from "./mini-chart-history";

const now = Date.parse("2026-11-27T15:37:14Z");
const params = (frame: string, daily = "0") => new URLSearchParams({
  symbol:"POM", miniFrame:frame, daily, history:"1", generation:"a".repeat(64),
});
const bar = (time: number, price = 2.7) => ({time,open:price,high:price,low:price,close:price,volume:300});

it("bounds each permitted frame and aligns a catch-up to its full bucket",()=>{
  const query = params("5m");
  query.set("miniLimit","24");
  const window = miniChartWindow(query,now);
  expect(window).toMatchObject({start:Date.parse("2026-11-27T13:35:00Z"),end:Date.parse("2026-11-27T15:37:00Z")-1,limit:24});
  const delta=params("15m");
  delta.set("catchUpFrom",String(Date.parse("2026-11-27T15:32:00Z")));
  expect(miniChartWindow(delta,now)).toMatchObject({frame:"15m",start:Date.parse("2026-11-27T15:30:00Z"),initial:false});
  const arbitrary=params("1m");
  arbitrary.set("before",String(now-86_400_000));
  expect(()=>miniChartWindow(arbitrary,now)).toThrow();
  expect(()=>miniChartWindow(params("1D"),now)).toThrow();
  expect(()=>miniChartWindow(params("1W","1"),now)).toThrow();
  for (const frame of ["30m","1h","4h","1D"]) expect(()=>miniChartWindow(params(frame),now)).toThrow();
  query.set("miniLimit","61");
  expect(()=>miniChartWindow(query,now)).toThrow();
});

it("ships a short display series, complete forming bucket inputs and no synthetic candles",()=>{
  const window=miniChartWindow(params("5m"),now);
  const latest=Math.floor(now/60_000)*60;
  const rows=Array.from({length:800},(_,index)=>bar(latest-(800-index)*60))
    .filter(row=>row.time<latest-15*60 || row.time>=latest-3*60);
  const result=miniChartHistory(rows,window,"2026-11-27",true);
  expect(result.bars).toHaveLength(60);
  expect(result.tail.map(row=>row.time)).toEqual([latest-180,latest-120,latest-60]);
  expect(result.bars.find(row=>row.time===latest-12*60)).toBeUndefined();
  expect(result.bars.at(-1)?.volume).toBe(600);
});

it("uses a viewport budget and includes the previous session over a weekend",()=>{
  expect(miniChartBarLimit(300,"1m")).toBe(39);
  expect(miniChartBarLimit(300,"15m")).toBe(36);
  expect(miniChartBarLimit(1600,"1m")).toBe(60);
  const query = params("1m");
  query.set("miniLimit","20");
  const sunday = Date.parse("2026-11-29T15:37:14Z");
  expect(miniChartWindow(query,sunday).start).toBe(Date.parse("2026-11-27T21:40:00Z"));
});
