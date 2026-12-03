# Private coordinator integration contract

2026-12-02 — development-only; production adoption not authorized.

## Purpose

Connect the existing VPS coordinator and its operational components to the reusable
release procedure. The coordinator remains the only trusted executor. Do not replace
the production safety rules, invent missing evidence, publish private operational
scripts or add another independently authoritative lock.

The repository-side modules are:
- scripts/platform/release-procedure.cjs — canonical release manifest and ordered paths.
- scripts/platform/release-attempt-state.cjs — validated bounded attempt history.
- scripts/platform/release-controller.cjs — one-checkpoint execution or explicit reconciliation.

These modules do not approve a release, verify signatures themselves, operate Railway,
access a database, persist records independently, acquire a lock, or implement rollback.
They must not be installed as a directly callable production API.

## Host session interface

Call advanceReleaseStep({manifest, attemptId, session}) or
reconcileReleaseStep({manifest, attemptId, session}) only from the private coordinator,
while holding its existing authoritative release lease. The session implementation
must be bound to that lease and to the specific attempt. All methods may be async.
The host, not GitHub Actions, holds and reconciles the production lease across the
procedure; the per-volume protocol lock and single-writer enforcement remain in place.

| Method | Contract |
| --- | --- |
| assertLease(context) | Return normally only while the actual authoritative lease is held by this session; throw on loss, mismatch or uncertainty. No no-op or merely local flag. |
| loadAttempt(context) | Read the exact validated durable attempt record or fail. No implicit creation/reset. |
| saveAttempt(context) | Atomically compare expectedRevision with current state, bind the exact attempt/manifest, and persist the canonical record. Return true only after durable success; otherwise fail/refuse. The controller reads back and compares the canonical JSON representation. |
| authorizeStep(operation) | Return true only after checking the applicable existing release authority, source, target, CI, evidence, current state, expiry and operation-specific safety prerequisites. Safe refusal before intent leaves state unchanged. Recheck after intent; no authority is derived from a digest or the attempt record. |
| executeStep(operation) | Map an exact canonical step to a reviewed existing host operation. Reject unsupported steps. Bind all real operation evidence to the immutable release and operation ID. No dynamic shell command from workflow inputs. Return the actual evidence or throw. |
| observeOutcome(operation) | Inspect the unresolved operation using read-only provider/volume/receipt evidence. Do not repeat or undo the operation, repair state speculatively, or claim not-applied on timeout. |
| verifyEvidence(operation, raw) | Independently validate provenance, release/target/attempt/operation binding, applicable signature, current state and concrete effects. Return {outcome:'completed' or 'not_applied',receiptSha256} only for a verified retained receipt; otherwise {outcome:'unknown'} or fail. A SHA-shaped string alone is not proof. |

The operation context includes the canonical manifest, attempt ID, step, starting
revision and deterministic operation ID. The ID is stable for reconciliation of
the same started operation and changes for a separately authorized new start.
The coordinator must durably correlate real receipts and effect identifiers with
that ID. It must enforce authorization and lease validity at the actual effect
boundary, including inside compound operations. It must refuse concurrent attempts
against one target and must reconcile earlier operations even if a new manifest
or attempt ID is presented.

The caller must validate an already authorized plan before creating an attempt.
The controller records and reads back intent before calling the host executor.
Execution or persistence failure must stop the outer run. An in-flight record
survives interruption; automatic replay is prohibited. Reconciliation may inspect
without current deploy authority, but does not grant it. Never infer rollback
eligibility from this generic history: the existing irreversible write-admission
marker and current production evidence are authoritative. Recovery mutations
require their own existing reviewed and authorized recovery procedures.

## Mapping to existing components

The host-side inventory supplied by the owner identifies the actual coordinator,
provider helpers, lease, phase routing, configuration, backup, installation,
inventory/signing, activation and reconciliation implementations. These are not
present in the inspected GitHub tree under the supplied host filenames. Keep their
source and live configuration private.

The following image-side primitives were verified in the inspected source baseline
and are not replaced by the new controller:

- Image qualification: scripts/platform/combined-213-image-predeploy-20261130.cjs.
- Phase records, volume-local protocol locks and write admission:
  scripts/platform/combined-213-control-20261130.cjs.
- Capacity/resource evidence: scripts/platform/combined-213-resource-collector-20261130.py.
- Backup/restore and offline migration, installed and recovered-original verification:
  scripts/platform/combined-213-offline-runner-20261130.cjs and
  src/modules/platform/server/database/platform-database-backup.ts.
- Canonical migration registry, schema digest and migration execution:
  src/modules/platform/server/database/.
- Database file custody and installation:
  scripts/platform/combined-213-raw-install-20261130.py and
  scripts/platform/combined-213-copy-protocol-20261130.py.
- Runtime qualification and activation:
  scripts/platform/combined-213-native-verification-20261130.cjs,
  scripts/platform/combined-213-native-profile-setup-20261130.cjs,
  scripts/platform/combined-213-readonly-verifier-20261130.cjs and
  scripts/platform/combined-213-keeper-20261130.cjs.

Several existing functions combine multiple logical stages into one actual
operation. Do not invoke a combined backup/migration or activation operation twice
to satisfy distinct checkpoint labels. Map the actual effects once and record
independent subsequent observations using its verified receipts. If the current
canonical sequence needs adjustment to reflect real atomic operation boundaries,
propose that adjustment on the shared development branch before integration.
The current image primitives remain release-specific; this work has not generalized
their schema and role bindings.

## Bounded next checkpoint

Implement the private session adapter in an isolated development directory using the
existing coordinator source, not a new production service. Establish exact stage
mapping, shared lease behavior (including nested-lock compatibility), durable
compare-and-set state, operation-scoped evidence, and outcome reconciliation. Use
only synthetic fixtures/fake provider clients and test doubles for live components.
Do not change production, call mutable Railway operations, use signing material,
create a real backup, run production scans or publish private data.

Demonstrate both the code-only and migration sequences, interruption before and
after a simulated external effect, stale authorization, loss of lock, duplicate
dispatch, ambiguous result, rejection of a wrong receipt, and prevention of any
copyback after simulated target-write admission. Report which existing primitives
need parameterization, including recovery inventory renewal and combined stages.
A complete fixture sequence is not a production deployment proof.

After this checkpoint, use a privately controlled, narrowly scoped dispatch
mechanism from an owner-operated workflow to the trusted coordinator. The public
repository must not receive a credentialed general-purpose self-hosted runner
that can execute arbitrary PR code. Choose the dispatch transport only after
reviewing the existing private control surface and owner authentication. No
workflow activation or production trigger changes before separate acceptance.
