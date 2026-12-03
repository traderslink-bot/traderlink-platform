'use strict';
const { createHash } = require('node:crypto');

const SHA40 = /^[a-f0-9]{40}$/u;
const SHA64 = /^[a-f0-9]{64}$/u;
const ID = /^[a-z][a-z0-9_-]{0,63}$/u;
const UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
const MAX_STEPS = 32;
const MAX_EVENTS = 256;

function requireCondition(ok, code) {
  if (!ok) throw new Error(code);
}
function isTimestamp(value) {
  return typeof value === 'string' && UTC.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}
function matches(pattern, value) {
  return typeof value === 'string' && pattern.test(value);
}
function descriptor(input) {
  requireCondition(input && matches(ID, input.attemptId) && matches(SHA40, input.sourceCommit) &&
    matches(SHA64, input.planSha256) && Array.isArray(input.steps) &&
    input.steps.length > 0 && input.steps.length <= MAX_STEPS, 'release_descriptor_invalid');
  const seen = new Set();
  const steps = input.steps.map(step => {
    requireCondition(step && matches(ID, step.id) && !seen.has(step.id) &&
      ['observation', 'operation'].includes(step.kind), 'release_step_invalid');
    seen.add(step.id);
    return Object.freeze({ id: step.id, kind: step.kind });
  });
  const version = input.version ?? 1;
  requireCondition(version === 1 || version === 2, 'release_record_invalid');
  const plan = { version, attemptId: input.attemptId, sourceCommit: input.sourceCommit,
    planSha256: input.planSha256, steps: Object.freeze(steps) };
  const sequenceSha256 = createHash('sha256').update(JSON.stringify(plan)).digest('hex');
  return Object.freeze({ ...plan, sequenceSha256 });
}

// 2026-11-30 23:40 EST — Attempt records track observations; they never grant production authority.
function createReleaseAttempt(input) {
  return Object.freeze({ ...descriptor(input), events: Object.freeze([]) });
}
function replay(record) {
  requireCondition(record && [1, 2].includes(record.version) && Array.isArray(record.events) &&
    record.events.length <= MAX_EVENTS, 'release_record_invalid');
  const plan = descriptor(record);
  requireCondition(record.sequenceSha256 === plan.sequenceSha256, 'release_sequence_mismatch');
  let completedCount = 0;
  let phase = 'ready';
  let previousTime = '';
  const events = [];
  for (const raw of record.events) {
    const step = plan.steps[completedCount];
    requireCondition(raw && step && raw.attemptId === plan.attemptId && raw.planSha256 === plan.planSha256 &&
      raw.sequenceSha256 === plan.sequenceSha256 && raw.expectedRevision === events.length && raw.stepId === step.id && isTimestamp(raw.atUtc) &&
      raw.atUtc >= previousTime, 'release_event_binding_invalid');
    const type = raw.type;
    const hasReceipt = matches(SHA64, raw.receiptSha256);
    switch (type) {
      case 'started':
        requireCondition(phase === 'ready' && raw.receiptSha256 === undefined, 'release_start_not_allowed');
        phase = 'in_flight';
        break;
      case 'completed':
        requireCondition(phase === 'in_flight' && hasReceipt, 'release_completion_not_allowed');
        completedCount++;
        phase = completedCount === plan.steps.length ? 'complete' : 'ready';
        break;
      case 'interrupted':
        requireCondition(phase === 'in_flight' && raw.receiptSha256 === undefined, 'release_interruption_not_allowed');
        phase = 'reconciliation_required';
        break;
      case 'reconciled_completed':
        requireCondition(['in_flight', 'reconciliation_required'].includes(phase) && hasReceipt,
          'release_reconciliation_not_allowed');
        completedCount++;
        phase = completedCount === plan.steps.length ? 'complete' : 'ready';
        break;
      case 'reconciled_not_applied':
        requireCondition(['in_flight', 'reconciliation_required'].includes(phase) && hasReceipt,
          'release_reconciliation_not_allowed');
        phase = 'ready';
        break;
      // 2026-12-03 06:16 UTC — A routine launch may fail after dispatch without admitting writes.
      case 'reconciled_failed_before_admission':
        requireCondition(plan.version === 2 && step.id === 'deploy_and_activate_qualified_artifact' &&
          ['in_flight', 'reconciliation_required'].includes(phase) && hasReceipt, 'release_terminal_failure_not_allowed');
        phase = 'failed_before_admission';
        break;
      default:
        throw new Error('release_event_type_invalid');
    }
    previousTime = raw.atUtc;
    events.push(Object.freeze({ attemptId: plan.attemptId, planSha256: plan.planSha256,
      sequenceSha256: plan.sequenceSha256,
      expectedRevision: raw.expectedRevision, stepId: step.id, atUtc: raw.atUtc, type,
      ...(hasReceipt ? { receiptSha256: raw.receiptSha256 } : {}) }));
  }
  const current = plan.steps[completedCount] ?? null;
  return { record: Object.freeze({ ...plan, events: Object.freeze(events) }), status: Object.freeze({
    revision: events.length, phase, completedCount, totalSteps: plan.steps.length,
    nextStep: phase === 'ready' ? current : null,
    unresolvedStep: ['in_flight', 'reconciliation_required'].includes(phase) ? current : null,
  }) };
}
function inspectReleaseAttempt(record) {
  return replay(record).status;
}

// 2026-11-30 23:40 EST — The caller must persist started before an external operation and use an authoritative lock/CAS.
// 2026-11-30 23:40 EST — Receipt references are not verified by this module; reconciliation requires independently verified evidence.
function appendReleaseEvent(record, event) {
  const current = replay(record);
  requireCondition(current.record.events.length < MAX_EVENTS, 'release_event_limit');
  return replay({ ...current.record, events: [...current.record.events, event] }).record;
}

module.exports = { createReleaseAttempt, inspectReleaseAttempt, appendReleaseEvent };
