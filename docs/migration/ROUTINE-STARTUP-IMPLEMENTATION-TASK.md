# Routine deployment — prepare bounded hosted acceptance (read-only)

## Decision and baseline

The local startup, writer custody, renewal and app-only rollback checkpoint is provisionally accepted, based on the implementation report at commit a7b1eebbe92b24fba998413c27dd9b215426be82 and implementation commit 2405cbd9fa56f80004fd62feaee2b866fe02d18f. The previous assignment and report remain available in Git history. ChatGPT verified the report and 13-file change inventory, but did not independently reproduce the tests or audit every changed line. Local tests used a test app, isolated SQLite and synthetic keys; hosted behavior remains unproven.

The objective is owner-operated routine code-only deployment first, followed by owner-operated database-changing deployment and recovery. Reuse the existing controller, authoritative deployment lease, durable state, receipts, eligibility checks and new routine admission/custody mechanism. Retain V1, V2 and all migration and recovery protections for subsequent phases. Do not add another deployment subsystem or repeat the full 20-step V2 acceptance exercise for the routine path.

## Current task — preparation only

Prepare the smallest credible isolated Railway acceptance exercise. Identify exact required resources, proposed test image identities and source references, stable configuration, credentials/scopes, fixture/bootstrap procedure, test sequence, expected evidence, approximate resource cost and cleanup procedure. Use existing repository and private coordinator source and documentation; distinguish known facts from assumptions requiring hosted verification. Do not contact or modify Railway, build images, provision resources, deploy, access production, run tests or activate workflows in this checkpoint.

Confirm how the existing routine six-step controller path will be exercised without manually bypassing its eligibility, authorization, lease, state or receipt checks. If any essential integration is missing, identify the exact file and smallest necessary change; do not implement it in this task.

## Proposed hosted acceptance requirements (not yet authorized)

1. A dedicated temporary non-production target and volume, separately scoped test-only credentials, synthetic SQLite fixture and synthetic signing material; positive target allowlist and production-deny fence; no production data or live external workers. Avoid borrowing shared staging unless explicitly approved and proven isolated. Specify minimal sizing and resource/time limits.
2. A qualified starting incumbent and distinct compatible candidate, both supporting the routine startup contract. Pin exact source, image digest, CI/qualification evidence, compatible schema and full ledger, deletion enforcement closure, write compatibility and stable approved configuration. Identify any one-time controlled baseline transition required for eventual production adoption, without executing it.
3. Exercise an actual ordinary Railway forward switch via the existing controller. Prove old writable work (including descendants) stops before candidate writable custody begins; verify OS directory locking works on the actual volume, correct database identity and WAL, no pending migrations, real TradersLink readiness rather than HTTP 200 maintenance, and no V2 gate/challenge/keeper handoff or database copying.
4. Independently verify recovery inventory renewal while the real app is active, preserving signed lineage, static authorization deadline and account-deletion enforcement. Demonstrate that an interrupted or invalid renewal cannot be mistaken for settled protection. Do not fabricate evidence or reinterpret image-specific authority.
5. Commit representative synthetic data and perform a synthetic account deletion through the candidate. Roll back to the exact approved compatible incumbent against the current database and WAL, retaining both changes and deletion protections. Prove the rollback uses the approved stable configuration rather than obsolete historical gate settings. No database restore, copyback, reverse migration or data loss.
6. Exercise a failed candidate before admission is recorded. Reconcile the exact provider outcome before any rollback; unknown outcomes block duplicate dispatch and unsafe mutation. Specify the minimum additional fault cases needed to prove safe custody and readiness, without unnecessary repeated hosted builds or deployments.
7. Capture checkpoint receipts, artifact and volume identities, actual readiness, custody, recovery and deletion evidence, configuration and rollback verification, deployment duration, downtime, manual intervention and resource consumption. Demonstrate reusable orchestration without release-specific code edits. Define explicit pass/fail/unverified criteria.
8. Plan safe cleanup of only expressly authorized temporary resources and credentials after reconciliation; retain unresolved evidence and stop test workers/timers. Do not delete existing resources.

## Completion report

Return a concise, actionable hosted acceptance plan with an explicit authorization boundary: exact proposed resource scope and estimated cost, artifacts and compatibility prerequisites, controller integration status, acceptance steps and evidence, blockers and cleanup. Identify whether any implementation is still necessary before hosted testing, and whether the architecture remains a genuinely shorter routine path. Preserve the complete existing operational inventory and Phase 2 objectives; this checkpoint is not migration integration or owner-interface development.

Keep private VPS source, credentials, signing material and sensitive operational evidence off GitHub. Replace the report section of this same Markdown task file with your report (or append a clearly marked report to this current assignment), commit documentation only to the isolated branch audit/v2-code-only-integration-20261202, and return the exact commit and file reference. No main merge.

## Restrictions

Read-only preparation apart from the documentation report. No implementation, tests, hosted or production builds, Railway API calls or mutations, provisioning, deployments, production access, production locks, live signing or workflow activation. Hosted acceptance requires separate explicit owner authorization after review of this plan. Production routine deployment remains disabled. Future implementation must follow the established targeted testing cadence, with broader tests only at checkpoint/final acceptance boundaries, and timestamp all new code comments.
