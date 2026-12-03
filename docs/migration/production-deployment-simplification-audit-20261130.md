# Production deployment simplification — initial architecture audit

Date: 2026-11-30 (Toronto)
Status: Phase 1 findings and proposed architecture; not approved for production adoption.
Inspected source baseline: `21500d40cb605c8be6f8be056aaf1ddb535b99d5`.

## Objective and scope

Provide an owner-operated, deterministic production deployment procedure, independent of AI chat coordination. Preserve direct-to-production deployments, existing account-based private feature review, member access restrictions, database integrity and the single-writer persistent-volume architecture. No mandatory staging deployment. No production mutation is part of this audit.

This public repository record contains source-based findings only. Live operational observations, storage measurements, credentials, member data, backup evidence and private recovery records must remain outside the public repository.

## Verified repository findings

| Area | Source evidence | Initial disposition |
|---|---|---|
| Deployment invocation | `AGENTS.md`, `railway.json` | Establish one canonical production path; separate build/publish authorization from deployment execution. |
| Legacy command | `package.json`, `scripts/guard-production-deploy.cjs` | The existing `deploy:prod` command targets the legacy Vercel project. Disambiguate without breaking the independent website workflow. |
| CI | `.github/workflows/ci.yml` | Existing full tests and architecture proofs run on main pushes and ready_for_review. Audit the exact-commit gating and PR update coverage; retain the final safety gate. Align validation with the production runtime, presently Node 24 rather than CI's Node 22. |
| Runtime | `Dockerfile`, `railway.json` | Docker standalone Next.js service with health check and single-writer constraints. Preserve zero overlap and the persistent volume until an independently accepted change proves an alternative safe. |
| Pre-deployment | `railway.json` | Pre-deploy gate is supplied through an environment-held encoded program. Its exact installed implementation and approval lifecycle still require private review. Railway pre-deploy containers cannot directly mount the SQLite volume. |
| Migration ledger | `src/modules/platform/server/database/run-platform-migrations.ts`, `platform-migration-manifest.ts` | Reuse the existing checksummed ordered ledger, schema digest, transaction and FK-aware migration runner. Do not replace it with a new migration framework. Classify pending migrations by behavior and reviewed compatibility. |
| Existing maintenance runner | `src/modules/platform/server/database/run-hosted-platform-migration-maintenance.ts` | Existing implementation is limited to the latest single migration and creates backup/restore verification copies. Determine whether this can be generalized instead of duplicating it. |
| Backup and restore | `src/modules/platform/server/database/platform-database-backup.ts` | Retain consistent backup, restoration proof, registry and integrity checks. Measure repeated full-table counts, hashes and verification scans before proposing removal of any independent proof. |
| Release-specific protocol | `scripts/platform/combined-210-*`, `combined-211-*`, `combined-213-*`, `build-combined-213-release-20261130.cjs` | Consolidation candidate: explicit version-specific control records, role names, schema hashes, review inputs and image packaging. Keep evidence pinned to the immutable release, but use versioned data and a stable engine rather than duplicating orchestration. |
| Maintenance window | commit `b4eca846aa418ffc21b2ef6b70f13dd99ebb2e89` | Correction replaced a hardcoded historical window with bounded validation of the active window. Use configurable, validated authorization intervals; avoid source edits solely to change dates. |
| Readiness | `app/api/platform/health/route.ts`, `scripts/platform/combined-213-keeper-20261130.cjs` | Keeper deliberately returns HTTP 200 while application startup and database access are held. Preserve its reachability where required, but the controller must never treat HTTP 200 or Railway SUCCESS alone as application readiness. |
| Privacy | `docs/migration/platform-213-erasure-scope-evidence-20261130.json`, `docs/migration/partner-alert-erasure-profile-qualification.json` | Preserve erasure, tombstones, retention and restore constraints. Any changed signature/approval design needs independent review; do not bypass it. |
| Resource verification | `scripts/platform/combined-213-resource-collector-20261130.py`, Docker image census stage | Determine which proofs are reusable for the exact artifact and which genuinely require fresh runtime measurements. Avoid repeating immutable image evidence; keep capacity checks for live operations. |
| Feature review | Existing authorization and feature preview source/docs | Preserve production-first account-scoped feature review. Confirm the exact access boundaries and acceptance tests before changing release infrastructure. |

## Storage workstream

Source inspection shows that the schema-213 offline runner maintains a live database, a full backup on persistent storage and a full offline migration copy in temporary storage. Earlier maintenance tooling can create a backup and a restore-verification database in the configured checkpoint directory. Copies, WAL and filesystem allocation are distinct from the size of the live SQLite main file. Do not infer the actual database footprint from volume capacity or service disk metrics.

Obtain the following aggregate-only evidence through an approved operator:

1. Main database apparent and allocated bytes; WAL, SHM and rollback journal sizes.
2. Filesystem used, available and capacity figures for persistent and temporary filesystems; inventory other database and recovery copies without exposing private paths or values.
3. From an existing verified standalone offline snapshot, SQLite page size, page count, freelist count and DBSTAT B-tree allocation grouped by table and index. A scan of a large live database may hold a read snapshot and interfere with WAL checkpointing; do not run it during a cutover.
4. Rank actual table/index allocations, review growth/retention by owning module and distinguish durable user records, cacheable derived data, logs, revisions and unused pages. Quantify what is recoverable before considering compaction.
5. Review market candle caches, news revisions, scanner/telemetry histories, stored analysis payloads, indexes and historical backups as hypotheses, not established causes.
6. Do not delete files or run VACUUM, checkpoint/truncate or data pruning as part of diagnosis. A later cleanup/compaction plan requires capacity, recovery, compatibility, privacy/retention and owner review.

## Proposed minimum architecture

- Keep the existing canonical migration engine and registry; make release metadata describe required suffix, schema identity, compatibility and exceptional operations.
- One manually dispatched GitHub Actions production workflow, with exact immutable release identity and required CI evidence. GitHub workflow concurrency is not a database lock and cannot stop independent Railway or SSH operations; establish a durable shared release lock and a canonical admission path.
- A small persistent release state machine: prepared, admitted, build qualified, recovery verified (when required), maintenance held (when required), migrated, verified, writes admitted, ready, completed; explicit blocked/recovery states. Persist enough state for safe idempotent resumption after runner loss. Never automatically replay an ambiguous irreversible action.
- Separate build preparation from the volume-mounted startup/maintenance actions. Qualify artifacts and other static prerequisites while the current app is serving; preserve the exclusive writer and check current capacity before mutable steps.
- Standard releases: verify immutable release and compatibility; no schema-change rehearsal or full database copying solely because a deployment occurs, provided current requirements permit it.
- Compatible migrations: verified recovery protection, reviewed migration classification, applicable isolated rehearsal, exclusive controlled execution and post-migration verification.
- High-risk/unknown migrations: additional explicit approval and maintenance/recovery controls; no silent downgrade to the compatible path.
- Bind authorization and recovery evidence to the exact release, target and approved interval through validated metadata. Approval/signing authority must not be silently replaced by the workflow itself.
- Return independent machine-verifiable results for exact release, database ledger/digest, maintenance exit and application readiness; preserve worker and authorization checks.
- Protect production from competing auto-deployment paths. Choose the final trigger strategy only after auditing the installed gate and existing Railway/GitHub permissions. Do not change production triggers now.
- Keep feature enablement separate from deployment. Existing owner-only testing and later member release remain independent.

## Implementation checkpoints

A. Finish the private operations audit: installed gate, signer/inventory ownership and renewal, prior failed-attempt state, recovery catalog, runtime health contract, feature gate inventory, exact CI and branch protection status, artifact retention and provider API/CLI limits. Reconcile the ongoing release before implementation or production access.

B. Build and test the reusable release descriptor, classification, durable lock/state transitions and read-only preflight with existing source. Use an isolated branch; target checks only while coding.

C. Consolidate migration/backup/recovery adapters and qualify them with isolated fixtures, including interrupted steps, non-compatible changes, backup restoration and the boundary after new writes.

D. Implement the owner dispatch workflow and operator documentation. Verify exact approved commit, progress, failure reason and supported recovery. Do not require a manual commit SHA, service ID or database command from the owner.

E. Acceptance: standard release, compatible migration, high-risk migration, failed preflight/build/migration, interruption and resumption, competing requests, expired authorization, previous unresolved attempt, compatible app rollback, safe recovery, preserved feature restrictions, readiness versus maintenance. Reuse valid CI and run broad checks only at acceptance checkpoints. No mandatory staging application release; isolated databases and temporary test infrastructure are permitted.

F. Adopt only after owner authorization and successful acceptance. Reconcile deployment triggers and update AGENTS.md, remove obsolete runtime orchestration only when proven unused, preserve historical evidence, and demonstrate an owner-operated release.

## Explicit unknowns and safety boundary

This is an initial source audit, not a complete certification. The private installed pre-deploy gate, signer and recovery inventory records, live database file/table sizes, actual backup inventory, current migration/activation completion, branch protection and end-to-end failure/recovery performance remain unverified. Source-based findings must not be used to bypass a live safety refusal. This branch has no workflow or runtime changes and must not be merged or deployed during the active release.


## Diagnostic helper and CI follow-up

The branch includes `scripts/diagnostics/sqlite-storage-audit.py`, an optional operator diagnostic, not an application dependency or release controller. Its default mode reads file metadata only. It reports live main-file apparent/allocated bytes, WAL/SHM/journal sizes and filesystem capacity/usage. It neither opens the live SQLite connection nor creates a backup. The optional DBSTAT mode requires an existing verified, standalone offline database and explicit offline confirmation; it rejects the specified live database or a hard link and refuses snapshots with sidecars. It outputs object names and aggregate sizes, not application rows. DBSTAT availability depends on the SQLite build; an unsupported or failed query is not evidence of zero usage. Its SQLite progress deadline is best effort, not a hard wall-clock guarantee. Use an external process timeout for large offline analysis. Never run the offline scan during a production cutover or against a writable database. Operator must independently establish snapshot isolation; a different inode alone does not prove that the file is offline.

Targeted fixture verification passed for metadata reporting, DBSTAT attribution, free-page accounting, unchanged database hashes, missing-confirmation rejection, live/hardlink rejection and sidecar rejection. No production database or backup was scanned. No broad regression suite was started for this isolated diagnostic.

GitHub CI configuration triggers main-push CI and selected PR-ready CI. Deployment admission must use verified evidence for the exact release identity before mutable production actions; ensure the final PR and merge/dispatch rules provide that guarantee. This audit connection could not read main branch protection, so enforcement and bypass settings remain an explicit owner-side verification requirement. Do not infer branch protection merely from passing CI history.


## Owner-only diagnostics extension (owner-approved direction; 2026-11-30)

Reuse the existing System page at `app/admin/journal/system/page.tsx`, its `PlatformAdminSystemService`, and the existing owner-authorized request/page boundaries. This is not a separate service or an alternative admin login. The existing implementation already displays main database apparent bytes, WAL bytes, volume capacity/free space, migration count and operational receipts. It uses the existing owner grant and Discord authorization; preserve the complete server-side boundary for pages, API requests, historical reports and any refresh action.

Extend this surface with the following controlling capability inventory:

- Storage overview: main file apparent/allocated bytes, WAL/SHM/rollback journal, total/free/available filesystem bytes, categorized recovery/checkpoint storage, uncategorized usage and measurement time.
- Database allocation: ranked table and index sizes, table-plus-index totals, freelist bytes, B-tree unused bytes with limitations clearly stated. Use existing verified offline database evidence where feasible. A failed or unavailable measurement must display unavailable/stale, not zero.
- Growth: bounded historical aggregate measurements, retention and growth trends by category and major table, storage warnings with configurable reviewed thresholds, and current versus last measured values.
- Release observability: deployed version, expected/applied migration count, migration history, readiness/maintenance state, most recent sanitized release outcome and diagnostic timestamps.
- Owner usability: plain-English explanations, sorted storage breakdown, concise warning and next-action text, desktop/mobile layout using existing Light/Navy Dark shared tokens.
- Operational safety: read-only diagnostics; no cleanup, VACUUM, forced checkpoint, arbitrary SQL, raw paths, credentials, business rows or file download. No live large DBSTAT query, recursive filesystem walk or long-running computation in the page/API request, and never perform expensive diagnostics during a cutover. Use bounded, serialized and resource-aware collection with cached results; recheck deployment-state interlocks. Reuse existing measurements and private evidence before adding persistence or workers.
- Access and privacy: enforce the existing owner-admin grant and authenticated scope on the server; deny ordinary members, other test accounts and unauthenticated requests. No client-only gate, no public caching, no publishing production storage reports to the public repository.
- Keep production deployment/recovery controls independent of the application's availability; this page is observability, not the sole release controller.

Integrate the feature into existing implementation checkpoints: audit source and authorization first; implement low-cost storage metrics and isolated fixture tests in a coherent slice; add bounded offline size attribution and growth history after operational/retention review; validate authorization, no sensitive output, no added live-request contention, unavailable measurements, and presentation at acceptance. Do not add new database tables, migrations or runtime workers solely to implement an initial diagnostic without evidence that simpler reuse is insufficient. No SSH or terminal operation is required from the owner; use connected GitHub/Railway capabilities, existing approved operational receipts, or reviewed in-app collection after authorized deployment. Production-only measurements remain unknown until a trusted evidence source is available.


### Weekly collection and page organization (owner direction)

The detailed database allocation/growth report is a weekly, low-priority diagnostic rather than real-time telemetry. Target one completed sample per week, not one scan per page view. Reuse an existing trusted offline snapshot/receipt when available; do not create a 20 GB-class copy just to refresh an optional report. Prefer a configurable low-activity non-market window; defer when a migration, backup, recovery operation, busy system or insufficient capacity makes collection inappropriate. A missed sample should remain stale with its timestamp and a plain-language reason, not trigger repeated catch-up scans. No user action is required for routine refresh. Any later manual refresh is rate-limited, interlocked, and optional, never a synchronous full database scan.

Separate cheap file metadata from detailed allocation. Only cached aggregate results are rendered on normal admin requests; no new application-wide polling or instrumentation, repeated whole-database hashes, live DBSTAT, or diagnostic workers competing with trading requests. Verify impact with measured CPU, disk, memory, write-lock/WAL and request-latency evidence before enabling collection. Absolute zero overhead cannot be guaranteed; the collector must be designed to skip rather than degrade service. Historical sample storage must be small, bounded and owner-only.

Initial UI organization slice committed to the isolated branch: database/storage overview, needs attention, application/database version, login configuration, trade journal imports, existing member access control, and collapsible recent operational activity. Uses the existing authorized read context and existing service data, with no new queries, collectors, dependencies, migrations, polling, or permission changes. Configuration presence is explicitly not a live login test; recorded failures are not full readiness evidence. Detailed weekly attribution and history remain to be implemented after the safe evidence-source and release-lock audit. Structural source verification completed; TypeScript/browser/CI acceptance is pending at the appropriate checkpoint. Not deployed.


### Owner-requested on-demand scan control

Include a **Run database scan** button on the owner-only System diagnostics page, alongside the last successful measurement time and weekly refresh status. A manual request is optional and shares the same resource-aware collection path as the weekly refresh. It does not bypass maintenance, deployment, migration, backup, recovery, capacity, load or snapshot-isolation interlocks. The authorized server-side request must return promptly; it may queue/defer or refuse a request with a clear explanation when unsafe. Do not perform DBSTAT, a large file copy, a recursive walk or a full database read in the HTTP request. Coalesce duplicate requests, enforce one active scan, and use a reviewed cooldown to prevent repeated resource-intensive work. Report requested, deferred (with a safe reason), running, completed or failed status, without invented percentage progress. Keep displaying the last successful cached aggregate results until a new complete result has been validated and published; never replace them with partial data or zero values on failure. Record sample and completion timestamps, distinguish manual and scheduled requests, and retain the existing bounded weekly history. A manual success may satisfy that week's scheduled collection so the system does not immediately repeat the work. No additional migration or runtime worker is justified solely by adding the button; implement against the approved collection mechanism and its interlocks once that mechanism is established. Verify owner-only server authorization, request deduplication, deferral, failure behavior, and bounded resource impact using isolated fixtures before production adoption.


### Initial implementation checkpoint — advisory planning and low-cost storage overview

The branch now contains an advisory release planner using the existing canonical migration ledger/prefix and checksum helpers. It identifies the exact pending suffix, compares the observed physical schema digest to the current ledger, and treats missing or mismatched compatibility reviews and foreign-key-disabled migrations as high-risk/unclassified. An unchanged ledger is a standard candidate, not automatic authorization. The planner cannot verify signatures, open the database, grant write admission, deploy or acquire the authoritative lock. Its classification is not a substitute for reviewing operational/privacy changes unrelated to the migration suffix. The live controller, trusted evidence adapter, lock, signer and recovery integration remain open pending private operational audit and reconciliation.

The existing owner-authorized System page now has additional inexpensive storage file metadata: apparent and allocated main/WAL sizes, shared-memory and rollback journal sizes, total/used/available filesystem capacity and a measurement timestamp. It uses four file-stat calls and one filesystem-stat call per existing owner System read; it adds no database queries, recursive scans, application-wide instrumentation, schema changes, schedules or runtime workers. A missing optional sidecar is zero, while an unavailable measurement is not zero. The reported application version prefers valid Railway Git commit metadata, without asserting runtime admission. The existing server authorization boundary remains unchanged.

Focused local fixture verification: eight release-planning tests passed in an isolated strict TypeScript/Node harness using extracted canonical validation functions (not a full checkout), and two file-metadata tests passed against temporary files. Full repository typechecking, integration tests and UI/browser acceptance remain pending. The initial local compiler invocation used an incorrect Node type-library path; the corrected run passed. No full regression was run for these small development slices. Neither code path is deployed to production.

Owner preference: weekly collection is the default; include manual on-demand collection only if measured performance and resource interlocks demonstrate that it is safe. Otherwise omit the button and retain weekly reporting. Detailed attribution, scheduling, caching/history, storage categorization, the production release controller and production adoption remain incomplete. Do not create a large copy merely to populate a diagnostic or invent measurements.


### Cached storage breakdown checkpoint

The owner-only System page can now consume a bounded, private, aggregate-only storage report. The report format is version 1, source `offline_snapshot`, with up to 13 chronological samples and up to 2,048 current B-tree objects. The reader opens only the fixed owner-storage-diagnostics/storage-report.json file beside the configured database, refuses oversized, nonregular, linked, nonprivate or inconsistent reports, and projects only validated aggregate fields. Samples require canonical UTC capture and measurement timestamps, migration count, schema digest, page size, and reconciled database, freelist and B-tree bytes. Current object records carry name, type (table/index/internal), owning table and allocated bytes. Table and index totals are grouped without double counting; unassigned/internal bytes remain explicit. Snapshot freshness is based on capture time, not the later scan time.

The page displays snapshot age, a different-schema notice, reusable pages, largest 20 table groups, and historical sizes. It performs no live SQLite query for attribution, no backup creation, no scheduler action, no user-controlled path access and no new background work. An absent or invalid report is displayed as unavailable, never as a zero measurement. The file is diagnostic only, not release or restore authorization. The producer and trusted collection/admission integration remain unimplemented; therefore no real production report or weekly/manual execution is claimed. No button will be exposed until an approved, tested collection mechanism is available.

Focused isolated strict TypeScript and Node fixture run: five tests passed for accounting, stale snapshots, invalid and inconsistent data, projection of safe fields, and private bounded-file behavior. Full application typecheck, UI/browser acceptance, and production-path verification remain pending. No production changes.


### Release-attempt state contract checkpoint

Added a dependency-free, schema-independent attempt record and deterministic transition validator in scripts/platform/release-attempt-state.cjs. Each attempt binds the source commit, externally reviewed plan reference and a digest of its ordered checkpoint sequence. A bounded event history is replayed and validated after serialization. Completed checkpoints require a receipt reference; stale revisions, out-of-order stages and duplicate starts are refused. An in-flight operation stays unresolved on restart. No automatic retry is scheduled; only an explicit, independently verified reconciliation determination can allow a new start or record completion.

This is a state contract, not a second production lock, persistence service, receipt verifier, authorization mechanism or executable deployment controller. Sequence digests detect inconsistent records but are not signatures. The future trusted adapter must use the existing authoritative lock and durable compare-and-set persistence, verify receipt contents and provenance, persist intent before any external operation, and reconcile provider/database effects without assuming failure or no effect from a timeout. The exact stage sequence, approval, recovery and irreversible-write rules must come from the approved production procedure, not arbitrary caller-provided labels. A completed generic sequence is not independently sufficient evidence of a successful production deployment. The record bound requires manual review if exhausted.

Eight focused built-in Node tests passed in an isolated local directory on Node 22, including serialized interruption, stale revision, altered sequence, missing receipts and invalid history. No dependencies or live resources were needed. Full integration and final CI inclusion are pending at the appropriate checkpoint. No production settings, deployment controls or runtime startup paths have changed.


### Operational handoff and canonical release procedure — 2026-12-02

The owner supplied an informational handoff describing the existing host-side release sequence and recovery components. Historical production observations are not current readiness evidence. The operational package, receipts, signing materials, live identities, storage measurements, and host-specific paths remain private; this public branch contains only generalized procedure contracts and synthetic fixtures.

Reuse the existing recovery implementation. The host-local release lock must remain authoritative until a reviewed shared admission mechanism or a single trusted coordinator is established. GitHub concurrency is not sufficient to coordinate host processes, scheduled diagnostics, provider deployments or volume custody. Neither a second independent lock nor an automatic stale-lock deletion is an acceptable shortcut. The actual lock lifecycle, receipt formats, signer/inventory bindings, pre-deploy gate, backup/restore/install drivers, and runtime qualification must be reviewed in source before integration. The irreversible write-admission record remains authoritative for recovery; a generic attempt state must never permit copyback based on a missing event or uncertain observation.

The new scripts/platform/release-procedure.cjs module binds a manifest to the exact target project/environment/service, predecessor and target commits, predecessor and target schema, migration counts and external plan reference. It selects a fixed, versioned code-only or schema-changing checkpoint sequence and binds the existing attempt-state model to that manifest. Code-only candidates avoid the offline database-copy procedure, but still retain release, artifact, recovery-policy and runtime checks. Schema changes retain the supplied controlled deployment order, including backup/restore verification, offline migration, independent installed database verification, signed current recovery evidence, runtime qualification, write admission, readiness, trigger restoration and reconciliation. Data-only migrations still take the migration path. Unexplained schema changes or decreasing migration counts are refused.

These are planned checkpoints, not executable adapters or approval. The manifest does not itself establish CI or signature validity, exact migration-ledger correctness, current recovery eligibility or absence of other high-risk operational changes. The existing migration planner and independently reviewed policy must establish those facts before admitting a release. Same-schema work requiring exceptional maintenance or recovery is not automatically authorized as code-only; the future coordinator must refuse an unsupported exceptional procedure. Artifact qualification uses independently verified exact image evidence, and completed runtime checks must prove actual application readiness and exact release identity. Phase labels do not authorize retries or determine rollback eligibility. Compound phases need operation-scoped receipts and independently verified reconciliation.

Next integration prerequisite: obtain a sanitized source-only copy of the existing private coordinator release package and dependency/interface inventory, through a private channel. Do not publish live configuration, credentials, signatures/keys, recovery inventory data or member records. Map existing commands to each canonical checkpoint with trusted evidence, failure handling, durable state and one shared admission boundary. Until then no production runner, workflow activation, signing or provider configuration changes are authorized. Weekly diagnostics must use the same release/maintenance exclusion and defer if safe capacity or an existing verified snapshot is unavailable.

Ten focused Node 22 tests passed against an exact local copy of the committed attempt-state dependency, including canonical sequence, no-copy code-only candidate, data-only migration, schema/path validation, target/plan binding, serialized manifest validation, cross-manifest refusal and blocked replay of an unresolved operation. This is local contract verification only; no full regression or production actions were performed.


### Coordinator inventory and controller execution checkpoint — 2026-12-02

The owner provided a host-side script inventory. Exact filename comparison against
the complete inspected repository tree found no corresponding host-side coordinator
filenames; the image-side migration, backup, qualification, custody, verification
and runtime primitives are present. Their host wrappers remain outside GitHub.
Do not request or publish the complete private package. The next bounded task is
to integrate the existing host coordinator with the public generic controller in
an isolated private development directory, without executing production operations.

Added scripts/platform/release-controller.cjs and targeted fixture tests. The controller
uses the existing manifest and attempt state, persists and reads back each start,
rechecks admission, executes at most one stage through a trusted private session,
and records completion only after independent evidence verification. An uncertain
effect remains in-flight. Explicit read-only reconciliation does not automatically
replay an operation or authorize recovery. The controller implements no production
commands, own lock, persistence backend, signature verifier or privileged entry point.
The integration contract is in docs/migration/production-release-private-coordinator-contract.md.

Ten focused Node 22 tests passed against local copies of the previously committed
manifest and state modules, whose Git blob hashes matched the repository. Tests
used an in-memory fake session only and covered admission refusal, failed persistence,
readback mismatch, operation interruption, unverified evidence, unknown and verified
reconciliation, loss of lease and completed-attempt idempotence. No live operations,
database scans, broad regression or production changes were performed. Real host
adapter implementation and tests, operational evidence verification, secure dispatch
and final acceptance remain required.
