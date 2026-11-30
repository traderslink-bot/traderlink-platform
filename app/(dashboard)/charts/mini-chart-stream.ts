"use client";

import { MAX_MINI_CHART_STREAMS } from "@/src/modules/scanner/alpaca/mini-chart-stream-contract";

type Receive = (event: MessageEvent | null) => void;
type Batch = { source: EventSource; keys: readonly string[] };
const events = ["status", "bar", "chart-correction", "history-correction"];

class MiniChartStreams {
  private readonly listeners = new Map<string, Set<Receive>>();
  private readonly batches = new Map<string, Batch>();
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly endpoint: string, private readonly generation: string, private readonly release: () => void) {}

  watch(key: string, listener: Receive) {
    const listeners = this.listeners.get(key) ?? new Set<Receive>();
    listeners.add(listener);
    this.listeners.set(key, listeners);
    this.schedule();
    return {
      reconnectIfClosed: () => this.schedule(),
      close: () => {
        listeners.delete(listener);
        if (!listeners.size && this.listeners.get(key) === listeners) this.listeners.delete(key);
        this.schedule();
      },
    };
  }

  private schedule() {
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      this.sync();
    }, 85);
  }

  private sync() {
    const keys = [...this.listeners.keys()].sort();
    const groups = new Map<string, string[]>();
    for (let start = 0; start < keys.length; start += MAX_MINI_CHART_STREAMS) {
      const group = keys.slice(start, start + MAX_MINI_CHART_STREAMS);
      groups.set(group.join(","), group);
    }
    for (const [key, batch] of this.batches) {
      if (groups.has(key) && batch.source.readyState !== EventSource.CLOSED) continue;
      batch.source.close();
      this.batches.delete(key);
      this.disconnected(batch);
    }
    if (!keys.length) {
      this.release();
      return;
    }
    for (const [group, groupKeys] of groups) {
      if (!this.batches.has(group)) this.connect(group, groupKeys);
    }
  }

  private disconnected(batch: Batch) {
    for (const key of batch.keys) for (const listener of this.listeners.get(key) ?? []) listener(null);
  }

  private connect(group: string, keys: string[]) {
    const query = new URLSearchParams({ symbols: group, generation: this.generation, mini: "1" });
    const source = new EventSource(this.endpoint + "?" + query);
    const batch = { source, keys };
    this.batches.set(group, batch);
    for (const type of events) source.addEventListener(type, event => {
      if (this.batches.get(group) !== batch) return;
      let data: { symbol?: string; daily?: boolean };
      try { data = JSON.parse((event as MessageEvent).data); } catch { this.disconnected(batch); return; }
      if (typeof data?.symbol !== "string" || typeof data.daily !== "boolean") {
        this.disconnected(batch);
        return;
      }
      const key = `${data.symbol}:${data.daily ? 1 : 0}`;
      if (keys.includes(key)) for (const listener of this.listeners.get(key) ?? []) listener(event as MessageEvent);
    });
    source.onerror = () => { if (this.batches.get(group) === batch) this.disconnected(batch); };
  }
}

const pools = new Map<string, MiniChartStreams>();
export function watchMiniChartStream(endpoint: string, generation: string, scope: string, symbol: string, daily: boolean, receive: Receive) {
  const poolKey = JSON.stringify([endpoint, generation, scope]);
  let pool = pools.get(poolKey);
  if (!pool) {
    pool = new MiniChartStreams(endpoint, generation, () => pools.delete(poolKey));
    pools.set(poolKey, pool);
  }
  return pool.watch(`${symbol}:${daily ? 1 : 0}`, receive);
}
