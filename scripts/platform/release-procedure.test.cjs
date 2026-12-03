'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createReleaseAttempt, appendReleaseEvent } = require('./release-attempt-state.cjs');
const { createPlatformReleaseManifest, validatePlatformReleaseManifest, createPlatformReleaseAttempt,
  inspectPlatformReleaseAttempt } = require('./release-procedure.cjs');

const input = () => ({ procedure: 'code_only', target: { projectId: '00000000-0000-4000-8000-000000000001',
  environmentId: '00000000-0000-4000-8000-000000000002', serviceId: '00000000-0000-4000-8000-000000000003' },
  predecessorCommit: 'a'.repeat(40), sourceCommit: 'b'.repeat(40), planReferenceSha256: 'c'.repeat(64),
  predecessorSchemaSha256: 'd'.repeat(64), targetSchemaSha256: 'd'.repeat(64),
  appliedMigrationCount: 213, targetMigrationCount: 213 });
const migrationInput = () => ({ ...input(), procedure: 'schema_change', targetMigrationCount: 215,
  targetSchemaSha256: 'e'.repeat(64) });
const ids = manifest => manifest.steps.map(step => step.id);
const append = (attempt, stepId, type, extra = {}) => appendReleaseEvent(attempt, {
  attemptId: attempt.attemptId, planSha256: attempt.planSha256, sequenceSha256: attempt.sequenceSha256,
  expectedRevision: attempt.events.length, atUtc: '2026-12-03T01:53:00.000Z', stepId, type, ...extra });

test('code-only sequence retains qualification and readiness without database-copy stages', () => {
  assert.deepEqual(ids(createPlatformReleaseManifest(input())), [
    'verify_release_preflight', 'qualify_artifact_and_recovery_path',
    'verify_recovery_and_runtime_requirements', 'deploy_and_activate_qualified_artifact',
    'verify_application_and_routes', 'reconcile_and_finalize']);
});
test('schema-changing sequence retains backup, offline verification, installation, recovery and activation ordering', () => {
  const manifest = createPlatformReleaseManifest(migrationInput());
  assert.deepEqual(ids(manifest), ['verify_release_preflight', 'qualify_artifact_and_recovery_path',
    'capture_configuration', 'prepare_controlled_deployment', 'start_maintenance_keeper',
    'verify_exclusive_volume_custody', 'verify_sqlite_quiescence_and_capacity', 'create_backup_and_restore_verify',
    'apply_offline_migrations', 'verify_offline_database', 'install_verified_database', 'verify_installed_database',
    'capture_and_sign_recovery_inventory', 'verify_recovery_and_runtime_qualification',
    'admit_target_writes_and_activate', 'verify_application_and_routes', 'restore_normal_deployment_trigger',
    'reconcile_and_finalize']);
});
test('refuses ambiguous, backward, invalid or misclassified migration paths', () => {
  for (const change of [{ targetMigrationCount: 214 }, { procedure: 'schema_change' },
    { targetMigrationCount: 212 }, { targetSchemaSha256: 'e'.repeat(64) }, { targetMigrationCount: 0 },
    { targetMigrationCount: 213.5 }, { procedure: 'unknown' }]) {
    assert.throws(() => createPlatformReleaseManifest({ ...input(), ...change }));
  }
});
test('data-only migrations may preserve the physical schema but still use the migration procedure', () => {
  const manifest = createPlatformReleaseManifest({ ...migrationInput(), targetSchemaSha256: 'd'.repeat(64) });
  assert.equal(manifest.procedure, 'schema_change');
  assert.ok(ids(manifest).includes('create_backup_and_restore_verify'));
});
test('manifest hash binds every release identity and canonicalizes property order', () => {
  const baseline = createPlatformReleaseManifest(input());
  assert.equal(createPlatformReleaseManifest(Object.fromEntries(Object.entries(input()).reverse())).manifestSha256,
    baseline.manifestSha256);
  for (const change of [{ predecessorCommit: 'f'.repeat(40) }, { sourceCommit: 'f'.repeat(40) },
    { planReferenceSha256: 'f'.repeat(64) }, { appliedMigrationCount: 214, targetMigrationCount: 214 },
    { predecessorSchemaSha256: 'f'.repeat(64), targetSchemaSha256: 'f'.repeat(64) },
    { target: { ...input().target, serviceId: '00000000-0000-4000-8000-000000000004' } }]) {
    assert.notEqual(createPlatformReleaseManifest({ ...input(), ...change }).manifestSha256, baseline.manifestSha256);
  }
});
test('invalid target and identity references are rejected and unrelated input is not retained', () => {
  assert.throws(() => createPlatformReleaseManifest({ ...input(), target: { ...input().target, serviceId: 'wrong' } }));
  assert.throws(() => createPlatformReleaseManifest({ ...input(), sourceCommit: 'main' }));
  assert.throws(() => createPlatformReleaseManifest({ ...input(), planReferenceSha256: 'unbound' }));
  assert.equal(JSON.stringify(createPlatformReleaseManifest({ ...input(), unrelated: 'omit-me' })).includes('omit-me'), false);
});
test('serialized manifest validates, but modified steps, digest, version or target do not', () => {
  const original = createPlatformReleaseManifest(migrationInput());
  assert.deepEqual(validatePlatformReleaseManifest(JSON.parse(JSON.stringify(original))), original);
  for (const changed of [{ ...original, steps: original.steps.slice(0, -1) }, { ...original, version: 2 },
    { ...original, manifestSha256: 'f'.repeat(64) }, { ...original, sourceCommit: 'f'.repeat(40) }]) {
    assert.throws(() => validatePlatformReleaseManifest(changed));
  }
});
test('attempt must belong to the exact canonical manifest rather than arbitrary steps', () => {
  const manifest = createPlatformReleaseManifest(input());
  const attempt = createPlatformReleaseAttempt(manifest, 'attempt_a');
  assert.equal(inspectPlatformReleaseAttempt(manifest, attempt).nextStep.id, 'verify_release_preflight');
  const different = createPlatformReleaseManifest({ ...input(), sourceCommit: 'f'.repeat(40) });
  assert.throws(() => inspectPlatformReleaseAttempt(different, attempt));
  const incomplete = createReleaseAttempt({ attemptId: 'attempt_a', sourceCommit: manifest.sourceCommit,
    planSha256: manifest.manifestSha256, steps: manifest.steps.slice(0, 1) });
  assert.throws(() => inspectPlatformReleaseAttempt(manifest, incomplete));
});
test('unresolved mutable operation remains blocked across serialization', () => {
  const manifest = createPlatformReleaseManifest(migrationInput());
  let attempt = createPlatformReleaseAttempt(manifest, 'attempt_a');
  for (const step of manifest.steps) {
    attempt = append(attempt, step.id, 'started');
    if (step.id === 'install_verified_database') break;
    attempt = append(attempt, step.id, 'completed', { receiptSha256: 'f'.repeat(64) });
  }
  const restored = JSON.parse(JSON.stringify(attempt));
  const status = inspectPlatformReleaseAttempt(manifest, restored);
  assert.equal(status.phase, 'in_flight');
  assert.equal(status.nextStep, null);
  assert.equal(status.unresolvedStep.id, 'install_verified_database');
  assert.throws(() => append(restored, 'install_verified_database', 'started'));
});
test('procedure is independent of historical schema versions and does not grant authority', () => {
  const manifest = createPlatformReleaseManifest({ ...migrationInput(), appliedMigrationCount: 500, targetMigrationCount: 503 });
  assert.equal(manifest.targetMigrationCount, 503);
  assert.ok(Object.isFrozen(manifest.steps));
  assert.equal(Object.hasOwn(manifest, 'productionAuthorized'), false);
  const attempt = createPlatformReleaseAttempt(manifest, 'attempt_new');
  assert.equal(attempt.events.length, 0);
});
