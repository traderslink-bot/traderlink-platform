'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createReleaseAttempt, inspectReleaseAttempt, appendReleaseEvent } = require('./release-attempt-state.cjs');

const fixture = () => createReleaseAttempt({ attemptId: 'attempt_a', sourceCommit: 'a'.repeat(40),
  planSha256: 'b'.repeat(64), steps: [{ id: 'preflight', kind: 'observation' },
    { id: 'deploy', kind: 'operation' }, { id: 'readiness', kind: 'observation' }] });
const event = (record, stepId, type, extra = {}) => ({ attemptId: record.attemptId, planSha256: record.planSha256,
  sequenceSha256: record.sequenceSha256, expectedRevision: record.events.length, atUtc: '2026-12-01T04:40:00.000Z', stepId, type, ...extra });
const append = (record, stepId, type, extra) => appendReleaseEvent(record, event(record, stepId, type, extra));
const receipt = { receiptSha256: 'c'.repeat(64) };
const finishPreflight = () => append(append(fixture(), 'preflight', 'started'), 'preflight', 'completed', receipt);
const inFlight = () => append(finishPreflight(), 'deploy', 'started');

test('records ordered checkpoints through the fixture readiness step', () => {
  let r = fixture();
  for (const step of r.steps) {
    r = append(r, step.id, 'started');
    assert.equal(inspectReleaseAttempt(r).nextStep, null);
    r = append(r, step.id, 'completed', receipt);
  }
  assert.equal(inspectReleaseAttempt(r).phase, 'complete');
  assert.equal(inspectReleaseAttempt(r).completedCount, 3);
  assert.throws(() => append(r, 'readiness', 'started'));
});
test('rejects skipped stages, duplicate starts and completion without a receipt', () => {
  const r = fixture();
  assert.throws(() => append(r, 'deploy', 'started'));
  const started = append(r, 'preflight', 'started');
  assert.throws(() => append(started, 'preflight', 'started'));
  assert.throws(() => append(started, 'preflight', 'completed'));
  assert.throws(() => append(r, 'preflight', 'completed', receipt));
});
test('rejects a stale revision or an event for another release attempt', () => {
  const r = fixture();
  const started = append(r, 'preflight', 'started');
  assert.throws(() => appendReleaseEvent(started, event(r, 'preflight', 'completed', receipt)));
  assert.throws(() => append(r, 'preflight', 'started', { attemptId: 'attempt_b' }));
  assert.throws(() => append(r, 'preflight', 'started', { planSha256: 'd'.repeat(64) }));
  assert.throws(() => append(r, 'preflight', 'started', { sequenceSha256: 'd'.repeat(64) }));
});
test('reloading an in-flight record never schedules an automatic retry', () => {
  const r = JSON.parse(JSON.stringify(inFlight()));
  const status = inspectReleaseAttempt(r);
  assert.equal(status.phase, 'in_flight');
  assert.equal(status.nextStep, null);
  assert.equal(status.unresolvedStep.id, 'deploy');
  assert.throws(() => append(r, 'deploy', 'started'));
});
test('interruption holds progression until explicit evidence is recorded', () => {
  const r = append(inFlight(), 'deploy', 'interrupted');
  assert.equal(inspectReleaseAttempt(r).phase, 'reconciliation_required');
  assert.equal(inspectReleaseAttempt(r).nextStep, null);
  assert.throws(() => append(r, 'deploy', 'completed', receipt));
  assert.throws(() => append(r, 'deploy', 'reconciled_not_applied'));
  const resolved = append(r, 'deploy', 'reconciled_completed', receipt);
  assert.equal(inspectReleaseAttempt(resolved).nextStep.id, 'readiness');
});
test('a recorded not-applied determination allows an explicit new start', () => {
  const r = append(inFlight(), 'deploy', 'reconciled_not_applied', receipt);
  assert.equal(inspectReleaseAttempt(r).nextStep.id, 'deploy');
  assert.equal(inspectReleaseAttempt(append(r, 'deploy', 'started')).phase, 'in_flight');
});
test('rejects invalid serialized event history and invalid plan input', () => {
  const r = JSON.parse(JSON.stringify(inFlight()));
  const shortened = JSON.parse(JSON.stringify(finishPreflight()));
  shortened.steps.pop();
  assert.throws(() => inspectReleaseAttempt(shortened));
  r.events[0].expectedRevision = 8;
  assert.throws(() => inspectReleaseAttempt(r));
  assert.throws(() => createReleaseAttempt({ ...fixture(), steps: [fixture().steps[0], fixture().steps[0]] }));
  assert.throws(() => append(fixture(), 'preflight', 'started', { atUtc: '2026-02-30T00:00:00.000Z' }));
  assert.throws(() => append(inFlight(), 'deploy', 'completed', { ...receipt, atUtc: '2026-11-01T00:00:00.000Z' }));
});
test('retains only defined fields and does not modify its input', () => {
  const r = fixture();
  const updated = append(r, 'preflight', 'started', { unrelatedValue: 'omit-me' });
  assert.equal(r.events.length, 0);
  assert.equal(updated.events.length, 1);
  assert.equal(JSON.stringify(updated).includes('omit-me'), false);
  assert.ok(Object.isFrozen(updated.events));
});
