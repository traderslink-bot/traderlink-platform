'use strict';
const a = require('node:assert/strict');
const c = require('node:crypto');

const sha = /^[a-f0-9]{64}$/u;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const methods = Object.freeze({
  suspend: 'suspend_predecessor_activation', arm: 'qualify_and_arm_keeper', renew: 'renew_and_rebind_recovery_inventory',
  routine: 'deploy_and_activate_qualified_artifact',
});
const digest = data => c.createHash('sha256').update(data).digest('hex');

// 2026-12-03 04:18 UTC — A V2 operation keeps its full hash. The legacy archive takes a stable UUID projection.
function projectedId(operationId) {
  a.match(operationId, sha);
  const result = Buffer.from(operationId.slice(0, 32), 'hex');
  result[6] = (result[6] & 15) | 64;
  result[8] = (result[8] & 63) | 128;
  const string = result.toString('hex');
  return string.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/u, '$1-$2-$3-$4-$5');
}

function claims(request) {
  a.deepEqual(Object.keys(request).sort(), ['attemptId', 'deployment', 'expiresAt', 'image', 'instance', 'issuedAt',
    'manifestSha256', 'method', 'operationId', 'payloadSha256', 'policyEpoch', 'role', 'source', 'startRevision', 'step', 'target', 'volumeId']);
  a.equal(request.step, methods[request.method], 'unsupported_image_operation');
  a(typeof methods[request.method] === 'string');
  a.match(request.attemptId, /^[0-9a-z_-]{1,64}$/u);
  a(Number.isSafeInteger(request.startRevision) && request.startRevision >= 0);
  for (const key of ['operationId', 'manifestSha256', 'payloadSha256', 'role']) a.match(request[key], sha);
  a.match(request.source, /^[a-f0-9]{40}$/u);
  a.match(request.image, /^sha256:[a-f0-9]{64}$/u);
  for (const key of ['deployment', 'instance', 'volumeId']) a.match(request[key], uuid);
  a.deepEqual(Object.keys(request.target).sort(), ['environmentId', 'projectId', 'serviceId']);
  const target = ['projectId', 'environmentId', 'serviceId'].map(key => {
    a.match(request.target[key], uuid);
    return request.target[key];
  });
  a.equal(request.operationId, digest(JSON.stringify([request.manifestSha256, request.attemptId, request.step, request.startRevision])),
    'image_operation_id_binding_invalid');
  a(Number.isSafeInteger(request.policyEpoch) && request.policyEpoch >= 0);
  a(Number.isSafeInteger(request.issuedAt) && Number.isSafeInteger(request.expiresAt) &&
    request.expiresAt > request.issuedAt && request.expiresAt - request.issuedAt <= 120000, 'invalid_image_grant_lifetime');
  return Buffer.from(JSON.stringify(['traderlink:schema213-image-operation:v1', request.method, request.step,
    request.manifestSha256, request.attemptId, request.startRevision, request.operationId, ...target,
    request.deployment, request.instance, request.source, request.image, request.role, request.volumeId,
    request.payloadSha256, request.policyEpoch, request.issuedAt, request.expiresAt]));
}
function signRequest(request, key) {
  a(key.type === 'private' && key.asymmetricKeyType === 'ed25519');
  return { request, signature: c.sign(null, claims(request), key).toString('base64url') };
}

// 2026-12-03 04:18 UTC — A caller cannot send an authority Boolean. Each native effect calls the returned local verifier.
function imageAuthority({ envelope, publicKey, observed, payload, readPolicy, clock = Date.now }) {
  a.deepEqual(Object.keys(envelope).sort(), ['request', 'signature']);
  const { request, signature } = structuredClone(envelope);
  a.match(signature, /^[a-zA-Z0-9_-]{86}$/u);
  a(publicKey.type === 'public' && publicKey.asymmetricKeyType === 'ed25519');
  a(c.verify(null, claims(request), publicKey, Buffer.from(signature, 'base64url')), 'untrusted_image_operation_signature');
  a.equal(request.payloadSha256, digest(payload), 'image_payload_digest_mismatch');
  a.deepEqual(request.target, observed.target);
  for (const key of ['deployment', 'instance', 'source', 'image', 'role', 'volumeId']) a.equal(request[key], observed[key],
    'image_observation_mismatch:' + key);
  const assertAuthority = () => {
    const policy = readPolicy();
    a(policy && policy.enabled === true && policy.epoch === request.policyEpoch &&
      policy.manifestSha256 === request.manifestSha256 && policy.attemptId === request.attemptId &&
      policy.effects.includes(request.method) && clock() >= request.issuedAt &&
      clock() < Math.min(request.expiresAt, policy.validUntil), 'image_operation_authority_expired_or_revoked');
    return true;
  };
  assertAuthority();
  return Object.freeze({ request: Object.freeze(request), assertAuthority });
}

module.exports = { signRequest, imageAuthority, projectedId, digest };
