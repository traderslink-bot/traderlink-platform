import { afterEach, expect, it, vi } from "vitest";
import { miniChartEntry, type MiniChartSource, type MiniChartSnapshot } from "./scanner-mini-chart-data";
import { sharedChartStream } from "./shared-chart-data";

const now = Date.parse("2026-11-27T15:37:14Z");
const time = Math.floor(now/60_000)*60-60;
const source = (symbol:string,scope="scope",frame:MiniChartSource["frame"]="1m"):MiniChartSource=>({
  symbol,frame,scope,generation:"a".repeat(64),barsEndpoint:"/test-bars",streamEndpoint:"/test-stream",broker:false,
});
const bar=(time:number,high=5)=>({time,open:4,high,low:3.5,close:4.1,volume:5});
const page=(high=5, refreshUntilMinute=0)=>Response.json({basisDate:"2026-11-27",start:(time-3600)*1000,through:(time+60)*1000-1,
  tailStart:time-60,complete:true,refreshUntilMinute,bars:[bar(time,high)],tail:[bar(time,high)]});
class FakeStream extends EventTarget {
  static CLOSED=2;
  static opened:FakeStream[]=[];
  readyState=1;
  onerror:((event:Event)=>void)|null=null;
  constructor(readonly url:string){super();FakeStream.opened.push(this);}
  close(){this.readyState=2;}
  send(type:string,data:unknown){this.dispatchEvent(new MessageEvent(type,{data:JSON.stringify(data)}));}
}
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();FakeStream.opened=[];});

it("limits history to four, prioritizes visible charts and shares matching scoped streams",async()=>{
  vi.useFakeTimers({now,toFake:["Date"]});
  vi.stubGlobal("EventSource",FakeStream);
  const starts:string[]=[];
  const pending:(()=>void)[]=[];
  const reads=vi.fn(async(url:string)=>new Promise<Response>(resolve=>{
    starts.push(new URL(url,"https://test.invalid").searchParams.get("symbol")!);
    pending.push(()=>resolve(page()));
  }));
  vi.stubGlobal("fetch",reads);
  const stop=new Set<()=>void>();
  try {
    for (const symbol of ["AAA","BBB","CCC","DDD"]) stop.add(miniChartEntry(source(symbol,"queue")).watch(()=>{}));
    stop.add(miniChartEntry(source("WARM","queue")).prepare());
    const entry=miniChartEntry(source("SEEN","queue"));
    stop.add(entry.watch(()=>{}));stop.add(entry.watch(()=>{}));
    expect(starts).toEqual(["AAA","BBB","CCC","DDD"]);
    await vi.waitFor(()=>expect(FakeStream.opened).toHaveLength(1));
    expect(new URL(FakeStream.opened[0].url,"https://test.invalid").searchParams.get("symbols")).toBe("AAA:0,BBB:0,CCC:0,DDD:0,SEEN:0");
    expect(FakeStream.opened.some(item=>item.url.includes("WARM"))).toBe(false);
    pending.shift()!();
    await vi.waitFor(()=>expect(starts[4]).toBe("SEEN"));
    for (const finish of pending.splice(0)) finish();
    await vi.waitFor(()=>expect(starts[5]).toBe("WARM"));
    pending.shift()!();
    const other=miniChartEntry(source("SEEN","another-account","5m"));
    stop.add(other.watch(()=>{}));
    await vi.waitFor(()=>expect(FakeStream.opened).toHaveLength(2));
  } finally { for (const done of stop) done(); for (const finish of pending) finish(); }
  await vi.waitFor(()=>expect(FakeStream.opened.every(item=>item.readyState===2)).toBe(true));
});

it("retains a snapshot, catches up a bounded interval and keeps corrections above stale stream bars",async()=>{
  vi.useFakeTimers({now,toFake:["Date"]});
  vi.stubGlobal("EventSource",FakeStream);
  const reads=vi.fn<(url:string)=>Promise<Response>>().mockImplementation(async()=>page());
  vi.stubGlobal("fetch",reads);
  const entry=miniChartEntry(source("POM","correction"));
  let snapshot:MiniChartSnapshot|undefined;
  let stop=entry.watch(value=>{snapshot=value;});
  try {
    await vi.waitFor(()=>expect(snapshot?.bars[0]?.high).toBe(5));
    await vi.waitFor(()=>expect(FakeStream.opened).toHaveLength(1));
    const first=FakeStream.opened.at(-1)!;
    first.send("chart-correction",{symbol:"POM",daily:false,minute:time,bar:bar(time,4.5)});
    first.send("bar",{symbol:"OTHER",daily:false,bar:bar(time+60,38)});
    expect(snapshot?.bars).toHaveLength(1);
    first.send("bar",{symbol:"POM",daily:false,bar:bar(time,38)});
    expect(snapshot?.bars[0].high).toBe(4.5);
    stop();
    await vi.waitFor(()=>expect(first.readyState).toBe(2));
    vi.setSystemTime(now+180_000);
    stop=entry.watch(value=>{snapshot=value;});
    expect(snapshot?.bars[0].high).toBe(4.5);
    expect(snapshot?.status).toBe("stale");
    await vi.waitFor(()=>expect(FakeStream.opened).toHaveLength(2));
    FakeStream.opened.at(-1)!.send("status",{symbol:"POM",daily:false,state:"connected"});
    expect(reads.mock.calls[1][0]).toContain("catchUpFrom=");
    await vi.waitFor(()=>expect(snapshot?.status).toBe("live"));
  } finally { stop(); await vi.waitFor(()=>expect(FakeStream.opened.every(item=>item.readyState===2)).toBe(true)); }
});

it("borrows only the matching ordinary broker stream and lets the final owner release it", async()=>{
  vi.useFakeTimers({now});
  vi.stubGlobal("EventSource",FakeStream);
  vi.stubGlobal("fetch",vi.fn(async()=>page()));
  const pom = {...source("POM","broker","5m"),broker:true};
  const snap = new Map<string,MiniChartSnapshot>();
  const stop = [
    miniChartEntry(pom).watch(value=>snap.set("POM",value)),
    miniChartEntry({...pom,symbol:"VIVS"}).watch(value=>snap.set("VIVS",value)),
    miniChartEntry({...pom,generation:"b".repeat(64)}).watch(value=>snap.set("other connection",value)),
  ];
  const brokerUrl = `/test-stream?symbol=POM&daily=0&generation=${pom.generation}`;
  try {
    await vi.waitFor(()=>expect([...snap.values()].every(value=>value.status==="history")).toBe(true));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(FakeStream.opened).toHaveLength(0);
    const rawPrimary = sharedChartStream(brokerUrl+"&adjustment=raw");
    stop.push(()=>rawPrimary.close());
    FakeStream.opened[0].send("status",{state:"connected"});
    FakeStream.opened[0].send("bar",{daily:false,bar:bar(time,38)});
    expect(snap.get("POM")?.status).toBe("history");
    rawPrimary.close();

    const primary = sharedChartStream(brokerUrl);
    const secondOwner = sharedChartStream(brokerUrl);
    stop.push(()=>primary.close(),()=>secondOwner.close());
    const stream = FakeStream.opened[1];
    expect(FakeStream.opened).toHaveLength(2);
    stream.send("status",{state:"connected"});
    stream.send("bar",{daily:false,bar:bar(time,7)});
    expect(snap.get("POM")).toMatchObject({status:"live",bars:[{high:7}]});
    for (const key of ["VIVS","other connection"]) expect(snap.get(key)).toMatchObject({status:"history",bars:[{high:5}]});
    primary.close();
    expect(snap.get("POM")?.status).toBe("live");
    secondOwner.close();
    expect(stream.readyState).toBe(FakeStream.CLOSED);
    expect(snap.get("POM")?.status).toBe("history");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(FakeStream.opened).toHaveLength(2);
  } finally { for (const done of stop) done(); }
});

it("retries a failed first history request while visible and stops retrying on an authorization failure", async()=>{
  vi.useFakeTimers({now});
  vi.stubGlobal("EventSource",FakeStream);
  const read = vi.fn()
    .mockResolvedValueOnce(new Response(null,{status:503}))
    .mockResolvedValueOnce(page())
    .mockResolvedValueOnce(new Response(null,{status:403}));
  vi.stubGlobal("fetch",read);
  let status: MiniChartSnapshot["status"] | undefined;
  const entry=miniChartEntry(source("RETRY","first-failure"));
  let stop=entry.watch(value=>{status=value.status;});
  try {
    await vi.waitFor(()=>expect(status).toBe("unavailable"));
    await vi.advanceTimersByTimeAsync(15_000);
    expect(status).toBe("live");
    stop();
    vi.advanceTimersByTime(5_000);
    stop=entry.watch(value=>{status=value.status;});
    await vi.waitFor(()=>expect(status).toBe("unavailable"));
    await vi.advanceTimersByTimeAsync(45_000);
    expect(read).toHaveBeenCalledTimes(3);
  } finally { stop(); }
});

it("refreshes visible unborrowed broker history at a bounded cadence and honors rate limits",async()=>{
  vi.useFakeTimers({now});
  vi.stubGlobal("EventSource",FakeStream);
  const read = vi.fn<(url:string)=>Promise<Response>>()
    .mockResolvedValueOnce(page(5,1021))
    .mockResolvedValueOnce(new Response(null,{status:429,headers:{"Retry-After":"100"}}))
    .mockResolvedValueOnce(page(8,1021));
  vi.stubGlobal("fetch",read);
  const entry=miniChartEntry({...source("POM","periodic-broker"),broker:true});
  let snapshot:MiniChartSnapshot|undefined;
  const stop=entry.watch(value=>{snapshot=value;});
  try {
    await vi.waitFor(()=>expect(snapshot).toMatchObject({status:"history",bars:[{high:5}]}));
    await vi.advanceTimersByTimeAsync(45_000);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(read).toHaveBeenCalledTimes(2);
    expect(read.mock.calls[1][0]).toContain("catchUpFrom=");
    expect(snapshot?.status).toBe("stale");
    await vi.advanceTimersByTimeAsync(90_000);
    expect(read).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(read).toHaveBeenCalledTimes(3);
    expect(snapshot).toMatchObject({status:"history",bars:[{high:8}]});
    expect(FakeStream.opened).toHaveLength(0);
    stop();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(read).toHaveBeenCalledTimes(3);
  } finally { stop(); }
});
