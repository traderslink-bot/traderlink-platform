'use strict';
const { createHash } = require('node:crypto');
const { appendReleaseEvent } = require('./release-attempt-state.cjs');
const { validatePlatformReleaseManifest, inspectPlatformReleaseAttempt } = require('./release-procedure.cjs');

const SHA64 = /^[a-f0-9]{64}$/u;
const ID = /^[a-z][a-z0-9_-]{0,63}$/u;
function requireCondition(ok, code) { if (!ok) throw new Error(code); }

// 2026-12-02 21:04 EST — The private coordinator owns the existing release lease,
// trusted receipts and durable storage. This module neither acquires a second lock
// nor contains production commands, signing keys, or an authorization policy.
async function loadContext(input) {
  const manifest = validatePlatformReleaseManifest(input.manifest);
  const { session, attemptId } = input;
  requireCondition(typeof attemptId === 'string' && ID.test(attemptId), 'release_attempt_id_invalid');
  requireCondition(session && ['assertLease', 'loadAttempt', 'saveAttempt', 'authorizeStep', 'executeStep',
    'observeOutcome', 'verifyEvidence'].every(name => typeof session[name] === 'function'), 'release_session_invalid');
  await session.assertLease({ manifest, attemptId });
  const record = await session.loadAttempt({ manifest, attemptId });
  requireCondition(record?.attemptId === attemptId, 'release_attempt_not_found');
  return { manifest, session, attemptId, record, status: inspectPlatformReleaseAttempt(manifest, record),
    clock: input.clock ?? (() => new Date()) };
}

function operationContext(ctx, step, startRevision) {
  const operationId = createHash('sha256').update(JSON.stringify([ctx.manifest.manifestSha256,
    ctx.attemptId, step.id, startRevision])).digest('hex');
  return Object.freeze({ manifest: ctx.manifest, attemptId: ctx.attemptId, step,
    startRevision, operationId });
}

async function persist(ctx, record, operation, type, receiptSha256) {
  const expectedRevision = record.events.length;
  const next = appendReleaseEvent(record, { attemptId: ctx.attemptId, planSha256: record.planSha256,
    sequenceSha256: record.sequenceSha256, expectedRevision, stepId: operation.step.id,
    atUtc: ctx.clock().toISOString(), type, ...(receiptSha256 ? { receiptSha256 } : {}) });
  await ctx.session.assertLease(operation);
  const saved = await ctx.session.saveAttempt({ ...operation, expectedRevision, record: next });
  requireCondition(saved === true, 'release_state_persistence_unconfirmed');
  const observed = await ctx.session.loadAttempt(operation);
  inspectPlatformReleaseAttempt(ctx.manifest, observed);
  requireCondition(JSON.stringify(observed) === JSON.stringify(next), 'release_state_readback_mismatch');
  await ctx.session.assertLease(operation);
  return observed;
}

function verifiedReceipt(result, allowed) {
  requireCondition(result && allowed.includes(result.outcome) && typeof result.receiptSha256 === 'string' &&
    SHA64.test(result.receiptSha256), 'release_evidence_not_verified');
  return result;
}

// 2026-12-02 21:04 EST — Advance one checkpoint only under the existing lease.
// A persisted start survives timeouts and process loss. Never infer that a
// failed call made no external changes, and never automatically replay it.
async function advanceReleaseStep(input) {
  const ctx = await loadContext(input);
  if (ctx.status.phase !== 'ready') return ctx.status;
  const operation = operationContext(ctx, ctx.status.nextStep, ctx.status.revision);
  requireCondition(await ctx.session.authorizeStep(operation) === true, 'release_step_not_authorized');
  const started = await persist(ctx, ctx.record, operation, 'started');
  requireCondition(await ctx.session.authorizeStep(operation) === true, 'release_step_not_authorized');
  await ctx.session.assertLease(operation);
  const raw = await ctx.session.executeStep(operation);
  await ctx.session.assertLease(operation);
  const receipt = verifiedReceipt(await ctx.session.verifyEvidence(operation, raw), ['completed']);
  const completed = await persist(ctx, started, operation, 'completed', receipt.receiptSha256);
  return inspectPlatformReleaseAttempt(ctx.manifest, completed);
}

// 2026-12-02 21:04 EST — Reconciliation is a separate read-only observation path.
// The private verifier must establish the actual operation outcome; an unknown
// outcome leaves the durable record untouched. No recovery mutation is here.
async function reconcileReleaseStep(input) {
  const ctx = await loadContext(input);
  if (!ctx.status.unresolvedStep) return ctx.status;
  const start = ctx.record.events.findLast(event => event.type === 'started');
  requireCondition(start && start.stepId === ctx.status.unresolvedStep.id, 'release_start_missing');
  const operation = operationContext(ctx, ctx.status.unresolvedStep, start.expectedRevision);
  await ctx.session.assertLease(operation);
  const raw = await ctx.session.observeOutcome(operation);
  await ctx.session.assertLease(operation);
  const result = await ctx.session.verifyEvidence(operation, raw);
  if (result?.outcome === 'unknown') return ctx.status;
  const outcomes = ['completed', 'not_applied'];
  if (ctx.manifest.version === 3 && operation.step.id === 'deploy_and_activate_qualified_artifact') {
    outcomes.push('failed_before_admission');
  }
  const receipt = verifiedReceipt(result, outcomes);
  const type = 'reconciled_' + receipt.outcome;
  const reconciled = await persist(ctx, ctx.record, operation, type, receipt.receiptSha256);
  return inspectPlatformReleaseAttempt(ctx.manifest, reconciled);
}

module.exports = { advanceReleaseStep, reconcileReleaseStep };
