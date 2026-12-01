# Stock Analysis earnings collection preview

A one-time VPS scraper reads the public calendar data used by Stock Analysis. Stock Analysis exposes a summary count for each weekday and a list of companies for that date. The scraper requires both counts and the extracted row count to agree. A missing weekday, duplicate ticker on the same date, unexpected field, or count mismatch stops the run before it places either output in the requested directory. Zero-result weekdays remain in the JSON coverage summary.

The CSV and JSON contain date, ticker, company name, report timing, revenue estimate, and EPS estimate. Estimates use the numeric values from the source without growth percentages. The CSV leaves missing estimates blank. JSON uses null. A dash marks an unspecified report time.

Run on the VPS from the project directory.

```sh
python3 scripts/collect-stockanalysis-earnings.py \
  --from 2026-11-30 --to 2026-12-31 \
  --output /home/traderlink/preview-runtime/stockanalysis-earnings/nov30-dec31-2026
```

Each run uses a new output directory. Stock Analysis challenged the VPS headless browser with and without the residential proxy. The first preview used the public calendar data response directly from the VPS. A second preview using that data response through Shifter also collected all 514 entries across the same 24 dates.

Use `--connection shifter` to route the run through the private VPS Shifter configuration. With the existing non-sticky Shifter configuration, Shifter selects the exit IP for each request. `--connection auto` is the default. It starts on the direct connection and falls back to Shifter on a transport failure. Shifter retries one transport failure on a fresh connection after two seconds. HTTP 403 and 429 stop the run, and a rate-limit response reports any supplied Retry-After. Credentials are read from the owner-only file and passed through curl's standard input.

The Nov. 29 preview collected 514 entries across 24 weekdays, including zero entries on Dec. 25 and Dec. 31. It returned 274 before open, 227 after close, and 13 without report timing. The full range and per-date counts matched the published calendar payload and the separate PC preview. Dates are Stock Analysis listings and may change.

## Automatic VPS refresh

The `traderlink-stockanalysis-earnings.timer` checks every ten minutes, and fetches again at the first check at least seven days after the last successful download. A failed connection leaves the last complete snapshot in place and the timer tries again on its next ten-minute tick. HTTP 429 defers collection until the supplied Retry-After time, or one hour if the site does not include a valid retry time. HTTP 403 ends that attempt and the next ten-minute tick starts a new direct-first run. The Shifter fallback and new proxy connection retry apply to connection failures.

The timer runs the script in Auto mode. It adds only missing weekdays supplied by Stock Analysis, including verified zero-earnings days. The initial range starts on the Toronto calendar date. Subsequent runs also fill any older gaps from the saved start date that the provider still exposes. Each newly collected date has its row count checked against the source. Existing dates and their rows stay in the file.

The scraper atomically updates the cumulative snapshot at `/home/traderlink/.local/share/traderlink/stockanalysis-earnings/data/current.json`. It keeps collected dates indefinitely in that cumulative snapshot. Existing archive files remain available. A successful check with no missing dates still starts the seven-day wait. Stock Analysis sends its calendar in a single public response. The scraper only extracts and saves rows for the missing dates.

The collector and collected data stay on the VPS. The existing market-cap stock list is outside this process. Connecting the app to the VPS snapshot is a separate integration.

[Stock Analysis Earnings Calendar](https://stockanalysis.com/stocks/earnings-calendar/)
