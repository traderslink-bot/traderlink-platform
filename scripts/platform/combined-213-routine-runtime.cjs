'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const control = require('./combined-213-control-20261130.cjs');
const { createImageOperations, readLocal, sha } = require('./combined-213-same-schema-20261130.cjs');
const { imageAuthority } = require('./combined-213-operation-authority.cjs');
const { verifyRoutineEligibility } = require('./routine-release-eligibility.cjs');
const { validatePlatformReleaseManifest } = require('./release-procedure.cjs');
const { acquireWriterCustody, verifyWriterCustody } = require('./combined-213-writer-custody.cjs');

const runtimeRecord = 'routine-runtime.json';
const pendingRecord = 'routine-renewal-pending.json';
const installed = new WeakMap();
const hex = /^[a-f0-9]{64}$/u;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;

function assertIsolated(input) {
  const { root, databasePath } = input;
  control.checkRoot(root);
  if (installed.has(input)) {
    assert.deepEqual(installedIdentity(installed.get(input), input.observed.image, process.env), input.observed);
    return;
  }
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
  if (!installed.has(input)) {
    assert.equal(path.dirname(applicationPath), root);
    assert.match(path.basename(applicationPath), /^[a-z0-9-]+\.cjs$/u);
  }
  assert(!process.env.TRADERLINK_ROUTINE_WRITER_FD, 'routine_process_already_admitted');
  const grant = readLocal(root, 'routine-start-' + observed.deployment + '.json').value;
  const { manifest, review, evidence, mount, direction } = grant.payload;
  const approval = authority({ ...input, envelope: grant.envelope }, Buffer.from(JSON.stringify(grant.payload)), 'routine');
  if (installed.has(input)) assert.equal(validatePlatformReleaseManifest(manifest).version, 3);
  assert.equal(approval.request.manifestSha256, manifest.manifestSha256);
  assert.equal(observed.source, manifest.sourceCommit);
  assert.equal(observed.image, review.candidate.image);
  assert.deepEqual(observed.target, manifest.target);
  assert.equal(observed.volumeId, review.volumeId);
  if (manifest.bootstrap) assert.equal(direction, 'bootstrap');
  else assert(['forward', 'rollback'].includes(direction));
  const owner = acquireWriterCustody(databasePath);
  try {
    control.locked(root, runId, lease => {
      noPendingRenewal(root);
      const previous = readPrevious(root);
      if (manifest.bootstrap) assert(!previous, 'routine_bootstrap_has_prior_admission');
      if (previous) {
        assert.equal(previous.runId, runId);
        assert.equal(previous.imageDigest, manifest.recoveryOf ? review.candidate.image : review.rollback.image,
          'routine_predecessor_not_current');
        assert.equal(previous.source, manifest.recoveryOf ? manifest.sourceCommit : manifest.predecessorCommit);
      }
      if (manifest.recoveryOf) {
        assert.equal(direction, 'rollback');
        assert(previous, 'routine_rollback_requires_prior_admission');
        assert.equal(evidence.priorAdmissionReceiptSha256, previous.admissionReceiptSha256, 'routine_prior_admission_changed');
      } else if (direction === 'rollback') {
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
      if (installed.has(input)) {
        const { checkFile } = require('./server.js');
        assert.equal(review.candidate.applicationEntrySha256, installed.get(input).value.applicationEntrySha256);
        checkFile(applicationPath, review.candidate.applicationEntrySha256);
      } else {
        const { readActivationRaw } = require('./combined-213-keeper-20261130.cjs');
        assert.equal(sha(readActivationRaw(root, applicationPath)), review.candidate.applicationEntrySha256,
          'routine_application_entry_changed');
      }
      approval.assertAuthority();
      verifyWriterCustody(databasePath, owner);
      control.write(root, runtimeRecord, { kind: 'ISOLATED_ROUTINE_RUNTIME_V1', runId, databasePath,
        owner, observed, source: observed.source, imageDigest: observed.image, deployment: observed.deployment,
        databaseIdentity: mounted.databaseIdentity, lineage: mounted.recovery.lineage,
        schemaSha256: mounted.schemaSha256, writeMarkerSha256: mounted.writeMarkerSha256,
        appliedLedgerSha256: mounted.appliedLedgerSha256,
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
    assertAuthority: approval.assertAuthority }, { runtimeRecord, pendingRecord, verifyRuntime,
    reviewAudience: installed.has(input) ? 'sandbox' : 'live' });
}

// 2026-12-03 06:22 UTC — The private transport attests the provider's digest. The image checks its own immutable role and instance.
function installedIdentity(record, image, env) {
  const role = record.value;
  assert.equal(role.role, 'isolatedRoutine213');
  assert.equal(role.databasePath, '/data/traderlink-platform.sqlite');
  assert.equal(env.TRADERLINK_PLATFORM_DB_PATH, role.databasePath);
  assert.equal(env.RAILWAY_VOLUME_MOUNT_PATH, '/data');
  assert.equal(env.TRADERLINK_PLATFORM_BACKGROUND_WORKERS_MODE, 'disabled_isolated_routine');
  assert.equal(env.TRADERLINK_PLATFORM_PUBLIC_ORIGIN, role.origin);
  assert.equal(env.NODE_ENV, 'production');
  const target = {};
  for (const [key, name] of Object.entries({ projectId: 'RAILWAY_PROJECT_ID', environmentId: 'RAILWAY_ENVIRONMENT_ID', serviceId: 'RAILWAY_SERVICE_ID' })) {
    assert.match(role[key], uuid);
    assert.equal(env[name], role[key], 'routine_immutable_target_mismatch');
    target[key] = role[key];
  }
  const deployment = env.RAILWAY_DEPLOYMENT_ID, instance = env.RAILWAY_REPLICA_ID || env.RAILWAY_INSTANCE_ID;
  for (const value of [deployment, instance, role.volumeId, role.runId]) assert.match(value, uuid);
  assert.match(record.sha256, hex);
  assert.match(image, /^sha256:[a-f0-9]{64}$/u);
  assert.match(role.applicationSource, /^[a-f0-9]{40}$/u);
  assert.equal(env.RAILWAY_GIT_COMMIT_SHA, role.applicationSource);
  if (env.RAILWAY_VOLUME_ID) assert.equal(env.RAILWAY_VOLUME_ID, role.volumeId);
  return { target, deployment, instance, image, source: role.applicationSource, role: record.sha256, volumeId: role.volumeId };
}

function loadInstalledRole() {
  assert.equal(process.cwd(), '/app');
  assert.equal(process.getuid(), 0);
  const role = readLocal('/app', 'combined210-image-role.json');
  assert.equal(role.value.role, 'isolatedRoutine213');
  assert.equal(fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').filter(line => line.split(' ')[4] === '/data').length, 1);
  control.checkRoot('/data');
  const { checkFile } = require('./server.js');
  for (const [file, hash] of Object.entries(role.value.installedSourcePins)) checkFile(file, hash);
  return role;
}

function installedInput(role, image) {
  const input = { root: '/data', runId: role.value.runId, databasePath: role.value.databasePath,
    applicationPath: '/app/application-server.js', verifier: require('./combined213-readonly-verifier.cjs'),
    operationPublicKey: role.value.operationPublicKey, observed: installedIdentity(role, image, process.env) };
  installed.set(input, role);
  return input;
}

async function startInstalledRoutine() {
  const role = loadInstalledRole();
  const identity = installedIdentity(role, 'sha256:' + '0'.repeat(64), process.env);
  const name = 'routine-start-' + identity.deployment + '.json';
  const deadline = Date.now() + 80000;
  // 2026-12-03 06:22 UTC — No HTTP listener or database handle exists while the signed grant is pending.
  while (Date.now() < deadline) {
    if (fs.lstatSync(path.join('/data', name), { throwIfNoEntry: false })) {
      const grant = readLocal('/data', name).value;
      return startRoutine(installedInput(role, grant.envelope.request.image));
    }
    await delay(500);
  }
  throw Error('routine_start_grant_unavailable');
}

function readRoutineRecoverySettlement(input, generationId) {
  assertIsolated(input);
  const active = readLocal(input.root, runtimeRecord).value;
  const verifyRuntime = runtime => verifyCurrentRuntime(input, runtime);
  const operations = createImageOperations({ verifier: input.verifier, assertImageTarget: () => verifyRuntime(active) });
  const before = operations.readRenewalSettlement({ ...input, source: input.observed.source, deployment: input.observed.deployment,
    imageDigest: input.observed.image, generationId, backupName: path.basename(process.env.PARTNER_ALERT_STRIPE_ERASURE_BACKUP_PATH),
    writeMarkerSha256: active.writeMarkerSha256, expectedLedgerSha256: active.appliedLedgerSha256,
    staticAuthorizationExpiresAt: active.validUntilUtc }, { runtimeRecord, pendingRecord, verifyRuntime });
  if (before.outcome !== 'completed') return { outcome: 'unknown' };
  const evidence = input.verifier.verifyRoutineMountedEvidence({ ...input, schemaSha256: active.schemaSha256,
    profileRef: active.erasureProfileRef, profileGeneration: active.profileGeneration,
    profileCatalogSha256: active.profileCatalogSha256, qualificationReceipt: active.policyQualificationReceipt });
  if (readLocal(input.root, 'renewal-current.json').sha256 !== before.head.sha256 ||
    fs.lstatSync(path.join(input.root, pendingRecord), { throwIfNoEntry: false })) return { outcome: 'unknown' };
  verifyRuntime(readLocal(input.root, runtimeRecord).value);
  return { outcome: 'completed', generationId, receiptSha256: before.complete.sha256, recovery: evidence.recovery };
}

async function runInstalledRoutineRequest() {
  const role = loadInstalledRole();
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    assert(size <= 32768, 'routine_request_too_large');
    chunks.push(chunk);
  }
  const request = JSON.parse(Buffer.concat(chunks));
  const input = installedInput(role, request.expected.image);
  assert.deepEqual(request.expected, input.observed, 'routine_provider_instance_mismatch');
  if (request.method === 'deliver_startup') {
    const { grant } = request;
    const approval = authority({ ...input, envelope: grant.envelope }, Buffer.from(JSON.stringify(grant.payload)), 'routine');
    const manifest = validatePlatformReleaseManifest(grant.payload.manifest);
    assert.equal(manifest.version, 3);
    assert.equal(approval.request.manifestSha256, manifest.manifestSha256);
    const name = 'routine-start-' + input.observed.deployment + '.json';
    approval.assertAuthority();
    control.write(input.root, name, grant);
    return { deployment: input.observed.deployment, instance: input.observed.instance, grantSha256: readLocal(input.root, name).sha256 };
  }
  if (request.method === 'renew') return renewRoutineRecovery(input, request.envelope, request.data);
  if (request.method === 'renewal') return readRoutineRecoverySettlement(input, request.generationId);
  if (request.method === 'status') {
    const active = readPrevious(input.root);
    if (!active || active.deployment !== input.observed.deployment) return { status: 'awaiting_admission' };
    const admission = verifyCurrentRuntime(input, active);
    const response = await fetch('http://127.0.0.1:' + Number(process.env.PORT || 3000) + '/api/platform/health',
      { signal: AbortSignal.timeout(2000) });
    const health = await response.json();
    assert(response.ok && health.status === 'ready', 'routine_application_not_ready');
    verifyCurrentRuntime(input, active);
    return { status: 'ready', admission, health, databaseIdentity: active.databaseIdentity };
  }
  throw Error('routine_method_not_allowed');
}

module.exports = { startRoutine, renewRoutineRecovery, readRoutineRecoverySettlement, installedIdentity,
  startInstalledRoutine, runInstalledRoutineRequest };
