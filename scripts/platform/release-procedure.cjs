'use strict';
const { createHash } = require('node:crypto');
const { createReleaseAttempt, inspectReleaseAttempt } = require('./release-attempt-state.cjs');

const SHA40 = /^[a-f0-9]{40}$/u;
const SHA64 = /^[a-f0-9]{64}$/u;
const ID = /^[a-z][a-z0-9_-]{0,63}$/u;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/u;
const observation = id => Object.freeze({ id, kind: 'observation' });
const operation = id => Object.freeze({ id, kind: 'operation' });
const COMMON = Object.freeze([
  observation('verify_release_preflight'),
  observation('qualify_artifact_and_recovery_path'),
]);
const CODE_ONLY = Object.freeze([
  ...COMMON,
  observation('verify_recovery_and_runtime_requirements'),
  operation('deploy_and_activate_qualified_artifact'),
  observation('verify_application_and_routes'),
  operation('reconcile_and_finalize'),
]);
// 2026-12-03 04:18 UTC — V1 keeps its original compound operation boundaries and serialization.
const CODE_ONLY_V2 = Object.freeze([
  ...COMMON,
  observation('verify_recovery_and_runtime_requirements'),
  operation('quiesce_inventory_renewal'),
  observation('capture_handoff_configuration'),
  operation('prepare_fresh_predeploy_gate'),
  operation('suspend_predecessor_activation'),
  operation('stage_gate_and_pause_deployment_trigger'),
  operation('redeploy_exact_retained_image'),
  observation('verify_fresh_predeploy_challenge'),
  operation('relay_held_keeper_grant'),
  observation('verify_exclusive_volume_custody'),
  operation('qualify_and_arm_keeper'),
  observation('verify_keeper_ready'),
  operation('renew_and_rebind_recovery_inventory'),
  operation('install_inventory_renewal_schedule'),
  observation('verify_application_and_routes'),
  operation('restore_approved_deployment_configuration'),
  operation('resume_inventory_renewal_schedule'),
  observation('verify_release_final_state'),
]);
const SCHEMA_CHANGE = Object.freeze([
  ...COMMON,
  observation('capture_configuration'),
  operation('prepare_controlled_deployment'),
  operation('start_maintenance_keeper'),
  observation('verify_exclusive_volume_custody'),
  observation('verify_sqlite_quiescence_and_capacity'),
  operation('create_backup_and_restore_verify'),
  operation('apply_offline_migrations'),
  observation('verify_offline_database'),
  operation('install_verified_database'),
  observation('verify_installed_database'),
  operation('capture_and_sign_recovery_inventory'),
  observation('verify_recovery_and_runtime_qualification'),
  operation('admit_target_writes_and_activate'),
  observation('verify_application_and_routes'),
  operation('restore_normal_deployment_trigger'),
  operation('reconcile_and_finalize'),
]);

function requireCondition(ok, code) {
  if (!ok) throw new Error(code);
}
function matches(pattern, value) {
  return typeof value === 'string' && pattern.test(value);
}
function count(value) {
  return Number.isSafeInteger(value) && value > 0;
}
function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
function sameSteps(left, right) {
  return Array.isArray(left) && left.length === right.length && right.every((step, index) =>
    left[index]?.id === step.id && left[index]?.kind === step.kind);
}

// 2026-12-02 20:53 EST — Canonical planning contract only. The reference digest pins
// an external plan, not an approval. The trusted coordinator must verify that plan,
// CI, policy, signatures, artifact identity, current state and the shared lock.
function createPlatformReleaseManifest(input) {
  requireCondition(input && input.target && ['code_only', 'schema_change'].includes(input.procedure) &&
    matches(UUID, input.target.projectId) && matches(UUID, input.target.environmentId) &&
    matches(UUID, input.target.serviceId) && matches(SHA40, input.predecessorCommit) &&
    matches(SHA40, input.sourceCommit) && matches(SHA64, input.planReferenceSha256) &&
    matches(SHA64, input.predecessorSchemaSha256) && matches(SHA64, input.targetSchemaSha256) &&
    count(input.appliedMigrationCount) && count(input.targetMigrationCount), 'release_manifest_invalid');
  const version = input.version === undefined ? 1 : input.version;
  requireCondition(version === 1 || (version === 2 && input.procedure === 'code_only') ||
    (version === 3 && input.routine === true && input.procedure === 'code_only'), 'release_manifest_version_unsupported');
  requireCondition(version === 3 || (input.routine === undefined && input.recoveryOf === undefined && input.bootstrap === undefined),
    'release_routine_contract_invalid');
  const recovery = input.recoveryOf;
  requireCondition(recovery === undefined || (recovery && matches(SHA64, recovery.manifestSha256) &&
    matches(ID, recovery.attemptId) && matches(SHA64, recovery.receiptSha256)), 'release_recovery_link_invalid');
  requireCondition(input.bootstrap === undefined || (input.bootstrap === true && !recovery), 'release_bootstrap_link_invalid');
  const migrationDelta = input.targetMigrationCount - input.appliedMigrationCount;
  requireCondition(migrationDelta >= 0, 'release_manifest_backward_schema');
  requireCondition(migrationDelta > 0 || input.predecessorSchemaSha256 === input.targetSchemaSha256,
    'release_manifest_unexplained_schema_change');
  requireCondition(input.procedure === (migrationDelta > 0 ? 'schema_change' : 'code_only'),
    'release_manifest_procedure_mismatch');
  const target = Object.freeze({ projectId: input.target.projectId,
    environmentId: input.target.environmentId, serviceId: input.target.serviceId });
  const canonical = { version, procedure: input.procedure, target,
    predecessorCommit: input.predecessorCommit, sourceCommit: input.sourceCommit,
    planReferenceSha256: input.planReferenceSha256, predecessorSchemaSha256: input.predecessorSchemaSha256,
    targetSchemaSha256: input.targetSchemaSha256, appliedMigrationCount: input.appliedMigrationCount,
    targetMigrationCount: input.targetMigrationCount,
    ...(version === 3 ? { routine: true, ...(input.bootstrap ? { bootstrap: true } : {}),
      ...(recovery ? { recoveryOf: Object.freeze({ manifestSha256: recovery.manifestSha256,
      attemptId: recovery.attemptId, receiptSha256: recovery.receiptSha256 }) } : {}) } : {}),
    steps: version === 2 ? CODE_ONLY_V2 : input.procedure === 'schema_change' ? SCHEMA_CHANGE : CODE_ONLY };
  return Object.freeze({ ...canonical, manifestSha256: digest(canonical) });
}

function validatePlatformReleaseManifest(manifest) {
  const canonical = createPlatformReleaseManifest(manifest);
  requireCondition(manifest.version === canonical.version && manifest.manifestSha256 === canonical.manifestSha256 &&
    sameSteps(manifest.steps, canonical.steps), 'release_manifest_binding_invalid');
  return canonical;
}

function createPlatformReleaseAttempt(manifest, attemptId) {
  const canonical = validatePlatformReleaseManifest(manifest);
  return createReleaseAttempt({ version: canonical.version === 3 ? 2 : 1, attemptId, sourceCommit: canonical.sourceCommit,
    planSha256: canonical.manifestSha256, steps: canonical.steps });
}

function inspectPlatformReleaseAttempt(manifest, attempt) {
  const canonical = validatePlatformReleaseManifest(manifest);
  requireCondition(attempt && attempt.version === (canonical.version === 3 ? 2 : 1) && attempt.sourceCommit === canonical.sourceCommit &&
    attempt.planSha256 === canonical.manifestSha256 && sameSteps(attempt.steps, canonical.steps),
    'release_attempt_manifest_mismatch');
  return inspectReleaseAttempt(attempt);
}

module.exports = { createPlatformReleaseManifest, validatePlatformReleaseManifest,
  createPlatformReleaseAttempt, inspectPlatformReleaseAttempt };
