import "server-only";
import { createHash } from "node:crypto";
import { GatewayWireFrames } from "../../market-data/transport/gateway-wire";
import { browserChartEvent, BrowserChartFrames } from "../../market-data/server/browser-chart-events";

import { MAX_SHARED_ALPACA_CHARTS } from "./mini-chart-stream-contract";
const browserQueueBytes = 256_000;

type ChartEvent = ReturnType<typeof browserChartEvent>;
type Delivery = { ordinary: Uint8Array; batch?: Uint8Array };
type Subscription = { send: (event: Delivery) => void; end: () => void };
type Input = { url: URL; token: string; wire: boolean; symbol: string; daily: boolean; overnight: boolean };
const encoder = new TextEncoder();
const sse = (event: ChartEvent) => encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
const heartbeat = encoder.encode(": heartbeat\n\n");
const retry = encoder.encode("retry: 3000\n\n");
const pool = new Map<string, Upstream>();

class Upstream {
  private readonly abort = new AbortController();
  private readonly subscribers = new Set<Subscription>();
  private readonly replay = new Map<string, Delivery>();
  private reader?: ReadableStreamDefaultReader<Uint8Array>;
  private started = false;
  private closed = false;
  readonly ready: Promise<number>;

  constructor(private readonly key: string, private readonly input: Input) {
    this.ready = Promise.resolve().then(() => this.closed ? 503 : this.open());
  }

  private async open() {
    const timeout = setTimeout(() => this.abort.abort(), 15_000);
    try {
      const response = await fetch(this.input.url, {
        headers: { Authorization: `Bearer ${this.input.token}` }, cache: "no-store",
        signal: this.abort.signal, redirect: "error",
      });
      if (!response.ok || !response.body || this.closed) {
        await response.body?.cancel();
        return response.status === 429 || (this.input.overnight && response.status === 404) ? response.status : 502;
      }
      this.reader = response.body.getReader();
      return 200;
    } catch {
      return 503;
    } finally {
      clearTimeout(timeout);
      if (!this.reader) this.finish();
    }
  }

  reserve(subscriber: Subscription) {
    this.subscribers.add(subscriber);
    return () => {
      this.subscribers.delete(subscriber);
      if (!this.subscribers.size) this.finish();
    };
  }

  activate(subscriber: Subscription) {
    for (const event of this.replay.values()) subscriber.send(event);
    if (!this.started && !this.closed) {
      this.started = true;
      void this.read();
    }
  }

  private publish(event: ChartEvent) {
    const { symbol, daily } = this.input;
    const delivery = {
      ordinary: sse(event),
      batch: event.type === "trading-status" || event.type === "price" ? undefined :
        sse({ type: event.type, data: { ...event.data, symbol, daily } }),
    };
    const bar = event.data.bar as { time?: number } | undefined;
    const series = event.type === "bar" || event.type === "overnight-bar";
    const minute = event.data.minute;
    const key = series && typeof bar?.time === "number" ? `${event.type}:${bar.time}`
      : event.type === "chart-correction" && typeof minute === "number" ? `correction:${minute}` : event.type;
    if (event.type === "chart-correction") this.replay.delete(`bar:${minute}`);
    this.replay.delete(key);
    this.replay.set(key, delivery);
    if (series) this.limitReplay(event.type + ":", 3);
    if (event.type === "chart-correction") this.limitReplay("correction:", 32);
    for (const subscriber of this.subscribers) subscriber.send(delivery);
  }

  private limitReplay(prefix: string, limit: number) {
    const keys = [...this.replay.keys()].filter(key => key.startsWith(prefix));
    for (const key of keys.slice(0, -limit)) this.replay.delete(key);
  }

  private async read() {
    const wire = this.input.wire ? new GatewayWireFrames("stream") : null;
    const frames = new BrowserChartFrames((type, data) => {
      const incoming = data as { symbol?: unknown; daily?: unknown } | null;
      if ((incoming?.symbol !== undefined && incoming.symbol !== this.input.symbol) ||
          (type === "bar" && incoming?.daily !== this.input.daily)) {
        return { type: "status", data: { state: "unavailable" } };
      }
      const event = browserChartEvent(type, data);
      this.publish(event);
      return event;
    });
    try {
      while (!this.closed && this.reader) {
        const { value, done } = await this.reader.read();
        if (done) { wire?.finish(); break; }
        if (this.closed) break;
        frames.write(wire ? wire.write(value) : value);
      }
    } catch { /* The browser reconnects and catches up on history. */ }
    finally { this.finish(); }
  }

  private finish() {
    if (this.closed) return;
    this.closed = true;
    if (pool.get(this.key) === this) pool.delete(this.key);
    this.abort.abort();
    void this.reader?.cancel().catch(() => {});
    for (const subscriber of this.subscribers) subscriber.end();
    this.subscribers.clear();
  }
}

export async function sharedAlpacaChartResponse(
  inputs: readonly Input[], request: Request, selected: () => boolean, batch: boolean, headers: Record<string, string>,
) {
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  let closed = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const releases: Array<() => void> = [];
  const close = () => {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    request.signal.removeEventListener("abort", close);
    for (const release of releases) release();
    controller?.close();
  };
  const send = (bytes?: Uint8Array) => {
    if (closed || !controller || !bytes) return;
    try {
      if (!selected() || (controller.desiredSize ?? 0) < bytes.byteLength) { close(); return; }
      controller.enqueue(bytes);
    } catch { close(); }
  };
  const subscriber: Subscription = { send: event => send(batch ? event.batch : event.ordinary), end: close };
  const upstreams: Upstream[] = [];
  request.signal.addEventListener("abort", close, { once: true });
  for (const input of inputs) {
    if (request.signal.aborted || closed) break;
    const key = JSON.stringify([input.url.href, input.wire, createHash("sha256").update(input.token).digest("hex")]);
    let upstream = pool.get(key);
    if (!upstream) {
      if (pool.size >= MAX_SHARED_ALPACA_CHARTS) {
        close();
        return Response.json({ error: "busy" }, { status: 429, headers });
      }
      upstream = new Upstream(key, input);
      pool.set(key, upstream);
    }
    upstreams.push(upstream);
    releases.push(upstream.reserve(subscriber));
  }
  const statuses = await Promise.all(upstreams.map(upstream => upstream.ready));
  const failure = statuses.find(status => status !== 200);
  if (failure || closed || request.signal.aborted || !selected()) {
    close();
    const status = failure ?? 503;
    return Response.json({ error: status === 429 ? "busy" : status === 404 ? "overnight_unavailable" : "gateway_unavailable" }, { status, headers });
  }
  const body = new ReadableStream<Uint8Array>({
    start(output) {
      controller = output;
      send(retry);
      for (const upstream of upstreams) upstream.activate(subscriber);
      if (!closed) timer = setInterval(() => send(heartbeat), 15_000);
    },
    cancel() {
      controller = undefined;
      close();
    },
  }, { highWaterMark: browserQueueBytes, size: chunk => chunk.byteLength });
  return new Response(body, { headers: { ...headers, "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" } });
}
