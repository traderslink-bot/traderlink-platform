import { request } from "node:http";
import { readArcaEtfDirectory } from "../src/modules/company/arca-etf-directory.mjs";
import { isAbsolute } from "node:path";
import { collectNasdaqUniverseUpload } from "../src/modules/scanner/live/server/nasdaq-universe-source";

import { readNasdaqPendingListings, readNysePendingDelistings } from "../src/modules/company/company-official-listing-events.mjs";

async function sourceText(url: string, headers: HeadersInit) {
  const response = await fetch(url, { headers, redirect:"error", signal:AbortSignal.timeout(10_000) });
  if (!response.ok) throw Error("Exchange notice feed unavailable");
  const text = await response.text();
  if (Buffer.byteLength(text) > 4_000_000) throw Error("Exchange notice feed exceeded its size limit");
  return text;
}

async function main() {
  const [tradingDate, socketPath] = process.argv.slice(2);
  if (!tradingDate || !socketPath || !isAbsolute(socketPath)) throw Error("Supply a trading date and private gateway socket path");
  const arca = readArcaEtfDirectory(tradingDate).catch(() => null);
  let payload: Parameters<NonNullable<Parameters<typeof collectNasdaqUniverseUpload>[0]["shared"]>> | undefined;
  await collectNasdaqUniverseUpload({
    tradingDate,
    shared(...snapshot) { payload = snapshot; },
  });
  if (!payload) throw Error("No complete shared listing snapshot");
  const [snapshot, upload] = payload;
  const arcaEtfs = await arca;
  const content = JSON.stringify({ snapshot, upload, arcaEtfs });
  const publish = (path: string, content: string) => new Promise<string>((resolve, reject) => {
    const req = request({ socketPath, method: "POST", path, timeout: 15_000,
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(content) } }, response => {
      let output = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { output += chunk; });
      response.on("end", () => response.statusCode === 200 ? resolve(output) :
        reject(Error(`Gateway declined the listing snapshot (HTTP ${response.statusCode})`)));
    });
    req.on("timeout", () => req.destroy(Error("Listing writer timed out")));
    req.on("error", reject);
    req.end(content);
  });
  const result = await publish("/publish", content);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone:"America/New_York" }).format(new Date());
  const notices = await Promise.allSettled([readNasdaqPendingListings(sourceText, today), readNysePendingDelistings(sourceText)]);
  let accepted = 0;
  for (const feed of notices) {
    if (feed.status === "rejected") continue;
    for (const item of feed.value) {
      if (item.kind === "suspension" && !item.date) continue;
      const exchange = item.source === "Nasdaq" ? "NASDAQ" : /american|amex/i.test(item.label) ? "AMEX" : "NYSE";
      const action = { exchange, symbol: item.symbol, kind: item.kind === "suspension" ? "suspended" : "delisted",
        effectiveDate: item.date, pending: item.status !== "effective", sourceUrl: item.href };
      const saved = JSON.parse(await publish("/official-action", JSON.stringify(action)));
      if (saved.changed) accepted++;
    }
  }
  console.log(JSON.stringify({ snapshot: JSON.parse(result), noticesAccepted: accepted, arcaEtfsObserved: arcaEtfs?.listings.length ?? null,
    noticeFeedsAvailable: notices.filter(feed => feed.status === "fulfilled").length }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
