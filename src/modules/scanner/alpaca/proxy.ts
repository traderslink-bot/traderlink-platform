import { gatewayWireEnabled, gatewayWireUrl, gatewayWireQuery, decodeGatewayWire } from "../../market-data/transport/gateway-wire";
import "server-only";
import { hasMarketToolsDashboardReadAccess } from "@/src/modules/market-data/server/market-tools-dashboard-access";
import { hasSharedChartDataAccess } from "@/src/modules/market-data/server/chart-dashboard-access";
import { marketDataSelection } from "@/src/modules/market-data/server/provider-settings";
import { readFile } from "node:fs/promises";
import { requireTraderLinkPlatformRequestIdentity } from "@/src/modules/platform/server/authentication/require-platform-request-scope";
import { miniChartHistory, miniChartWindow } from "./mini-chart-history";
import { chartCatchUpWindow, chartHistoryPage, chartHistoryWindow } from "./chart-history";
import type { Candle } from "./candles";
import { chartSymbol } from "./candles";
import { parseChartArchiveWindow, readChartArchivePage } from "./chart-archive-history";
import { matchesBrowserDataSession } from "@/src/modules/market-data/server/browser-data-session";
import { browserChartHistory } from "@/src/modules/market-data/server/browser-chart-history";
import { parseMiniChartStreams } from "./mini-chart-stream-contract";
import { sharedAlpacaChartResponse } from "./shared-chart-upstream";

export async function proxyAlpacaChart(request: Request, stream: boolean, internalHistory = false): Promise<Response> {
  const safeHeaders = { "Cache-Control": "private, no-store" };
  try {
    const identity = requireTraderLinkPlatformRequestIdentity(request.headers);
    const local = identity.mode === "local_development" && process.env.NODE_ENV !== "production";
    const query = new URL(request.url).searchParams;
    const batch = stream && query.get("symbols");
    let batchTargets: ReturnType<typeof parseMiniChartStreams> | undefined;
    if (batch !== false && batch !== null) {
      try { batchTargets = parseMiniChartStreams(batch); }
      catch { return Response.json({ error:"invalid_symbol" }, { status:400, headers:safeHeaders }); }
    }
    const mini = !internalHistory && (Boolean(batchTargets) || query.has("miniFrame") || query.has("mini"));
    if (mini && (stream ? query.get("mini") !== "1" || [...query.keys()].some(key =>
      !(batchTargets ? ["symbols", "generation", "mini"] : ["symbol", "daily", "generation", "mini"]).includes(key) || query.getAll(key).length !== 1) :
      query.has("mini") || !query.has("miniFrame"))) {
      return Response.json({ error: "invalid_history_range" }, { status: 400, headers: safeHeaders });
    }
    // Scanner previews use the scanner's dataset and admission.
    if (!internalHistory && !(mini ? hasMarketToolsDashboardReadAccess(identity) : hasSharedChartDataAccess(identity))) {
      return Response.json({ error: "chart_access_denied" }, { status: 403, headers: safeHeaders });
    }
    if (!internalHistory && query.get("scannerIndicators") === "1") {
      return Response.json({ error: "invalid_history_range" }, { status: 400, headers: safeHeaders });
    }
    let symbol: string;
    try { symbol = batchTargets ? "" : chartSymbol(query.get("symbol") ?? ""); } catch { return Response.json({ error: "invalid_symbol" }, { status: 400, headers: safeHeaders }); }
    const archiveRequested = !stream && !internalHistory && query.get("archive") === "1";
    const archive = archiveRequested ? parseChartArchiveWindow(query) : null;
    if (archiveRequested && (!archive || query.get("scannerIndicators") === "1" || query.has("overnight"))) {
      return Response.json({ error: "invalid_history_range" }, { status: 400, headers: safeHeaders });
    }
    const paged = !stream && query.get("history") === "1";
    const daily = query.get("daily") === "1";
    const overnight = query.get("overnight") === "1";
    if (overnight && (daily || !stream && !paged)) {
      return Response.json({ error: "invalid_history_range" }, { status: 400, headers: safeHeaders });
    }
    const adjustment = query.get("adjustment");
    if (adjustment !== null && (adjustment !== "raw" || !paged || archiveRequested || internalHistory || query.get("scannerIndicators") === "1")) {
      return Response.json({ error: "invalid_history_adjustment" }, { status: 400, headers: safeHeaders });
    }
    const rawHistory = adjustment === "raw";
    const from = paged ? query.get("catchUpFrom") : null;
    const dailyStartup = query.get("dailyStartup");
    if (dailyStartup !== null && (dailyStartup !== "1" || !daily || !paged || rawHistory || archiveRequested ||
      internalHistory || query.has("before") || query.has("recent") || from !== null || query.has("scannerIndicators"))) {
      return Response.json({ error: "invalid_history_range" }, { status: 400, headers: safeHeaders });
    }
    let window: ReturnType<typeof chartHistoryWindow> | undefined;
    let miniWindow: ReturnType<typeof miniChartWindow> | undefined;
    if (mini && !stream) { try { miniWindow = miniChartWindow(query); }
      catch { return Response.json({ error: "invalid_history_range" }, { status: 400, headers: safeHeaders }); } }
    if (paged) { try {
      if (from !== null && (daily || query.has("before") || query.has("recent"))) throw Error("invalid_history_range");
      window = miniWindow ?? (from === null ? chartHistoryWindow(query.get("before"), daily, Date.now(), query.get("recent") === "1") : chartCatchUpWindow(from));
    } catch { return Response.json({error:"invalid_history_range"},{status:400,headers:safeHeaders}); } }
    const feature = mini || internalHistory && query.get("scannerIndicators")==="1"?"scanners":"charts";
    const selection = marketDataSelection(feature);
    const selected = () => { const next=marketDataSelection(feature); return next.provider===selection.provider && next.revision===selection.revision; };
    if (mini && !query.has("generation") || !matchesBrowserDataSession(query, feature, selection)) {
      return Response.json({error:"provider_changed"},{status:409,headers:safeHeaders});
    }
    if (archive && selection.provider !== "alpaca") return Response.json({ state: "miss" }, { headers: safeHeaders });
    if(batchTargets && selection.provider!=="alpaca")return Response.json({error:"chart_unavailable"},{status:409,headers:safeHeaders});
    if(selection.provider==="moomoo"){
      const {moomooChartResponse}=await import("@/src/modules/market-data/server/moomoo-chart-response");
      const result = await moomooChartResponse(request,stream,symbol,daily,feature,miniWindow);
      if (!selected()) { await result.body?.cancel(); return Response.json({ error: "provider_changed" }, { status: 409, headers: safeHeaders }); }
      if (!result.ok) {
        await result.body?.cancel();
        return Response.json({error:result.status===429?"busy":result.status===409?"provider_changed":result.status===404&&overnight?"overnight_unavailable":"chart_unavailable"},
          {status:result.status===429?429:result.status===409?409:result.status===404&&overnight?404:503,headers:safeHeaders});
      }
      if (stream || internalHistory) return result;
      const payload = browserChartHistory(await result.json());
      return Response.json(miniWindow
        ? miniChartHistory(payload.bars as Candle[], miniWindow, String(payload.basisDate), payload.complete !== false,
          payload.corrections as import("./durable-trade-corrections").AppliedTradeCorrections | undefined)
        : payload, { headers: safeHeaders });
    }
    const configured = process.env.TRADERLINK_ALPACA_GATEWAY_URL;
    let token = process.env.TRADERLINK_ALPACA_GATEWAY_TOKEN;
    if (process.env.NODE_ENV !== "production" && process.env.TRADERLINK_ALPACA_GATEWAY_TOKEN_FILE) {
      token = JSON.parse(await readFile(process.env.TRADERLINK_ALPACA_GATEWAY_TOKEN_FILE, "utf8")).token;
    }
    if (!configured || !token) return Response.json({ error: "not_configured" }, { status: 503, headers: safeHeaders });
    const base = new URL(configured);
    if (base.username || base.password || base.search || base.hash || (base.protocol !== "https:" && !(local && base.protocol === "http:" && base.hostname === "127.0.0.1"))) throw Error("invalid_gateway");
    if (archive) {
      const archiveUrl = new URL("candle-history", base.href.endsWith("/") ? base.href : base.href + "/");
      archiveUrl.search = new URLSearchParams({
        symbol, frame: archive.frame, session: archive.session, start: String(archive.start), end: String(archive.end),
      }).toString();
      try {
        const response = await fetch(archiveUrl, {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store", redirect: "error",
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(4_000)]),
        });
        if (!selected()) {
          await response.body?.cancel();
          return Response.json({ error: "provider_changed" }, { status: 409, headers: safeHeaders });
        }
        const page = response.ok ? readChartArchivePage(await response.json(), archive) : null;
        if (!response.ok) await response.body?.cancel();
        if (!selected()) return Response.json({ error: "provider_changed" }, { status: 409, headers: safeHeaders });
        return Response.json(page ?? { state: "miss" }, { headers: safeHeaders });
      } catch {
        return !selected()
          ? Response.json({ error: "provider_changed" }, { status: 409, headers: safeHeaders })
          : Response.json({ state: "miss" }, { headers: safeHeaders });
      }
    }
    const wire=gatewayWireEnabled();
    if (stream) {
      const targets=batchTargets ?? [{symbol,daily}];
      const inputs=targets.map(target=>{
        const url=wire?gatewayWireUrl(configured,"stream"):new URL("stream",configured.endsWith("/")?configured:`${configured}/`);
        url.searchParams.set("symbol",target.symbol);
        if(target.daily)url.searchParams.set("daily","1");
        if(overnight)url.searchParams.set("overnight","1");
        if(wire)url.search=gatewayWireQuery(url.searchParams).toString();
        return {...target,url,wire,token,overnight};
      });
      return await sharedAlpacaChartResponse(inputs,request,selected,Boolean(batchTargets),safeHeaders);
    }
    const endpoint = rawHistory ? "chart-unadjusted-history" : overnight ? "chart-overnight-history" : paged ? "history" : "bars";
    const upstreamUrl = wire?gatewayWireUrl(configured,endpoint):new URL(endpoint, configured.endsWith("/") ? configured : `${configured}/`);
    upstreamUrl.searchParams.set("symbol",symbol);
    if (paged && window) {
      upstreamUrl.searchParams.set("timeframe",daily?"1Day":"1Min");
      upstreamUrl.searchParams.set("start",String(window.start));upstreamUrl.searchParams.set("end",String(window.end));
      if (dailyStartup === "1") upstreamUrl.searchParams.set("dailyStartup", "1");
    } else if (daily) upstreamUrl.searchParams.set("daily", "1");
    if (rawHistory && overnight) upstreamUrl.searchParams.set("overnight", "1");
    if(wire)upstreamUrl.search=gatewayWireQuery(upstreamUrl.searchParams).toString();
    const cancellation = new AbortController();
    const abort = () => cancellation.abort();
    request.signal.addEventListener("abort", abort, { once: true });
    if (request.signal.aborted) abort();
    const timeout = setTimeout(abort, 25_000);
    let upstream: Response;
    try { upstream = await fetch(upstreamUrl, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: cancellation.signal, redirect: "error" }); }
    catch { clearTimeout(timeout); request.signal.removeEventListener("abort", abort); throw Error("gateway_unavailable"); }
    clearTimeout(timeout);
    if (!upstream.ok || !upstream.body) {
      request.signal.removeEventListener("abort", abort); await upstream.body?.cancel();
      if (overnight && upstream.status === 404) return Response.json({ error: "overnight_unavailable" }, { status: 404, headers: safeHeaders });
      return Response.json({ error: upstream.status === 429 ? "busy" : "gateway_unavailable" }, { status: upstream.status === 429 ? 429 : 502, headers: safeHeaders });
    }
    try {
      const raw=await upstream.json();
      const payload=wire?decodeGatewayWire(endpoint,raw) as Record<string,unknown>:raw;
      if(!selected())return Response.json({error:"provider_changed"},{status:409,headers:safeHeaders});
      if (miniWindow) {
        if (payload.symbol !== symbol || payload.feed !== "sip" || payload.adjustment !== "split" ||
          typeof payload.basisDate !== "string" || typeof payload.complete !== "boolean") throw Error("incomplete_history");
        const page = browserChartHistory(payload);
        return Response.json(miniChartHistory(page.bars as Candle[],miniWindow,payload.basisDate,payload.complete),{headers:safeHeaders});
      }
      if(paged&&window){
        if(payload.complete!==true||payload.adjustment!==(rawHistory?"raw":"split")||payload.feed!==(overnight?"boats":"sip")||!Array.isArray(payload.bars))throw Error("incomplete_history");
        const pageStart = payload.chartPageStart;
        let pageWindow = window;
        if (pageStart !== undefined) {
          const bars = payload.bars as Candle[];
          if (dailyStartup !== "1" || typeof pageStart !== "number" || !Number.isSafeInteger(pageStart) ||
            pageStart <= window.start || pageStart >= window.end || pageStart % 1_000 !== 0 ||
            !bars.length || bars.some(bar => bar.time * 1_000 < pageStart || bar.time * 1_000 > window.end)) {
            throw Error("invalid_daily_page_start");
          }
          pageWindow = { ...window, start: pageStart };
        }
        return Response.json(browserChartHistory({...chartHistoryPage(payload.bars as Candle[],pageWindow,daily),...(rawHistory?{adjustment:"raw" as const}:{}),basisDate:payload.basisDate,...(from !== null ? {catchUpFrom:window.start} : {}),...(!daily?{calendar:payload.calendar??{available:false}}:{calendars:payload.calendars??[]})}),{headers:safeHeaders});
      }
      return Response.json(internalHistory ? payload : browserChartHistory(payload), { headers: safeHeaders });
    } finally { request.signal.removeEventListener("abort", abort); }
  } catch { return Response.json({ error: "chart_unavailable" }, { status: 503, headers: safeHeaders }); }
}
