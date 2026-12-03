# Implement the routine startup and recovery compatibility boundary

The routine eligibility implementation at commit 9e7385d6bb9784bd559847fd4cc07761153538f8 has been reviewed.

ChatGPT independently inspected the eligibility module, existing keeper startup and volume protocol lock. We agree that extending the existing protocol lock across the entire application lifetime is inappropriate because it would obstruct recovery renewal.

Proceed with the following narrowly scoped implementation.

## Runtime writer custody

Establish exclusive writer custody for the application's entire writable lifetime.

First inspect whether existing application ownership mechanisms or process-lifetime filesystem locking can provide this protection.

Use the smallest reliable mechanism.

Keep the existing coordinator lease and short-lived volume protocol lock unchanged in their respective responsibilities.

Runtime writer custody must:

- Be acquired before application or worker code can perform database writes.
- Prevent another application process from obtaining writable custody.
- Prevent incompatible migration, restore, copyback or database replacement operations while the application is active.
- Permit authorized recovery evidence renewal that does not require destructive database custody.
- Remain effective until writable application work has stopped, including child-process and worker activity.
- Handle process termination safely without blindly assuming a previous writer is gone.

Do not create another deployment controller or independently authoritative deployment coordination lock.

## Separate database recovery protection from application admission

Make the smallest necessary change to startup and renewal logic so that an approved compatible application image can reuse existing valid database recovery protection.

Preserve the signed recovery inventory, database identity, schema, migration ledger, account-deletion enforcement, recovery lineage and original authorization deadlines.

Keep exact image admission and release authorization independently enforceable.

Do not reinterpret existing image-specific signatures as transferable authorization.

If a new compatibility contract is required, make it explicit, narrowly scoped and independently verifiable.

Recovery renewal should validate the currently admitted compatible runtime without requiring the complete V2 deployment handoff or unnecessary recovery rebinding.

Startup and renewal must observe consistent, valid recovery evidence. Invalid, expired, conflicting or partially published evidence must fail closed according to the existing safety policy.

## Routine startup

Integrate the approved routine admission branch into the existing startup wrapper.

Reuse the completed eligibility module and existing native verification logic.

Refuse pending migrations before enabling writable application activity.

Ensure routine application readiness cannot be satisfied by an HTTP 200 maintenance response.

Preserve existing V1, V2, migration and exceptional recovery behavior.

## Application-only rollback

Use the same routine admission and custody boundary for an exact approved compatible predecessor artifact.

Rollback must open the current database and WAL, preserving all committed changes and account deletions.

Never restore an older database as part of routine application rollback.

## Focused local validation

Use actual startup and custody logic, isolated processes, isolated SQLite databases and synthetic signing material.

Demonstrate:

1. A compatible application starts successfully.
2. A second application cannot obtain writable custody.
3. Destructive database operations are excluded while writable application custody is held.
4. Authorized recovery renewal succeeds while the application remains active.
5. Startup and renewal reject invalid or inconsistent signed evidence.
6. Pending migrations and changed deletion enforcement are rejected.
7. Application termination safely relinquishes writer custody only after writable work has stopped.
8. A compatible rollback preserves a newly committed record and an account deletion.
9. An incompatible rollback is rejected.
10. Existing controlled deployment behavior remains unaffected.

Use targeted checks during implementation and run the related focused suite at the completed checkpoint.

Timestamp new code comments with the actual date and time.

## Scope and restrictions

Reuse the existing release controller, lease, receipts, eligibility module and operational safeguards.

Do not add a new deployment subsystem, broadly redesign recovery management or implement the complete hosted workflow.

If the required changes cannot remain narrowly scoped, identify the concrete blocker before expanding the architecture.

No hosted builds, Railway changes, deployments, production access, live signing, workflow activation or main-branch merges are authorized.

Keep the routine deployment path disabled for production.

Return the implemented files, focused test results, remaining hosted acceptance requirements and any architectural concerns.

## Execution and handoff

Continue from the existing implementation on the isolated development branch `audit/v2-code-only-integration-20261202` in `traderslink-bot/traderlink-platform`. Complete the bounded implementation and focused local validation before reporting unless a concrete technical blocker prevents further progress. Continue unaffected work where safe. Do not run full regression, CI-equivalent suites, browser/E2E tests, production builds or large proof tests at this checkpoint. Preserve the complete previously documented operational inventory and the Phase 2 owner-operated migration and recovery objective; this checkpoint is limited to routine startup and recovery compatibility.

Commit only shareable implementation and tests to the isolated development branch; do not merge into main. Keep private VPS source, signing material, credentials and sensitive operational evidence off GitHub. Return the exact repository, branch, commit SHA, changed files, focused test commands and results, limitations and remaining blockers to ChatGPT. No hosted build, hosted deployment or production change is authorized.

## Codex implementation report

I completed the isolated SQLite startup, renewal and rollback checkpoint in [`traderslink-bot/traderlink-platform`](https://github.com/traderslink-bot/traderlink-platform) on `audit/v2-code-only-integration-20261202`. The [implementation commit `2405cbd9fa56f80004fd62feaee2b866fe02d18f`](https://github.com/traderslink-bot/traderlink-platform/commit/2405cbd9fa56f80004fd62feaee2b866fe02d18f) lists all 13 changed files.

**Rollback passed locally.** The existing startup wrapper admitted an isolated test app against a schema-213 SQLite fixture. The app committed a new record and deleted an account. The exact approved predecessor then started against the same database and WAL, reported ready, and preserved both changes.

An OS-held writer lock on the database directory blocked a second application process and excluded raw database transfer. A writable descendant retained custody after its parent exited. Recovery renewal used the existing short-lived protocol lock and separate signed authorization while the application stayed active. Renewal preserved the recovery lineage and original authorization deadline. An interrupted renewal held startup and account erasure pending reconciliation. The test restored settled synthetic evidence before continuing. Pending migrations, changed deletion enforcement and incompatible rollback artifacts were refused. Existing controller, operation-authority and controlled same-schema tests passed.

**Focused validation.** The Node suite passed 46 tests. The Vitest suite passed 38 tests. After tightening the interrupted-renewal guard, all eight routine tests passed again, along with ESLint on the two changed TypeScript files.

```bash
node --test --test-concurrency=1 scripts/platform/{routine-release-eligibility,combined-213-same-schema,combined-213-operation-authority,release-procedure,release-controller,release-attempt-state}.test.cjs
vitest run --maxWorkers=1 --no-file-parallelism \
  src/modules/partner-alerts/server/partner-alert-stripe-erasure-worker-input-v5.test.ts \
  src/modules/platform/server/privacy/platform-erasure-213-scope.test.ts \
  src/modules/journal/server/demo/journal-demo-setup-worker.test.ts
node --test scripts/platform/routine-release-eligibility.test.cjs
eslint src/modules/journal/server/demo/journal-demo-setup-worker.ts \
  src/modules/partner-alerts/server/partner-alert-stripe-erasure-worker-input.ts
```

**Hosted acceptance remains open.** The local proof used the actual startup wrapper and custody checks with a test app and synthetic signing material. The hosted path needs authenticated image and volume evidence, proven exclusive custody across the Railway switch, real application readiness, and an exact-image rollback with approved configuration. Acceptance must cover a candidate that fails before recording admission. The routine path remains disabled for production. No Railway or production changes were made.
