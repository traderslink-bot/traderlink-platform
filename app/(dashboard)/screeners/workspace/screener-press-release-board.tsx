"use client";

import { CapFields, MarketEventsSettingsControl, NewsTypeField, useMarketEventsSettings, validCap } from "../market-events-settings-control";
import { filterMarketEventsHalts, marketEventsNewsParams, marketEventsNewsUrl, type MarketEventsSettings } from "@/src/modules/scanner/live/market-events-settings";
import { ResultChartTimeframe } from "../scanner-result-chart-controls";
import { ScannerChartExpansionButton, ScannerPresetMiniChart, useExpandedScannerCharts } from "../scanner-preset-chart-view";
import { ScannerViewSettings, type ScannerView } from "./scanner-stock-cards";
import { WorkspaceScannerCardHeader, WorkspaceScannerTitle } from "./workspace-scanner-title";
import { ScannerPageChartButton, ScannerPageTicker } from "./scanner-page-ticker";

import type { ScannerChartTarget } from "../scanner-chart-workspace";
import { ScannerChartLaunchControls } from "../scanner-chart-launch-controls";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import { DashboardPanel } from "@/app/dashboard-template";
import { PressReleaseArticleContent, PressReleaseDrawer } from "@/app/(dashboard)/press-releases/press-release-article-drawer";
import type { MarketHaltDashboardReadModel } from "@/src/modules/news/contracts/market-halt-dashboard-contracts";
import type { PressReleaseArticle } from "@/src/modules/news/contracts/press-release-dashboard-contracts";
import type { ScannerActiveHalt } from "@/src/modules/scanner/live/contracts";
import { selectActiveScannerHalts } from "@/src/modules/scanner/live/active-halts";
import { selectMarketEventsHalts } from "@/src/modules/scanner/live/market-events-halts";
import { markPressReleaseRead } from "../../press-releases/press-release-actions";
import { scannerScrollStyles } from "@/src/modules/scanner/live/scroll-styles";

type Headline=Pick<PressReleaseArticle,"id"|"ticker"|"headline"|"isRead"|"marketCap"|"publishedAt">;
type NewsCursor={publishedAt:string;id:string};
type RecentNewsPage={articles:readonly Headline[];next:NewsCursor|null;since:string};
type HeadlineResponse=Readonly<{articles?:readonly Headline[];easternDate?:string;previousTradingDate?:string|null;compactArticleIds?:readonly string[];status?:string}>;
const CHANNELS = [
  { channel: "news_filtered", label: "News Scanner", href: "/press-releases/news-filtered" },
  { channel: "all", label: "All News", href: "/press-releases" },
] as const;
type NewsChannel = typeof CHANNELS[number]["channel"];
const number=new Intl.NumberFormat("en-US",{maximumFractionDigits:1});
const timeFormatter=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"numeric",minute:"2-digit"});
const dateFormatter=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric"});
const easternDateFormatter=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"});

function easternDate(value:string):string{
  const parts=easternDateFormatter.formatToParts(new Date(value));
  const part=(type:Intl.DateTimeFormatPartTypes)=>parts.find(item=>item.type===type)?.value??"";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function selectCompactArticles(articles:readonly Headline[],dates:{today:string;previous:string|null},compactArticleIds:readonly string[]):readonly Headline[]{
  const eligibleIds=new Set(compactArticleIds);
  const eligible=articles.filter(article=>eligibleIds.has(article.id));
  const today=eligible.filter(article=>easternDate(article.publishedAt)===dates.today);
  const previous=dates.previous?eligible.filter(article=>easternDate(article.publishedAt)===dates.previous):[];
  return [...today,...previous].slice(0,10);
}

function floatValue(input:number|undefined):string{
  if(input===undefined)return "n/a";
  if(input>=1_000_000)return `${number.format(input/1_000_000)}M`;
  if(input>=1_000)return `${number.format(input/1_000)}K`;
  return number.format(input);
}
function shortTime(value:string|null):string{
  if(!value)return "—";
  const [hour="",minute=""]=value.split(":");
  return hour&&minute?`${hour}:${minute}`:value;
}
function CompactPrRow({chartView,article,exchange,float,onOpen,onOpenChart}:{chartView?:boolean;article:Headline;exchange:"NASDAQ"|"NYSE"|"AMEX"|undefined;float:number|undefined;onOpen:(article:Headline)=>void;onOpenChart?:(row:ScannerChartTarget)=>void}){
  return <Box sx={{borderTop:1,borderColor:"divider",display:"grid",gridTemplateColumns:"max-content max-content max-content",width:"max-content",minWidth:"100%",
    alignItems:"center",columnGap:0.5,minHeight:42,px:0.5}}>
    <Stack direction="row" sx={{alignItems:"center",gap:0.7}}>
      {onOpenChart?<ScannerChartLaunchControls row={{symbol:article.ticker,exchange}} onOpenChart={onOpenChart}/>:null}
      <ScannerPageChartButton symbol={article.ticker} showOnMobile/>{chartView && <ResultChartTimeframe symbol={article.ticker}/>}
    </Stack>
    <Box sx={{fontSize:"0.78rem",lineHeight:1.2}}>
      <ScannerPageTicker symbol={article.ticker}/>
      <Typography color="text.secondary" noWrap sx={{fontSize:"0.58rem",lineHeight:1.25}}>{timeFormatter.format(new Date(article.publishedAt))}</Typography>
    </Box>
    <ButtonBase aria-label={`Open ${article.ticker} article: ${article.headline}`} onClick={()=>onOpen(article)}
      sx={{display:"flex",flexDirection:"column",alignItems:"stretch",minWidth:0,minHeight:42,py:0.45,textAlign:"left"}}>
      <Typography color="text.secondary" noWrap sx={{fontSize:"0.6rem",fontWeight:700,lineHeight:1.15}}>{article.marketCap?`Market cap ${article.marketCap}`:"Market cap n/a"} · Float {floatValue(float)}</Typography>
      <Typography noWrap sx={{fontSize:"0.68rem",fontWeight:article.isRead?600:800,lineHeight:1.25}}>{article.headline}</Typography>
    </ButtonBase>
  </Box>;
}

export function useMarketEventsData(haltsManaged=true, enabled=true, ownerKey?: string, haltCodeOptions: readonly string[] = []) {
  const settings = useMarketEventsSettings(ownerKey);
  const headlinesUrl = marketEventsNewsUrl(settings.value);
  const [loadedUrl, setLoadedUrl] = useState<string>();
  const [articleUrl, setArticleUrl] = useState<string>();
  const [articles,setArticles]=useState<readonly Headline[]|null>(null);
  const [headlineStatus,setHeadlineStatus]=useState<"loading"|"ready"|"unavailable"|"denied">("loading");
  const [dates,setDates]=useState<{today:string;previous:string|null}|null>(null);
  const [compactArticleIds,setCompactArticleIds]=useState<readonly string[]>([]);
  const [floatByTicker,setFloatByTicker]=useState<Readonly<Record<string,number>>>({});
  const [exchangeByTicker,setExchangeByTicker]=useState<Readonly<Record<string,"NASDAQ"|"NYSE"|"AMEX">>>({});
  const [halts,setHalts]=useState<MarketHaltDashboardReadModel|null>(null);
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    let active=true,articleTimer:ReturnType<typeof setTimeout>|undefined,haltTimer:ReturnType<typeof setTimeout>|undefined;
    const loadArticles=async()=>{
      try{
        const response=await fetch(headlinesUrl,{cache:"no-store",signal:controller.signal});
        if(!active)return;
        if(response.status===401||response.status===403){
          setLoadedUrl(headlinesUrl);
          setArticles(null);
          setDates(null);
          setCompactArticleIds([]);
          setFloatByTicker({});
          setExchangeByTicker({});
          setHeadlineStatus("denied");
          return;
        }
        if(!response.ok)throw Error();
        const result=await response.json() as HeadlineResponse,next=(result.articles??[]);
        if(active){
          setLoadedUrl(headlinesUrl);
          setArticleUrl(headlinesUrl);
          setArticles(next);
          setDates(result.easternDate?{today:result.easternDate,previous:result.previousTradingDate??null}:null);
          setCompactArticleIds(result.compactArticleIds??[]);
          setHeadlineStatus("ready");
        }
      }catch{
        if(active){setLoadedUrl(headlinesUrl);setHeadlineStatus(current=>current==="denied"?"denied":"unavailable");}
      }
      finally{if(active)articleTimer=setTimeout(()=>void loadArticles(),30_000);}
    };
    const loadHalts=async()=>{
      try{const response=await fetch("/api/market-halts/current",{cache:"no-store",credentials:"same-origin",signal:controller.signal});if(!response.ok)throw Error();const result=await response.json() as MarketHaltDashboardReadModel;if(active)setHalts(result);}
      catch{/* Keep the last successful halt state. */}
      finally{if(active)haltTimer=setTimeout(()=>void loadHalts(),60_000);}
    };
    void loadArticles();if(!haltsManaged)void loadHalts();
    return()=>{active=false;clearTimeout(articleTimer);clearTimeout(haltTimer);controller.abort();};
  },[enabled,haltsManaged,headlinesUrl]);
  const compactArticles=useMemo(()=>{
    if(!articles||!dates||articleUrl!==headlinesUrl)return [];
    if(!settings.value.scannerOnly)return articles.slice(0,10);
    return selectCompactArticles(articles,dates,compactArticleIds);
  },[articles,dates,compactArticleIds,articleUrl,headlinesUrl,settings.value.scannerOnly]);
  useEffect(()=>{
    const symbols=[...new Set(compactArticles.map(article=>article.ticker))];
    if(!symbols.length)return;
    const request=new AbortController();
    void fetch(`/api/platform/news/workspace-floats?symbols=${encodeURIComponent(symbols.join(","))}`,{cache:"no-store",signal:request.signal})
      .then(response=>response.ok?response.json():null).then((result:{exchanges?:Readonly<Record<string,"NASDAQ"|"NYSE"|"AMEX">>;floats?:Readonly<Record<string,{shares?:unknown}>>}|null)=>{
        if(!result||request.signal.aborted)return;setExchangeByTicker(result.exchanges??{});setFloatByTicker(Object.fromEntries(Object.entries(result.floats??{}).flatMap(([symbol,fact])=>Number.isSafeInteger(fact.shares)&&Number(fact.shares)>0?[[symbol,Number(fact.shares)] as const]:[])));
      }).catch(()=>{});
    return()=>request.abort();
  },[compactArticles]);

  return {articles:articleUrl===headlinesUrl?articles:null,headlineStatus:loadedUrl===headlinesUrl?headlineStatus:"loading" as const,settings,haltCodeOptions,setArticles,dates,setDates,floatByTicker,exchangeByTicker,halts,compactArticles};
}

export function ScreenerPressReleaseBoard({onOpenChart,managedActiveHalts,haltWindow,haltSourceUnavailable,data,ownerKey,compact=false,view: controlledView,onViewChange}:{onOpenChart?:(row:ScannerChartTarget)=>void;managedActiveHalts?:readonly ScannerActiveHalt[];haltWindow?:Readonly<{date:string;closed:boolean;checkedAt:number}>;haltSourceUnavailable?:boolean;data:ReturnType<typeof useMarketEventsData>;ownerKey?:string;compact?:boolean;view?:ScannerView;onViewChange?:(view:ScannerView)=>void}){
  const [localView,setLocalView]=useState<ScannerView>("table");
  const view = (controlledView ?? localView) === "chart" ? "chart" : "table";
  const {expanded, toggle}=useExpandedScannerCharts();
  const chartToggle=(key:string,symbol:string)=>view==="chart"?null:<ScannerChartExpansionButton symbol={symbol} open={expanded.has(key)} onToggle={()=>toggle(key)}/>;
  const chartPanel=(key:string,symbol:string)=>view==="chart"||expanded.has(key)
    ? <Box sx={{position:"sticky",left:0,width:"100cqw",minWidth:0,boxSizing:"border-box",px:0.5,pb:0.5}}>
        <ScannerPresetMiniChart symbol={symbol} emphasized={view==="chart"} headerTimeframe={view==="chart"}/>
      </Box> : null;
  const settings = data.settings;
  const initialNewsChannel = settings.value.scannerOnly ? "news_filtered" : "all";
  const drawerSettings = useMarketEventsSettings(ownerKey, "recent-news");
  const newsFilters = drawerSettings.customized ? drawerSettings.value : settings.value;
  const [filterDraft,setFilterDraft] = useState<MarketEventsSettings | null>(null);
  const [drawerOpen,setDrawerOpen]=useState(false);
  const [channel,setChannel]=useState<NewsChannel>("news_filtered");
  const [channelLoading,setChannelLoading]=useState(false);
  const [selected,setSelected]=useState<PressReleaseArticle|null>(null);
  const [opening,setOpening]=useState(false);
  const listRef=useRef<HTMLDivElement|null>(null);
  const nextPageRef=useRef<HTMLDivElement|null>(null);
  const scrollByChannel=useRef<Partial<Record<NewsChannel,number>>>({});
  const requestRef=useRef<AbortController|null>(null);


  const {articles,headlineStatus,setArticles,floatByTicker,exchangeByTicker,halts,compactArticles}=data;
  const headlinesDenied=headlineStatus==="denied";
  const [page,setPage]=useState<RecentNewsPage|null>(null);
  const [newsError,setNewsError]=useState(false);
  const newsRequest=useRef<{controller:AbortController;mode:"initial"|"more"|"refresh"}|null>(null);
  useEffect(()=>()=>{requestRef.current?.abort();newsRequest.current?.controller.abort();},[]);
  const fetchNews=async(next:NewsChannel,mode:"initial"|"more"|"refresh",cursor?:NewsCursor,filters=newsFilters)=>{
    const active=newsRequest.current;
    if(mode!=="initial"&&active&&!(mode==="more"&&active.mode==="refresh"))return;
    newsRequest.current?.controller.abort();
    const request=new AbortController();
    newsRequest.current={controller:request,mode};
    if(mode!=="refresh"){setChannelLoading(true);setNewsError(false);}
    try{
      const params=next==="all" ? marketEventsNewsParams({...filters,scannerOnly:false},"recent")
        : new URLSearchParams({view:"recent",channel:next});
      if(cursor){params.set("before",cursor.publishedAt);params.set("beforeId",cursor.id);}
      const response=await fetch(`/api/platform/news/workspace-scanner?${params}`,{cache:"no-store",signal:request.signal});
      if(!response.ok)throw Error();
      const result=await response.json() as RecentNewsPage;
      if(request.signal.aborted)return;
      setPage(current=>{
        if(mode==="initial"||!current)return result;
        const rows=mode==="refresh"?[...result.articles,...current.articles]:[...current.articles,...result.articles];
        const seen=new Set<string>();
        const since=Date.parse(result.since);
        return {...result,next:mode==="refresh"?current.next??(current.articles.length===0?result.next:null):result.next,
          articles:rows.filter(row=>{
            if(Date.parse(row.publishedAt)<since||seen.has(row.id))return false;
            seen.add(row.id);return true;
          }).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.id.localeCompare(b.id))};
      });
    }catch{if(!request.signal.aborted&&mode!=="refresh")setNewsError(true);}
    finally{if(newsRequest.current?.controller===request){newsRequest.current=null;setChannelLoading(false);}}
  };
  const loadChannel=(next:NewsChannel,filters?:MarketEventsSettings)=>{
    setChannel(next);setSelected(null);setPage(null);
    if(listRef.current)listRef.current.scrollTop=0;
    void fetchNews(next,"initial",undefined,filters);
  };
  const closeDrawer=()=>{
    setDrawerOpen(false);setSelected(null);setFilterDraft(null);
    requestRef.current?.abort();newsRequest.current?.controller.abort();newsRequest.current=null;
  };
  const clearDeniedNews=useEffectEvent(()=>{
    closeDrawer();
    setPage(null);
    setNewsError(false);
    setChannelLoading(false);
    setOpening(false);
  });
  useEffect(()=>{if(headlinesDenied)clearDeniedNews();},[headlinesDenied]);
  const filtersOpen=filterDraft!==null;
  const refreshNews=useEffectEvent(()=>{if(page&&!newsError)void fetchNews(channel,"refresh");});
  useEffect(()=>{
    if(!drawerOpen||selected||filtersOpen)return;
    const timer=setInterval(refreshNews,30_000);
    return()=>clearInterval(timer);
  },[drawerOpen,selected,filtersOpen]);
  const nextPage=page?.next;
  const loadNextPage=useEffectEvent(()=>{
    if(nextPage&&!newsError&&!channelLoading)void fetchNews(channel,"more",nextPage);
  });
  useEffect(()=>{
    const root=listRef.current,target=nextPageRef.current;
    if(!drawerOpen||selected||filtersOpen||!nextPage||newsError||channelLoading||!root||!target||
      typeof IntersectionObserver==="undefined")return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting))loadNextPage();
    },{root,rootMargin:"0px 0px 120px 0px"});
    observer.observe(target);
    return()=>observer.disconnect();
  },[drawerOpen,selected,filtersOpen,nextPage,newsError,channelLoading,channel]);
  const openArticle=async(headline:Headline)=>{
    scrollByChannel.current[channel]=listRef.current?.scrollTop??0;
    requestRef.current?.abort();const request=new AbortController();requestRef.current=request;setOpening(true);
    try{const response=await fetch(`/api/platform/news/workspace-scanner?articleId=${encodeURIComponent(headline.id)}`,{cache:"no-store",signal:request.signal});if(!response.ok)throw Error();const result=await response.json() as {article?:PressReleaseArticle};if(!result.article||request.signal.aborted)return;setSelected(result.article);
      if(!result.article.isRead){setArticles(current=>current?.map(item=>item.id===headline.id?{...item,isRead:true}:item)??current);setPage(current=>current&&({...current,articles:current.articles.map(item=>item.id===headline.id?{...item,isRead:true}:item)}));void markPressReleaseRead(headline.id);}}
    catch{/* Keep list available for retry. */}finally{if(requestRef.current===request)setOpening(false);}
  };
  const back=()=>{setSelected(null);requestAnimationFrame(()=>{if(listRef.current)listRef.current.scrollTop=scrollByChannel.current[channel]??0;});};
  const [haltClock,setHaltClock]=useState(()=>Date.now());
  const now=Math.max(haltClock,haltWindow?.checkedAt??0);
  const haltCandidates=managedActiveHalts??(halts?.rows.length?selectActiveScannerHalts(halts.rows,new Date(now)):[]);
  const {rows:active,nextExpiryAt}=selectMarketEventsHalts(filterMarketEventsHalts(haltCandidates,settings.value,data.haltCodeOptions),haltWindow?.date??halts?.tradingDate,now,haltWindow?.closed);
  useEffect(()=>{
    if(nextExpiryAt===null)return;
    const update=()=>setHaltClock(Date.now());
    const timer=setTimeout(update,Math.max(0,nextExpiryAt-Date.now()));
    document.addEventListener("visibilitychange",update);
    return()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",update);};
  },[nextExpiryAt]);
  const visibleChannel=page?.articles??[];
  const selectedDefinition=CHANNELS.find(item=>item.channel===channel)??CHANNELS[0];
  const showCharts=view==="chart"||expanded.size>0;
  const haltHeight=showCharts
    ? {xs:250,md:compactArticles.length?"min(250px, 48%)":250} : 90;

  return <><Box data-market-events-fill-card sx={{height:compact?"100%":{xs:"auto",md:"100%"},minHeight:0,overflow:{md:"hidden"},'& > [data-traderlink-platform-dashboard-card="panel"]':{height:compact?"100%":{xs:"auto",md:"100%"}},'& > [data-traderlink-platform-dashboard-card="panel"] > .MuiCardContent-root':{display:"flex",flexDirection:"column",height:compact?"100%":{xs:"auto",md:"100%"},minHeight:0,boxSizing:"border-box",
      ...(!compact&&{p:1.25,"&:last-child":{pb:1.25}}),
      "& > .MuiBox-root:last-child":{display:"flex",flexDirection:"column",flex:"1 1 auto",minHeight:0,overflow:{md:"hidden"}}}}}><DashboardPanel hideHeader>
    <WorkspaceScannerCardHeader>
      <Stack direction="row" sx={{alignItems:"center",gap:0.4}}><WorkspaceScannerTitle><Typography component="h2" variant="h2">Market Events</Typography></WorkspaceScannerTitle>
        <Tooltip title="Halt alerts clear at the trade resume time, after one hour, or at post-market close, whichever comes first."><IconButton aria-label="Explain Market Events" size="small" sx={{p:0.2}}><InfoOutlinedIcon sx={{fontSize:15}}/></IconButton></Tooltip>
        <MarketEventsSettingsControl settings={settings} haltCodeOptions={data.haltCodeOptions}/>
      </Stack>

      <ScannerViewSettings marketEvents label="Market Events" view={view} onViewChange={onViewChange??setLocalView}/>
    </WorkspaceScannerCardHeader>
    {settings.value.showHalts && haltSourceUnavailable && <Typography role="status" color="text.secondary" sx={{fontSize:"0.65rem",mb:0.5}}>Halt status unavailable</Typography>}
    {active.length?<Box aria-label="Current halts" role="region" tabIndex={0} sx={theme=>({...scannerScrollStyles(theme),mb:1.25,maxHeight:haltHeight,flexShrink:showCharts?1:0,overflow:"auto",containerType:"inline-size"})}>{active.map(halt=><Box key={halt.id}><Stack direction="row" sx={{alignItems:"center",borderTop:1,borderColor:"divider",gap:0.7,width:"max-content",minWidth:"100%",minHeight:30,px:0.5,py:0.35}}>
      {onOpenChart?<ScannerChartLaunchControls row={{symbol:halt.ticker,exchange:halt.chartExchange??undefined}} onOpenChart={onOpenChart}/>:null}
      <ScannerPageChartButton symbol={halt.ticker} showOnMobile/>
      {view==="chart" && <ResultChartTimeframe symbol={halt.ticker}/>}{chartToggle("halt:"+halt.id,halt.ticker)}
      <Box sx={{minWidth:48,fontSize:"0.72rem",lineHeight:1.1}}><ScannerPageTicker symbol={halt.ticker} halted/><Typography color="text.secondary" sx={{fontSize:"0.56rem"}}>{shortTime(halt.haltTimeEt)} ET</Typography></Box>
      <Typography component="div" noWrap sx={{fontSize:"0.65rem",fontWeight:700,lineHeight:1.1}}>
        <Box><Box component="span" sx={{color:"error.main",fontWeight:900}}>HALT</Box> · {halt.reasonCode}</Box>
        <Box>Quote {halt.quoteTimeScheduled ? "sched. " : ""}{halt.quoteTimeEt?`${shortTime(halt.quoteTimeEt)} ET`:"Pending"} · <Box component="span" sx={{color:halt.tradeTimeEt?"error.main":"text.secondary"}}>Trade {halt.tradeTimeScheduled ? "sched. " : ""}{halt.tradeTimeEt?`${shortTime(halt.tradeTimeEt)} ET`:"Pending"}</Box></Box>
      </Typography>
    </Stack>{chartPanel("halt:"+halt.id,halt.ticker)}</Box>)}</Box>:null}
    {articles===null?(headlineStatus==="loading"
      ?<Box sx={{display:"grid",minHeight:100,placeItems:"center"}}><CircularProgress aria-label="Loading market events" size={22}/></Box>
      :<Typography role="status" color="text.secondary" sx={{p:1}} variant="body2">Press releases unavailable.</Typography>)
      :<Box data-market-events-news-list aria-label={settings.value.scannerOnly?"Latest News Scanner releases":"Latest news"} role="region" tabIndex={0} sx={theme=>({...scannerScrollStyles(theme),flex:{xs:"0 0 auto",md:"1 1 0"},maxHeight:{xs:showCharts?300:126,md:"none"},minHeight:0,containerType:"inline-size",overflowX:"auto",overflowY:"auto"})}>{!compactArticles.length&&<Typography color="text.secondary" sx={{p:1}} variant="body2">No recent press releases.</Typography>}{compactArticles.map(article=><Box key={article.id}><Stack direction="row" sx={{alignItems:"center"}}>{chartToggle("news:"+article.id,article.ticker)}<CompactPrRow chartView={view==="chart"} article={article} exchange={exchangeByTicker[article.ticker]} float={floatByTicker[article.ticker]} onOpen={item=>{setDrawerOpen(true);loadChannel(initialNewsChannel);void openArticle(item);}} onOpenChart={onOpenChart}/></Stack>{chartPanel("news:"+article.id,article.ticker)}</Box>)}
        <Box sx={{borderTop:1,borderColor:"divider",px:0.75,py:0.55}}><Link component="button" onClick={()=>{setDrawerOpen(true);void loadChannel(initialNewsChannel);}} sx={{fontSize:"0.7rem"}} type="button" underline="hover">More news</Link></Box></Box>}
    {opening&&!headlinesDenied?<Typography color="text.secondary" role="status" variant="caption">Opening article…</Typography>:null}
  </DashboardPanel></Box>
  <PressReleaseDrawer open={drawerOpen&&!headlinesDenied} onClose={closeDrawer} label={selected?"Press release article":"Recent News"}>
    {headlinesDenied?null:selected?<PressReleaseArticleContent article={selected} onBack={back} onClose={closeDrawer}/>:<Stack sx={{height:"100dvh",minHeight:0}}>
      <Stack sx={{borderBottom:1,borderColor:"divider",px:{xs:1,sm:2},py:1}}>
        <Stack direction="row" sx={{alignItems:"center",justifyContent:"space-between"}}>
          <Stack direction="row" sx={{alignItems:"center",gap:1}}>
            <Typography component="h2" sx={{fontWeight:850}} variant="h6">Recent News</Typography>
            <Tooltip title="Recent News settings"><IconButton aria-label="Recent News settings" aria-expanded={filtersOpen}
              size="small" onClick={()=>setFilterDraft(filtersOpen?null:newsFilters)}><SettingsOutlinedIcon fontSize="small"/></IconButton></Tooltip>
          </Stack>
          <IconButton aria-label="Close Recent News" onClick={closeDrawer}><CloseRoundedIcon/></IconButton>
        </Stack>
        {(channel==="all"||filtersOpen)&&<Typography color="text.secondary" variant="caption">
          {drawerSettings.customized?"Using Recent News filters":"Using Market Events filters"}
        </Typography>}
      </Stack>
      {filterDraft&&<Stack aria-label="All News filters" spacing={1.25} sx={{p:2,borderBottom:1,borderColor:"divider",maxHeight:"50dvh",overflowY:"auto"}}>
        <CapFields cap={filterDraft.newsCap} onChange={newsCap=>setFilterDraft({...filterDraft,newsCap})}/>
        <NewsTypeField value={filterDraft.newsType} onChange={newsType=>setFilterDraft({...filterDraft,newsType})}/>
        <Stack direction="row" sx={{gap:1,flexWrap:"wrap"}}>
          <Button size="small" variant="contained" disabled={!validCap(filterDraft.newsCap)} onClick={()=>{
            drawerSettings.change(filterDraft);setFilterDraft(null);loadChannel("all",filterDraft);
          }}>Apply</Button>
          {drawerSettings.customized&&<Button size="small" variant="outlined" onClick={()=>{
            drawerSettings.reset();setFilterDraft(null);loadChannel("all",settings.value);
          }}>Use Market Events filters</Button>}
        </Stack>
      </Stack>}
      <Tabs aria-label="Recent News lists" onChange={(_,next:NewsChannel)=>loadChannel(next)} value={channel} variant="scrollable" scrollButtons="auto" sx={{borderBottom:1,borderColor:"divider",px:1}}>
        {CHANNELS.map(item=><Tab key={item.channel} label={item.label} value={item.channel}/>)}
      </Tabs>
      <Stack direction="row" sx={{alignItems:"center",justifyContent:"space-between",px:2,py:1}}>
        <Typography color="text.secondary" variant="caption">Last 48 hours · market days</Typography><Link href={selectedDefinition.href} underline="hover">Open full news page</Link>
      </Stack>
      {channelLoading&&!page?<Box sx={{display:"grid",flex:1,placeItems:"center"}}><CircularProgress size={24}/></Box>:<Box ref={listRef} aria-label={`${selectedDefinition.label} articles`} role="region" sx={theme=>({...scannerScrollStyles(theme),flex:1,minHeight:0,overflow:"auto"})}>
        {!visibleChannel.length&&!newsError?<Typography color="text.secondary" sx={{p:3,textAlign:"center"}}>No releases in the last 48 hours.</Typography>:visibleChannel.map(article=><ButtonBase key={article.id} onClick={()=>void openArticle(article)}
          sx={{alignItems:{xs:"flex-start",sm:"center"},borderBottom:1,borderColor:"divider",display:"grid",gap:1,gridTemplateColumns:{xs:"5rem minmax(0,1fr)",sm:"7.5rem 4.5rem 7rem minmax(0,1fr)"},minHeight:54,px:2,py:1,textAlign:"left",width:"100%"}}>
          <Typography color="text.secondary" sx={{fontSize:"0.68rem"}}>{dateFormatter.format(new Date(article.publishedAt))} · {timeFormatter.format(new Date(article.publishedAt))} ET</Typography>
          <Typography sx={{color:"warning.main",fontSize:"0.78rem",fontWeight:900}}>{article.ticker}</Typography>
          <Typography color="text.secondary" sx={{display:{xs:"none",sm:"block"},fontSize:"0.68rem"}}>{article.marketCap ? `Market cap ${article.marketCap}` : "Market cap n/a"}</Typography>
          <Typography sx={{fontSize:"0.76rem",fontWeight:article.isRead?600:800,overflowWrap:"anywhere"}}>{article.headline}</Typography>
        </ButtonBase>)}
        {newsError?<Box sx={{p:1.5,textAlign:"center"}}>
          <Typography role="status" variant="body2">Recent news could not load.</Typography>
          <Button size="small" disabled={channelLoading} onClick={()=>void fetchNews(channel,nextPage?"more":"initial",nextPage??undefined)}>Retry</Button>
        </Box>:nextPage?<Box ref={nextPageRef} sx={{minHeight:1,textAlign:"center"}}>
          {channelLoading&&<Typography role="status" sx={{p:1}} variant="caption">Loading more news…</Typography>}
        </Box>:page&&<Box sx={{p:1.5,textAlign:"center"}}>
          <Link href={selectedDefinition.href} underline="hover">Open full news page</Link>
        </Box>}
      </Box>}
    </Stack>}
  </PressReleaseDrawer></>;
}
