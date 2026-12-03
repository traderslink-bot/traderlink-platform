'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { validatePlatformReleaseManifest } = require('./release-procedure.cjs');

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const sha256 = /^[a-f0-9]{64}$/u;
const imageDigest = /^sha256:[a-f0-9]{64}$/u;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;

function verifyArtifact(pinned, observed, source, compatibility) {
  assert.match(pinned.image, imageDigest);
  assert.match(pinned.ciReceiptSha256, sha256);
  assert.match(pinned.buildReceiptSha256, sha256);
  assert.equal(observed.source, source, 'routine_artifact_source_mismatch');
  assert.equal(observed.image, pinned.image, 'routine_artifact_image_mismatch');
  assert.equal(observed.ciOutcome, 'success', 'routine_ci_not_successful');
  assert.equal(observed.ciReceiptSha256, pinned.ciReceiptSha256, 'routine_ci_receipt_mismatch');
  assert.equal(observed.buildReceiptSha256, pinned.buildReceiptSha256, 'routine_build_receipt_mismatch');
  for (const [key, value] of Object.entries(compatibility)) {
    assert.equal(observed.compatibility[key], value, 'routine_artifact_incompatible:' + key);
  }
}

// 2026-12-03 05:18 UTC — Use only with evidence authenticated by the coordinator under its existing lease.
// A manifest pin binds the review; it does not authenticate CI, image provenance or provider observations.
function verifyRoutineEligibility({ manifest, review, evidence }) {
  const plan = validatePlatformReleaseManifest(manifest);
  assert.equal(plan.procedure, 'code_only', 'routine_schema_change');
  assert.equal(hash(review), plan.planReferenceSha256, 'routine_review_pin_mismatch');
  assert.deepEqual(evidence.target, plan.target, 'routine_wrong_target');
  assert.equal(evidence.releaseState, 'settled', 'routine_release_state_unsettled');
  assert.equal(evidence.databaseOperation, 'idle', 'routine_database_operation_active');
  assert.equal(evidence.replicaCount, 1, 'routine_requires_one_replica');
  assert.match(review.volumeId, uuid);
  assert.equal(evidence.volumeId, review.volumeId, 'routine_volume_mismatch');
  assert(['exclusive', ...(plan.bootstrap || plan.recoveryOf ? ['vacant'] : [])].includes(evidence.writerCustody),
    'routine_writer_custody_unconfirmed');

  const { mounted } = evidence;
  for (const key of ['device', 'inode', 'uid']) assert.match(review.databaseIdentity[key], /^\d+$/u);
  assert.match(review.writeMarkerSha256, sha256);
  assert.match(review.appliedLedgerSha256, sha256);
  assert.deepEqual(mounted.databaseIdentity, review.databaseIdentity, 'routine_database_identity_mismatch');
  assert.equal(mounted.writeMarkerSha256, review.writeMarkerSha256, 'routine_write_marker_mismatch');
  assert.equal(mounted.count, plan.targetMigrationCount, 'routine_migration_count_mismatch');
  assert.equal(mounted.schemaSha256, plan.targetSchemaSha256, 'routine_schema_mismatch');
  assert.equal(mounted.appliedLedgerSha256, review.appliedLedgerSha256, 'routine_ledger_mismatch');
  assert.deepEqual(mounted.recovery, review.recovery, 'routine_recovery_evidence_mismatch');
  assert(Number.isFinite(Date.parse(mounted.recovery.validUntilUtc)) &&
    Date.parse(mounted.recovery.validUntilUtc) > Date.now(), 'routine_recovery_expired');

  const { erasureClosureSha256, runtimeConfigurationSha256, deploymentConfigurationSha256,
    writeContractSha256, migrationManifestSha256 } = review.compatibility;
  const compatibility = { erasureClosureSha256, runtimeConfigurationSha256, deploymentConfigurationSha256,
    writeContractSha256, migrationManifestSha256 };
  for (const value of Object.values(compatibility)) assert.match(value, sha256);
  assert.equal(mounted.migrationManifestSha256, migrationManifestSha256, 'routine_migration_manifest_mismatch');
  assert.equal(mounted.recovery.configurationFingerprint, runtimeConfigurationSha256, 'routine_runtime_configuration_mismatch');
  assert.equal(evidence.deploymentConfigurationSha256, deploymentConfigurationSha256, 'routine_deployment_configuration_mismatch');
  assert.notEqual(review.candidate.image, review.rollback.image, 'routine_candidate_is_incumbent');
  verifyArtifact(review.candidate, evidence.candidate, plan.sourceCommit, compatibility);
  verifyArtifact(review.rollback, evidence.rollback, plan.predecessorCommit, compatibility);
  if (plan.bootstrap) assert.equal(evidence.incumbentImage, null, 'routine_bootstrap_has_incumbent');
  else if (plan.recoveryOf) {
    assert.equal(evidence.failedAttemptReceiptSha256, plan.recoveryOf.receiptSha256, 'routine_failed_attempt_not_verified');
    assert.equal(evidence.incumbentImage, review.candidate.image, 'routine_recovery_image_not_last_admitted');
  } else assert.equal(evidence.incumbentImage, review.rollback.image, 'routine_rollback_not_incumbent');

  return Object.freeze({ manifestSha256: plan.manifestSha256, reviewSha256: plan.planReferenceSha256,
    candidateImage: review.candidate.image, rollbackImage: review.rollback.image,
    mountedEvidenceSha256: hash(mounted) });
}

module.exports = { verifyRoutineEligibility };
