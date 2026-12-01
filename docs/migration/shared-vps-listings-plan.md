# Shared VPS company listings

The VPS Company Data Gateway remains the sole writer to the Company Details SQLite database. An optional private Unix socket accepts complete shared listing snapshots collected from the Nasdaq screener for Nasdaq, NYSE, and NYSE American. The same capture produces the existing Scanner upload through its unchanged eligibility checks, cap ceiling, and security classification. The full catalog retains larger companies and rows with unknown caps. When enabled, Company Details background refreshes take their larger-stock roster from this catalog.

The catalog keeps first and last observation, exchange and name, and a history of changes. A missing row becomes unconfirmed only after complete exchange coverage. A ticker on a different exchange creates a transfer observation. Official action evidence can record effective dates and related symbols or exchanges. The collector also checks the Nasdaq pending list and NYSE delisting notices. Pending notices and suspensions have separate states. Incomplete source responses leave the last accepted catalog and Scanner roster available, and a large drop in an exchange's normal population is rejected for review.

Railway can opt in to fetching the authenticated dated Scanner upload from the VPS. It still uses its production universe validation and publication path. Failed or wrong-date reads retain the last validated roster. The writer socket and Railway reader are disabled by default. The candidate must be integrated against the installed VPS gateway before release, preserving the separately approved Stock Analysis writer configuration.

## Comparison

The live Railway roster for Friday, November 27, 2026 contained 2,454 tickers. A fresh Nasdaq capture on Sunday, November 29 contained 6,979 listings and produced 2,451 Scanner tickers. Every candidate ticker was in the Railway roster. DMAC was still present in the listing catalog at $593,340,027 and exceeded the Scanner cap. HCTI and VVOS were absent from the new Nasdaq snapshot. Company 8-K filings described Nasdaq suspension decisions for both companies. These are cross-date results. Repeat on the same trading date before changing the production Scanner input.

An isolated gateway rehearsal used the real collection path, saved its result to a disposable SQLite database, collected both exchange notice feeds, and read the catalog and Scanner upload through authenticated HTTP. Older-date requests and the profile-only token were rejected. The live VPS database and Railway remain outside this local batch.

## Nasdaq sectors

The VPS master catalog stores each sector label supplied by the Nasdaq screener, including for listings above the Scanner cap. The authenticated gateway returns the distinct labels on current listings for the Scanner sector selector and provides a ticker lookup for Company Details. The Scanner CSV and saved filters accept these labels without an app-defined sector list. Existing database files gain a nullable sector column, populated by the next successful listing refresh.

## NYSE Arca ETF search

The VPS database stores a search directory for NYSE Arca ETFs from Nasdaq Trader's official other-listed file. The selector requires exchange code P, ETF flag Y and Test Issue N. The collector retains the prior successful ETF directory when the source is unavailable, stale, malformed or substantially incomplete. Arca ETFs are discoverable by ticker and fund name without a market cap.

The authenticated Company Data Gateway serves `GET /company-data?kind=listing-search&key=<query>` as `{ results: [{ symbol, name, exchange, securityType }] }`, with at most 20 results. Arca search results carry exchange `ARCA` and security type `ETF`. Shared Charts owns the app search UI and authenticated proxy. The Scanner upload, Company worker roster, candle archive enrollment, and provider paths are unchanged. Owner approval is required before installation or release.

## App consumer verification

The Chart search proxy uses the master search API. Company Details uses the exact stock listing to recognize a known issuer during a profile-provider gap and to display Nasdaq's sector. Company refresh priorities use the local master stock roster, with the existing trading calendar supplied independently. Scanner and its dependent readers use the same filtered VPS stock upload and keep a separate validated mirror. The legacy Scanner import endpoint is disabled in master mode. Arca ETFs stay in ticker discovery and never enter the Scanner upload.

No change to the standalone Alpaca Screener's listing and cap policy, the candle archive producer or enrollment settings, prices, bars, quotes, corrections, or trading providers is part of this QA candidate. Separate market-data or universe-policy changes remain outside this work.

## Deferred standalone Alpaca Screener work

The owner deferred the standalone Alpaca Screener's adoption of the VPS master. When this work resumes, exclude primary listings on Cboe BZX, IEX, and Texas Stock Exchange. Compare the current eligible Nasdaq, NYSE and NYSE American lists with the master and explain any missing common stocks. Preserve Alpaca's active-asset checks and existing ETF and security-type eligibility. NYSE Arca ETF discovery remains available in chart search. Keep the current candle, quote, trade and other market-data paths. This deferral does not apply to the Scanner.

Before any ETF-search release, verify SPY opens through the existing Alpaca chart path with intraday and daily candles. Integrate the exact reviewed app and gateway changes with the current release base. Production remains held for owner approval.
