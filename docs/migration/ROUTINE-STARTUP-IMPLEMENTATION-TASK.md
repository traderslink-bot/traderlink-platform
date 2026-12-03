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
