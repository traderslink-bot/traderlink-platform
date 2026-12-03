'use strict';
const a = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const c = require('node:crypto');
const control = __dirname === '/app/.traderlink-code-only-legacy' ? require('/app/combined-213-control-20261130.cjs') :
  require('./combined-213-control-20261130.cjs');
const { imageAuthority, projectedId, digest } = require('./combined-213-operation-authority.cjs');
const { readLocal } = require('./combined-213-same-schema-20261130.cjs');

const commands = new Set(['suspend', 'suspension', 'keeper', 'arm', 'admission', 'renew', 'renewal']);
const writes = new Set(['suspend', 'arm', 'renew']);
const hex = /^[a-f0-9]{64}$/u;
const file = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,160}$/u;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;

// 2026-12-03 04:18 UTC — Fixed image entry points derive paths from the trusted instance profile, never from workflow input.
function createImageDispatch({ profile, observeIdentity, observeHealth, operations, publicKey, readPolicy, clock = Date.now }) {
  profile = structuredClone(profile);
  const root = profile.root;
  control.checkRoot(root);
  const reference = input => {
    a.deepEqual(Object.keys(input).sort(), ['name', 'sha256']);
    a.match(input.name, file);
    a.match(input.sha256, hex);
    const retained = readLocal(root, input.name);
    a.equal(retained.sha256, input.sha256);
    return { path: retained.path, sha256: input.sha256 };
  };
  const named = (data, name) => data[name] ? reference(data[name]) : undefined;
  function observedFor(args) {
    const observed = observeIdentity();
    a.deepEqual(observed.target, profile.target);
    a.equal(observed.volumeId, profile.volumeId, 'exact_image_observation_mismatch:volume');
    a.equal(observed.role, profile.roleSha256);
    a.deepEqual(args, observed, 'exact_image_observation_mismatch');
    return observed;
  }
  function mountedFacts(observed) {
    const marker = readLocal(root, 'TARGET_WRITES_ADMITTED.json');
    a.equal(marker.sha256, profile.writeMarkerSha256);
    a.equal(marker.value.runId, profile.runId);
    a.equal(marker.value.targetSchemaSha256, profile.schemaSha256);
    const stat = fs.lstatSync(profile.databasePath, { bigint: true });
    a(stat.isFile() && stat.nlink === 1n);
    const databaseIdentity = { device: String(stat.dev), inode: String(stat.ino), uid: String(stat.uid) };
    a.deepEqual(databaseIdentity, profile.databaseIdentity);
    const volumeProtocolClear = !fs.lstatSync(path.join(root, 'protocol-lock'), { throwIfNoEntry: false }) &&
      !fs.lstatSync(path.join(root, 'inventory-renewals', 'renewal-lock'), { throwIfNoEntry: false });
    return { instance: observed.instance, deployment: observed.deployment, volumeId: observed.volumeId,
      databaseIdentity, writeMarkerSha256: marker.sha256, volumeProtocolClear };
  }
  return async function dispatch(message) {
    a(commands.has(message.method), 'image_method_not_allowed');
    a.deepEqual(Object.keys(message).sort(), writes.has(message.method) ? ['envelope', 'expected', 'method', 'payload'] :
      ['expected', 'method', 'operationId']);
    const observed = observedFor(message.expected);
    const base = { ...profile, roleSha256: observed.role, imageDigest: observed.image, source: observed.source,
      deployment: observed.deployment, instance: observed.instance };
    if (message.method === 'keeper') {
      const facts = mountedFacts(observed);
      const health = await observeHealth();
      a.equal(health.deployment, observed.deployment);
      a.equal(health.status, 'maintenance_hold');
      a.equal(health.pid, 1);
      a.equal(health.databaseOpened, false);
      a.equal(health.applicationStarted, false);
      a.deepEqual(mountedFacts(observed), facts);
      return { ...facts, status: health.status, databaseOpened: false, applicationStarted: false };
    }
    if (message.method === 'renewal') {
      a.match(message.operationId, uuid);
      const result = operations.readRenewalSettlement({ ...base, generationId: message.operationId });
      if (result.outcome !== 'completed') return result;
      const qualification = result.qualification;
      return { ...result, qualification: { value: qualification.value,
        rawBase64: qualification.raw.toString('base64') } };
    }
    if (message.method === 'suspension') {
      a.match(message.operationId, hex);
      const archived = readLocal(root, 'same-schema-suspended-' + projectedId(message.operationId) + '.json');
      a.equal(archived.value.deployment, observed.deployment);
      const evidence = readLocal(root, 'same-schema-suspension-' + projectedId(message.operationId) + '.json');
      a.equal(evidence.value.operationId, message.operationId);
      a.equal(evidence.value.deployment, observed.deployment);
      a.equal(evidence.value.archivedSha256, archived.sha256);
      return { archivedPath: archived.path, prior: { sha256: archived.sha256 }, operationId: projectedId(message.operationId) };
    }
    if (message.method === 'admission') {
      a.match(message.operationId, hex);
      const facts = mountedFacts(observed);
      const prefix = 'same-schema-' + message.operationId;
      const names = [prefix + '-intent.json', prefix + '-qualification.json', prefix + '-admission.json', 'activate-runtime.json'];
      const retained = Object.fromEntries(names.flatMap(name => {
        try { return [[name, readLocal(root, name).sha256]]; }
        catch (error) { if (error.code === 'ENOENT') return []; throw error; }
      }));
      if (!facts.volumeProtocolClear || names.some(name => !retained[name]))
        return { outcome: 'unknown', operationId: message.operationId, retained, volumeProtocolClear: facts.volumeProtocolClear };
      const record = readLocal(root, prefix + '-intent.json');
      a.equal(record.value.operationId, message.operationId);
      const activation = readLocal(root, 'activate-runtime.json');
      const qualification = readLocal(root, 'same-schema-' + message.operationId + '-qualification.json');
      const admission = readLocal(root, 'same-schema-' + message.operationId + '-admission.json');
      a.equal(activation.value.policyQualificationReceipt.sha256, qualification.sha256);
      a.equal(activation.value.admissionReceiptSha256, admission.sha256);
      a.equal(activation.value.deployment, observed.deployment);
      a.equal(activation.value.source, observed.source);
      a.equal(activation.value.imageDigest, observed.image);
      return { outcome: 'published', operationId: message.operationId, activationSha256: activation.sha256,
        qualificationSha256: qualification.sha256, writeMarkerSha256: facts.writeMarkerSha256 };
    }

    a(Buffer.isBuffer(message.payload) && message.payload.length <= 131072);
    const { request, assertAuthority } = imageAuthority({ envelope: message.envelope, observed, publicKey,
      payload: message.payload, readPolicy, clock });
    a.equal(request.method, message.method);
    const data = JSON.parse(message.payload);
    const accepted = {
      suspend: ['expectedActivationSha256'],
      arm: ['archivedActivation', 'ordinaryAccountReview', 'originalAdmission', 'predecessor', 'sourceReview'],
      renew: ['candidateBackup', 'expectedOldActivationSha256', 'expectedOldBackupSha256', 'expectedOldHeadSha256', 'generationId', 'registry', 'releaseReview'],
    };
    a.deepEqual(Object.keys(data).sort(), accepted[message.method]);
    const input = { ...base, ...data, operationId: request.operationId, assertAuthority,
      notBeforeUtc: new Date(request.issuedAt).toISOString(), operationExpiresAtUtc: new Date(request.expiresAt).toISOString() };
    if (message.method === 'suspend') {
      a.match(input.expectedActivationSha256, hex);
      const projected = projectedId(request.operationId);
      return control.locked(root, profile.runId, controlLease => {
        const suspended = operations.suspendPredecessor({ ...input, operationId: projected, controlLease });
        control.write(root, 'same-schema-suspension-' + projected + '.json', { operationId: request.operationId,
          deployment: observed.deployment, archivedSha256: suspended.prior.sha256 });
        return suspended;
      });
    }
    if (message.method === 'arm') {
      for (const name of ['archivedActivation', 'ordinaryAccountReview', 'originalAdmission', 'sourceReview']) input[name] = named(data, name);
      input.candidate = { source: observed.source, deployment: observed.deployment, instance: observed.instance,
        imageDigest: observed.image, schemaSha256: profile.schemaSha256 };
      return operations.armSameSchemaKeeper(input);
    }
    for (const name of ['candidateBackup', 'registry', 'releaseReview']) input[name] = named(data, name);
    a.match(input.generationId, uuid);
    return operations.runRenewal(input);
  };
}

module.exports = { createImageDispatch };
