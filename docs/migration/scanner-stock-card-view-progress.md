# Scanner stock-card view — prototype progress

## November 28 — result charts

Scanner and Trading Workspace reuse the same compact candlestick renderer. Chart view keeps the scan's key figures beside each chart. Table and Two rows support expanding multiple symbols. Cards offer an optional chart section. Presets, custom scans and shared results keep the existing match calculation and permissions.

The scanner timeframe applies across its results. Each symbol can override it. Scrolling away releases rendering and live updates. Scrolling back restores the bounded in-memory history and catches up. Broker-connected charts respect the account’s existing chart stream.

Archive replay checked 1,588 OHLCV bars across seven nano/micro-cap runners and seven timeframes. A 100-result Chromium replay exercised portrait, landscape and desktop scrolling and expansion. Physical-phone and market-open timing remain outstanding.

Owner direction November 6, 2026: retain the existing horizontally scrolling single-ticker-row table as one selectable view, and experiment with a second view using ticker cards. Each ticker card fills the visible scanner width, has approximately two rows of height and shows every existing table column. Add a Table / Cards switch at the top of both primary scanner cards. The plus action may become a unified ticker sidecard later; that change is deferred.

## First review slice

- Separate Table / Cards controls for Top Gainers and Momentum; table remains the initial choice. No persistence or full dashboard customization is introduced. Both representations consume the same cached response without extra provider or application fetches. Full view follows its scanner's selected representation.
- New deliberate two-line ticker-card composition uses shared low-level MUI tokens and existing chart/news/halt contracts. Top line: tools, ticker, price, gain/day change, Vol+Float for Gainers or Float+Spread for Momentum. Bottom line: all remaining table metrics. Missing values display dashes.
- Fixed tools positions retain 8px separation. Existing row expansion is preserved in Table; card plus expands additional details. Momentum signal descriptions are in expanded card details in this first prototype. No unified ticker sidecard yet.
- Cards use the visible width, internal vertical scrolling and no horizontal scrolling. Measured collapsed height: approximately 60px. Card figures use compact 0.62rem type in this first dense composition, subject to owner review.
- Current-production-source Tailscale preview includes the same component and narrow integration overlay, with existing 20-per-scanner synthetic fixtures. Preview data is static and isolated. No production release or real provider request.

## Verification

22 focused client tests pass, including independent view switching, every metric label, expansion, return to Table and zero extra fetches. Three-file ESLint passes. Actual browser checks at desktop 1536px and mobile 390px/320px show 40 populated cards, 60px collapsed heights, no overflowing metric labels/values and no page exceptions. The initial geometry probe ran before the fixture request finished and saw zero cards; the corrected probe waits for actual rows before evaluating and passes.

Dashboard-template verifier was run: 3 pass, 4 fail on existing shared-layout/navigation/source-assertion mismatches already recorded in historical scanner progress. This slice changes no shell, route or navigation. Do not describe that verifier as passing. No full production build claimed for this prototype.

Help review: current Help has no primary screener display-view guide to update. This document records the prototype's user controls; add published Help instructions when owner accepts the final workflow. Owner visual/product approval remains pending. Next step is owner feedback on metric grouping, readability and density.

## Third view — Two rows

Owner disliked the first card composition but explicitly asked to retain it and try an original-table-based two-row representation. Added a third Two rows choice independently to each primary scanner. First row contains the original metric columns starting with Ticker; the leading tools column is removed. Second row contains chart, reserved news slot and a working plus control, with Momentum's signal text beside them. Eight-pixel control spacing and viewport-sticky tools are retained while metric columns can scroll horizontally. Expanded details are still available; sidecard behavior remains deferred. Existing Table and Cards choices remain unchanged.

Verification: 23 client tests plus exact-file ESLint pass. Actual Tailscale mobile/browser checks found 20 data rows and 20 second tool rows in each scanner, working row/plus expansion and collapse, and zero page exceptions. Table width is reduced by the former 72px tools column (474px Gainers / 558px Momentum). Mobile and desktop screenshots were visually reviewed. No new page/navigation/shell changes; the previously recorded template baseline failures remain unchanged. Help guidance remains prototype-only pending owner selection. No push or production release.

## Two rows — ticker moved beside tools

Owner approved trying the ticker on row two before chart/news/plus, while retaining its column alignment. Row one now leaves the original Ticker cell empty; row two uses that same table column for ticker and halt state, followed by the controls in the remaining columns. Other views and metric columns are unchanged. Focused 23-test suite and exact-file ESLint pass. Actual mobile Tailscale browser measured zero horizontal offset between second-row ticker cell and Ticker header, verified empty first-row ticker cells and controls following ticker in both scanners. Preview service was restarted after slow development requests; its memory soft limit is now 5G with unchanged 6G hard cap. Final page/browser checks passed. Owner visual review pending; no deployment.

## Two rows — ticker returned to top

Owner requested returning ticker/halt state to row one while leaving second-row icons in their current positions. The second-row Ticker cell remains empty; chart starts under Price. Both primary scanners updated. Focused 23-test suite and exact-file lint pass. Actual mobile Tailscale browser verified top-row ticker, empty second-row ticker cell and chart aligned with Price content (1.6px normal cell inset). No release.

## Two rows — group spacing trial

Owner requested 4px below the icons. Both primary scanners now apply explicit 4px bottom padding to the second-row tools region. Column positions and other views are unchanged. Exact-file ESLint passes. Updated the private populated preview for owner visual review; no deployment.

## Base-card scope and stronger grouping

Owner clarified that current visual iteration applies only to Top Gainers, which will become the shared scanner-card baseline after acceptance. Do not propagate subsequent trials to Momentum or other scanners without direction. Added a 2px theme-aware separator beneath each Top Gainers two-row group, retaining the 4px tools padding. Momentum is unchanged by this slice. Exact-file lint passes; owner review pending, no release.

Owner rejected the stronger divider. Removed only that Top Gainers trial; retained the existing 4px spacing and prior subtle border. Lint passes. Further grouping choices remain open.

Owner requested removing $ × Vol from the Top Gainers base card. Removed the column/value from compact and full tables, the Two rows representation and the retained card alternative. Momentum fields and backend facts/qualification are unchanged. Updated column/metric assertions; all 23 client tests and three-file lint pass. Private preview updated; no release.

Owner shortened Top Gainers Turnover to T/O in table headers, expanded details and the retained card view. Momentum remains unchanged. Label assertions updated; 23 client tests and exact-file lint pass. Preview updated; no deployment.

Owner restored $ × Vol after Float in Top Gainers, retaining T/O. Applied across its table/full/two-row/card representations only. Updated assertions; 23 focused tests and lint pass. Private preview updated, no deployment.

Owner began the next desktop slice: widen the Top Gainers chart drawer and add stock context plus an on-demand Generate Levels trial. See [ticker workspace progress](scanner-ticker-workspace-progress.md). Earlier card alternatives remain retained.

## Market Events settings — November 30, 2026

The Scanner and Workspace share a Market Events settings drawer. It saves the news source, filing type, market cap ranges, and halt visibility per account in the browser. Halt rows are restricted to Nasdaq or NYSE symbols up to four characters. The Alpaca schedule lookup can now match a single exchange record up to two seconds away when an exact match is unavailable. The Halt task is tracing upstream schedule availability separately.

Focused verification passed 31 tests, including the read-only news subprocess and synthetic halt lifecycle. The Workspace fixture isolated the unrelated, separately maintained Watchlist button. Production and standalone browser verification are pending.

Market Events also has a multi-select for the halt codes supported by the configured feed and a new-tab link to Nasdaq's definitions. The selected codes are saved with the same browser preferences. Focused tests verified filtering, persistence, the link, and a scheduled Trade time shown before the halt row expires. Live Trade time delivery remains unverified.

## Mini chart layout and zoom — November 30, 2026

Expanded Table and Two rows charts place the timeframe control inside the plot. Chart view keeps it in the result header directly after the PR icon. Mini charts use the Workspace Multiview candle spacing and remeasure the price rail when the candle range changes. Six focused tests passed. At a 390 px browser viewport, synthetic 112 px and 176 px charts held 9 px and 10 px candle spacing, and their price rails shrank from 56 px to 36 px when the labels shortened.


Top Gainers Table and Two rows views now share HOD, FROM HOD, LOD and FROM LOD columns immediately after RVOL in Scanner and Workspace. The Two rows expansion uses the same in-chart timeframe control as Table. The focused column, view and expansion suites passed 33 tests.

## Mobile Workspace layout and HOD Fall Time — November 30, 2026

The mobile Multiview button uses a smaller rounded square. The mobile layout checkmark now saves an unnamed Default edit as the next available numbered layout. The layout sheet supports renaming and asks for confirmation before replacing a saved layout. Mobile scanner tables share the HOD Drops action-group geometry and ticker padding.

HOD Drops shows the Rapid Drop duration when there is an event, or the time between an observed reference high and the lowest later observed price. A missing endpoint stays unavailable. Rapid Drops remain above the main HOD Drops list while the signal is active.

Desktop Workspace now asks for confirmation before replacing a saved layout, including when saving the layout under its current name.

Desktop and mobile Workspace now save unnamed edits under the next available numbered layout name. Desktop settings show the proposed name and let the user enter their own.

Mobile Workspace sizes cards from the stable viewport rather than the changing browser toolbar or results container. Results scroll inside the card. A phone-width Chromium fixture verified that adding and removing rows in Tabs and Stacked views preserves card heights and the following card's position. The targeted viewport, layout, and Market Events suites passed 19 tests.

Mini charts offer 1m, 5m, and 15m. Initial history requests use the measured chart width plus a ten-candle buffer, capped at sixty. The server limits the requested history interval as well as the displayed series. Known overnight closures, weekends, holidays, and the 2026 early closes do not consume the history budget. Focused server, browser component, broker stream, and proxy suites passed 22 tests.

Workspace Recent News now offers News Scanner and All News. All News follows the Market Events filters until the user applies independent drawer filters. The drawer labels which filters are in use. The rolling 48-hour news view counts only market days and allows every matching page to load. News Scanner includes eligible SEC filings and uses the new label in dashboard navigation, news pages, settings, and Help. Forty-one focused tests passed, including Friday results reached from Monday and holiday/weekend exclusions.

Recent News automatically requests the next page when the reader approaches the end of the list. The full-news link stays at the top and repeats after the last eligible headline. Paging keeps the existing market-day window and offers a retry on request failure. Twenty-four focused tests passed.

Railway now shares an Alpaca gateway stream across main charts and mini charts that use the same ticker and feed. Browser authorization, older candle requests, and outbound queues remain independent. A synthetic 20-viewer test opened two upstream streams for two tickers and verified state replay, slow-viewer isolation, and cleanup after the last viewer disconnected. The Railway app and VPS gateway changes must be released together.
