# Shared Lightweight Chart design workspace

## November 30 — Alpaca mini-chart live delivery

Production chart-stream logs showed 90 HTTP 429 responses out of 101 requests in a nine-minute sample. The running gateway protects ordinary charts with the existing shared eight-symbol and 16-connection caps. Visible Alpaca mini charts now share a browser stream per provider session, with bounded groups tagged by symbol and daily or intraday source. They reuse the gateway's existing Alpaca socket and candle books. The ordinary chart cap, Moomoo's one-chart policy, and candle history reads retain their existing behavior.

Release must pair the backward-compatible Alpaca Gateway support with the Platform client and proxy. Verify visible mini charts across multiple tickers under normal market activity after the combined release.

## November 27 — independent crosshairs and indicator additions

The four-panel Market Charts and Trade Workspace flows now keep crosshair movement and candle readouts on the panel under the pointer. The indicator editor shows **Apply to** before the add menu, including on a chart with zero indicators. Local definitions follow the existing open-panel identity and survive reload. An explicit **All charts** change applies to the matching indicator type across the account. Indicators previously saved to account defaults still appear on all charts.

Chromium with fixture candles reproduced both issues on the baseline and passed all four crosshairs, the APUS-only RSI after reload, and a single account save for EMA across all four panels on both surfaces. Forty focused tests, scoped TypeScript and targeted ESLint passed.

## November 27 — one toolbar for Market Charts and Trading Workspace

Market Charts and Trading Workspace use the same compact per-panel ticker field, company button, timeframe dropdown, and chart controls. Typing a symbol in a chart and pressing Enter applies it to that chart at its current timeframe. Company Details opens the shared drawer for that panel's ticker. The application header keeps page-level navigation and layout actions. This supersedes local commit `3c349020b`, which placed Company Details beside the page-level search.

Isolated Chromium verified the single chart, four-chart Market Charts and Workspace layouts, and Market Charts on mobile portrait and landscape. The control sits 6 px from the ticker field and keeps the 27–28 px chart bar. Three access tests and scoped TypeScript passed.

Each shared chart uses one compact timeframe dropdown in desktop and mobile layouts, including the wide toolbar. Isolated Chromium verified all ten choices, per-chart switching in desktop Multiview, keyboard dismissal in the wide toolbar, and the 27–28 px height of the compact toolbar.


## November 27 — POM cancelled-trade repair

The combined candidate rebuilds affected closed SIP minutes from complete Alpaca trade pages after verifying the provider disposition. It publishes replacements or verified empty minutes to open charts, retains qualified repairs for fresh history and reconnects, and refreshes chart indicator inputs. Scanner excludes the same cancelled or superseded prints. The chart's premarket trade VWAP readout uses the same eligible trade prices and sizes as Scanner. The configurable candle-based VWAP line remains available.

The private November 27 POM replay used 340,463 Alpaca trades and 330 premarket minutes. Both open and reopened 1m and 15m charts reconciled to a $7.41 high, 30,566,502 shares, and trade VWAP 3.744968360635447. Native Daily candles and the timing of live provider delivery were outside that browser replay.

The private gateway trade-revisions read exposes affected minute starts, a stable revision for each ticker in the requested window, and whether an observed correction is awaiting provider confirmation. Consumers use the same corrected history or session totals to refresh their own caches. Windows use epoch milliseconds with an exclusive end. An empty manifest reports no known gateway revision in that window. Use the history's price basis to qualify rebuilt aggregates, and preserve brokerage data provenance.

The focused gateway checks cover authorization, symbol and window isolation, the transition from pending to confirmed, native and neutral transport parity, and persisted removed minutes. Forty-two tests and scoped TypeScript passed. Running the saved POM candles through the Company Details session ranges and Stock Screener calculation showed $38.00 before the repair and $7.41 after it, with 30,566,502 corrected shares. These projections verify the calculations. Open-view refresh and publication require each consumer's integration check.

Scanner quote and stream consumers receive a verified correction revision scoped to the symbol and Eastern session date. It advances only after a confirmed repair and is persisted with the repaired minutes in a writable archive. The gateway withholds affected session totals pending provider proof, rebuilds the book after proof, and tags complete totals with that revision. Focused tests cover the hold, lower replacement high, older stored revision, and both transports.

Owner approved replacing the Market Charts embedded widget with the existing reusable Alpaca-backed Lightweight Charts component. The actual existing route is `/charts` (the owner referred to `/chart`); preserve that canonical route and sidebar destination.

The standalone page provides a compact symbol form and a chart filling the available viewport. Initial symbol NWGL matches the scanner preview. The shared AlpacaLightweightChart remains the same component imported by the scanner side card, with independent instances. Existing candles, separate volume pane, 1m/5m/15m/1h/4h/1D choices, theme, Eastern labels, retry and stream cleanup remain intact. Symbol changes reuse the instance and retain the selected timeframe while its old request and stream are disposed. No new provider/socket infrastructure or duplicated chart renderer.

The old widget module is preserved as unused source; the Market Charts page no longer imports or loads it. Other embedded chart consumers are outside this first design slice. No production release or gateway change. UI design is an initial owner-review baseline; drawing tools, indicators, saved settings and further controls remain future design decisions.

Help review: no dedicated Market Charts guide exists in the current assigned Help inventory. Scanner usage has not changed; no existing guide update required for this page replacement. Verification: focused TypeScript check (new page/workspace and imported shared chart) zero errors; exact new-page/workspace ESLint pass. Required dashboard-template check retains the previously recorded four baseline failures (3 pass/4 fail), not an all-green claim. Private HTTPS browser: /charts HTTP200, actual NWGL and TGE historical candle responses200, shared chart canvases visible, 4h retained when switching symbol, invalid input rejected without switching chart, mobile chart364px wide/605px high at390px viewport with no horizontal page overflow, no embedding requests or iframes, no JavaScript errors. Component review: hooks remain unconditional, symbol state belongs to the page controller, renderer/data cleanup remains owned by the existing chart; labeled form/Enter submission and error helper are accessible. Owner visual approval remains pending.

## Square card corners

Owner requested square corners for all scanner/screener cards and the chart card. Scoped the scanner workspace panel surfaces and portalled chart drawer panels to zero radius, squared individual ticker cards, the reserved Screeners panel, shared chart root and Market Charts container. Shared dashboard theme and input/button shapes remain untouched. Copy and workflows unchanged; no Help update required. Private browser computed-style verification passes: all five dashboard scanner panels, chart drawer, visible side scanner panel, Screeners placeholder panel and standalone chart container report 0px border radius. Targeted modified stock-card/page/workspace lint passes. No new behavior tests added for this reversible style-only slice. Owner visual review pending; no production release.

## Compact market-page spacing

Owner approved tightening Scanners, Screeners and Charts on all sides. The shared shell now applies 8px outer padding only to `/scanners`, `/screeners`, `/charts` and `/admin/scanners`, respecting mobile safe areas. Compact-page top-level Stack sibling margins are removed, including the previous negative scanner top offset. Other dashboard routes retain their layout. The chart uses the shell's viewport-height variable (64px header plus 8px top/bottom); the scanner grid's candidate desktop measurement also reserves 8px at the bottom. No card-internal or inter-card spacing changes. No Help workflow/copy updates required.

Private HTTPS desktop1440x1000 and mobile390x844 checks: all three user pages report8px on all four sides; page starts at72px (64px header+8px), right edge1432/382. Charts outer edge ends8px above viewport bottom and document height equals viewport on both sizes; Screeners likewise has no extra page scroll. Mobile scanner cards remain vertically scrollable, with8px bottom padding. The preview retains its older static scanner-grid composition rather than receiving unrelated newer grid code. Targeted chart-workspace lint passes. The full existing gainer UI test file is blocked by its stale Market Events mock (missing useMarketEventsData,22 UI failures); the focused modified grid-height case is verified separately. Owner visual review pending; no release.

## Candle time and history investigation

Owner reported sparse 1m candles, irregular axis labels and shifting 4h times. Read-only comparison of preview bars with direct Alpaca SIP raw1Min data confirms NWGL Friday2026-11-06 has135 provider bars, no next page, and42 gaps within its last100 candles (10:21am–7:59pm ET). Preview has5,928 base candles across Oct26–Nov6; TGE has1,015. The library compresses absent intervals; tick labels are selected from existing times. Missing bars must not be invented. Source references: [Alpaca bar rules](https://docs.alpaca.markets/us/docs/market-data-faq), [streamed corrected bars](https://docs.alpaca.markets/us/docs/real-time-stock-pricing-data).

Fixed actual4h bug: aggregate and streamed-bar update now use one Eastern wall-time bucket helper, preserving real UTC timestamps while anchoring boundaries04/08/12/16 across DST. Smaller intervals unchanged; no volume double-counting. Axis formatter respects day/month/year boundary tick types instead of forcing every label to a time. Added Fit history and number of loaded aggregated candles; initial view remains latest100 actual candles. Intraday history remains14calendar days, maximum10,000 provider bars with no chart-path pagination; daily history400days. This is bounded initial history, not full instrument history or scroll-triggered backfill. Expanding that requires a separate gateway history change; the shared pinned gateway was not altered.

History/stream flow inspected: REST seeds timestamp-keyed map; stream opens before fetch, queues bars during loading, merges by timestamp, replaces corrected minutes, reaggregates higher frames and refreshes REST after reconnect. Live eligible-trade line is separate and does not fabricate OHLCV. Current candle advances on provider minute-bar events, not each trade. Five candle tests pass including Eastern4h grouping on both sides of DST and sparse-minute preservation; two fake-upstream gateway tests pass. Targeted lint and focused chart TypeScript pass. Private HTTPS browser passes after restarting the stalled warm development preview: chart200, NWGL history200,39 aggregated4h candles loaded, Fit history clickable, timeframe retained on symbol change, invalid entry rejected, mobile no horizontal page overflow and zero JavaScript errors. The first stalled/startup502 attempt is not counted as a pass. Shared gateway untouched. Owner visual approval pending.

## Preserve missing intraday positions

Owner approved screenshot-based interval preservation and flat carried-forward marks. Shared chart now builds a separate display projection after actual-candle aggregation. Missing1m/5m/15m/1h/4h intervals between actual candles within an observed Eastern trading date receive flat OHLC at the previous close, zero placeholder volume and no histogram bar. No overnight/weekend intervals are synthesized, no daily sessions invented. During connected feed operation, a minute timer extends same-day marks through completed intervals within04:00–20:00 ET; disconnected charts do not keep advancing the display. Timer, stream and history request cleanup remains per chart instance.

Crosshair detail identifies carried-forward price and No candle returned instead of asserting no trading. Actual candles show OHLC and Vol. A late/corrected actual candle rebuilds the display projection and propagates its close through subsequent carried marks. Real timestamp map, provider cache, loaded actual-candle count, scanner/levels/indicator inputs remain unchanged. Rebuild occurs on minute bars/corrections and the minute gap clock, not each eligible trade price event. Visible range is retained; charts at the latest edge follow added slots. The1m initial viewport now uses240 interval positions (about4hours within a session), other intervals100; Fit history includes the filled positions. Zoom remains native.

Verification:13 focused candle tests cover all intraday steps, flat OHLC/no volume, no input mutation, real late-candle replacement with downstream propagation, same-day connected extension, no overnight/weekend/daily invention, DST and aggregation. Focused chart TypeScript and targeted lint pass. Private-browser isolated fixture: two actual1m candles four minutes apart, hover at10:01 shows Carried-forward price $2.00 · No candle returned;5m aggregation reports one actual candle, zero JavaScript errors. Earlier empty-gap proposal superseded by this owner-approved flat-mark display. New marks apply in full-size chart and scanner side cards through the one shared component. Owner visual review pending; no provider service change or production release.

## Progressive chart history and dates

Owner approved trying more1m history with progressive loading. Initial intraday query spans21calendar days and retains the last10 observed Eastern dates with actual candles (up to10 sessions, not a guaranteed10 exchange sessions for a thin/new stock). Initial1m viewport remains240 interval positions. Older requests move left in21day windows until the2016 provider-history floor; empty windows advance the cursor and offer Load older again rather than declaring the instrument exhausted. Both user panning near the left edge and explicit Load older use one serialized per-instance request; no uncontrolled fetch loop when Fit history is clicked. Prepending shifts logical range by inserted positions to preserve the displayed candles. Reconnect refresh merges recent corrections without dropping already-loaded older bars.

Uses existing authenticated `/history` on the pinned gateway with complete paginated SIP data and split-adjusted history, keeping current raw live bars consistent with present-day prices. No shared gateway change/restart. Requests use stable minute-aligned windows for existing gateway cache coalescing. The old `/bars` path remains compatible. Cursor validation rejects malformed/future/pre2016 requests. Incomplete upstream history is withheld. Daily initially requests10years and can page farther to the provider floor. BOATS overnight candles are still a separate connection, not implemented by this history slice.

Memory guard: a chart retains at most80,000 projected interval positions through older loading; on reaching it the chart preserves current data and asks for a larger timeframe. This is an app display bound, not Alpaca's historical limit. Projection on minute bars/corrections remains bounded by the loaded range; no historical data gets loaded for unopened chart instances.

Date axis now pins the visible Eastern date to the left and positions later date labels at day boundaries as they enter view; native intraday date ticks are suppressed to avoid duplicate mid-day labels. Labels hide when crowded, update on zoom/pan and remain per-instance. Min bar spacing permits fitting a much wider loaded range. Daily keeps its native date axis.

Verification so far:23 candle/history/proxy tests pass; targeted lint and focused chart typecheck pass. Private actual gateway browser: initial5,928 NWGL candles, older chunk6,763 adds to12,691; left date remains Nov6 during prepend; Fit history subsequently spans Oct5–Nov6 with non-overlapping date labels, no JS errors, all requests200. Auto-pan browser check passes: dragging right to expose earlier dates fetches a second older chunk (1,913 actual candles), all requests200 and no JavaScript errors. Help paragraph updated in the preserved feature projection and preview; current mixed working-tree Help inventory lacks the live scanner guide, so unrelated Help work remains untouched. No production release; owner visual review pending.

## Timeline visibility and control cleanup — owner relay

Owner requested removal of Load older, Fit history and visible Alpaca SIP Connected ET wording, keeping provider/timezone behavior and automatic pan-left history loading. Removed only those controls and verbose connection display; brief loading/reconnect/error notices remain. Older-history errors/empty windows now ask the user to pan left again rather than refer to removed buttons.

Confirmed visual failure of prior date-axis work: DOM labels existed and passed text/geometry checks, but the absolutely positioned native chart canvases painted above the custom date layer. A pre-fix screenshot after dismissing late analytics consent shows absent dates despite ten date-label DOM nodes. This was a QA gap in earlier DOM-only acceptance. Isolated the canvas under z-index0 and date layer at z-index2 in the chart's own stacking context. The first visible date remains pinned at timeline left, including partial days; following date labels use actual day-start coordinates with collision suppression.

4h cause: candleBucket still produces04/08/12/16 Eastern and preserves real UTC timestamps. The library's native tick selection/weights are based on UTC boundary priorities (installed development bundle lines7570–7608); our formatter rendered selected numeric ticks as Eastern clock strings, so different dates could have the same visible clock label. Native day labels were suppressed in favor of the broken custom date overlay. Exact all-noon output was not reproduced at1440px (the pre-fix captured4h layout showed a4:00AM native tick), so do not claim an all-noon data bug or malformed timestamps. The formatter/axis combination failed to distinguish days. 4h now suppresses native clock ticks and uses the visible date layer; intraday smaller frames retain clock ticks alongside dates. Daily native dates unchanged.

Extracted formatter/date-entry helpers for direct checks: pin a date partway through its day, next-day boundary coordinates, crowding/null-position handling and no native4h clock text. Mobile-specific obstruction also proven: document.elementFromPoint at the first date returned nextjs-portal, the bottom-left Next development indicator. Applied documented devIndicators:false only to the current private preview artifact next.config.ts; assigned source/shared config and production are unchanged. Errors remain surfaced normally. Official core and plugin-authoring skill links supplied by owner relay reviewed; core skill applies to this timeline change, no custom plugin added. Final checks pass:26 tests across axis/history/candles/proxy, targeted lint and focused chart TypeScript0errors. Actual private HTTPS main page200:1m first label Nov6 at leftOffset0, above canvas and within viewport;4h labels Oct26–Nov6 with zero native AM/PM tick text; removed buttons0 and provider wording0. Drag-to-left-history performs one automatic older-page fetch. Fresh390px mobile main1m and4h paint-order hit tests and screenshot inspection pass after managed preview restart applies devIndicators:false. Fresh mobile scanner drawer history200, Nov6 label leftOffset0, above canvas and within viewport, removed controls0/provider wording0/JS errors0. A combined browser context reported an occluded mobile date and its later drawer wait timed out; only fresh-context completed checks are counted as mobile qualification. No runtime-only config included in source checkpoint. Owner visual acceptance pending. No shared gateway change or production release.

## Mobile readability and indicator proposal — owner relay

Owner is reviewing mobile and authorized only removing displayed candle count, enlarging timeframe controls and completing mobile timeline verification. Removed count and its state. Timeframes now14px with40px minimum width/44px minimum height below900px, matching the scanner mobile breakpoint; desktop retains10px compact text. No indicator selector, drawing control, chart option or indicator was added. No new behavior tests for this reversible copy/style slice; targeted lint and focused chart typecheck pass.

Mobile verification at390x844: main1m Nov6 label atleftOffset0 above canvas/in viewport; 4h visible dates Oct26/Oct30/Nov5; count text0; timeframe14px,44px high/40px wide; document width390 equals viewport. Scanner drawer: candles200, Nov6 leftOffset0 above canvas/in viewport,14px/44px timeframe controls,count0,JS errors0. A first run inspected while late analytics consent covered the lower chart; the screenshot proves the obstruction. Retest waited for/dismissed consent and passed. This is normal consent UI, not another chart rendering failure. Mobile results are separate from earlier desktop timeline checks; responsive font spot-check passes:844px landscape14px/44px,1440px desktop10px/27px. No fresh full desktop timeline regression in this mobile-only slice.

Skills answer: core skill read and used, including installed5.2.0 typings before API use, UTC seconds, Intl Eastern display formatting, logical/time coordinates and subscriptions, pane sizing and per-instance cleanup. Both official owner-linked skill files were opened/read from upstream raw Markdown as well; plugin-authoring was reviewed as a reference, not used to claim an implemented custom plugin. No new dependency/plugin installed.

Official sources reviewed: [indicator examples and integration guide](https://tradingview.github.io/lightweight-charts/tutorials/analysis-indicators), [official indicator example index](https://github.com/tradingview/lightweight-charts/blob/master/indicator-examples/src/index.html), [plugin examples README](https://github.com/tradingview/lightweight-charts/blob/master/plugin-examples/README.md), [core skill](https://github.com/tradingview/lightweight-charts/blob/master/.github/skills/lightweight-charts/SKILL.md), [plugin authoring skill](https://github.com/tradingview/lightweight-charts/blob/master/.github/skills/lightweight-charts-plugin-authoring/SKILL.md). The indicator guide includes moving-average helpers with EMA/SMA, plus examples such as Momentum; it does not provide a built-in indicator menu or the embedded TradingView study library. Official published plugin packages and proof-of-concept examples are distinct; repo index examples need integration/validation. VWAP/RSI are not in the reviewed official indicator index and would require separate implementation/validation.

For owner review only: EMA9/20 overlays, session VWAP after agreeing the reset session, optional RSI14 lower pane. Mobile control proposal: one compact Indicators entry opens a checklist/settings bottom sheet; drawings available on demand instead of a permanent toolbar. A further mobile refinement could show compact candle details only on tap/long-press instead of permanently reserving an empty details row. None implemented. Indicator pipeline must calculate from actual aggregated bars, not bind the example helper blindly to the display series containing carried-forward marks. Preserve existing raw/display separation. Owner must choose indicators/control design before work begins. No production release.

Owner clarification: all indicators must be optional; the future catalog is intended to cover broadly available indicators rather than be limited to EMA/VWAP/RSI or an imposed preset. The earlier three-item proposal is illustrative only, not an approved scope limit or a default enabled set. Design for an extensible catalog and independent per-chart selection/settings. A searchable selector may suit the broad catalog, but no new control or indicator is authorized for implementation until its design is discussed. Drawings remain optional/on-demand in the proposal.

## On-chart Indicators/settings first trial

Owner approved trying the proposed panels. Implemented [panel plan and persistence contract](shared-chart-preferences-plan.md). Initial six optional indicator types, Material bottom sheet on mobile/right drawer on desktop, account-backed controls, versioned private per-user file storage, current-view/history preservation and independent active chart timeframes. Drawings and named templates not added. Overnight candle connection and broader catalog remain future work.

Focused calculation/schema/store/API checks26pass, including cross-account isolation, stale revisions, owner-key mismatch, standard mutation guard rejection and oversized/invalid bodies. Focused chart TypeScript passes; targeted chart/panel/hook/service/API lint passes after replacing a synchronous effect state initializer with a guarded one-time state initialization. Browser first warm run timed out closing a panel; isolated close/open then completed full save/reload/symbol test passed. A subsequent test harness used fetch Response.status as a method and was corrected; it was not an app failure. Qualified browser run: mobile panel opens/adds/removes SMA, saves grid change, reload restores account SMA/grid state, TGE retains SMA; desktop settings drawer400px; zero JS errors. Temporary isolated preview preference changes restored after testing. Final integration: all six studies render together; line/UTC/light/manual/log settings save and render. One combined navigation run timed out waiting for drawer dates; fresh isolated full-study/manual/log drawer passes with Nov6/Nov7 UTC labels and0JS errors. Separate two-chart desktop check saves TGE5m while NWGL remains1m, both aria-pressed true, save200 and0JS errors. Final suite37tests across6files passes; focused UI/API/store/tests TypeScript0errors and targeted lint pass. UI screenshots inspected for mobile sheets and desktop400px drawer. No full production build run against the mixed working tree. Owner visual approval pending.

## November9 live-data correctness follow-up

Owner now wants this shared chart included for the two existing private accounts, superseding its earlier release exclusion, but has explicitly placed ALL deployments on hold until ready. Current source restricts the new `/charts` workspace and settings API to that existing private access check; other users retain the embedded chart. Work, qualification and remaining daily/latency/browser boundaries are tracked in [the consolidated repair ledger](alpaca-split-and-chart-correction-20261109.md). Active intraday candles now build from eligible trades with startup-history/stream overlap deduplication and official closed-bar reconciliation. No chart-specific renderer copies were created. No preview or hosted change in this slice.

Daily live correction and source browser qualification now pass. Daily charts have a dedicated trade-built Eastern-day stream with daily SIP eligibility, volume overlap deduplication, immediate date reset and bounded complete backfill. The real shared renderer passes isolated Chromium checks for all six timeframes, live OHLCV changes, daily source selection, saved indicators across symbols and cleanup. Combined correction suite59files/400tests passes. See the [full local correction receipt](alpaca-split-and-chart-correction-20261109.md) and [prepared Help copy](shared-chart-help-draft.md). No installed/production change.


## November 10 — standard indicator completion

VWAP, configurable multiple EMA/SMA lines, RSI, MACD and Bollinger Bands are technically complete for the owner-clarified standard scope. Calculation, current-candle display, practical settings and account persistence pass all six timeframes. Three complete QA inventories per indicator were executed; the first’s obsolete test expectations were corrected and the final two inventories are clean. See [final QA evidence](chart-indicator-final-qa-20261110.md). Price-only scaling and shared desktop/mobile date/crosshair fixes also pass. Help draft updated; existing public Help registry unchanged. Owner visual review and release remain separate. No production build against the mixed checkout, no push/deploy/preview change.

## November 10 — multiview planning queued after scanner repair

Scanner repair deployment and sustained reference qualification are complete. Owner requests main-page and scanner-drawer multiview for up to four total charts, combining multiple tickers with multiple timeframes per ticker. See [owner review proposal](shared-chart-multiview-plan.md). Layout approval remains pending; no chart implementation, preview or hosted changes made.

## November 10 — multiview owner preview ready

Owner approved implementation and QA before private preview. Main chart and scanner drawer now use the same shared chart renderer in up to four panels: one ticker/multiple frames, several tickers, or mixed 2+1/2+2 groups. Main/scanner layouts save independently per account, duplicate frames and fifth panels are prevented, and drawer details remain one tab per ticker. Dark chart ticker labels use the existing orange theme token at the owner's request.

[QA record](shared-chart-multiview-qa.md): 19 focused tests, zero projected-source TypeScript diagnostics, clean targeted lint, and 25 real browser checks passed including private Tailscale HTTPS and phone behavior. Existing dashboard-template baseline failures are separately recorded. The authorized private preview uses isolated static scanner/news/levels fixtures and real read-only Alpaca candle delivery, with workers disabled. Source checkpoint 7186aaee4062a81405c857dbf7fb92c0e404b62b is preserved on codex/chart-multiview-implementation. Owner visual approval pending; no push, production deploy or gateway change.

## November 10 — mobile Tabs/Stack setting

Owner approved mobile users choosing Tabs or Stack. Mobile Multiview settings now save that choice per account/workspace. Stack includes all configured tickers and timeframes vertically; Tabs retains the selected ticker's timeframe stack. Four-panel limit and desktop grid remain unchanged. Existing saved layouts load as Tabs; ticker/chart edits preserve the setting. [QA record](shared-chart-multiview-qa.md): 20 focused tests, clean targeted types/lint, ten mobile/desktop/drawer browser checks and a real-data four-chart performance probe pass. The probe shared three streams across four charts and measured responsive scrolling; physical-phone owner acceptance remains pending. Private preview updated, no production change.

## November 10 — independent landscape layouts

Owner approved Portrait Tabs/Stack and Landscape Tabs/Stack/Grid, saved independently per workspace/account. Landscape Grid shows two columns with extra charts in the next scrollable row. Short-screen height is corrected so the main chart workspace and final row remain within reach; wider landscape phones receive the same compact behavior. Existing layout data is preserved. Shared chart instances and data connections remain in use. [QA record](shared-chart-multiview-qa.md): 21 focused tests, clean targeted types/lint and ten rotation/grid/scroll/desktop/drawer browser checks pass. Private preview updated; owner physical-phone visual review pending. No push or production deploy.

## November 10 — compact main-chart mobile controls and Focus

Owner-approved trial is ready in the private preview. Mobile main chart now uses a 44px workspace row, search dialog, layout/count icon and Focus action. Per-chart compact toolbar has ticker, direct timeframe and collapsed options. Focus fills the viewport and retains exit/dashboard navigation. Shared renderer remains the only chart implementation; scanner drawer and desktop retain current controls. Header height styling is chart-scoped, without editing shared shell source. [QA record](shared-chart-multiview-qa.md): 21 focused tests, clean targeted types/lint and eleven browser workflows pass. Loaded landscape screenshots reviewed for normal/focus canvas fit. Owner phone review pending; no production deploy/push.

## November 10 — two-row mobile chart trial

Owner-approved mobile main-chart trial now combines dashboard navigation/search/Multiview/Focus in one page toolbar, with Notifications/Account/Help in page options. Tabs integrate into the first chart toolbar instead of a separate selected-ticker row. Stack/Grid retain chart labels. Desktop, other pages and scanner drawers restore their normal controls. Shared shell source unchanged. [QA record](shared-chart-multiview-qa.md): 21 focused tests, clean targeted types/lint and sixteen browser workflows pass, including all relocated actions and normal-header restoration. Private preview ready for owner phone review; no hosted release.

## November 10 — mobile menu icons

Owner-requested account icon and chart gear replace the two ellipsis icons in compact main-chart controls. Existing menus and 44px targets verified in the mobile browser; targeted lint clean. Private preview updated, no hosted release.

## November 10 — remember open chart views

Owner-approved view memory now restores per-chart zoom, pan and compatible manual price scale when switching ticker tabs, navigating dashboard pages or reloading. Browser storage contains only small bounded view snapshots, scoped per account/workspace/panel/ticker/timeframe/session. Hidden charts remain unmounted; candles reload from the provider. Explicit chart/ticker close or replacement clears its snapshots, with protection against late unmount writes. Older history restoration and adjustment-date guards reuse existing data boundaries. [QA record](shared-chart-multiview-qa.md): 36 focused tests, clean targeted types/lint, eight real-data restoration/close workflows and sixteen UI regression workflows pass. Private preview updated; owner phone review pending. No hosted deployment.


## Default candle density trial — 2026-11-10

Replaced fixed initial 240/100-bar windows in the shared renderer with timeframe-specific pixel spacing (9/10/10/11/11/12px) measured against actual plot width, plus three right-side slots. Initial manual price range uses the corresponding visible slice. Saved/restored views retain priority, sparse histories keep readable spacing, and existing historical loading remains intact. Focused tests, typecheck, lint and 12 real-data phone/desktop interval checks pass. Help draft updated; public guides remain unchanged during private trial. Owner review pending; no production deployment.

## November 11, 2026 — Public chart attribution

The shared chart renders without a credit link or information card. The public `traderslink.pro/attributions` page carries the exact v5.2.0 upstream notice and links to TradingView. The main domain forwards the route to Platform, which renders the page with the homepage navigation and footer.

## November 11, 2026 — Ticker tab alignment

The chart workspace lays out equal-width ticker tabs from the left. Each ticker has its own close button, and the selected tab has an orange border on all sides. The row can scroll on narrow screens.

## November 11, 2026 — Indicator readouts and chart controls

The chart shows compact, color-matched values grouped by indicator. The indicator name opens Settings, Hide details and Turn off. The Indicators drawer can restore either state. Display choices stay in memory for the same open chart across tab changes, and closing or replacing a chart clears them. Saved indicator configurations and presets continue through the existing account preferences editor.

The built-in presets use distinct line colors. Price-scale indicator labels default off. Chart settings applies the label setting to all indicators, and Style can override individual labels.

VWAP keeps its last valid readout on no-trade halt slots. Refreshes of a valid historical seed run silently, and the next real candle updates the readout after trading resumes.

VWAP reuses validated seeds and the last same-day readout per account and calculation settings across chart tab switches and browser reloads. Live candle reconciliation updates the readout after history catches up.

## November 11, 2026 — Signed-in Charts access

Local candidate opens the chart workspace and chart-only data and preference endpoints to signed-in Platform users. Scanner pages, results, and scanner layout access keep the existing allowlist. Live access remains pending confirmation of member-facing Alpaca data rights.

## November 12, 2026 — Charts performance QA

The signed-in live browser opened one and four charts on desktop, mobile portrait, and mobile landscape. The four-chart layout used four symbols and four timeframes. Panning and scrolling reached each chart and no chart API returned an HTTP error. The mobile runs used 4× CPU throttling. The test layouts were scoped to the QA page and did not replace the account's saved tabs.

Profiling identified timezone conversion for contiguous candles and a second session-filter pass after rendering. The preview skips timezone conversion when there is no gap and uses the displayed series to determine the empty-state message. All 19 focused candle and session tests passed. A synthetic comparison across all six timeframes preserved all output, including the fall DST boundary and carried slots. The median one-minute display preparation time for approximately 8,400 input bars fell from 51 ms to 2 ms in the same Node process. This measures the function only. No production deployment was requested.

The preview rendered one and four charts in all three viewport sizes with no chart API HTTP errors. Mobile portrait stacked four charts in a single column and landscape showed two columns with a scrollable second row. The development preview still showed mobile startup stalls. Its timings do not establish a production page-load improvement.

### Mobile startup follow-up

Portrait and landscape CPU profiles showed substantial development-mode React work during startup. Chart preferences and indicators now load on first use, and closed mobile settings menus no longer stay mounted. The main chart workspace shares the preferences fetch, revision, and save queue across its panels. Standalone charts retain their existing preferences path and share in-flight reads. The chart controls and settings are unchanged, so the existing help instructions still apply.

Final preview QA covered one and four charts on desktop, portrait, and landscape. Each used one preferences request and recorded no API errors. Both drawers opened and closed in each four-chart layout. All 29 focused tests and targeted ESLint passed. Earlier portrait testing recorded a transient candle gateway 429 that did not recur in the final matrix. The longest main-thread startup task remained around two seconds on both 4× throttled mobile layouts, including single-chart controls. The changes reduce duplicated work, but the development preview still stalls and the production effect is unverified.

### Initial candle request timing

A signed-in production portrait trace measured 293 ms to the navigation response, about 2.1 s before the four intended candle requests began, 2.0–4.1 s to response headers, and 21–40 ms to finish each download. The four decoded history responses totaled 3.27 MB. The trace also showed an aborted NWGL history request before the saved layout was applied.

The preview waits for the saved workspace before mounting charts and starts history alongside the Lightweight Charts import. It retains the same initial and older history windows, saved view restoration, and live reconciliation. All four mobile preview cases passed without chart API errors and no default ticker request was recorded. The development preview and changing upstream cache state make total timings unsuitable as a production speedup estimate. Focused lint and all 25 history, candle, calendar, and default view tests passed. Existing chart help still applies.

### Smaller initial candle window

Preview only. Charts from 1m through 1h without active indicators request seven calendar days first. An empty visible session falls back to the full request. Active indicators keep the original history for warm-up. The 4h and daily windows remain unchanged. Saved views can retrieve the full history when their anchor predates the recent page. Same-day stream recovery uses the recent window for eligible charts and the existing rollover and adjustment handling remains in place.

One and four charts passed portrait and landscape preview checks, both with and without EMA. The saved older view restored its date. The first four candle payloads totaled about 1.95 MB decoded compared with 3.27 MB in the earlier full-window trace. SPY returned 5,433 recent bars versus 9,176 full-window bars and the same latest bar. Its older cursor returned 13,774 bars with no overlap. The browser gesture did not reach the history boundary in automation, so verification of that trigger remains open. Fifty focused tests and targeted lint passed.

### Candle-first indicator startup

The preview now draws recent candles before requesting full indicator warm-up for 1m through 1h charts. It defers study calculations until full history arrives, merges that history without changing the viewport anchor, and retries failed warm-up without clearing the candles. Saved older anchors and sparse-history fallback still use the existing full-history paths. The 4h and daily windows remain unchanged.

One and four charts passed mobile portrait and landscape in replay with EMA 20. Candles were usable before the reading appeared in every case. Identical full-history fixtures produced matching final EMA readouts with and without a shortened first response. The replay intentionally delayed the full response, so the gap between candle paint and the EMA reading is not a measured live speedup. Focused lint and 21 history and saved-view tests passed. Existing Help Center instructions still apply.

Preview follow-up exercised all six study types together with one and four charts in both mobile orientations. Candles displayed while full history was held. All 15 displayed readings per chart matched the full-history replay, including monthly VWAP and its first standard deviation bands. The initial four-chart run encountered a temporary VWAP seed 503 while the gateway was busy. Page-local seed concurrency now matches the two-request gateway capacity. The final eight browser cases returned no chart API errors, and 135 VWAP tests and focused lint passed. Help Center instructions remain applicable.

### Warm-up refresh race

A reconnect could start recent history before the candle-first warm-up timer ran. The busy handler retained only a generic refresh, so the warm-up request was lost. While a chart has painted candles and still needs indicator history, every refresh now requests full history. The scheduled warm-up skips work if a refresh already started it. Recovery keeps using the same path.

Preview browser QA injected the reconnect immediately before the warm-up callback on first navigation and browser reload, with one and four charts in portrait and landscape. Candles painted while full history was held. All six indicators populated and the final readings matched the full-history replay. No chart API errors occurred. Focused lint and 76 tests passed. Existing Help Center instructions still apply.

### Mobile Multiview viewport loading

The main chart workspace starts substantially visible mobile panels first. After the first candles arrive, or when scrolling begins, it starts panels within 240 px of the viewport. Mounted panels stay mounted to retain chart state and live subscriptions. The existing chart controls and Help Center instructions still apply.

Private Chromium replay tested four charts in 390 × 844 portrait and 844 × 390 landscape at 4× CPU throttling with all six indicators enabled. The first usable chart and scroll waits were measured on each layout. The final indicator readouts matched eager loading and no chart API errors occurred. Rapid scrolling immediately after first paint can still outrun prefetch. Cold development compilation and variable startup timings preclude a production speedup estimate. Targeted lint and 20 focused tests passed.

### VPS candle cache preview experiment

The gateway reuses a complete minute-history prefix within the existing 30-second freshness window and refreshes a five-minute overlap. The original prefix age is retained so repeated requests cannot extend its freshness indefinitely. Only the same symbol, timeframe, and split adjustment date can share a prefix. The existing 32-entry and 150,000-bar caps apply. No disk cache is used.

The private VPS replay ran four eager charts with all six indicators in portrait and landscape. Repeat requests advanced the window by a minute. Upstream fixture bars fell from 53,340 to 44 per layout, and all 15 displayed readings on every chart matched. The isolated four-request recent history replay took 596 ms cold and 217 ms on repeat with simulated upstream latency. The development browser did not show a consistent first-candle improvement. Peak observed process RSS was about 157 MiB and sampled heap growth from the empty cache was at most 18 MiB. This is a four-chart replay measurement and does not establish production memory demand or latency. The app preview uses eager loading. The production gateway was untouched. Targeted lint and 56 tests passed. Existing Help Center instructions still apply.

### Browser candle snapshots

The private preview keeps up to four recent main-chart candle snapshots in browser memory, each capped at 20,000 bars and usable for five minutes on the same split-adjustment date. A returning chart draws the snapshot, reconnects its stream, and marks the chart Catching up while it fetches authoritative history. This experiment uses the full existing history request to preserve exact study warm-up and adjustment behavior. Chart controls and Help Center instructions still apply.

Four eager charts were tested with all six indicators in portrait and landscape. The replay corrected a bar and added a minute while away, and deliberately held the return history response for five seconds. Each chart drew before the response. The final candle-axis boundaries and counts and the displayed indicator readings matched a fresh load. Focused lint and 69 tests passed. Timings characterize the controlled replay, not production.

### Short browser catch-up

The private preview can refresh a same-date, recent intraday snapshot with a five-minute overlap plus missed bars. The server bounds the request to 20 minutes and the client replaces the overlap while preserving the older history cursor. Daily, stale, rejected, or different-basis requests use full history. Existing chart controls and Help Center instructions still apply.

Four eager charts and all six indicators were exercised in portrait and landscape with fixed candle replay, including a corrected bar and a missed minute. Both final displayed readings and candle-axis boundaries and counts matched fresh loads. The short replay received 26 bars in the four catch-up requests. An additional full request was observed during the tab transition, so end-to-end gains were mixed. Focused lint and 70 tests passed. Preview only.

The follow-up trace identified the counted full response as the single-chart tab opened after the measurement to save the chart axis. The measurement now ends before that click. The initial stream connection also no longer queues a duplicate history refresh during cached catch-up; subsequent reconnects retain recovery. In the final preview replay, four charts with all six indicators returned exactly four short requests totaling 26 bars per orientation, versus 35,561 full-history bars. Candle-axis counts/ranges and displayed indicator readings matched fresh loads. All-indicator readiness took 3.77 s versus 4.01 s in portrait and 3.73 s versus 3.82 s in landscape. Development candle-paint timings varied. Lint and 70 focused tests passed.

### Rays, arrows, and channels

The shared drawing menu now has Ray, Horizontal ray, Vertical line, five arrow options, and Parallel, Flat top/bottom, and Disjoint channels. The tools use the same saved ticker drawings and canvas overlay as the initial tools. The placement menu closes immediately so the first anchor click reaches the chart.

Private preview verification with fixture candles covered placing and editing every new tool with one and four workspace charts, timeframe changes, and reload. Drawing edits made no candle or stream requests. In the desktop browser test with four charts and 22 saved drawings, both idle and active channel placement held about 16.7 ms median frame intervals. Full TypeScript and focused lint passed. Owner review pending in the private preview.

### Fibonacci, range measurements, and toolbar visibility

The shared chart adds two-point Fibonacci retracement, three-point trend-based extension, Price range, Date range and Date and price range. Measurements use saved anchor prices and timestamps. The date label includes elapsed time and the bar distance on the active timeframe. Saved drawings remain keyed by browser account and ticker. Completed edits autosave the current set and the browser session retains up to 20 undo steps per chart editor.

Each chart starts with its drawing toolbar hidden. Chart options can show or hide it for the open chart. Chart settings saves an account-wide Always show drawing toolbar preference. Toolbar visibility stays outside the market-data effect, and hiding it leaves saved drawings visible. The private HTTPS preview needed to forward the existing same-origin mutation headers for its chart preferences route. That preview-only correction is outside this source commit.

Preview QA used sample candles. Desktop single-chart and four visible workspace charts passed marker placement, editing and persistence for all five tools, with no additional market-data requests from drawing or changing visibility. The four-chart browser recorded 16.7 ms median and p95 frame intervals at idle and during Fibonacci extension preview. Mobile portrait passed touch placement and editing in the single chart and in the four-tab workspace. Full TypeScript, focused ESLint and 18 focused tests passed. Owner review pending in the private preview.

### Brush, Highlighter, and drawing autosave

Brush and Highlighter share the drawing primitive. They store time/price points, repaint in one animation frame callback during a drag, and store one completed stroke with bounded point density on release. The Highlighter uses a wider translucent stroke. Both use the existing ticker-specific browser storage and share the existing editing and undo controls.

Chart settings groups toolbar visibility and the account-wide drawing autosave switch under Drawing tools. Autosave defaults on. When off, each ticker's edited set stays in the current tab until Save drawings writes it to browser storage. Previously saved drawings open as usual. Both switches stay outside the market-data effect.

Private desktop preview with sample candles verified brush and highlighter rendering, edit persistence, refresh and timeframe changes, manual saving and unsaved refresh behavior. One and four visible charts held about 16.7 ms median frame intervals while drawing and at idle, without extra market-data requests. Focused tests, ESLint and TypeScript passed. Private preview review only.

### Path, Circle, Ellipse, and Triangle

The shared chart supports a point-by-point Path with an arrow at the last point, a center-and-radius Circle, a rotatable Ellipse with two axis endpoints and a width anchor, and a three-corner Triangle. Finish path, double-click, and Enter complete a path. Each drawing shares ticker storage, autosave, manual save and the existing drawing editor.

Private desktop preview QA with sample candles verified all four tools with one and four visible charts, all three path completion controls, timeframe switching, refresh, independent ticker storage, and manual save with autosave off. Four charts held a 16.7 ms median frame interval at idle and during path preview with no extra market-data requests from drawings. Focused drawing tests, ESLint and TypeScript passed.

### Rotated rectangle, Polyline, Arc, Curve, and Double curve

The shared chart now draws three-point rotated rectangles and circular arcs, open or closed polylines, and quadratic or cubic curves with editable control points. Polyline can finish open by double-click, Enter, or Finish polyline. Click the first vertex or use Close shape to create a filled polygon. All five use the existing ticker drawing store and manual save when autosave is off.

Private desktop QA used sample candles with one and four visible charts. It covered placing and editing all five tools, selecting and dragging a curve from its stroke, opening and closing polylines, ticker isolation, timeframe switching, refresh, and manual save. The four-chart median frame interval was 16.7 ms both at idle and during Double curve placement, with no extra market-data requests. TypeScript and focused ESLint passed. Preview only.

### Note, Anchored note, Callout, and Price label

Note follows the selected chart price and time. Anchored note is positioned relative to the visible price pane, so it stays in place during chart zoom and pan. Callout has independent pointer and text box anchors, and Price label formats the selected price automatically. Text annotations can be cancelled before they enter the drawing store. All four use the existing per-ticker drawing state and autosave preference.

Private desktop QA with sample candles passed for one and four charts. It exercised editing and dragging, pinned position during zoom, timeframe changes, ticker isolation, autosave, manual save, and refresh behavior. Idle and callout-drawing median frame intervals were 16.7 ms with four visible charts, and drawings sent no additional market-data requests. TypeScript and focused ESLint passed. Preview only.

### Price note, Signpost, Comment, and Flag mark

Price note attaches an automatic price and optional text to a movable box. Signpost keeps its label above or below the pin on the same bar. Comment uses a compact speech bubble, and Flag mark places a color-editable flag without a text editor. All four share ticker storage, autosave, manual save, and drawing undo.

Private desktop QA with sample candles covered placement, rendering, editing, ticker isolation, timeframe switching, refresh, and manual save with autosave off on one and four charts. The four-chart median and 95th-percentile frame intervals held at 16.7 ms while previewing a signpost. Drawing did not fetch extra market data. Focused ESLint and TypeScript passed. Preview only.

### Long and Short position drawings

Place entry, target and stop directly on the shared price pane. The target placement defines the width. The drawings show green reward and red risk zones, prices, percentages and reward in R. Long and short enforce the appropriate target and stop sides during placement and editing. The existing ticker store handles autosave and manual save.

Private desktop QA with sample candles verified one and four charts, invalid placements, labels and ratio, moving a saved position, ticker isolation, timeframe changes and refresh in both autosave modes. Four charts held a median and 95th-percentile frame interval of 16.7 ms at idle and while previewing the stop, with no extra candle or stream requests. Six focused tests, ESLint and TypeScript passed. Preview only.

### Position forecast and Bars pattern

Position forecast marks an entry and a later target, showing the price change, elapsed time, and target status from loaded traded candles. Bars pattern takes an OHLC snapshot of a selected range and lets the user place or move the copy. Each drawing uses the existing ticker store and the same autosave and manual save rules. The tools consume the chart's existing candle data.

Private desktop preview passed with one and four visible charts. QA covered placement, invalid selections, rendered bars and forecast readouts, moving a copied pattern, placing a pending forecast, ticker isolation, timeframe changes, manual save and refresh. The four-chart median frame interval was 16.7 ms at idle and while placing a forecast, with no extra market-data requests from drawings. Focused ESLint, TypeScript and eight Vitest cases passed. Preview only.

### Ghost feed and Projection

Ghost feed draws hypothetical candles between two chosen time and price points. It stores the candle count and the average range of up to 20 preceding traded bars so the drawing stays consistent across refreshes and timeframes. Projection draws a shaded three-point region from a starting price to a later deadline and target, with the target price, change and duration. Both use the existing ticker store and autosave rules.

Private desktop preview QA with sample candles passed with one and four visible charts. It verified placement and backwards Ghost feed, invalid selections, drawing beyond the last candle, ticker isolation, timeframe changes, autosave, manual save and refresh. Four-chart median and p95 frame intervals stayed at 16.7 ms while previewing ghost candles, with no additional market-data requests. Nine focused tests, ESLint and TypeScript passed. Preview only.

### Anchored VWAP and Fixed Range Volume Profile

Anchored VWAP uses the chart's loaded traded candles from the selected anchor, with HLC3 weighted by volume and no session reset. Fixed Range Volume Profile estimates price distribution by splitting candle volume across 24 high-to-low price rows and highlights the point of control and the 70% value area. Both use minute history already loaded on intraday charts and daily history on daily charts. Saved anchors are ticker-specific, with the fixed range retaining the selected end bar's duration across timeframe changes. Drawing source preparation is lazy and adds no candle requests.

Private desktop preview QA with sample candles verified placement, rendered values, ticker isolation, timeframe changes, autosave and manual save across refresh with one and four charts. Anchored VWAP matched an independent candle calculation. Panning with both drawings visible held 16.7 ms median frame intervals with one and four charts, and the four-chart placement test measured 16.7 ms at median and p95. No extra market-data requests. Eleven focused tests, ESLint and TypeScript passed. Preview only.

### Anchored Volume Profile and Regression Trend

Anchored Volume Profile extends from a chosen bar to the latest loaded traded bar, stays pinned at the right edge during panning, and reuses the Fixed Range Volume Profile candle-based estimate and 70% value area. Regression Trend fits a line to traded candles over the selected range on the active timeframe, preserving carried slots on the time axis without including their prices in the fit. It defaults to Close and two residual standard deviations per side. The drawing editor allows a different source and separate deviation settings, including zero to hide a band. Both save by ticker and use drawing autosave and manual save.

Private desktop preview QA with sample candles passed with one and four visible charts. It covered right-edge pinning while panning, a simulated streamed candle changing the profile's point of control, regression settings and invalid deviation handling, ticker isolation, timeframe changes, autosave, manual saving and refresh. Panning median frame intervals were 16.7 ms and p95 was 16.8 ms with both tools visible in either layout. No extra market-data requests. Thirteen focused tests, TypeScript and focused ESLint passed. Preview only.

### Pitchfork, Schiff Pitchfork, Modified Schiff Pitchfork, and Inside Pitchfork

All four tools use three time/price anchors with editable parallel rails and a dashed median. The median follows the corresponding TradingView Auto Pitchfork geometry. The drawings project forward and share the existing ticker-specific drawing store and autosave or manual-save controls.

Private desktop preview QA with sample candles passed with one and four visible charts. It covered placement and color editing for each variant, distinct rendered median slopes, timeframe switching, ticker isolation, refresh, autosave and manual saving. Median and 95th-percentile frame intervals stayed around 16.7 ms at idle and while panning with the drawings visible. Drawing and panning did not trigger extra market-data requests in the measured runs. Fourteen focused tests, TypeScript and focused ESLint passed. Preview only.

### Gann Box, Gann Square Fixed, Gann Square, and Gann Fan

All four tools use editable time and price anchors and share ticker-specific storage and autosave. Gann Box draws a four-section grid with optional diagonals. The squares include a five-section grid, fan angles and arcs. The fixed version starts at a 1:1 visual ratio and preserves its proportions during resize. The regular square can be resized freely or with Shift to preserve its proportions. The fan extends nine angles from the first point, with the second point setting its 1/1 angle. Each tool uses the shared color control and its applicable layer toggles.

Desktop QA with sample candles verified placement and styles with one and four charts, fixed-square resizing, ticker isolation, timeframe switching, refresh, autosave and manual save. With Gann drawings visible, median and p95 frame intervals held at about 16.7 ms while panning, with no additional market-data requests. Touch placement and settings also passed in mobile portrait and landscape. Sixteen focused tests, TypeScript and targeted ESLint passed. Preview only.

### Fibonacci Channel, Fibonacci Time Zone, Fibonacci Speed Resistance Fan, and Trend-Based Fib Time

The channel projects parallel levels from a two-point baseline and a third point that sets the 1.0 boundary. Time Zone uses the two anchors to space Fibonacci sequence markers, and Trend-Based Fib Time projects ratio markers from its third anchor. The speed resistance fan projects time and price retracements from the same origin. The tools share ticker storage and manual saving when autosave is off. Each exposes the applicable drawing settings, including channel extension, fan reversal and grid, and time guides.

Desktop QA with sample candles verified geometry, invalid point handling, style edits, timeframe switching, ticker isolation, refresh, autosave and manual save with one and four charts. Median and p95 frame intervals held around 16.7 ms while panning, including with drawings visible on all four charts. Drawing and panning made no additional market-data requests during the measured runs. Touch placement and settings passed in mobile portrait and landscape. Nineteen focused tests, TypeScript and targeted ESLint passed. Preview only.

### Fib Circles, Fib Spiral, Fib Speed Resistance Arcs, and Fib Wedge

Fib Circles uses two opposing corners and can be constrained to round circles with Shift. Fib Spiral uses its center and a directional anchor with golden-ratio growth per quarter turn and a counterclockwise option. Speed Resistance Arcs use the first anchor as center, with a full-circle option. The Wedge uses a third anchor for its second edge, with the outer arc passing through the end of the first edge. The four tools use the shared drawing editor and ticker storage and respect the existing autosave setting.

Desktop QA with sample candles verified geometry and style changes, ticker isolation, timeframe changes, refresh, autosave, and manual save with one and four charts. Panning median frame intervals were about 16.7 ms, with a p95 of 16.8 ms with drawings on all four charts. Drawing and panning added no market-data requests during the measurements. Touch placement and settings passed in mobile portrait and landscape. Twenty-two focused tests, TypeScript and targeted ESLint passed. Preview only.

### Drawing catalog and review

The shared chart menu organizes 91 tools into six groups. The final addition covers Info Line, Extended Line, Trend Angle, Crossline, Pitchfan, the five Elliott wave variants, XABCD, Cypher, ABCD, Triangle, Three Drives, Head and Shoulders, three cycle tools, Sector, Arrow Marker, Pin, Table, Icon, Sticker and Emoji. Patterns are placed manually and show measured ratios where applicable. Icons, stickers and emojis use an included set. Scope follows the drawing tools and chart actions in the [Advanced Charts catalog](https://www.tradingview.com/charting-library-docs/latest/ui_elements/drawings/Drawings-List/).

Drawing actions include temporary Measure, Zoom to range, Eraser, drag selection, lock, hide, repeat placement, weak and strong candle magnets, undo and confirmed removal by ticker. The last saved drawings are shared across chart panels for that ticker within the current browser. Chart view actions such as hide and lock apply to the view where they are set. The Help Center and private help draft explain the menu and saving controls. The preview uses sample candles.

Browser QA placed and saved all 26 newly added tools and exercised keyboard menu navigation, pin click, measure without saving, zoom, eraser, repeat placement, hide, lock, undo, and confirmed bulk removal. It verified ticker isolation, timeframe changes, refresh, and manual save with autosave off. Sample-data desktop panning held a 16.7 ms median and a p95 of 16.8 ms with one chart and 16.7 ms with four charts. The four-chart run stored 33 drawings and drew objects in each view. Drawing edits and the measured panning introduced no extra market-data requests. Mobile portrait and landscape passed the group-selection, drawing and hide/show flows. Twenty-four focused tests, TypeScript and targeted ESLint passed.

### Drawing tools full QA

The catalog generated from the drawing definitions contains 91 tools. Chromium browser checks placed each tool, verified its edited color painted on the chart, saved it, and verified it reloaded. All 91 passed in a single desktop chart, with four desktop charts open, and in touch emulation at 430 × 900 and 844 × 390. The single-chart run also selected and dragged each saved drawing. Input traces verified that touch strokes followed by Save persisted Brush and Highlighter colors. The test sends touch moves across consecutive frames to reproduce a normal gesture.

Fixed drawing edits overwriting work saved by another tab, visibility resetting when the toolbar closes or Measure opens, and fast drags dropping their final pointer position. Added coverage for undo preserving unrelated changes and manual drafts, ignored unchanged drawing edits in the undo history, and corrected dragging Anchored Volume Profile from the chart's right margin and applying Long and Short Position line colors.

Separate browser checks covered chart and drawer sharing by ticker, undo, erasing, locking, candle snapping, repeat placement, zoom, temporary measurement, confirmation before bulk delete, chart timeframe changes, and both autosave modes. Sample-data desktop panning measured 16.7 ms median frame intervals and a p95 of 16.7–16.8 ms with one and four charts. The measured pans made zero additional market-data requests. Forty-two focused tests, TypeScript, and targeted ESLint passed. The preview uses sample candles and mobile browser emulation.

### Drawing QA rerun

Undo now returns deleted drawings to their original stacking order while preserving drawings added in another tab. Escape closes the active drawing editor, discards an uncommitted note, and returns focus to Drawings. Escape inside the symbol picker closes the picker first. The existing Help Center workflow remains accurate.

The full 91-tool catalog passed placement, style, render, and reload checks with one and four desktop charts and in mobile portrait and landscape emulation. The single desktop chart also passed selection and dragging for every tool. The drawing and scanner drawer sharing workflows passed, including autosave, manual save, and recovery from a simulated browser storage error. Targeted checks covered a cancelled freehand gesture, invalid regression settings, and the return to 1m after visiting all six timeframes. Forty-three focused tests, targeted ESLint, and TypeScript passed. Desktop panning with sample candles held around 16.7 ms per frame with no additional market-data requests.

## Journal on the chart

The main Charts page and Journal Workspace share the on-chart Journal panel. See [Journal workflows and verification](chart-journal-progress.md).

## Weekly, monthly and yearly candles

The shared chart offers 1W, 1M and 1Y everywhere it is used. All four daily-based views share split-adjusted daily history and live daily updates. The new views aggregate in the exchange calendar, with Monday-start weeks and calendar months and years. Empty periods have no candles. The short, account-scoped browser cache holds up to eight daily history windows, and reconnect recovery can refresh from the source. VWAP on the new views uses the last daily calculation of each period. Future chart positions and drawing ranges follow calendar boundaries.

The isolated browser fixture tested four panes on one ticker. They shared one request for daily bars and one daily stream, and an injected correction reached all four candles. A simulated reconnect refreshed all four panes with one fresh daily request. Weekly and monthly fills across the fall clock change and yearly fills across New Year passed the Trade Analyzer drawer checks. Clickable marker groups retain the exact saved execution data. Fit trade restored both periods after panning, including the yearly check in mobile portrait emulation. All 420 focused tests, TypeScript and targeted ESLint passed. The browser tests used simulated market data. No deployment.

The QA rerun found that a single pane was reopening its daily stream on each timeframe switch. The stream now stays available for one second after its final subscriber detaches. The next chart can reuse the connection and its most recent bar during that interval, and a closed chart releases the unused connection. The isolated browser checks verified one connection through 1D, 1W, 1M and 1Y, current and historical corrections without double-counting volume, and one fresh shared request after a four-pane reconnect. Fit trade and exact fill details passed again on desktop, with weekly and monthly checked in mobile landscape and yearly in mobile portrait. The expanded chart suite passed 508 tests.

## Drawing Tools menu and optional left toolbar

Design Services opens Drawing Tools on every shared chart. The left toolbar defaults to hidden, can be shown for the current chart from Drawing Tools, and opens by default on accounts that opt into the existing toolbar preference. Both entry points share the same tool choices and drawing state. Desktop has Measure and Undo shortcuts. The compact rail scrolls the tool groups and keeps Drawing options and Close in reach.

Each of the 91 tools has a distinct outline icon. The tool submenus keep a separate sticky Back row with an arrow. Browser QA checked all 91 icons, keyboard and click navigation, drawing with the rail shown and hidden, undo, and the compact rail in mobile portrait and landscape with isolated market data. Opening, navigating and hiding the rail made no extra candle or stream requests in these checks.

## Indicator widths on the price chart

EMA, SMA, VWAP and Bollinger Band lines start at 1 px for every account. The price chart and Indicator settings ignore widths saved before this update, including old presets. The All charts section lets users set widths from 1 to 4 px and confirm replacing widths on their current overlays and in saved presets. Individual overlay adjustments can be made afterward. Lower-pane indicator styles are independent. Width-only changes use the live series options without rebuilding the chart.

Scoped TypeScript, targeted ESLint, and 42 focused tests passed. The shared chart browser fixture verified the exact 1 px and 3 px series options on desktop and four-chart mobile portrait and landscape. Cancel preserved the old value. Apply persisted the new value without recreating charts, restarting data streams or requesting more candles. Reload kept the confirmed width.

## Multiview in the Charts toolbar

The Charts page puts Multiview next to Add ticker view, before the ticker tabs or spacer, in the desktop and compact toolbars. Trading Workspace and Scanner drawer already group Multiview with their chart controls.

Chromium checked desktop, phone portrait including 320 px, and phone landscape with ten open ticker views. The relocated icon stayed beside Add ticker view, ticker tabs remained scrollable, and the menu opened by mouse and keyboard. Cancel left the saved layout alone and Apply saved the additional timeframe to the active ticker. Targeted ESLint passed.

## November 21, 2026 — Scanner and Shared Charts evidence

Source lane `codex/shared-charts-current-a3c-20261121` starts at `a3c372e7bf1acb3024ba421f2713363cb60ac63e`. The versioned chart evidence types and regular-session completed-candle helper live under `src/modules/market-data/chart-evidence/` with the synthetic replay fixture. The helper reuses the chart's existing bucket anchors and requires an authoritative accepted minute snapshot with verified coverage. Scanner and Charts agreed to use a full regular-only bucket in the primary replay and to label shortened complete buckets. The candle contract has no Watchlist dependency.

Focused Vitest passed 27 cases across the new completed-candle suite and the existing chart candle suite. The run held the common flock and exclusive QA marker, used one worker, and did not start an application server.

The candle-derived producer now takes a calendar-ordered snapshot and an explicit revisioned swing policy. It uses accepted candles only, resets across missing expected slots, and separates plain swing breaks, continuation and changes of character. The current strict tie handling is covered by fixture tests. The feature supplies no shipped swing defaults. Recompute the current snapshot after a correction and replace its events, allowing removed IDs to retract. The producer imports no Watchlist or indicator code. Focused Vitest passed 14 structure and completed-candle cases, and scoped strict TypeScript passed under both QA guards.

The shared renderer accepts resolved current and matched evidence. Structure markers bind to the accepted candle interval and revision and are shown only when the visible candle has the exact OHLCV. Levels use a separate price-pane primitive and preserve their original source frame. The standalone handoff component keeps the selected timeframe local and preserves saved Market Charts tabs and account defaults.

The owner-scoped saved Levels lookup uses a read-only connection and a bounded SELECT. It does not call the existing prune, quota or generation paths. The projector requires the exact map provenance, including price basis and input clock. Unknown basis, expired data and refreshed revisions remain unavailable. Focused overlay/Levels Vitest passed 13 cases, including isolated SQLite lookup, and scoped strict TypeScript passed for the renderer and standalone workspace.

Scanner's separate live history browser receipt confirms the same 240 real split-adjusted Alpaca SIP minutes and exact completed 4H AAPL OHLCV in the existing Scanner and Trading Workspace drawers. This qualifies the drawer candle baseline. The paired application acceptance still requires Scanner's authoritative candle adapter and authenticated match reference, the Charts route handoff, qualified saved Levels provenance, and replay through both entry points. Phone QA follows that replay. The chart guide will need to describe Structure and Levels when those controls are available.

The isolated paired Chromium replay subsequently passed in the Scanner evidence panel and standalone Market Charts. Both showed the seeded accepted 4H candle and the same Daily and 4H map zones. The full live expanded-match flow remains open.

The [private provenance amendment](shared-chart-levels-provenance-amendment.md) describes the accepted-series and Levels producer requirements. The Charts consumer now verifies saved v1 per-zone lineage against independent accepted records, including immutable source revision ID, digest, instrument, dataset, calendar, session and adjustment basis. It uses the actual post-computation clock and stored publication/expiry. Thirteen focused projection cases and scoped strict TypeScript passed. Real parity requires the genuine producer to publish the exact map before an eligible trigger starts. The map's saved revision and accepted candle input then drive one expanded Scanner result and the standalone handoff.

## November 27 — align the shared chart toolbar

The ticker field and Company Details stay together on the left. The timeframe and other chart controls align to the right. Compact charts reserve 2 px of padding above the controls and keep their existing control heights. The sticky Workspace close button remains reachable when the toolbar scrolls.

Isolated Chromium checked Market Charts single and four-panel layouts, Workspace desktop and phone, and Market Charts phone portrait and landscape. The chart toolbars measured 29–30 px. Ticker changes, Company Details and the timeframe menu passed. Scoped TypeScript passed.

## November 27 — drawing shortcuts, measurement and trade planning

Market Charts and the Trade Workspace chart share drawing pins saved with account chart preferences. The left toolbar stays closed by default and users open it from Drawings. Pins launch tools directly from the left rail.

Measure and the date-based range drawings show the total volume of the displayed candle buckets, including both endpoints. Carried prices add zero volume. The labels sit above candles and show when volume cannot be verified. Simple two-point lines, rectangles and ranges support drag and release. Drawing settings let users type precise line and zone prices and select visible timeframes. Drawings and their settings use the existing per-ticker browser storage.

Long and Short Position use an optional risk budget with the entered entry, stop and target to estimate whole shares, loss at the stop and profit at the target before fees and slippage. The estimate lives in the drawing settings as a pre-trade planning tool.

Scoped TypeScript and ESLint passed. Four focused test files passed 55 checks. Isolated Chromium exercised the actual Market Charts and Trade Workspace chart components using 330 captured POM premarket minutes from November 27. Five desktop and emulated mobile layouts checked range captions, drawing persistence, both trendline handles, exact price edits, timeframe visibility, pin persistence and position sizing. The two desktop views independently displayed 7,402,031 shares across the same six 15m candles from the 8:00 through 9:15 a.m. Eastern bars. The top toolbar measured 30 px across all five layouts. Browser checks used mocked account endpoints and phone emulation. No deployment was made.

## November 28 — Scanner result mini-charts

The shared mini-chart shows up to 60 completed split-adjusted candles plus the forming candle when it is available, from 1m through Daily. It uses the Scanner dataset and preserves sparse trading gaps. Visible charts take priority in the four-request history queue. Up to two nearby charts preload history, while charts outside the viewport pause. Returning after time away keeps the previous candles visible with a stale timestamp until catch-up.

Connected Moomoo Workspace keeps one native live ticker lease for the ordinary chart. A mini observes a same-page stream only when the symbol, native frame, connection generation and split-adjusted price basis match. Closing the last ordinary chart releases its stream. Other visible minis show the last historical candle timestamp and request bounded history about once per minute during the verified trading session. They use the same authenticated history route, and wait for Retry-After when the provider rate-limits the request.

Scoped TypeScript and ESLint passed. Four focused test files passed 31 checks under the VPS QA guards. The provider tests used controlled requests and stream events. Scanner owns the combined browser replay and live market-session review.
