'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const control = require('./combined-213-control-20261130.cjs');
const { createImageOperations, readLocal, sha } = require('./combined-213-same-schema-20261130.cjs');
const { imageAuthority } = require('./combined-213-operation-authority.cjs');
const { verifyRoutineEligibility } = require('./routine-release-eligibility.cjs');
const { acquireWriterCustody, verifyWriterCustody } = require('./combined-213-writer-custody.cjs');

const runtimeRecord = 'routine-runtime.json';
const pendingRecord = 'routine-renewal-pending.json';

function assertIsolated({ root, databasePath }) {
  control.checkRoot(root);
  const temporary = fs.realpathSync(os.tmpdir());
  assert(temporary === '/tmp' && path.dirname(root) === temporary && path.basename(root).startsWith('traderlink-routine-'),
    'routine_runtime_isolated_directory_required');
  assert.equal(path.dirname(databasePath), root);
  assert.equal(process.env.TRADERLINK_PLATFORM_DB_PATH, databasePath);
  assert(!Object.keys(process.env).some(key => key.startsWith('RAILWAY_')), 'routine_hosted_runtime_disabled');
}

function noPendingRenewal(root) {
  assert(!fs.lstatSync(path.join(root, pendingRecord), { throwIfNoEntry: false }), 'routine_renewal_reconciliation_required');
}

function authority({ root, observed, operationPublicKey, envelope }, payload, method) {
  const authority = imageAuthority({ envelope, publicKey: crypto.createPublicKey(operationPublicKey), observed,
    payload, readPolicy: () => readLocal(root, 'same-schema-authority.json').value });
  assert.equal(authority.request.method, method);
  return authority;
}

function readPrevious(root) {
  if (!fs.lstatSync(path.join(root, runtimeRecord), { throwIfNoEntry: false })) return null;
  return readLocal(root, runtimeRecord).value;
}

function verifyCurrentRuntime(input, runtime) {
  assert.equal(runtime.kind, 'ISOLATED_ROUTINE_RUNTIME_V1');
  assert.deepEqual(runtime.observed, input.observed, 'routine_runtime_identity_changed');
  assert.equal(runtime.databasePath, input.databasePath);
  assert.equal(runtime.runId, input.runId);
  assert(runtime.validUntilUtc > new Date().toISOString(), 'routine_recovery_authorization_expired');
  verifyWriterCustody(input.databasePath, runtime.owner);
  return { source: runtime.source, imageDigest: runtime.imageDigest, admissionReceiptSha256: runtime.admissionReceiptSha256 };
}

// 2026-12-03 05:51 UTC — The keeper imports the application only after local exact-image authorization and live writer custody.
function startRoutine(input) {
  assertIsolated(input);
  const { root, databasePath, runId, verifier, observed, applicationPath } = input;
  assert.equal(path.dirname(applicationPath), root);
  assert.match(path.basename(applicationPath), /^[a-z0-9-]+\.cjs$/u);
  assert(!process.env.TRADERLINK_ROUTINE_WRITER_FD, 'routine_process_already_admitted');
  const grant = readLocal(root, 'routine-start-' + observed.deployment + '.json').value;
  const { manifest, review, evidence, mount, direction } = grant.payload;
  const approval = authority({ ...input, envelope: grant.envelope }, Buffer.from(JSON.stringify(grant.payload)), 'routine');
  assert.equal(approval.request.manifestSha256, manifest.manifestSha256);
  assert.equal(observed.source, manifest.sourceCommit);
  assert.equal(observed.image, review.candidate.image);
  assert.deepEqual(observed.target, manifest.target);
  assert.equal(observed.volumeId, review.volumeId);
  assert(['forward', 'rollback'].includes(direction));
  const owner = acquireWriterCustody(databasePath);
  try {
    control.locked(root, runId, lease => {
      noPendingRenewal(root);
      const previous = readPrevious(root);
      if (previous) {
        assert.equal(previous.runId, runId);
        assert.equal(previous.imageDigest, review.rollback.image, 'routine_predecessor_not_current');
        assert.equal(previous.source, manifest.predecessorCommit);
      }
      if (direction === 'rollback') {
        assert(previous, 'routine_rollback_requires_prior_admission');
        assert.equal(previous.rollback.source, observed.source, 'routine_rollback_source_not_approved');
        assert.deepEqual(previous.rollback.artifact, review.candidate, 'routine_rollback_artifact_not_approved');
      }
      const mounted = verifier.verifyRoutineMountedEvidence({ ...mount, root, databasePath, runId,
        qualificationReceipt: previous?.policyQualificationReceipt ?? mount.qualificationReceipt }, lease);
      verifyRoutineEligibility({ manifest, review, evidence: { ...evidence, mounted, writerCustody: 'exclusive' } });
      if (previous) {
        assert.deepEqual(mounted.databaseIdentity, previous.databaseIdentity);
        assert.equal(mounted.recovery.lineage, previous.lineage);
        assert.equal(mounted.recovery.authorizationExpiresAt, previous.validUntilUtc);
      }
      const { readActivationRaw } = require('./combined-213-keeper-20261130.cjs');
      assert.equal(sha(readActivationRaw(root, applicationPath)), review.candidate.applicationEntrySha256,
        'routine_application_entry_changed');
      approval.assertAuthority();
      verifyWriterCustody(databasePath, owner);
      control.write(root, runtimeRecord, { kind: 'ISOLATED_ROUTINE_RUNTIME_V1', runId, databasePath,
        owner, observed, source: observed.source, imageDigest: observed.image, deployment: observed.deployment,
        databaseIdentity: mounted.databaseIdentity, lineage: mounted.recovery.lineage,
        erasureProfileRef: mount.profileRef, profileGeneration: mount.profileGeneration, profileCatalogSha256: mount.profileCatalogSha256,
        validUntilUtc: mounted.recovery.authorizationExpiresAt,
        admissionReceiptSha256: sha(Buffer.from(JSON.stringify(grant))),
        policyQualificationReceipt: previous?.policyQualificationReceipt ?? mount.qualificationReceipt,
        rollback: { source: manifest.predecessorCommit, artifact: review.rollback } }, true);
    });
  } catch (error) {
    fs.closeSync(owner.fd);
    throw error;
  }
  // 2026-12-03 05:51 UTC — Once import starts, process exit and descendant descriptor closure release custody.
  process.env.TRADERLINK_ROUTINE_WRITER_FD = String(owner.fd);
  return require(applicationPath);
}

// 2026-12-03 05:51 UTC — Authorize renewal separately and reuse its existing signed inventory and settlement procedure.
function renewRoutineRecovery(input, envelope, data) {
  assertIsolated(input);
  const { root, runId, databasePath, verifier, observed } = input;
  const approval = authority({ ...input, envelope }, Buffer.from(JSON.stringify(data)), 'renew');
  const reviewPublicKey = crypto.createPublicKey(process.env.PARTNER_ALERT_STRIPE_ERASURE_REVIEW_PUBLIC_KEY);
  const backupPublicKey = crypto.createPublicKey(process.env.PARTNER_ALERT_STRIPE_ERASURE_BACKUP_PUBLIC_KEY);
  const verifyRuntime = runtime => verifyCurrentRuntime(input, runtime);
  const operations = createImageOperations({ verifier, assertImageTarget: () => {
    assertIsolated(input);
    verifyRuntime(readLocal(root, runtimeRecord).value);
  } });
  const active = readLocal(root, runtimeRecord).value;
  assert.equal(data.releaseReview.path, process.env.PARTNER_ALERT_STRIPE_ERASURE_REVIEW_PATH);
  assert.equal(path.join(root, data.backupName), process.env.PARTNER_ALERT_STRIPE_ERASURE_BACKUP_PATH);
  return operations.runRoutineRenewal({ ...data, root, runId, databasePath, source: observed.source,
    imageDigest: observed.image, deployment: observed.deployment, profileRef: active.erasureProfileRef,
    profileGeneration: active.profileGeneration, profileCatalogSha256: active.profileCatalogSha256,
    staticAuthorizationExpiresAt: active.validUntilUtc, notBeforeUtc: new Date(approval.request.issuedAt).toISOString(),
    operationExpiresAtUtc: new Date(approval.request.expiresAt).toISOString(), reviewPublicKey, backupPublicKey,
    assertAuthority: approval.assertAuthority }, { runtimeRecord, pendingRecord, verifyRuntime });
}

module.exports = { startRoutine, renewRoutineRecovery };
