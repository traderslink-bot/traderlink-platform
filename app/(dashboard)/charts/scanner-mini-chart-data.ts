"use client";

import { aggregateCandles, candleBucket, easternDayStart, type Candle } from "@/src/modules/scanner/alpaca/candles";
import { parseChartCorrection } from "@/src/modules/scanner/alpaca/chart-correction";
import { MINI_CHART_BAR_LIMIT, type MiniChartFrame, type MiniChartHistory } from "@/src/modules/scanner/alpaca/mini-chart-history";
import { easternClock } from "@/src/modules/scanner/live/sessions";
import { observeSharedChartStream, sharedChartStream, type ChartStreamHandle } from "./shared-chart-data";

const MAX_PENDING_HISTORY = 4;
const MAX_CACHED_CHARTS = 96;
const CACHE_TTL = 15 * 60_000;
const FRESH_FOR = 4_000;
const CATCH_UP_LIMIT = 29 * 60_000;
const BROKER_HISTORY_REFRESH = 60_000;

export type MiniChartSource = {
  symbol: string; frame: MiniChartFrame; generation: string; scope: string;
  barsEndpoint: string; streamEndpoint: string; broker: boolean;
};
type Status = "loading" | "history" | "live" | "stale" | "unavailable";
export type MiniChartSnapshot = { bars: Candle[]; at: number; status: Status };
type Job = { active: boolean; abort: AbortController; start: () => Promise<void> };
type Listener = (snapshot: MiniChartSnapshot) => void;

const waitlist: Job[] = [];
let running = 0;
function drainHistoryQueue() {
  while (running < MAX_PENDING_HISTORY && waitlist.length) {
    const visible = waitlist.findIndex(job => job.active);
    if (visible < 0 && running) return;
    const [job] = waitlist.splice(visible < 0 ? 0 : visible, 1);
    if (job.abort.signal.aborted) continue;
    running++;
    void job.start().finally(() => { running--; drainHistoryQueue(); });
  }
}

function decodeMessage(event: Event) {
  try { return JSON.parse((event as MessageEvent).data) as Record<string, unknown>; }
  catch { return {}; }
}

function validBar(value: unknown): value is Candle {
  const bar = value as Candle | undefined;
  return Boolean(bar && Number.isSafeInteger(bar.time) && bar.time > 0 &&
    [bar.open, bar.high, bar.low, bar.close, bar.volume].every(Number.isFinite) &&
    bar.low > 0 && bar.volume >= 0 && bar.low <= Math.min(bar.open,bar.close) && bar.high >= Math.max(bar.open,bar.close));
}

function validPage(page: MiniChartHistory, day: string) {
  return page?.basisDate === day && Number.isSafeInteger(page.tailStart) && Number.isSafeInteger(page.start) &&
    Number.isSafeInteger(page.through) && page.start <= page.through && typeof page.complete === "boolean" &&
    (page.refreshUntilMinute === undefined || [0,1_021,1_201].includes(page.refreshUntilMinute)) &&
    Array.isArray(page.bars) && page.bars.length <= MINI_CHART_BAR_LIMIT && page.bars.every(validBar) &&
    Array.isArray(page.tail) && page.tail.length <= 480 && page.tail.every(bar => validBar(bar) && bar.time >= page.tailStart);
}

class MiniChartEntry {
  private readonly listeners = new Set<Listener>();
  private warm = 0;
  private stream?: ChartStreamHandle;
  private stopObserving?: () => void;
  private job?: Job;
  private poll?: ReturnType<typeof setInterval>;
  private wasConnected = false;
  private disconnected = false;
  private brokerLive = false;
  private awaitingHistory = false;
  private historyDenied = false;
  private lastNotice?: string;
  private correctionSequence = 0;
  private refreshQueued = false;
  private fetchedAt = 0;
  private lastReadStarted = 0;
  private retryAfter = 0;
  private page?: MiniChartHistory;
  private tail = new Map<number,Candle>();
  private readonly staged = new Map<number,{ bar:Candle|null; confirmed:boolean }>();
  private readonly correctedBase = new Set<number>();
  private readonly withheldBuckets = new Set<number>();
  private snapshot: MiniChartSnapshot = { bars: [], at: 0, status: "loading" };
  touched = Date.now();
  constructor(private readonly source: MiniChartSource) {}

  get busy() { return Boolean(this.listeners.size || this.warm || this.job); }
  private get daily() { return this.source.frame === "1D"; }
  private get recentHistory() {
    const now = Date.now();
    return this.page && this.page.basisDate === easternClock(now).date &&
      now - this.fetchedAt < FRESH_FOR && now - this.page.through < 2 * 60_000;
  }
  private get historyStatus(): Status {
    if (!this.page) return this.snapshot.status;
    if (this.awaitingHistory || !this.page.complete) return "stale";
    if (this.source.broker) return this.brokerLive ? "live" : "history";
    return this.disconnected ? "stale" : "live";
  }

  watch(listener: Listener) {
    const first = !this.listeners.size;
    if (first) {
      this.historyDenied = false;
      if (this.page && !this.recentHistory) {
        this.awaitingHistory = true;
        this.snapshot = { ...this.snapshot, status:"stale" };
      }
    }
    this.listeners.add(listener);
    this.touched = Date.now();
    listener(this.snapshot);
    if (first) {
      if (this.job) this.job.active = true;
      this.requestHistory();
      this.connect();
      this.poll = setInterval(() => this.pollVisible(), 15_000);
    }
    return () => {
      if (!this.listeners.delete(listener)) return;
      if (!this.listeners.size) {
        this.disconnect();
        if (this.source.broker && this.page) this.snapshot = { ...this.snapshot, status:this.historyStatus };
        clearInterval(this.poll);
        this.touched = Date.now();
        if (!this.warm) this.cancelHistory();
        else if (this.job) this.job.active = false;
      }
    };
  }

  private disconnect() {
    this.stream?.close();
    this.stream = undefined;
    this.stopObserving?.();
    this.stopObserving = undefined;
    this.brokerLive = false;
  }

  private pollVisible() {
    this.stream?.reconnectIfClosed();
    const retry = this.snapshot.status === "stale" || this.snapshot.status === "unavailable";
    if (!this.source.broker) {
      if (retry || this.disconnected) this.requestHistory();
      return;
    }
    const now = Date.now();
    if (now - this.lastReadStarted < BROKER_HISTORY_REFRESH) return;
    const { date, minute } = easternClock(now);
    const cutoff = date === this.page?.basisDate ? this.page.refreshUntilMinute ?? 0 : 1_201;
    if (retry || !this.brokerLive && minute >= 240 && minute <= cutoff) this.requestHistory();
  }

  prepare() {
    this.warm++;
    this.requestHistory();
    return () => {
      this.warm--;
      if (!this.warm && !this.listeners.size) this.cancelHistory();
    };
  }

  private cancelHistory() {
    const job = this.job;
    if (!job) return;
    job.abort.abort();
    this.job = undefined;
    const index = waitlist.indexOf(job);
    if (index >= 0) waitlist.splice(index, 1);
  }

  private publish(status: Status) {
    const start = this.page?.tailStart ?? Infinity;
    if (!this.page) { this.notify({ ...this.snapshot, status }); return; }
    const historical = this.page.bars.filter(bar => bar.time < start);
    const current = aggregateCandles(this.tail.values(), this.source.frame);
    const bars = [...historical, ...current].filter(bar => !this.withheldBuckets.has(bar.time))
      .slice(-MINI_CHART_BAR_LIMIT);
    this.notify({ bars, at: bars.at(-1)?.time ?? 0, status });
  }

  private notify(snapshot: MiniChartSnapshot) {
    this.snapshot = snapshot;
    for (const listener of this.listeners) listener(snapshot);
  }

  private requestHistory(force = false) {
    if ((!this.listeners.size && !this.warm) || this.job || this.historyDenied || Date.now() < this.retryAfter ||
      !force && this.recentHistory && (this.snapshot.status === "live" || this.snapshot.status === "history")) return;
    const abort = new AbortController();
    const job: Job = { active: this.listeners.size > 0, abort, start: async () => {
      const now = Date.now();
      this.lastReadStarted = now;
      const sequenceAtStart = this.correctionSequence;
      const basis = easternClock(now).date;
      const previous = this.page;
      const from = previous ? previous.through + 1 - 60_000 : 0;
      const delta = !force && (!this.daily || this.source.broker) && previous?.complete && previous.basisDate === basis &&
        now - from <= CATCH_UP_LIMIT && from > 0 && from % 60_000 === 0;
      const query = new URLSearchParams({
        symbol: this.source.symbol, daily: this.daily ? "1" : "0", history: "1",
        miniFrame: this.source.frame, generation: this.source.generation,
        ...(delta ? { catchUpFrom: String(from) } : {}),
      });
      try {
        const response = await fetch(this.source.barsEndpoint + "?" + query, {
          cache: "no-store", credentials: "same-origin", signal: AbortSignal.any([abort.signal, AbortSignal.timeout(25_000)]),
        });
        if (this.job !== job || abort.signal.aborted) return;
        if ([401,403,409].includes(response.status)) {
          this.historyDenied = true;
          this.page = undefined; this.tail.clear(); this.staged.clear(); this.correctedBase.clear(); this.withheldBuckets.clear();
          this.disconnect();
          this.notify({bars:[],at:0,status:"unavailable"});
          return;
        }
        if (response.status === 429) {
          const value = response.headers.get("Retry-After") ?? "";
          const requested = /^\d+$/.test(value) ? Date.now() + Number(value) * 1_000 : Date.parse(value);
          this.retryAfter = Math.max(Date.now() + BROKER_HISTORY_REFRESH, Number.isFinite(requested) ? requested : 0);
        }
        if (!response.ok) throw Error("mini_history_unavailable");
        const page = await response.json() as MiniChartHistory;
        if (this.job !== job || abort.signal.aborted) return;
        if (!validPage(page,basis)) throw Error("invalid_mini_history");
        if (sequenceAtStart === this.correctionSequence) this.admitHistory(page, Boolean(delta));
      } catch {
        if (!abort.signal.aborted && this.job === job) this.publish(this.page ? "stale" : "unavailable");
      } finally {
        if (this.job === job) {
          this.job = undefined;
          if (this.listeners.size && this.refreshQueued) {
            this.refreshQueued = false;
            this.requestHistory(true);
          }
        }
      }
    }};
    this.job = job;
    waitlist.push(job);
    drainHistoryQueue();
  }

  private admitHistory(page: MiniChartHistory, delta: boolean) {
    const boundary = page.start / 1_000;
    const old = this.page;
    const history = delta && old ? old.bars.filter(bar => bar.time < boundary) : [];
    const before = delta ? [...this.tail.values()].filter(bar => bar.time < boundary && bar.time >= page.tailStart) : [];
    this.tail = new Map([...before, ...page.tail].map(bar => [bar.time,bar]));
    if (page.complete) for (const bucket of this.withheldBuckets) {
      if (bucket >= boundary && bucket * 1_000 <= page.through) this.withheldBuckets.delete(bucket);
    }
    for (const time of page.corrections?.times ?? []) {
      this.correctedBase.add(time);
      this.withheldBuckets.delete(this.bucket(time));
    }
    for (const time of page.corrections?.pending ?? []) {
      this.correctedBase.add(time);
      this.withheldBuckets.add(this.bucket(time));
    }
    this.page = { ...page, bars: [...history, ...page.bars] };
    for (const [time,{bar,confirmed}] of this.staged) {
      if (time < page.tailStart || !confirmed && this.correctedBase.has(time)) continue;
      if (bar) this.tail.set(time,bar);
      else this.tail.delete(time);
    }
    this.staged.clear();
    this.trimTail();
    this.fetchedAt = this.touched = Date.now();
    this.awaitingHistory = false;
    this.publish(this.historyStatus);
  }

  private bucket(time: number) {
    return this.daily ? easternDayStart(time) : candleBucket(time, this.source.frame);
  }

  private trimTail() {
    if (!this.page || !this.tail.size) return;
    const last = Math.max(...this.tail.keys());
    const start = this.bucket(this.bucket(last) - 60);
    if (start <= this.page.tailStart) return;
    const finished = aggregateCandles(this.tail.values(), this.source.frame).filter(bar => bar.time < start);
    this.page.bars = [...this.page.bars.filter(bar => bar.time < this.page!.tailStart), ...finished].slice(-MINI_CHART_BAR_LIMIT);
    this.page.tailStart = start;
    for (const time of this.tail.keys()) if (time < start) this.tail.delete(time);
  }

  private connect() {
    const query = new URLSearchParams({
      symbol:this.source.symbol,daily:this.daily?"1":"0",generation:this.source.generation,
      ...(!this.source.broker ? {mini:"1"} : {}),
    });
    const url = this.source.streamEndpoint + "?" + query;
    const events = new EventTarget();
    const stale = () => {
      this.disconnected = true;
      this.brokerLive = false;
      if (this.page) this.publish(this.historyStatus);
    };
    events.addEventListener("status", event => {
      const data = decodeMessage(event);
      if (data.state !== "connected") { stale(); return; }
      const retry = this.wasConnected && this.disconnected;
      this.wasConnected = true; this.disconnected = false;
      this.brokerLive = this.source.broker;
      if (retry) {
        this.awaitingHistory = true;
        this.requestHistory(true);
      }
      if (this.page) this.publish(this.historyStatus);
    });
    events.addEventListener("bar", event => {
      const { bar, daily } = decodeMessage(event);
      if (!validBar(bar) || daily !== this.daily || this.correctedBase.has(bar.time)) return;
      if (this.page && easternClock(Date.now()).date !== this.page.basisDate) { this.requestHistory(true); return; }
      if (this.job || !this.page) {
        this.staged.set(bar.time, {bar,confirmed:false});
        while (this.staged.size > 480) this.staged.delete(this.staged.keys().next().value!);
      }
      if (!this.page || bar.time < this.page.tailStart) return;
      this.tail.set(bar.time,bar);
      this.trimTail();
      this.publish(this.historyStatus);
    });
    events.addEventListener("chart-correction", event => {
      try {
        const row = parseChartCorrection(decodeMessage(event));
        if (row.symbol !== this.source.symbol) return;
        const time = this.daily ? easternDayStart(row.minute) : row.minute;
        this.correctedBase.add(time);
        if (this.daily || !this.page || row.minute < this.page.tailStart ||
          easternClock(row.minute * 1_000).date !== this.page.basisDate) {
          this.withheldBuckets.add(this.bucket(time));
          this.publish(this.page ? "stale" : "loading");
          this.refreshAfterNotice(); return;
        }
        if (row.bar) this.tail.set(time,row.bar);
        else this.tail.delete(time);
        if (this.job) this.staged.set(time,{bar:row.bar,confirmed:true});
        this.publish(this.historyStatus);
      } catch { /* Invalid public stream frames cannot change candles. */ }
    });
    events.addEventListener("history-correction", event => {
      const { symbol, revision, minutes } = decodeMessage(event);
      if (symbol !== this.source.symbol || typeof revision !== "string" || revision === this.lastNotice ||
        !Array.isArray(minutes) || minutes.length > 4_096 ||
        minutes.some(time => !Number.isSafeInteger(time) || time <= 0 || time % 60)) return;
      this.lastNotice = revision;
      for (const minute of minutes as number[]) {
        const time = this.daily ? easternDayStart(minute) : minute;
        this.correctedBase.add(time);
        this.staged.delete(time);
        this.withheldBuckets.add(this.bucket(time));
      }
      this.publish(this.page ? "stale" : "loading");
      this.refreshAfterNotice();
    });
    const receive = (event: MessageEvent | null) => {
      if (event) events.dispatchEvent(new MessageEvent(event.type, { data:event.data }));
      else stale();
    };
    if (this.source.broker) {
      // Only a regular chart with this symbol, native frame, connection and price basis can supply updates.
      this.stopObserving = observeSharedChartStream(url, receive);
    } else {
      const stream = this.stream = sharedChartStream(url, false, this.source.scope);
      for (const type of ["status", "bar", "chart-correction", "history-correction"]) {
        stream.addEventListener(type, event => receive(event as MessageEvent));
      }
      stream.onerror = stale;
    }
  }

  private refreshAfterNotice() {
    this.correctionSequence++;
    if (this.job) this.refreshQueued = true;
    else this.requestHistory(true);
  }
}

const cache = new Map<string, MiniChartEntry>();
export function miniChartEntry(source: MiniChartSource) {
  const key = JSON.stringify([source.scope,source.generation,source.barsEndpoint,source.symbol,source.frame]);
  for (const [name,entry] of cache) if (!entry.busy && Date.now() - entry.touched >= CACHE_TTL) cache.delete(name);
  let entry = cache.get(key);
  if (entry) cache.delete(key);
  else entry = new MiniChartEntry(source);
  cache.set(key,entry);
  for (const [name,old] of cache) {
    if (cache.size <= MAX_CACHED_CHARTS) break;
    if (name !== key && !old.busy) cache.delete(name);
  }
  return entry;
}
