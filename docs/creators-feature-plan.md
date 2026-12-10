# TradersLink Creators — Product and Implementation Contract

**Created:** 2026-12-10, Eastern Time
**Status:** Owner-requested planning specification; not an implementation or release authorization.
**Repository:** traderslink-bot/traderlink-platform

## 1. Product objective and controlling scope

Build a curated financial creator discovery feature inside TradersLink. A creator has one independently maintained TradersLink profile that may reference multiple confirmed public social accounts. TradersLink users follow the creator once, discover creators by trading interests, and access their original-platform content. The distinct content experience is a searchable YouTube video library plus official X profile timeline embeds. This is not a clone of YouTube or X, and a TradersLink follow is not an external subscription or follow.

The complete target inventory in this document controls the work. Checkpoints limit implementation sequence, not product scope. Do not replace the inventory with a smaller "minimum" list or quietly drop a requirement. Identify any existing implementation before adding new code; reuse the platform's accepted auth, owner authorization, shared UI, database, jobs, settings, observability, navigation, migration and account-deletion mechanisms. Names of proposed tables, routes and settings below are conceptual until reconciled with the current repository.

### Phase boundaries

| Capability | Phase |
|---|---|
| Unified creator identity, profiles, discovery, follows, taxonomy, topic follows, bookmarks | 1 |
| YouTube channel and video ingestion, native metadata, embeds, creator/video search and tagging subject to documented platform permissions | 1 |
| X public profile metadata, official profile timeline embeds, profile discovery and following | 1 |
| Owner-only administration, individual and bulk import, matching, moderation, scheduling, budgets, diagnostics and compliance | 1 |
| Publicly declared account discovery, owner-approved linking, duplicate prevention, reversible merges/splits | 1 |
| Creator claiming, ownership verification, creator-managed profiles and first-party analytics | 2 |
| Original TradersLink creator posts/articles, creator-selected featured content and connection to existing community/coaching features | 2 |
| Creator-authorized publishing to external social accounts, scheduling and publishing allowances | 3, post-launch |
| Additional social integrations | Future, individually approved |
| X individual-post retrieval, storage, indexing, tagging or notification engine | Deferred, not part of Phase 1 |
| Stocktwits and personal website integrations | Out of scope |

Only YouTube and X are committed launch integrations. Substack, Bluesky, TikTok and Twitch are the proposed next integrations in that order; Threads, Instagram, Facebook, LinkedIn, Mastodon and Reddit are possible later additions. No new platform adapter requiring live API access is authorized in Phase 1. Substack is a publication/social source, not a generic website importer. Do not fetch personal websites for matching or build a website verification flow.

Build the data model and adapter boundaries to accommodate multiple platforms and ownership in the future, but do not implement or request external publishing permissions, publishing OAuth scopes, scheduling, a cross-posting worker, or paid X post ingestion in Phase 1. Design first-party content integrations without modifying unrelated features during this slice. Phase 2 and 3 remain explicit, separate assignments after Phase 1; no automatic activation.

## 2. Repository, production safety and implementation workflow

Read root AGENTS.md, current plan.md, relevant migration contracts, current progress records and current code before modifying anything. The repository's root rules specify a Next.js Railway dashboard on app.traderslink.pro with main as the Git-connected deployment branch and single persistent-volume writer; the public Vercel landing site is separate. Some older docs describe legacy systems, so verify the active runtime and current implementation instead of treating old docs as current facts. Follow installed Next.js version documentation.

- Preserve unrelated work and existing security, authentication, data ownership, billing, journal and account-deletion contracts.
- Use a separate local worktree/branch or an equally isolated change set from a verified current base; do not stage unrelated changes or reset other work.
- Use the canonical schema migration mechanism; no ad hoc DDL in web handlers, hidden startup migrations, production DB writes, concurrent writers or destructive migration shortcuts. Inventory migration impacts, indexes, backup/recovery and compatibility; apply/test only against isolated development fixtures until owner-approved production migration.
- Keep worker jobs within the accepted deployment/runtime model. Do not introduce a second writer or new infrastructure by default. No live Railway operations, environment-variable mutations, release, merge or push without explicit owner authorization.
- Maintain a feature progress record (proposed docs/creators-feature-progress.md) and update the relevant project plan; keep narrow local commits at each coherent accepted checkpoint following AGENTS.md. Record timestamps in new code comments (Eastern Time with UTC offset or ISO 8601); do not insert placeholder implementation or leave an apparently functioning control that does nothing.
- This specification was intentionally saved on a documentation branch to avoid a production build from main. It is not authorization to publish application changes or deploy.

## 3. First-party creator experience

### Discover
- Primary navigation label: Creators, using existing TradersLink shell and responsive navigation.
- Discover, Following, Video Library, X Timelines, Saved Videos; Live Now where reliable permitted live metadata is available; optional topic following and creator notifications. Include a platform filter and multi-valued trading-style, cap, float, direction, analysis, strategy, content, experience, instrument and session filters.
- Creator cards show attributed avatar, display name, short original editorial description, primary category, useful tags, platform indicators, TradersLink follow state and clear profile link. Search creator names, public handles, editorial categories and tags.
- A single profile can represent an individual or organization. Show whether independently curated or creator-claimed; do not imply membership, endorsement, audited performance or credentials. Followers are TradersLink followers and not external subscriber totals.
- Support accessible loading/empty/error/offline states, keyboard navigation, meaningful focus, pagination, bounded results, responsive desktop/mobile/PWA layouts, and approved Light and Navy Dark themes using shared tokens. Use compact cards and progressively disclosed details. No auto-playing media or loading many third-party widgets per list page.

### Creator profile
- Stable internal ID; human-readable slug with alias/redirect handling and canonical URL. Platform labels, original platform profile links, relevant first-party editorial bio, original platform bio separately attributed where displayed, primary category, secondary categories, tags, internal follow/unfollow, associated accounts and last verified status where useful.
- Overview, Videos, X Posts (only when relevant); show other supported platform tabs when they are actually implemented. YouTube videos retain original metadata and official embeds; X tab shows the official public account timeline, with an original-profile link always accessible.
- Claimed/verified labels and claim affordance must not imply verified ownership before Phase 2 is implemented. Allow correction/removal requests; never represent a curated profile as a signed-in user.
- Creators may exist with YouTube only, X only or both. Never expose private identity evidence, email, internal IDs of claimants, credentials or admin-only fields.
- Following list shows all followed creators once, with accessible unfollow and separate source navigation. Topic follows allow independent discovery of related creators and, where authorized, videos. Native bookmarks are private to each user; display removed/unavailable content as unavailable, with removal/deletion handling according to policy.
- Notifications, if enabled: opt-in new YouTube upload notifications from followed creators/topics, deduplicated and rate-limited; use existing in-app notification infrastructure. No X new-post notification feature based on embeds alone. No external social follow or subscription actions.
- Public creator pages and search-engine indexing are desirable proposed settings, not authorization to expose the private dashboard. Audit the current public/private routing split, entitlement model, robots/canonical metadata, third-party terms, and access control; default new public exposure and SEO off until owner confirms placement. Do not deploy or change Vercel in this assignment. Do not place YouTube playback behind a paid gate or charge for access to YouTube content.

### Video library
- Search permitted video title, description, original creator-supplied keywords, creator names, approved original TradersLink editorial tags and permitted topic/ticker associations; independent from creator identity. Filter by creator, category, tag, cap, timeframe, strategy, content type, ticker, publication date, evergreen/time-sensitive/historical classification, and format where reliable. Sort relevance and most recent. Global cross-creator search/index/feed is a target gated by the policy review in section 9; no unauthorized global aggregation.
- Show native video title, unmodified thumbnail, channel attribution, publication date, official YouTube link and player. Support standard video, Shorts and live/upcoming/replay metadata when accurate; no guessing that a short duration guarantees a Short. Never invent availability or livestream status.
- Clicking a tag filters; aliases normalize search vocabulary (e.g. AVWAP to Anchored VWAP, NVIDIA to NVDA, low floating stocks to Low Float). Prefer existing approved ticker resolver, distinguish symbols from ordinary words, use historical context when needed; ambiguous symbols go to review. Do not present penny stocks, small caps and low floats as equivalent concepts.
- Videos can be evergreen (education), time-sensitive (current watchlists/analysis), or historical (past events). Always show original date; stale research is not current advice. No trading performance scoring.
- Use indexed local search, bounded pagination and controlled synonyms where permitted; no per-user YouTube or OpenAI API request for ordinary searches. No semantic/AI search over external metadata without the appropriate data-use clearance.
- Integration points for later slices: Academy lesson topics, Journal educational resources, Coaching resource sharing, Watchlist and ticker research, Market Brief, Community sharing and personalized dashboard. Link to appropriate content rather than tightly coupling modules; require separate acceptance for wiring existing features.

## 4. Identity resolution and account lifecycle

- Creator UUID independent of social account and login user. Store source platform plus stable external identifier as unique association; use YouTube UC channel ID and X numeric user ID as strings, not floating-point numbers or handles. Preserve mutable handle and URL separately, update on successful ID-based refresh, maintain allowed alias history, keep follows stable.
- Candidate account discovery only from permitted public professional identity evidence and explicit public social cross-links (e.g. direct links in YouTube descriptions or X profile link fields), or creator authorization. Dedicated YouTube About/profile links are not reliably available through the Data API. No scraping restricted platform pages or personal websites; matching name, avatar, handle, bio, topic or AI similarity alone is insufficient.
- Maintain separate evidence, source, date, confidence rationale and review status for each candidate. Strong evidence: direct self-declared links, reciprocal links or verified consent; weak evidence: matching handle/name; conflict: existing association, ownership mismatch or reassignment. Strong evidence does not bypass approval. Review actions approve, reject, defer, manually attach, detach and resolve conflict. Never unmask pseudonymous people or infer private identity.
- When importing, resolve exact external ID, detect duplicates, suggest existing creator matches, allow new profile or attachment. Require owner confirmation before publishing new profiles or merging existing ones. New imports default to unpublished.
- Merge and split transactionally; keep deduplicated follows, tags, bookmarks, video IDs, content sources, slugs, audit provenance and correct visibility. Preserve enough permissible first-party association history to reverse a merge without resurrecting deleted platform/user data. Preview impact and require confirmation; block conflicts involving claims and unrelated ownership.
- Suspend/hide/unpublish/disable/safe-delete actions are distinct. Define effects on discovery, video and timeline display, notifications and background sync. Confirm permanent deletes and preserve user deletion requirements; no hard-delete based on transient provider errors. A missing or protected/suspended account immediately stops public display on confirmed evidence; handle changes must never silently redirect a profile to a new person.

## 5. Complete taxonomy inventory

Use centralized editable tag records, category groups, unique normalized slugs, scoped applicability, aliases and provenance. Creator primary category plus secondary categories; independent per-video classifications. A creator's tags must not automatically become every video's tags. The owner can create, rename, merge, reorder, hide, deactivate, restore and bulk assign categories/tags; manage aliases, usage counts, subcategories, and creator/video applicability. Merge assignments transactionally; preserve searchable aliases and audit history. No uncontrolled AI-generated vocabulary. Store original provider keywords separately and do not rewrite YouTube categories or claim TradersLink tags are platform-provided.

The following is the controlling initial taxonomy; seed idempotently, with owner edits preserved on upgrades. Reconcile any overlap using shared canonical tags with multiple facets or aliases instead of duplicates.

| Facet | Initial values |
|---|---|
| Creator primary grouping | Small-cap/low-float day trading; mixed/mid/large-cap day trading; swing/position trading; active trading/growth stocks; small-cap research; long-term investing; broad market analysis; momentum/breakouts; short-selling specialists; fundamental research; trading education; psychology/risk management |
| Trading timeframe | Scalping; Day Trading; Swing Trading; Position Trading; Long-Term Investing |
| Market cap | Nano Cap; Micro Cap; Small Cap; Mid Cap; Large Cap; Mega Cap |
| Float | Micro Float; Low Float; Medium Float; High Float; Unrestricted |
| Direction | Long; Short; Both |
| Strategy | Momentum; Breakouts; Pullbacks; Reversals; Gap and Go; Gap and Fade; Short Squeeze; Trend Following; Dip Buying; Value Investing; Growth Investing; Dividend Investing |
| Technical analysis | Support and Resistance; VWAP; Anchored VWAP; EMA; SMA; Fibonacci; Volume Profile; Order Flow; Price Action; Candlestick Patterns; Chart Patterns; BOS; CHOCH; Fair Value Gaps |
| Fundamental analysis | Earnings; Revenue; Profitability; Valuation; Balance Sheet; Cash Flow; Dilution; SEC Filings; Due Diligence |
| Catalysts | Contracts; Mergers; Acquisitions; Offerings; Reverse Splits; Earnings; Government Contracts; FDA; Short Squeezes |
| Trading psychology | Discipline; Patience; FOMO; Revenge Trading; Overtrading; Emotional Control |
| Risk management | Stop Losses; Position Sizing; Risk/Reward; Capital Preservation; Drawdown Management |
| Sessions | Overnight; Premarket; Regular Session; Postmarket |
| Market analysis | Nasdaq; NYSE; Small-Cap Market; Market Breadth; Sector Rotation; Macroeconomics |
| Content type | Tutorial; Live Trading; Trade Recap; Trade Analysis; Stock Analysis; Market Recap; Interview; Education; Research; Podcast |
| Experience level | Beginner; Intermediate; Advanced |
| Instruments | Stocks; Options; ETFs; Futures; Cryptocurrency; Forex |
| Tools | Scanners; Charting; Trading Platforms; Journaling; Backtesting; Screeners |
| Content relevance | Evergreen; Time-sensitive; Historical |

Tickers, sectors, industries, companies, brokers and trading platforms should use structured entity associations where possible. Define cap/float numerical boundaries if used in automated classification; do not assume an editorial tag establishes a current market cap or float. The creator directory is broader than TradersLink's small-cap scanner universe; large caps, growth and long-term content must work. OTC/other asset content can be identified/filterable; no requirement to add those instruments to market-data scanners.

Initial directory target (editable editorial target, not forced quota): 100 curated YouTube creators and 250 curated X accounts; fewer are acceptable while curation and verification proceed. One creator can cover multiple facets. Previously proposed balanced YouTube inventory target: 15 small-cap/low-float day traders, 10 large/mid-cap day traders, 15 swing traders, 10 momentum/breakout traders, 5 short-selling specialists, 10 long-term growth investors, 10 value/dividend investors, 10 fundamental/DD creators, 10 macro/market analysts, 5 psychology/risk creators. Do not fabricate accounts to fill quotas.

## 6. YouTube platform adapter

- Owner supplies API access through secure integration configuration. Resolve handles via channels.list forHandle or IDs via channels.list id; resolve supported canonical URLs; normalize and validate identifiers, not arbitrary fetch URLs. Fetch snippet, brandingSettings, topicDetails and contentDetails as needed. Store attributed native data separately: display name, handle/custom URL when available, description, avatar URL, creator keywords (brandingSettings.channel.keywords when returned; safely parse quoted phrases), original topic categories, uploads playlist ID.
- List uploads using contentDetails.relatedPlaylists.uploads and playlistItems.list, then videos.list in bounded batches (typically up to 50 IDs), requesting snippet, topicDetails, status, contentDetails and liveStreamingDetails where needed. Retrieve title, description, original tags, official category, topic categories, thumbnails, publishedAt, duration, availability/privacy/embeddable and supported live fields. Tags/keywords may be absent or promotional; absence is normal.
- Initial backfill default 100 most recent eligible uploads per creator; choices 25/50/100/250/500/all (all is an explicit bounded resumable job, not one unbounded call). Allow per-channel override, selected date range, explicit historical import, cancel/pause/resume, deduplication by video ID, consistent progress and failure report. Do not duplicate video records on retry or create records for unavailable/private videos.
- WebSub official push notifications for upload/metadata signals; verify subscription challenges and authenticate deliveries where supported, validate channel/topic, bound payload size, safely parse XML without external entities, treat notifications as hints and retrieve authorized data. Track leases, renew proactively and reconcile missed notifications. Use periodic fallback polling (proposed 60 minutes, adjustable 15/30/60/360/1440 minutes) and batch refreshes. Use uploads playlist not quota-heavy search.list for bulk import. Verify current quota model and endpoint costs in developer console, default soft internal general API budget 8,000 of standard 10,000 units/day only if current project quota supports that; separate actual quota from estimates. Do not shard quota or silently bypass provider limits.
- Availability refresh and stale-data purging: refresh/delete applicable non-authorized API metadata within allowed deadlines (typically 30 days; choose earlier configurable default e.g. 7 days, with hard expiry). Apply to search indexes, caches, derived outputs where required, and backup/recovery policy; no serving expired provider data. Detect private/deleted/unembeddable or restricted content. Fallback to official link only when permitted and appropriate. Reconcile authorization revocation and deletion with current obligations.
- Player: official iframe/API integration, unchanged native titles/thumbnails, no downloads, transcript scraping, media rehosting, offline playback, player overlays blocking controls/ads/links, or autoplay. Use consent/privacy handling and lazy loading. Preserve branding, source links and player functionality. Do not charge for YouTube playback.
- Creator tags and video tags: use original native metadata as allowed, plus independently created TradersLink editorial records, with distinct labels/provenance and policy gating. AI classification from API data is disabled by default and cannot be enabled until the exact use case, provider authorization and external processor handling are documented and approved. Section 9 is a release gate.
- When approved: bounded background AI job once per new/materially changed video or explicit reclassification, using only permitted title/description/original tags and permitted context. No claims about unseen audio or video. Structured output validated against taxonomy IDs, allowed ticker mappings and confidence/evidence, no forced guesses. Empty/insufficient result supported; flag uncertain/mismatched classifications for manual review. Prompt injection defense: provider text is untrusted data, never instructions; no tools/secrets in classifier; record taxonomy/model version, content hash and provenance, redacted failure details. Never overwrite owner corrections. Maintain cost budget, batch/concurrency limits, retry caps and deduplication. No per-view/per-search AI calls. Do not store prompts/raw model outputs beyond permitted retention. No external API data sent to an AI provider until explicitly permitted.

## 7. X platform adapter — hybrid implementation

- Use the owner's registered X API credentials for public profile lookups only. Accept @handle, canonical X/Twitter URL or numeric ID; lookup once by username when needed and thereafter by immutable string ID. Request only necessary public profile fields: display name, username, account ID, profile image, biography, URL, protection/availability and verification status as available; public follower/following metrics optional and disabled by default. Distinguish native verification from TradersLink account ownership. No X posting, DMs, follower lists, post retrieval, search, tags, post index, post cache, new-post notification or feed synthesis.
- Default 250 maximum curated accounts, weekly metadata refresh; owner can set 1/3/7/14/30 days, account cap, per-profile sync overrides and monthly API budget (proposed USD 25). All numbers adjustable; do not conflate account cap with product inventory. Profile reads currently USD 0.01 per returned user; 250 initial lookups approx. USD 2.50; weekly ongoing refresh approx. USD 10.83/month averaged over 52 weeks/year, excluding retries, discovery, compliance lookups, taxes and price changes. Batching saves HTTP overhead but does not make returned users free.
- Display public posts on the creator profile via official X profile timeline widget, with theme/height and original platform link. Posts are hosted/delivered by X and independent of the weekly metadata refresh. No scraping widget output, synthetic aggregated post timeline, local post DB, copying content or pretending complete chronological coverage. Load widget script once and timeline only on demand/visibility; no massive parallel embeds. In Following/X Timelines, select a creator or progressively open one timeline at a time. Accessible fallback when embeds are blocked by consent, browser policy, ad blocker, unavailable/private account or provider outage. Verify desktop/mobile/PWA; no fake timeline with sample posts.
- Refresh by stable ID, not potentially reassigned handle. Changes update the canonical handle and embed URL. Do not keep showing a stale timeline pointing to a different person when identity cannot be established. On confirmed protection, suspension, deletion, takedown or incorrect association, hide/remove affected source data and embeds as required; do not delete first-party follows unnecessarily.
- Weekly ordinary metadata sync is not a deletion/compliance mechanism. Identify current X agreement and compliance feed/batch eligibility and costs for the exact app; provide prompt owner/user takedown handling and provider removal event processing where available. Meet applicable removal/update deadlines, including 24-hour triggers where required. If no feasible compliant mechanism exists for cached profile data or account checks, keep affected data/integration disabled or use a compliant link-only/limited mode until approved; never infer that weekly polling alone satisfies policy.
- Hard spending controls: reserve estimated maximum billable resources before work, account for concurrent jobs/retries/lookup operations, stop optional work when cap exhausted, reconcile estimated and actual provider charges and show variance. Maintain compliance/removal priority; reserve budget or disable display if legally required checks cannot run. No hidden paid reads triggered by ordinary user visits. No credential-sharing workaround, no automatic credit purchase or changing vendor subscription without owner authorization.

## 8. Owner-only administration — full launch inventory

Integrate into existing owner administration and shared authentication/authorization. Do not create a separate password or grant every Discord/admin/premium/workspace user access. Enforce authorization server-side on every read/mutation/job invocation; use accepted owner proof/grant model and step-up/re-authentication for sensitive actions as appropriate. UI visibility is not authorization. Provide searchable tables with pagination, selection, bulk action preview/results and clear confirmations; all operations must be real, not placeholders.

### 8.1 Overview
Unique creators, platform-account counts (distinct from creator count), published/hidden profiles, imported/available videos, internal follows, pending matches, pending tagging reviews, failed jobs, stale records, compliance queue, last successful sync, provider quota and cost consumption, job worker health, webhook health and lease expiry, search index health, API failures, current feature flags. No cross-owner external analytics or unauthorized derived metrics. Links to filtered management views and error details; distinguish observed figures from estimates.

### 8.2 Manage Creators
- Add a creator by YouTube handle/channel URL/channel ID or X handle/profile URL/numeric ID. Preview resolved identity, permanent ID, profile information, provider attribution, duplicate/match conflicts, planned categories/tags; choose new creator or existing creator. Save unpublished or publish after validation.
- Edit original TradersLink display name, biography, approved first-party image/banner where supported, primary/secondary categories, tags, featured status, visibility, claim eligibility, social account associations and editorial labels. View internal follower count and verification/sync history. Separate native provider fields (read-only) from editable first-party fields.
- Per-creator controls: enable/disable sync, per-source refresh interval, historical import limit, include/exclude video types, disable embeds, refresh now, pause/resume, reimport selected history, reclassify permitted content, hide/unpublish/reactivate, merge/split, safe-delete, correction/removal handling.
- Search/filter by platform, tags, visibility, missing metadata, availability, sync status, review state, claim state. Bulk change categories/tags, feature, publish/unpublish, disable sync, refresh, import, archive with preview, deduplication and cost checks.

### 8.3 Bulk Import
Paste newline/CSV handles, URLs or permanent IDs; upload CSV; accept optional platform, existing creator ID, primary/secondary categories, tags, and notes. Validate row limits, encoding, headers, URL allowlist and spreadsheet formula injection risk for exports. Dry-run preview before paid lookups where possible; show estimated quota/cost and request confirmation for paid/bulk work. Resolve identifiers using provider adapter, show exact duplicates, potential matches, invalid/not-found/protected accounts, missing tags and per-row failures. Stage valid rows unpublished by default; explicitly select rows to approve. Resumable, cancellable jobs and downloadable sanitized result report. Retrying the same input does not duplicate creators, sources or jobs. No silent publish.

### 8.4 Social Account Matching
Review queue with source and target, permanent IDs, evidence provenance/date, reason, uncertainty/conflict, preview, approve/reject/defer/attach/detach actions, merge/split impact and audit history. Recheck stale evidence on demand and optionally monthly; no automatic merging. No personal website discovery.

### 8.5 Video Management
Search/filter all permitted imported records, channel, dates, status, format, tags, ticker, visibility, evergreen status, classification state. View native metadata and original player/link separately from editorial data. Manually assign/edit tags and approved ticker links; feature/unfeature, mark relevance, hide/unhide, persistent exclusions, refresh metadata, import history, delete expired/provider-removed data, reclassify individual/selected permitted records, bulk edits, approve/reject uncertain classifications. Manual corrections protected from automated overwrite. Report why a record is unavailable or not eligible. No admin editing of official YouTube titles or thumbnails.

### 8.6 Categories & Tags
Complete editable taxonomy management (section 5), category hierarchy, order, scope, aliases, usage counts, create/rename/merge/deactivate/restore, preview affected assignments, bulk assign, protect manual overrides, index rebuild where permitted. Do not hardcode taxonomy in UI or require Codex for changes.

### 8.7 Global settings
Persistent validated settings, effective values and per-source overrides. Proposed defaults (owner-adjustable; safe launch flags off until acceptance):
- Creator directory, creator follows, topic follows, saved videos: enabled when feature released.
- Public profile pages and SEO indexing: separately configurable, initially off pending routing/access and policy decisions.
- Auto-publish imported creators: off; automatically link/merge discovered accounts: off and no unsafe auto-merge option.
- Creator claiming: disabled until Phase 2; user creator suggestions, opt-in notifications and feature placement configurable; cross-platform publishing explicitly deferred, not an active settings control.
- Set global creator cap, import job row limits, concurrency, max active timeline widgets, pagination, job schedules, allowed content formats, visibility, moderation/review flags and data-retention settings constrained by policy.
- Separate kill switches for directory, YouTube embeds/sync/search/classification, X embeds/profile sync, optional notifications and each future adapter. Disabling sync cannot bypass data expiry/removal. Show why a feature is locked; no toggle can override a platform permission gate.

### 8.8 YouTube settings
API credential status and secure replacement, test connection, channel cap, backfill count (25/50/100/250/500/all), fallback sync interval, metadata refresh and hard expiry, daily quota budget, per-job limits, webhook enable/disable/renewal/health, automatic new uploads, native keyword retrieval, Shorts/livestream inclusion, official embeds, search availability, manual tag capability, AI tagging (locked pending approval), classification review mode, AI budget/model configuration, retries and exclusions. Buttons: Refresh Channel, Sync All Channels, Import History, Retry Failed Jobs, Renew Webhook, Rebuild Permitted Search Index, Reclassify Selected Videos, Pause/Resume/Cancel Jobs. Show last run and affected records. Respect approved quota, use-case limitations and retention; no fake test results.

### 8.9 X settings
Credential status/replacement and test connection, account cap (250), refresh schedule (weekly), monthly USD spending cap (25), configurable price estimate, auto profile refresh, embed enable, handle-update behavior, manual refresh, optional external metric display off by default, compliance handling/availability, protected/deleted/suspended state, last successful verification, next due time. Buttons: Refresh Profile, Refresh Selected, Refresh All, Pause/Resume Sync, Retry Failures, handle takedown. Estimate maximum spend before bulk/paid operations and display actual/estimated totals. Individual post retrieval/tagging/indexing are deferred and must not exist as operational toggles.

### 8.10 Platform Integrations / API usage
Separate supported platform config, enabled status, masked credentials, secure test, quota/rate limits, budget, last successful call, credential rotation status, error thresholds, retry behavior, policy/capability status and approved use-case evidence. Use existing accepted secret store/encryption; owner enters secrets only via authorized secure write-only UI if supported, never round-trip secret values or put credentials in URLs, client JS, Git, browser storage or logs. Otherwise surface required configuration status and one-time setup blocker; no invented encryption scheme. Restrict credential use to approved hosts and operations. No production secrets in test fixtures.
Show daily/monthly YouTube quota estimates vs provider-reported usage, X billable resources and estimated/actual spend, AI classification usage only if enabled, failure/retry totals, manual vs scheduled job usage and budget remaining. Show period reset rules/time zone and last reconciliation. No automatic increase, auto-purchase or charge bypass.

### 8.11 Synchronization and diagnostics
Queued/running/succeeded/failed/paused/cancelled/blocked jobs; job type, subject, checkpoint/cursor, estimated and consumed resources, timestamps, sanitized errors, attempts, next retry, result counts. Owner pause/resume/cancel/retry failed, run selected or all eligible work, inspect errors, refresh one account, diagnose stale/expired metadata, verify index consistency and webhook leases. One scheduler authority, durable job claims/leases and crash recovery under the existing single-writer runtime. Bounded processing; do not block requests or load third-party timelines server-side. Audit every administrative mutation and security-sensitive action (actor, UTC time, entity, reason, safe before/after, result). Existing retention and account deletion rules apply. No private secrets or full upstream payloads in diagnostic logs.

### 8.12 Profile Claims (Phase 2 boundary)
Review queue for claim requests, evidence, verification results, disputes, transfers, suspensions, corrections, managers and audit history. Phase 1 establishes compatible identity model and claim eligibility; show no operational claim flow until implemented and accepted. Phase 2 scope in section 11.

## 9. Platform compliance is a release requirement, not an optional feature

Documentation consulted 2026-12-10:
- https://developers.google.com/youtube/terms/developer-policies
- https://developers.google.com/youtube/terms/developer-policies-guide
- https://developers.google.com/youtube/terms/derived-metrics-policy
- https://developers.google.com/youtube/terms/branding-guidelines
- https://developers.google.com/youtube/data/reference/rest/v3/channels
- https://developers.google.com/youtube/data/reference/rest/v3/videos
- https://developers.google.com/youtube/data/guides/push_notifications
- https://developers.google.com/youtube/v3/determine_quota_cost
- https://support.google.com/youtube/contact/yt_api_form
- https://developer.x.com/
- https://docs.x.com/x-api/getting-started/pricing
- https://help.x.com/en/using-x/embed-x-feed
- https://publish.x.com/
- https://docs.x.com/developer-terms/policy
- https://docs.x.com/developer-guidelines
- https://docs.x.com/x-api/compliance/streams

YouTube imposes cross-content-owner API data aggregation restrictions and restrictions on deriving data. Its additional derived-metrics policy describes custom content categorization/tagging for accepted audited use cases. That is not blanket permission for a trading video directory, AI analysis, sending API data to OpenAI, long-term data retention or global search across unrelated channels. Do not assume approval, creator consent or a link back to YouTube alone solves this. Validate the actual multi-channel search, combined feed, tagging, caching, first-party annotations, notification design, AI processing, public access and commercial use case with current terms and obtain applicable written clarification/approval before enabling those functions. Submit the actual planned use case if necessary; never represent a mock or approval flag as proof. Develop gated local interfaces with synthetic fixtures, and use independently authored editorial records/official links or separately allowed display modes where permitted. If approval is unavailable, report the blocked capabilities and a compliant fallback; preserve the requested target in the roadmap. Do not silently change the requested video library into an unauthorized API aggregation.

X permits official public timeline widgets. Pay-per-use profile metadata, Off-X matching, deletion/update handling and commercial display are separate obligations. Use explicitly declared public professional account links only when permitted; obtain consent where required. Verify access, pricing, compliance event coverage and deadlines in the actual developer project. No paid individual post ingestion under this design. Show source attribution and accurate native data; never imply partnership.

Keep consent/privacy disclosure for third-party embeds, privacy policy and terms links, correction/takedown workflow, retention schedules, account export/deletion, and provider authorization revocation integrated with existing compliance. Do not cache or rehost audiovisual content. User deletion must remove private follow/bookmark/topic/claim/notification and analytics associations in accordance with existing contracts and provider terms; backup/restore must not reintroduce erased user or platform data. Never expose personal data in public pages, search indexes, diagnostics or exports. Platform-specific access and retention rules may be stricter than global settings.

Record the verified permission matrix in the progress file: capability, source URL/version, approval evidence or missing requirement, permitted data fields, retention deadline, processor permission, feature flag, owner decision and test evidence. Fail closed for unapproved capabilities. No live API calls, approvals submitted, credit purchases or external data import until explicitly authorized; local fixture-based development can proceed.

## 10. Data, API and worker architecture

Use existing SQLite migration/storage/access conventions. Proposed logical records (reconcile exact names/relationships with current schema; do not duplicate existing jobs/settings/auth):
- creators, creator_slug_aliases, creator_social_accounts (unique platform + stable ID), social_account_metadata_cache, creator_social_links (declared platform links only), creator_identity_candidates, creator_identity_evidence, creator_identity_reviews, creator_merge_history;
- creator_videos (unique YouTube video ID), youtube_metadata_cache, content_tags, content_tag_aliases, creator_tag_assignments, video_tag_assignments, video_ticker_assignments, persistent exclusions, video availability/relevance and classification review/provenance;
- user_creator_follows, user_topic_follows, user_saved_videos, notification preferences/deduplication;
- platform integration configuration and secret references, social_account_sync_state, webhook subscriptions, job state/leases/cursors, provider usage and budget ledger, compliance tasks, classification jobs/reviews, first-party audit log.
- Phase 2 logical extension: creator_memberships, creator_claim_requests, creator_verification_sessions, creator_account_verifications, creator_ownership_history/disputes, first-party creator_analytics_daily. Do not introduce active permissions or publishing authorization in Phase 1.

Explicit foreign keys/unique constraints, transaction boundaries, soft-hide vs hard-delete semantics, provenance on each assignment, time zones and source timestamps, bounded indexed lookups, safe cursor pagination, normalized tags and idempotent writes. Use existing user identity and owner guard; no parallel auth silo. Consider FTS5 using approved fields only after confirming runtime support and policy; ensure deletion/expiry removes all indexed copies and index rebuild honors visibility. No X post table. Separate provider payload cache from durable first-party editorial records; minimize data stored. No duplicate copies of long descriptions or thumbnails beyond permitted needs. Public API serializers allowlist fields; no arbitrary provider HTML, SSRF, open redirect, XSS, unbounded XML, unsafe URLs or provider text as executable content. Use safe rendering, CSP and official embed domains, explicit cookie/consent handling, CSRF protections, server-side validation, authorization and rate limits. Avoid sensitive data in public URLs/logs.

Architecture: user -> existing web/API -> local bounded read model -> database; scheduled/admin jobs -> bounded provider adapters -> validation/normalization -> same canonical writer -> cache/index updates. No per-visit provider lookup, no per-user AI requests, no broad background scans on request path, no polling every creator from each client. Reuse existing scheduler or implement a compatible bounded job mechanism; verify resource limits, job leases, retry with jitter/backoff and provider rate limits, idempotency, restart recovery, cancellation, and hard budget reservations. Use injected clock and mock providers in tests. Separate API configuration and server-only secrets; no raw production data in local fixtures. Measure DB/index size and representative read/write load using synthetic inventory; avoid disrupting existing Journal, scanners, alerts and market data.

## 11. Phase 2 — claim your profile (not part of initial implementation)

A curated creator is separate from the existing authenticated TradersLink user. A claimant signs in with existing auth, selects Claim your profile, chooses an approved existing primary social account, authorizes identity-only verification and completes a short-lived server-side session bound to the user/creator/account. Verify an exact immutable external ID, not name/handle/email or a user-submitted ID.
- YouTube: Google OAuth with appropriate read-only YouTube permission; server calls channels.list(part=id,mine=true), compares exact channel ID, handles multiple/Brand Accounts. Google login alone is not proof of channel control. X: OAuth 2.0 with appropriate read-only identity scopes; server calls /2/users/me and compares numeric ID. Actual app registration, OAuth verification/permissions, developer use-case and cost review required.
- Other supported future platforms: Bluesky DID via AT Protocol OAuth; Twitch numeric ID via OAuth; TikTok app-specific identity and permitted matching only; Substack/public social-account code challenge/manual review if permitted. No personal website verification. Do not ask for platform login passwords or user developer secrets.
- One designated primary verified account may grant ownership only if identity evidence is strong, no conflicting claim and transaction permits it. Additional accounts retain their own verification statuses. Verification of an account is not verification of real name, investment qualifications, results or endorsement.
- Single-use high-entropy challenge, expiration, state/PKCE as supported, session binding, secure callback allowlist, exact server-side identity retrieval, CSRF/replay/rate limits, idempotency, transactional uniqueness, notification to existing owner on sensitive changes; reject mismatch, revoked authorization, reused challenge, duplicate claimant, wrong session and conflicts. Minimize/discard tokens when verification is complete if permitted; separate future publishing authorization. Fresh verification for transfers and recovery, administrative dispute/freeze/revoke workflow, audit history and account-deletion handling. Support roles for authorized managers without automatically granting ownership through ordinary user access.
- Creator dashboard: editable native TradersLink bio, approved first-party images/banner, external social account management and verification, suggest category/tag corrections, feature eligible videos, request removal of mistaken links, publish original TradersLink content when enabled; first-party profile views/follows and engagement analytics only, no derived external performance analytics. Creator cannot change native provider metadata, falsify badges, remove arbitrary followers, bypass moderation or silently merge identities. Claiming free proposed; use existing account rules and moderation. Preserve followers and stable profile ID on claim/revoke.
- States: independently curated, editorially associated, claim pending, claimed with primary account verified, individually verified social source, disputed/under review, revoked. Use honest status labels and account-specific evidence; no false badge. Public user data exposure and notification/recovery flows require security acceptance.

## 12. Phase 3 — deferred cross-platform publishing

After launch, verified creators may write TradersLink content and explicitly authorize external publishing separately for each social account. Plan provider-specific capabilities, text/media formatting, previews and user choice, scheduling, consent/revocation, encrypted credentials, budget and allowance controls, idempotent publish queue, partial failure/retry history and moderation. Do not implement or request write permissions now. Bluesky, Mastodon and LinkedIn personal sharing are candidate self-service options; X is metered, other platforms may require app review or commercial permission. Verify current terms, pricing, upload types, account restrictions and automation policies at that later checkpoint. No shared developer-key workaround. Do not imply currently supported future functionality.

## 13. Initial YouTube candidate seed inventory

These 31 handles/IDs were previously proposed in the research conversation. They are candidate inputs, not production-verified records; validate each handle-to-ID mapping via the official API before any approved live import. If mismatch, fail review and record the corrected official mapping rather than guessing or silently replacing identities. Verify current relevance/activity and content focus. These are editorial categories, not audited trading performance. No invented X seed list; owner can paste a verified list or add accounts through the bulk importer. Do not infer X accounts based only on matching handles. The following complete inventory is included so Codex does not arbitrarily substitute a smaller list.

| Group | Name | Handle | Candidate channel ID |
|---|---|---|---|
| Small cap / low float day | Ross Cameron / Warrior Trading | @DaytradeWarrior | UCBayuhgYpKNbhJxfExYkPfA |
| Small cap / low float day | Timothy Sykes | @TimothySykesTrader | UCoSG43KFjTe0trsteSQ46Ng |
| Small cap / short | Steven Dux | @stevendux | UCQO8KW89UmUxltx8pQPrDRQ |
| Small cap / short | Investors Underground | @investorsunderground | UCt4n6w2o4dexydr77KXJ4mw |
| Small cap / catalysts | StocksToTrade | @stockstotrade | UC54LMqQyA-IA0sNZ2qjH62w |
| Small cap / low float day | The Stockfessor | @smallcapfessor | UCubRfH0RBrtrlt3ePhGp7Bw |
| Mixed / large-cap day | Humbled Trader | @HumbledTraderOfficial | UCcIvNGMBSQWwo1v3n-ZRBCw |
| Mixed / large-cap day | SMB Capital | @smbcapital | UCg3B_joekBGJ1s_4fRjsMKA |
| Mixed / large-cap day | TraderTV Live | @TraderTVLive | UCn75vF3UxwWeWPAY4-5Z6HQ |
| Mixed / day / psychology | Umar Ashraf | @UmarAshraf28 | UCir8ZEhgIOLY__2tN1Pi0ig |
| Mixed / market analysis | Trade Brigade | @tradebrigade | UCYKtr6GfycBqQJf32tbQSbQ |
| Swing | Brian Shannon / Alphatrends | @alphatrends | UCfD3rq06LaA8wc3s2m3LwRQ |
| Swing / momentum | Qullamaggie | @qullamaggie | UCLn8btkaQ5hVWNMt9TxQtsQ |
| Swing / momentum | Stockbee / Pradeep Bonde | @Stockbeevideos | UCnYUSkpj210gyeMa_pL5-ng |
| Swing / systematic | Financial Wisdom | @FinancialWisdom | UC3z9dDPBBClk-9IJJlXuMQg |
| Swing / technical | The Chart Guys | @chartguys | UCnqZ2hx679DqRi6khRUNw2g |
| Growth / active | ZipTrader | @ZipTrader | UC0BGhWsIbV7Dm-lsvhdlMbA |
| Day / swing | Ricky Gutierrez | @RickyGutierrezz | UCtlAFoYl2aWb6pMiHCctQHA |
| Swing / value | Adam Khoo | @AdamKhoo | UCK-aOjEvZNJl3HINja0gAiQ |
| Growth / swing | Richard Moglen | @RichardMoglen | UCYqMAKiU3tFijWnyqAxG4Cg |
| Small cap / low float | Bullish Bob | @bullishbob | UCEyWBfPvEXfVOtfkJfUGTSw |
| Micro-cap research | Planet MicroCap | @PlanetMicroCap | UCZLIt722xmGPXAqTafNnM3w |
| Micro-cap research | TokStocks | @TokStocks | UC96JfHBUhseA8VYfZnGQUIQ |
| Long-term / dividend | Joseph Carlson | @JosephCarlsonShow | UCbta0n8i6Rljh0obO7HzG9A |
| Long-term / growth | Financial Education | @FinancialEducation | UCnMn36GT_H0X-w5_ckLtlgQ |
| Long-term / growth | Tom Nash | @TomNashTV | UCJwKCyEIFHwUOPQQ-4kC1Zw |
| Valuation | Aswath Damodaran | @AswathDamodaranonValuation | UCLvnJL8htRR1T9cbSccaoVw |
| Long-term / value | The Swedish Investor | @TheSwedishInvestor | UCAeAB8ABXGoGMbXuYPmiu2A |
| Long-term / ETFs | Ben Felix | @BenFelixCSI | UCDXTQ8nWmx_EhZ2v-kp7QxA |
| Fundamental / education | The Plain Bagel | @ThePlainBagel | UCFCEuCsyWP0YkP3CZ3Mr01Q |
| Broader market | Figuring Out Money | @FiguringOutMoney | UCfdPOTevbfCh_QHsyPeZ8MQ |

## 14. Implementation checkpoints, tests and acceptance

Complete Phase 1 in coherent slices. The full target inventory above remains controlling. First inspect the repository, trace existing security/data/UI/job architecture, compare requirements to actual code, map migrations and files, and record a concrete plan and open decisions. Use synthetic fixtures and disabled platform integrations until owner-authorized live acceptance. Stop for material conflicts, permission or deployment blockers, not routine implementation decisions. Do not do Phase 2/3 work simply because their roadmap is documented.

| Checkpoint | Deliverable and required evidence |
|---|---|
| C0 — repository/contract | Current HEAD, existing feature inventory, affected file/schema map, owner authorization, job integration and deployment boundaries; platform capability/approval matrix, safe defaults and proposed UI route map. No runtime changes until architecture reconciled. |
| C1 — foundation | Canonical migrations on isolated database, stable creator/source IDs, tags/aliases, editorial vs provider data separation, user follows/bookmarks/topic follows, visibility/retention and owner guards. Focused migration, uniqueness, transaction, unauthorized access and deletion tests. |
| C2 — owner directory/import/matching | Real owner settings and management screens, individual/bulk preview/import against fixtures, duplicate and identity evidence review, merge/split and reversible association audit. Test row-level validation, concurrent duplicate handling, bulk failures, follows preserved, unauthorized access. |
| C3 — YouTube ingestion | Adapter, uploads playlist backfill, batching, quota limits, webhook/renewal, fallback sync, metadata expiry, availability and official embed/link fallback. Test pagination, deduplication, retries, stale data, private/unembeddable, quota and webhook validation. |
| C4 — X hybrid | Profile-only adapter, stable ID/handle change, weekly sync, hard spending reservation, compliance state, official timelines with lazy loading and fallback. Test zero post endpoints/DB, no per-visit API, budget exhaustion, concurrent reservations, deletion/protection/reassignment, widget failure. |
| C5 — video library/taxonomy | Owner video controls, native data provenance, permitted search/read model, editorial taxonomy/aliases, ticker resolver, relevance, manual corrections; AI and global cross-owner features remain gated if unapproved. Test exact/multi-tag/ticker filtering, alias normalization, expiry/index purge, creator tags independent of video tags, manual override, no provider/AI call per search. |
| C6 — user surfaces and integration | Discover, Following, creator detail, Video Library, X Timelines, Saved Videos, topic follows and permitted notifications/live status; navigation, access and optional public/SEO gates. Desktop/mobile/PWA Light/Navy Dark, empty/error/loading/keyboard states, attribution, no misleading badges. Existing integrations documented; no unrelated changes. |
| C7 — operational hardening | All owner controls, credentials masking/rotation, job health/budgets/usage, cancellation/restart, audit, privacy/deletion, compliance and runbooks. Prove all settings effective and owner operations work; no placeholder UI. |
| C8 — final local acceptance / release readiness | Full explicit Phase 1 inventory checklist with implementation/test evidence, security/architecture review, performance proof with representative synthetic 100 YouTube/250 X/10,000 video dataset where permitted, DB/index size and bounded concurrency, browser/E2E and production build, regression/CI-equivalent checks. Report provider approval/live fixture blockers separately. No production migration, push or deploy until separately authorized. |

Testing cadence (owner instruction): implement coherent code batches; during active coding run only the smallest targeted checks for changed files/logic. Run broader engine/module tests at completed checkpoints, not after every minor edit. Run full regression, architecture checks, CI-equivalent suites, browser/E2E, production build and large proof tests only at the explicit final acceptance/merge-readiness boundary. GitHub CI remains the final PR safety gate; do not disable CI or weaken security gates. Prefer existing targeted/docs-only paths where appropriate. Record commands, exit codes, scope and actual results, including skipped tests and reason; never claim tests passed when not run.

Acceptance must prove: stable ID and follower preservation, exact unique association, no unsafe automatic identity merges, owner-only authorization on every action, all settings and bulk operations functional, provider-native vs editorial separation, policy gates fail closed, metadata expiration/deletion removes index copies, no X post retrieval, no cross-platform publishing, no hidden API/AI calls per user visit, budget enforcement and no secrets in client/logs, no impact on existing single-writer or account-deletion mechanisms, mobile/desktop/PWA usability and graceful embed failure. For any unsupported/blocked item, list the exact requirement, reason, evidence, safe fallback and owner decision required; do not silently mark it complete.

External go-live gate (separate owner authorization): current provider credentials and permitted use-case evidence, live API quota/budget/metadata and official embed smoke tests, X compliance mechanism, approved public/private/entitlement decisions, real creator inventory verification, migration and recovery compatibility, existing release coordinator and current deployment-source check, explicit owner approval for production. A successful local implementation is not a deployment or proof of external approval.

## 15. Open owner decisions / defaults to confirm

- Exact navigation placement and whether public indexable creator pages belong on public site or private dashboard. Keep protected by default until resolved.
- Whether/when to seek YouTube approval for cross-owner content discovery and API-derived tagging, and whether independent editorial search/link fallback is acceptable until approved. Do not promise approval or substitute unauthorized functionality.
- X profile access and compliance coverage, real spend cap (proposed USD 25), weekly default, initial creator inventory. These are configurable, not mandatory spend authorizations.
- Optional first-party notifications, topic follows, saved content, public creator suggestions and featured placement. Build controls in Phase 1; enable only approved behavior. Claiming remains Phase 2; no publishing in initial launch.
- Initial X accounts are not yet curated in this contract. All 31 YouTube candidate mappings need official validation; expand toward the target after review. No forced curation of fabricated accounts.
- Implementation names, migration numbering, permissions, route paths, exact scheduler and secret store must follow verified current repo conventions; this contract defines outcomes rather than mandating speculative parallel infrastructure.

End of controlling plan.
