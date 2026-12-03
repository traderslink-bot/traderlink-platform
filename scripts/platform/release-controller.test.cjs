'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createPlatformReleaseManifest, createPlatformReleaseAttempt, inspectPlatformReleaseAttempt } = require('./release-procedure.cjs');
const { advanceReleaseStep, reconcileReleaseStep } = require('./release-controller.cjs');

const clone = value => JSON.parse(JSON.stringify(value));
const receipt = outcome => ({ outcome, receiptSha256: 'f'.repeat(64) });
function fixture() {
  const manifest = createPlatformReleaseManifest({ procedure: 'code_only', target: {
    projectId: '00000000-0000-4000-8000-000000000001', environmentId: '00000000-0000-4000-8000-000000000002',
    serviceId: '00000000-0000-4000-8000-000000000003' }, predecessorCommit: 'a'.repeat(40), sourceCommit: 'b'.repeat(40),
    planReferenceSha256: 'c'.repeat(64), predecessorSchemaSha256: 'd'.repeat(64), targetSchemaSha256: 'd'.repeat(64),
    appliedMigrationCount: 213, targetMigrationCount: 213 });
  let record = createPlatformReleaseAttempt(manifest, 'attempt_a');
  const calls = [];
  const session = {
    assertLease: async () => {},
    loadAttempt: async () => clone(record),
    saveAttempt: async ({ expectedRevision, record: next }) => {
      if (record.events.length !== expectedRevision) return false;
      record = clone(next); calls.push(['saved', record.events.at(-1).type]); return true;
    },
    authorizeStep: async () => true,
    executeStep: async operation => {
      assert.equal(record.events.at(-1).type, 'started');
      calls.push(['execute', operation.operationId]); return receipt('completed');
    },
    observeOutcome: async operation => { calls.push(['observe', operation.operationId]); return { outcome: 'unknown' }; },
    verifyEvidence: async (_operation, raw) => raw,
  };
  const input = { manifest, session, attemptId: 'attempt_a', clock: () => new Date('2026-12-03T02:04:00.000Z') };
  return { input, session, calls, record: () => record, status: () => inspectPlatformReleaseAttempt(manifest, record) };
}

test('persists intent before execution and completes only with verified evidence', async () => {
  const f = fixture(); const status = await advanceReleaseStep(f.input);
  assert.equal(status.completedCount, 1);
  assert.deepEqual(f.calls.map(call => call[0]), ['saved', 'execute', 'saved']);
  assert.equal(f.record().events.at(-1).type, 'completed');
});
test('a refused admission makes no state change or external call', async () => {
  const f = fixture(); f.session.authorizeStep = async () => false;
  await assert.rejects(advanceReleaseStep(f.input), /not_authorized/);
  assert.equal(f.status().revision, 0); assert.deepEqual(f.calls, []);
});
test('a failed durable save never executes an operation', async () => {
  const f = fixture(); f.session.saveAttempt = async () => false;
  await assert.rejects(advanceReleaseStep(f.input), /persistence_unconfirmed/);
  assert.deepEqual(f.calls, []);
});
test('a false save success fails readback and never executes', async () => {
  const f = fixture(); f.session.saveAttempt = async () => true;
  await assert.rejects(advanceReleaseStep(f.input), /readback_mismatch/);
  assert.deepEqual(f.calls, []);
});
test('an execution failure stays unresolved; subsequent advance does not repeat it', async () => {
  const f = fixture(); let executed = 0;
  f.session.executeStep = async () => { executed++; throw Error('simulated_timeout'); };
  await assert.rejects(advanceReleaseStep(f.input), /simulated_timeout/);
  assert.equal((await advanceReleaseStep(f.input)).phase, 'in_flight');
  assert.equal(executed, 1);
});
test('a rejected receipt never marks completion', async () => {
  const f = fixture(); f.session.verifyEvidence = async () => ({ outcome: 'completed' });
  await assert.rejects(advanceReleaseStep(f.input), /evidence_not_verified/);
  assert.equal(f.status().phase, 'in_flight');
});
test('unknown reconciliation leaves the record unchanged; verified completion advances', async () => {
  const f = fixture(); f.session.executeStep = async () => { throw Error('simulated_timeout'); };
  await assert.rejects(advanceReleaseStep(f.input));
  const before = clone(f.record()); await reconcileReleaseStep(f.input); assert.deepEqual(f.record(), before);
  f.session.observeOutcome = async () => receipt('completed');
  assert.equal((await reconcileReleaseStep(f.input)).completedCount, 1);
  assert.equal(f.record().events.at(-1).type, 'reconciled_completed');
});
test('verified not-applied reconciliation allows only a separate authorized new start', async () => {
  const f = fixture(); const executed = [];
  f.session.executeStep = async op => { executed.push(op.operationId); throw Error('simulated_timeout'); };
  await assert.rejects(advanceReleaseStep(f.input));
  f.session.observeOutcome = async op => { assert.equal(op.operationId, executed[0]); return receipt('not_applied'); };
  assert.equal((await reconcileReleaseStep(f.input)).phase, 'ready');
  assert.equal(executed.length, 1);
  await assert.rejects(advanceReleaseStep(f.input));
  assert.equal(executed.length, 2); assert.notEqual(executed[0], executed[1]);
});
test('lease loss after execution blocks recording completion', async () => {
  const f = fixture(); let lost = false;
  f.session.assertLease = async () => { if (lost) throw Error('lease_lost'); };
  f.session.executeStep = async () => { lost = true; return receipt('completed'); };
  await assert.rejects(advanceReleaseStep(f.input), /lease_lost/);
  assert.equal(f.status().phase, 'in_flight');
});
test('a completed release is not executed again', async () => {
  const f = fixture(); for (const _ of f.input.manifest.steps) await advanceReleaseStep(f.input);
  const calls = clone(f.calls);
  assert.equal((await advanceReleaseStep(f.input)).phase, 'complete');
  assert.equal((await reconcileReleaseStep(f.input)).phase, 'complete');
  assert.deepEqual(f.calls, calls);
});
