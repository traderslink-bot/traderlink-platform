const directory = "https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt";
const header = "ACT Symbol|Security Name|Exchange|CQS Symbol|ETF|Round Lot Size|Test Issue|NASDAQ Symbol";
const ticker = /^[A-Z][A-Z0-9.-]{0,14}$/u;
const date = /^20\d\d-\d\d-\d\d$/u;

export function parseArcaEtfDirectory(body, tradingDate) {
  if (Buffer.byteLength(body) > 2_000_000) throw Error("Arca ETF directory exceeded its size limit");
  const lines = body.trim().split(/\r?\n/u);
  const stamp = /^File Creation Time: (\d{2})(\d{2})(20\d{2})\d{2}:\d{2}\|/u.exec(lines.pop() ?? "");
  if (lines.shift() !== header || !stamp || lines.length > 20_000) throw Error("Invalid Arca ETF directory");
  const sourceDate = `${stamp[3]}-${stamp[1]}-${stamp[2]}`;
  const daysOld = (Date.parse(tradingDate) - Date.parse(sourceDate)) / 86_400_000;
  if (!date.test(tradingDate) || !Number.isFinite(daysOld) || daysOld < 0 || daysOld > 7) {
    throw Error("Arca ETF directory is stale");
  }
  const listings = [];
  for (const line of lines) {
    const fields = line.split("|");
    if (fields.length !== 8) throw Error("Invalid Arca ETF directory row");
    const [symbol, name, exchange, , etf, , testIssue] = fields;
    if (exchange !== "P" || etf !== "Y" || testIssue !== "N") continue;
    if (ticker.test(symbol) && name.trim()) listings.push({ symbol, name: name.trim() });
  }
  if (!listings.length) throw Error("Arca ETF directory is empty");
  return { sourceDate, listings };
}

export async function readArcaEtfDirectory(tradingDate, request = fetch) {
  const response = await request(directory, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw Error("Arca ETF directory unavailable");
  return parseArcaEtfDirectory(await response.text(), tradingDate);
}
