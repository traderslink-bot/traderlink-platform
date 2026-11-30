# Personal Watchlists first release

## Build and use your lists

- Personal Watchlist is the home for a member’s own lists. The list selector shows each list by name. Members can add tickers directly, rename a list, remove tickers, create another list, or remove a custom list. Existing tickers and saved cards carry forward into My Watchlist. Watching Today is optional. The member explicitly chooses the default destination for alert adds.
- The Add to watchlist icon opens one shared dialog. Choose an existing editable list or create a named list and save the ticker in one operation. A failed save cannot leave an empty list. A repeat request cannot add a second copy, change destination, or restore a removed membership. Saving is separate from monitoring.
- A feature can show the signed-in member’s selected list without copying its tickers or using the alert default as a display preference. A removed list requires another selection.

## Integration for feature owners

The shared Workspace card is `PersonalWatchlistCard` from `@/app/(dashboard)/private-watchlist/personal-watchlist-card`. Pass `onOpenCompanyDetails(symbol)`, `onOpenChartDrawer(symbol)`, and optionally `onOpenWorkspaceChart(symbol)`, `renderPressRelease(symbol, news)`, and `renderMiniChart(symbol)`. The host supplies its chart/news handlers and a dedicated `watchlist:*` shared chart scope. Table view mounts a mini chart only for an expanded row. Mini Chart view mounts only rows intersecting the scroll region. Existing saved Workspace layouts and the Breakouts card catalog entry are owned by Workspace.

The card reads authorized lists, and saves ordering and a 500-character note on each list membership. Reorders are transactional and scoped to the list. Default ordering remains unchanged until edited, and notes alone do not reorder a ticker. Existing list rows receive an empty note and their previous display order. The two columns are part of the still-unreleased local migration 0226 draft. Requalify its changed checksum and schema on the final composition, or use a separate additive migration if 0226 has already been installed on the release target.

The app-wide standard is the **List +** icon (`PlaylistAdd`), the exact tooltip **Add to watchlist**, and the shared picker for choosing an existing list or creating a new one. Render the shared component so these stay consistent across features.
Import `AddToWatchlistButton` from `@/app/(dashboard)/private-watchlist/add-to-watchlist-button` and pass the ticker displayed by your feature as `symbol`. Render the icon beside the ticker, outside links and other buttons. Stop the enclosing row’s navigation when its controls are activated if your row uses a parent click handler. The picker loads current owned choices on open and checks the signed-in account again when saving. The server validates the symbol. This symbol-only path does not create a canonical instrument ID for price monitoring.

For embedded display, use `readPersonalWatchlistForFeature(listId)` from `@/src/modules/watchlist/server/member-watchlists/read-personal-watchlist-for-feature` in a server component. It returns the current name and active ticker symbols for the viewer’s selected list or `null` for an unavailable selection. Keep your own feature’s access check. Display preferences belong to the consuming feature. Use the existing pilot access adapter to decide whether to show the picker during the pilot, alongside the feature’s own access checks.

Personal Alerts uses `PrivateWatchlistListRepository.readEditableDefaultList`, `saveTicker`, `hasTicker` and `eventsSince`. Its server-side instrument resolver supplies canonical identity. Save and commit before attempting optional monitoring. At monitoring capacity, keep the saved ticker and report monitoring separately. Changes to one list must never cancel unrelated direct rules or rules for another list.

## Sharing surfaces

- Personal lists begin private. Sharing the selected list should use an explicit publish action and a preview of the list information the audience receives. Saving from any feature never publishes. Public projections must exclude private cards, Journal data, allowance and monitoring state.
- A Community’s member-shared lists belong to its connected server and are visible only with the appropriate membership and sharing permissions. Owner-curated server lists and the official TraderLink Watchlist remain separate products.
- The existing dashboard Community Watchlists plan and follow plan cover member publishing and watchlist-level follows inside TraderLink. The existing routes and permissions need to be verified as part of the selected release. Publishing a Personal list to either audience still needs a reviewed connection to those services. Release QA should cover unpublish and visibility changes, cross-server access, and follow/unfollow on the exact published list.

See [Community Watchlists Plan](community-watchlists-plan.md) and [Community Watchlist Follows Plan](community-watchlist-follows-plan.md).

## Integration and release checkpoint

Local source is based on `b52c123a`. Draft migration `0226_platform_private_watchlist_named_lists` uses the existing reservation at execution order 305 in that lane. Current released source includes News migration `0227_news_article_ingestion_memberships` at order 306. The Release Coordinator must allocate an append-only execution position against the installed ledger and qualify the five new member-owned tables against current account-erasure admission before selecting this draft for release. Preserve existing migration identities, applied ledger and data.

This branch retains the released two-account pilot in the page, actions and navigation. Release qualification must check both pilot identities along with ordinary and signed-out denial, and independently prove the eventual standalone member path with a real isolated paid account that has no Discord or Community membership before expanding access. Exercise the picker and management page in both themes, on desktop and mobile, and complete the Alerts capacity/removal walkthrough. A migration fixture or component check is not browser or hosted acceptance.

The local checkpoint passed 56 tests across six files covering repository behavior, existing allowances, direct action denial, pilot wiring, the dashboard template, and the migration file contract. Full TypeScript passed. Scoped ESLint reported zero errors and two existing dashboard-shell hook warnings. Browser and hosted QA remain open.

Help Center review found the existing guide describes the old Watchlist. Add the member-facing list and picker instructions alongside the source selected for launch once its surfaces are finalized.
