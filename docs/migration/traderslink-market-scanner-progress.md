# TradersLink Market Scanner Progress

## Main Scanner results — November 29, 2026

The main `/scanner` results use the available width in Table and Chart. Each
preset table and custom scan can expand charts inline. Market Events uses
columns for press releases and active halts. Applied custom rules add their
own measurements in both views, including readings from other branches of an
OR, available zeros, and explicit unavailable readings.

Chromium replay with stored nano- and micro-cap candles verified all six
presets at 1440px and 390px. It covered view switching, table width, chart
expansion and collapse, and a rendered candle canvas. The combined 53-test
check covered filter-specific columns, numeric OR values and data gaps, and
saved PR and halt reactions through Apply, Save and reopening. The replay
used fixture scan signals and halt events. It did not test today's live
market, a physical phone, or production.

## Status

Planned on 2026-08-22 at the owner's direction. The owner asked to build the
TradersLink Scanner now and not wait for a separate market-data approval process.

## Current slice

- [x] Add the Scanner navigation and `/scanner` route.
- [x] Build the first visual page around the market-data screen-result fields and
  deploy it for owner review.
- [x] Replace the narrow filter form with a visual full scanner filter library:
  market/trading, fundamentals, indicators, candle/chart patterns,
  sentiment/ownership, broker holdings and options. Filters can be combined,
  given bounds or timeframes where appropriate, and removed. This currently
  updates local UI state only; no provider call occurs yet.
- [x] Review Help Center coverage. No Scanner-specific guide exists yet; one is
  required before live results, saved screens, sharing or alerts are released.
- [x] Remove redundant Scanner heading/scope copy and the provider-connection
  alert at owner request. Add selectable MA/EMA lengths (5, 9, 10, 20, 50,
  100 and 200) to the indicator filter UI.
- [x] Deny direct Scanner-route access to every hosted account except the
  owner-selected Discord identities held as a comma-separated allowlist in
  `TRADERLINK_SCANNER_EARLY_ACCESS_DISCORD_SUBJECT`; no display name or
  identifier is committed. Local loopback development remains available to the
  development owner only.
- [x] Hide the Scanner navigation entry for every account without that same
  early-access gate.
- [x] Add the server-side screen result contract and bounded refresh path. The
  browser posts selected conditions to a protected Route Handler; the server
  obtains the current user's market-data access token without exposing it,
  requests the active U.S. stock-screen endpoint and returns only display values.
  Equivalent active screens share one bounded in-memory result for 60 seconds;
  a viewing browser refreshes that result on the same cadence.
- [x] Add a growing TradersLink Scanner library across market activity, price
  and volume, moving averages, momentum, chart patterns, fundamentals and
  options. Each screen is a real provider request, not a sample result, and
  can be inspected and adjusted in the filter builder.
- [x] Add the first ready-to-run TradersLink Scanners: Biggest percentage move,
  Most volume, Above daily EMA 9, Bullish daily MACD crossover and Bullish
  daily chart patterns. Each runs directly through the same protected scanner
  request and leaves the full condition builder available under My Scanner.
- [x] Replace the top-of-page preset wall with a clear Scanner library action
  and a closable right-side library drawer. Category headings remain visible
  with their screen counts; each category expands independently, and a selected
  screen loads into the builder before the mobile drawer closes.
- [x] Add native Relative volume as a Market & trading range condition. It uses
  the provider's Volume Ratio screening field rather than calculating a partial
  first-page approximation.
- [x] Add multi-condition Penny stocks and Small-cap growth starter screens
  with their documented price, market-cap, volume, growth, debt and RSI
  conditions; preserve exclusive bounds where the source screen uses them.
- [x] Add the currently expressible published multi-condition screens for
  income, valuation, blue-chip, RSI, small-cap, EPS and return-on-equity
  searches. Screens requiring an unmapped provider factor remain excluded
  rather than silently dropping that factor.
- [x] Expand the Combinations library with liquid micro-cap, micro-cap growth,
  micro-cap momentum, low-priced momentum, small-cap breakout and high-volume
  bullish setups. Each uses only available price, market-cap, volume, relative
  volume, growth, trend or momentum conditions; live provider acceptance still
  requires the owner's connected-account test at market open.
- [x] Return the numeric market/fundamental factor values used by a screen and
  display them as compact result-table columns. Company and long factor labels
  truncate on desktop with their full text available on hover; phones retain
  the complete values as readable stacked facts.
- [ ] Owner testing of the live Scanner at market open. Visual approval is
  requested only when the owner explicitly asks for it before a deployment.
- [x] Record the planned Community Scanner home, My Scanners collection,
  account-scoped ratings, scanner-alert model and mobile Scanner acceptance
  boundary in [Scanner alerts and mobile progress](./traderslink-scanner-alerts-and-mobile-progress.md).

## Not started

- [ ] Community Scanner home, ratings and discovery filters.
- [ ] My Scanners collection and scanner-result sharing.
- [ ] TradersLink Watchlists and sharing.
- [ ] Calendar market-events layer.
- [ ] Sunday upcoming-week notice and scanner alerts.

## Boundaries retained

No market-data credential, personal broker data or user connection is shared. No
production provider configuration, database migration, scheduler or
notification delivery has been changed by this planning record.

## November 11, 2026 — High Drops session-high correction

High Drops uses Alpaca’s separate session highs and ranks qualifying rows by the current percentage below the greatest available session high. The entry and removal settings still govern membership. Rapid drops appear as a bolt and retain their expanded details. The NCT regression covers an observed $0.8505 quote against Alpaca’s $1.1101 regular high and a simulated recovery to about 4% below that high.


## November 15, 2026 — Market-closed notices

Scanner lists on Scanners and Trading Workspace share the operating-hours notice when the scanner feed reports a closure. This covers weekends, market holidays and early closes during the usual Eastern trading window. The after-hours fallback still follows the Eastern clock. Open sessions with no qualifying rows retain their empty-list message.

Focused verification in the assigned checkout passed 24 tests, including the Sunday notice in all four stock lists on the member and admin views, a holiday, an early close and the return to premarket results. The production-source candidate is local.

### November 28, 2026 — dated Nasdaq listings and security types

The Scanner collector now retains one complete observation per trading date in
`listing-history.sqlite` under its existing universe directory. It uses the
three exchange downloads and two directory downloads already made by the
enabled Scanner worker. A restart reuses the saved Scanner upload. Morning and
evening readers can use the same observation if nothing newer was collected.
This change does not request a second intraday valuation.

Use the server-side `ListingHistory.readAsOf(tradingDate, knownAt)` for the last
complete observation available by that instant. Check the returned trading date
and observation timestamp. `latestAttempt(tradingDate, knownAt)` exposes coverage
from an unsuccessful collection on the requested date. Exchange and symbol
identify a listing within an observation. A later disappearance or rename leaves
the earlier record intact. No cross-symbol issuer identity is inferred.
The currency is USD. The source supplies a collection timestamp, not a per-stock
valuation timestamp. Rows include positive caps through $2B inclusive and
unclassified-cap rows with null. The small-cap band ends below $2B. Counts by
exchange report received rows, invalid listings, caps above the ceiling, missing
caps, unknown security types and known non-common types. Filters and candle
subscriptions use their existing separate thresholds.

Earlier evidence includes the November 22 cap-limited archive roster and the
November 23 dated Scanner snapshot with two source-hashed uploads. Neither is a
complete $2B observation. No historic memberships were manufactured. The first
verified production $2B capture date is pending installation and the first
successful market-day collection. Isolated tests cover threshold crossings,
missing caps, symbol changes, failed exchange pulls, retries, restart reuse,
and edition-time reads. Replaying the saved November 27 Nasdaq listing files
classified 115 of the 129 November 23 blanks. The remaining 14 lack a supported
unambiguous instrument description in those files.
