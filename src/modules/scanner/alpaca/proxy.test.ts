// @vitest-environment node
vi.mock("@/src/modules/market-data/server/market-tools-dashboard-access", () => ({ hasMarketToolsDashboardReadAccess: () => true }));
vi.mock("@/src/modules/market-data/server/chart-dashboard-access", () => ({ hasSharedChartDataAccess: () => true }));
vi.mock("@/src/modules/market-data/server/provider-settings",()=>({marketDataSelection:()=>({provider:"alpaca",revision:0})}));
import { afterEach, describe, expect, it, vi } from "vitest";

const identity = vi.hoisted(() => vi.fn());
const access = vi.hoisted(() => vi.fn());
vi.mock("@/src/modules/watchlist/server/access/watchlist-dashboard-navigation-access", () => ({ hasWatchlistDashboardNavigationAccess: access }));
vi.mock("@/src/modules/platform/server/authentication/require-platform-request-scope", () => ({ requireTraderLinkPlatformRequestIdentity: identity }));
import { proxyAlpacaChart } from "./proxy";
import { browserDataSession } from "@/src/modules/market-data/server/browser-data-session";
import { GATEWAY_WIRE_VERSION, encodeGatewayWire } from "@/src/modules/market-data/transport/gateway-wire";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); identity.mockReset(); access.mockReset(); });
function configure() {
  access.mockReturnValue(true);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("TRADERLINK_ALPACA_OWNER_USER_ID", "owner-test");
  vi.stubEnv("TRADERLINK_ALPACA_GATEWAY_URL", "https://private-gateway.example/market/");
  vi.stubEnv("TRADERLINK_ALPACA_GATEWAY_TOKEN", "private-gateway-token");
  identity.mockReturnValue({ mode: "platform_session", scope: { userId: "owner-test" } });
}
describe("authenticated chart proxy", () => {
  it("allows both private Scanner accounts through the existing access contract, independent of the obsolete single owner setting", async () => {
    configure(); identity.mockReturnValue({ mode: "platform_session", scope: { userId: "someone-else" } });
    const upstream = vi.fn(async () => Response.json({ bars: [], feed: "sip" })); vi.stubGlobal("fetch", upstream);
    expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAPL"), false)).status).toBe(200);
    vi.stubEnv("TRADERLINK_ALPACA_OWNER_USER_ID", "");
    expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAPL"), false)).status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(2);
  });
  it("allows chart history and streaming for signed-in accounts outside the scanner allowlist", async () => {
    configure(); access.mockReturnValue(false);
    const upstream = vi.fn(async () => Response.json({ bars: [], feed: "sip" })); vi.stubGlobal("fetch", upstream);
    expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAPL"), false)).status).toBe(200);
    const stream = await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAPL"), true);
    expect(stream.status).toBe(200);
    await stream.body?.cancel();
    expect(upstream).toHaveBeenCalledTimes(2);
  });
  it("retains the normal authentication boundary", async () => {
    configure(); identity.mockImplementation(() => { throw Error("unauthenticated"); });
    const upstream = vi.fn(); vi.stubGlobal("fetch", upstream);
    expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAPL"), false)).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("uses only the configured gateway and server bearer token, with no browser cookies forwarded", async () => {
    configure();
    const upstream = vi.fn<typeof fetch>(async () => Response.json({ bars: [], feed: "sip" })); vi.stubGlobal("fetch", upstream);
    const response = await proxyAlpacaChart(new Request("https://app.example/api?symbol=aapl&url=https://attacker.example", { headers: { cookie: "session=private-browser-cookie" } }), false);
    expect(response.status).toBe(200);
    expect(String(upstream.mock.calls[0][0])).toBe("https://private-gateway.example/market/bars?symbol=AAPL");
    expect(upstream.mock.calls[0][1]?.headers).toEqual({ Authorization: "Bearer private-gateway-token" });
    expect(await response.text()).not.toContain("private-gateway-token");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("rejects insecure production transport and malformed symbols without contacting the gateway", async () => {
    configure(); const upstream = vi.fn(); vi.stubGlobal("fetch", upstream);
    expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=../AAPL"), false)).status).toBe(400);
    vi.stubEnv("TRADERLINK_ALPACA_GATEWAY_URL", "http://127.0.0.1:3041");
    expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAPL"), false)).status).toBe(503);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("cancels the upstream stream when the chart disconnects", async () => {
    configure(); let cancelled = false;
    vi.stubGlobal("fetch", vi.fn<typeof fetch>(async () => new Response(new ReadableStream({ cancel() { cancelled = true; } }))));
    const response = await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAPL"), true);
    expect(response.headers.get("content-type")).toBe("text/event-stream");
    await response.body!.cancel(); expect(cancelled).toBe(true);
  });
});

it("pages chart history through the existing gateway and rejects incomplete pages",async()=>{
 configure();const fetcher=vi.fn<typeof fetch>(async()=>Response.json({bars:[],complete:true,adjustment:"split",feed:"sip"}));vi.stubGlobal("fetch",fetcher);
 const response=await proxyAlpacaChart(new Request("https://app.example/api?symbol=NWGL&history=1&before=1794000000000"),false);
 expect(response.status).toBe(200);const url=new URL(String(fetcher.mock.calls[0][0]));expect(url.pathname).toBe("/market/history");expect(url.searchParams.get("timeframe")).toBe("1Min");expect(url.searchParams.get("end")).toBe("1794000000000");expect((await response.json()).nextBefore).toBeLessThan(1794000000000);
 fetcher.mockImplementation(async()=>Response.json({bars:[],complete:false,adjustment:"split",feed:"sip"}));expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=NWGL&history=1"),false)).status).toBe(503);
 expect((await proxyAlpacaChart(new Request("https://app.example/api?symbol=NWGL&history=1&before=bad"),false)).status).toBe(400);
});

it("forwards daily live selection so the active daily candle receives trade-built updates",async()=>{
 configure();const upstream=vi.fn<typeof fetch>(async()=>new Response(new ReadableStream({start(controller){controller.close();}})));vi.stubGlobal("fetch",upstream);
 const response=await proxyAlpacaChart(new Request("https://app.example/api?symbol=AAA&daily=1"),true);
 expect(String(upstream.mock.calls[0][0])).toBe("https://private-gateway.example/market/stream?symbol=AAA&daily=1");await response.body!.cancel();
});

it.each([false,true])("retains mini-chart routing labels through the proxy (wire=%s)",async wire=>{
  configure();
  vi.stubEnv("TRADERLINK_GATEWAY_CONTRACT",wire ? GATEWAY_WIRE_VERSION : "");
  const generation=browserDataSession("scanners",{provider:"alpaca",revision:0}).generation;
  const book=[
    {state:"connected",symbol:"AAA",daily:false},
    {state:"connected",symbol:"BBB",daily:true},
    {state:"connected",symbol:"UNREQUESTED",daily:false},
  ];
  const upstream=vi.fn<typeof fetch>(async url=>new Response(new ReadableStream({
    start(output) {
      const symbol = new URL(String(url)).searchParams.get(wire?"ticker":"symbol");
      for (const value of [book.find(item=>item.symbol===symbol),book[2]]) {
        output.enqueue(new TextEncoder().encode(`event: status\ndata: ${JSON.stringify(wire ? encodeGatewayWire("stream",value) : value)}\n\n`));
      }
    },
  })));
  vi.stubGlobal("fetch",upstream);
  const input=new URL("https://app.example/api");
  input.search=new URLSearchParams({symbols:"AAA:0,BBB:1",mini:"1",generation}).toString();
  const response=await proxyAlpacaChart(new Request(input),true);
  expect(response.status).toBe(200);
  expect(upstream.mock.calls.map(([url])=>new URL(String(url)).searchParams.get(wire?"ticker":"symbol"))).toEqual(["AAA","BBB"]);
  const reader=response.body!.getReader();
  const decoder=new TextDecoder();
  const output=(await Promise.all([reader.read(),reader.read(),reader.read()])).map(value=>decoder.decode(value.value)).join("");
  await reader.cancel();
  expect(output).toContain('"symbol":"AAA","daily":false');
  expect(output).toContain('"symbol":"BBB","daily":true');
  expect(output).not.toContain("UNREQUESTED");
  input.searchParams.set("symbols","AAA:0,AAA:0");
  expect((await proxyAlpacaChart(new Request(input),true)).status).toBe(400);
});

it("shares a main ticker with a mini-chart batch, replays state for late viewers, and releases the final lease", async()=>{
  configure();
  const channels=new Map<string,ReadableStreamDefaultController<Uint8Array>>();
  const cancelled:string[]=[];
  const upstream=vi.fn<typeof fetch>(async url=>{
    const symbol=new URL(String(url)).searchParams.get("symbol")!;
    return new Response(new ReadableStream<Uint8Array>({
      start(output){channels.set(symbol,output);},
      cancel(){cancelled.push(symbol);},
    }));
  });
  vi.stubGlobal("fetch",upstream);
  const browser="https://app.example/api?symbol=IREN";
  const first=await proxyAlpacaChart(new Request(browser),true);
  const main=first.body!.getReader();
  const decoder=new TextDecoder(),encoder=new TextEncoder();
  const read=async(reader:typeof main)=>decoder.decode((await reader.read()).value);
  await read(main); // Retry directive.
  channels.get("IREN")!.enqueue(encoder.encode('event: status\ndata: {"state":"connected"}\n\n'));
  expect(await read(main)).toContain('"state":"connected"');

  const generation=browserDataSession("scanners",{provider:"alpaca",revision:0}).generation;
  const batch=await proxyAlpacaChart(new Request(`https://app.example/api?symbols=IREN:0,LAES:0&mini=1&generation=${generation}`),true);
  const mini=batch.body!.getReader();
  await read(mini);
  expect(await read(mini)).toContain('"symbol":"IREN","daily":false');
  const users=await Promise.all(Array.from({length:18},()=>proxyAlpacaChart(new Request(browser),true)));
  expect(users.every(response=>response.ok)).toBe(true);
  expect(upstream).toHaveBeenCalledTimes(2);

  channels.get("IREN")!.enqueue(encoder.encode('event: bar\ndata: {"daily":false,"bar":{"time":1796000000,"open":3,"high":4,"low":3,"close":4,"volume":5}}\n\n'));
  expect(await read(main)).toContain('"close":4');
  expect(await read(mini)).toContain('"symbol":"IREN"');
  await main.cancel();
  await Promise.all(users.map(response=>response.body!.cancel()));
  expect(cancelled).toEqual([]);
  await mini.cancel();
  expect(cancelled.sort()).toEqual(["IREN","LAES"]);
});

it("isolates a slow browser when its queue fills",async()=>{
  configure();
  let output!:ReadableStreamDefaultController<Uint8Array>;
  const upstream=vi.fn<typeof fetch>(async()=>new Response(new ReadableStream({
    start(controller){output=controller;},
  })));
  vi.stubGlobal("fetch",upstream);
  const request=()=>new Request("https://app.example/api?symbol=IREN");
  const fast=(await proxyAlpacaChart(request(),true)).body!.getReader();
  const slow=(await proxyAlpacaChart(request(),true)).body!.getReader();
  const encoder=new TextEncoder();
  await fast.read();
  const frame=encoder.encode('event: bar\ndata: {"daily":false,"bar":{"time":1796000000,"open":3,"high":4,"low":3,"close":4,"volume":5}}\n\n');
  for(let i=0;i<3000;i++){
    output.enqueue(frame);
    expect((await fast.read()).done).toBe(false);
  }
  let queued=0;
  for(;;){const item=await slow.read();if(item.done)break;queued+=item.value.byteLength;}
  expect(queued).toBeGreaterThan(0);
  expect(queued).toBeLessThanOrEqual(256_000);
  expect(upstream).toHaveBeenCalledOnce();
  output.enqueue(frame);
  expect((await fast.read()).done).toBe(false);
  await fast.cancel();
});
