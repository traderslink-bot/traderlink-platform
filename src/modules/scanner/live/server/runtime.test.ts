// @vitest-environment node
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(()=>({ feeds:0,starts:0,audits:0,providers:0,failStart:false,stops:0,idles:0 }));
vi.mock("../../../platform/server/database/platform-database-config",()=>({
  resolvePlatformDatabaseConfig:({environment}:{environment:NodeJS.ProcessEnv})=>({databasePath:environment.TRADERLINK_PLATFORM_DB_PATH}),
}));
vi.mock("./live-feed",()=>({
  LiveScannerFeed:class {
    status="disabled";
    constructor(){calls.feeds++;}
    read(){return{status:this.status};}
    async whenIdle(){calls.idles++;}
  },
  startLiveScannerFeed:(feed:{status:string})=>{
    calls.starts++;
    if(calls.failStart)throw Error("isolated startup failure");
    feed.status="ready";
    return()=>{calls.stops++;};
  },
}));
vi.mock("../audit/server/audit-store",()=>({
  ScannerAuditStore:class {constructor(){calls.audits++;}},
  ScannerAuditRecorder:class {health(){return{state:"complete"};}},
}));
vi.mock("./settings-store",()=>({ScannerSettingsStore:class {
  floatCache(){return{read:async()=>null,write:async()=>{}};}
}}));
vi.mock("./universe-store",()=>({openScannerUniverseStore:()=>({})}));
vi.mock("../../../watchlist/server/moomoo-watchlist-candle-bridge",()=>({
  withWatchlistIndicatorMoomooAccess:async(callback:()=>unknown)=>{calls.providers++;return callback();},
  readSharedMoomooConnectionStatus:()=>({ready:true}),
}));

function environment():NodeJS.ProcessEnv{return{
  NODE_ENV:"test",
  TRADERLINK_PLATFORM_DB_PATH:`/tmp/scanner-runtime-unit-${randomUUID()}/platform.sqlite`,
  TRADERLINK_LIVE_SCREENERS_ENABLED:"true",TRADERLINK_MOOMOO_SHARED_BUDGET_ENABLED:"true",
};}

describe("scanner runtime across independently loaded Next bundles",()=>{
  it("starts Alpaca without requiring or obtaining a Moomoo quote connection", async () => {
    const runtime=await import("./runtime"),env={...environment(),TRADERLINK_MARKET_DATA_PROVIDER:"alpaca",TRADERLINK_MOOMOO_SHARED_BUDGET_ENABLED:"false"},before={...calls};
    runtime.startConfiguredLiveScannerRuntime(env);
    expect(runtime.readLiveScannerRuntime(env).status).toBe("ready");
    expect(calls.providers).toBe(before.providers);
    expect(runtime.readLiveScannerRuntime({...env,TRADERLINK_MARKET_DATA_PROVIDER:"moomoo"}).status).toBe("ready");
  });
  it("returns the worker's running feed to a reloaded API module without a second worker or audit writer",async()=>{
    const env=environment(),before={...calls};
    const worker=await import("./runtime");
    worker.startConfiguredLiveScannerRuntime(env);
    const settings=worker.scannerSettingsStore(env),audit=worker.scannerAuditRecorder(env);
    vi.resetModules();
    const api=await import("./runtime");
    expect(api.readLiveScannerRuntime(env).status).toBe("ready");
    expect(api.scannerSettingsStore(env)).toBe(settings);
    expect(api.scannerAuditRecorder(env)).toBe(audit);
    api.startConfiguredLiveScannerRuntime(env);
    expect(calls.feeds-before.feeds).toBe(1);
    expect(calls.starts-before.starts).toBe(1);
    expect(calls.audits-before.audits).toBe(1);
    expect(calls.providers-before.providers).toBe(0);
  });
  it("also shares the feed when an API read happens before worker startup",async()=>{
    const env=environment(),api=await import("./runtime"),before={...calls};
    expect(api.readLiveScannerRuntime(env).status).toBe("disabled");
    vi.resetModules();
    const worker=await import("./runtime");
    worker.startConfiguredLiveScannerRuntime(env);
    expect(api.readLiveScannerRuntime(env).status).toBe("ready");
    expect(calls.feeds-before.feeds).toBe(1);
    expect(calls.starts-before.starts).toBe(1);
  });
  it("does not mix isolated database roots or start anything when feature flags are off",async()=>{
    const runtime=await import("./runtime"),a=environment(),b=environment(),before={...calls};
    runtime.startConfiguredLiveScannerRuntime({...a,TRADERLINK_LIVE_SCREENERS_ENABLED:"false"});
    expect(calls.feeds).toBe(before.feeds);
    expect(calls.starts).toBe(before.starts);
    runtime.startConfiguredLiveScannerRuntime(a);
    expect(runtime.readLiveScannerRuntime(b).status).toBe("disabled");
    expect(runtime.readLiveScannerRuntime(a).status).toBe("ready");
  });
  it("allows a genuine startup exception to be retried, without keeping a false started marker",async()=>{
    const runtime=await import("./runtime"),env=environment(),before=calls.starts;
    calls.failStart=true;
    try{expect(()=>runtime.startConfiguredLiveScannerRuntime(env)).toThrow("isolated startup failure");}
    finally{calls.failStart=false;}
    runtime.startConfiguredLiveScannerRuntime(env);
    expect(runtime.readLiveScannerRuntime(env).status).toBe("ready");
    expect(calls.starts-before).toBe(2);
  });
  it("shares the Moomoo request queue across bundles and separates isolated ledgers",async()=>{
    const env=environment();
    const worker=await import("../../../platform/server/broker-connections/moomoo-shared-transport");
    const original=worker.getMoomooSharedTransport(env);
    vi.resetModules();
    const api=await import("../../../platform/server/broker-connections/moomoo-shared-transport");
    expect(api.getMoomooSharedTransport(env)).toBe(original);
    expect(api.getMoomooSharedTransport(environment())).not.toBe(original);
    expect(calls.providers).toBe(0);
  });
});

it('switches one running scanner after stopping and draining, reuses its audit writer and preserves unrelated environment',async()=>{
 const {mkdtemp,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const directory=await mkdtemp(join(tmpdir(),'scanner-provider-runtime-test-'));
 const env={...environment(),TRADERLINK_PLATFORM_DB_PATH:join(directory,'platform.sqlite'),TRADERLINK_MARKET_DATA_PROVIDER:'alpaca'};
 try{
  const runtime=await import('./runtime');const before={...calls};runtime.startConfiguredLiveScannerRuntime(env);const audit=runtime.scannerAuditRecorder(env);
  expect(runtime.scannerConnection(env).provider).toBe('alpaca');
  expect((await runtime.changeScannerConnection('moomoo',0,env)).provider).toBe('moomoo');
  expect(calls.stops-before.stops).toBe(1);expect(calls.idles-before.idles).toBe(1);expect(calls.starts-before.starts).toBe(2);expect(calls.audits-before.audits).toBe(1);expect(runtime.scannerAuditRecorder(env)).toBe(audit);expect(env.TRADERLINK_MARKET_DATA_PROVIDER).toBe('alpaca');
  await expect(runtime.changeScannerConnection('alpaca',0,env)).rejects.toThrow('scanner_connection_conflict');
  expect((await runtime.changeScannerConnection('alpaca',1,env)).provider).toBe('alpaca');
 }finally{await rm(directory,{recursive:true,force:true});}
});
it('changing a stopped provider selection does not start a worker',async()=>{
 const {mkdtemp,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const directory=await mkdtemp(join(tmpdir(),'scanner-stopped-provider-test-'));const env={...environment(),TRADERLINK_PLATFORM_DB_PATH:join(directory,'platform.sqlite'),TRADERLINK_MARKET_DATA_PROVIDER:'moomoo'};
 try{const runtime=await import('./runtime');const before=calls.starts;await runtime.changeScannerConnection('alpaca',0,env);expect(calls.starts).toBe(before);}finally{await rm(directory,{recursive:true,force:true});}
});


it("activates the shared Moomoo queue through a saved admin selection and returns to Alpaca",async()=>{
 const runtime=await import("./runtime");
 const env={...environment(),TRADERLINK_MARKET_DATA_PROVIDER:"alpaca",TRADERLINK_MOOMOO_SHARED_BUDGET_ENABLED:"false"};
 runtime.startConfiguredLiveScannerRuntime(env);
 const prior=calls.providers;
 expect((await runtime.changeScannerConnection("moomoo",0,env)).provider).toBe("moomoo");
 expect(calls.providers).toBe(prior+1);
 expect(runtime.readLiveScannerRuntime(env).status).toBe("ready");
 expect((await runtime.changeScannerConnection("alpaca",1,env)).provider).toBe("alpaca");
 expect(env.TRADERLINK_MOOMOO_SHARED_BUDGET_ENABLED).toBe("false");
 expect(runtime.readLiveScannerRuntime(env).status).toBe("ready");
});
