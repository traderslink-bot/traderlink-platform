'use strict';
const a = require('node:assert/strict');
const c = require('node:crypto');
const { test } = require('node:test');
const { signRequest, imageAuthority, projectedId, digest } = require('./combined-213-operation-authority.cjs');

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
function fixture() {
  const target = { projectId: id(1), environmentId: id(2), serviceId: id(3) };
  const expected = { target, deployment: id(4), instance: id(5), volumeId: id(6), source: 'a'.repeat(40),
    image: 'sha256:' + 'b'.repeat(64), role: 'c'.repeat(64) };
  const payload = Buffer.from('{"expectedActivationSha256":"' + 'd'.repeat(64) + '"}');
  const signer = c.generateKeyPairSync('ed25519');
  const manifestSha256 = 'e'.repeat(64);
  const start = 8;
  const attemptId = 'signed_attempt';
  const step = 'suspend_predecessor_activation';
  const operationId = digest(JSON.stringify([manifestSha256, attemptId, step, start]));
  const envelope = signRequest({ ...expected, step, method: 'suspend', manifestSha256, attemptId,
    operationId, startRevision: start, payloadSha256: digest(payload), policyEpoch: 1, issuedAt: 1000, expiresAt: 2000 }, signer.privateKey);
  const state = { clock: 1100, policy: { enabled: true, epoch: 1, manifestSha256, attemptId, effects: ['suspend'], validUntil: 2200 } };
  return { envelope, state, options: { envelope, observed: expected, payload, publicKey: signer.publicKey,
    clock: () => state.clock, readPolicy: () => state.policy } };
}

test('image operation checks signed exact claims, deterministic archive projection and current revocation', () => {
  const f = fixture();
  const authority = imageAuthority(f.options);
  a.equal(authority.assertAuthority(), true);
  const projection = projectedId(authority.request.operationId);
  a.equal(projection, projectedId(f.envelope.request.operationId));
  a.match(projection, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u);
  f.state.policy.epoch++;
  a.throws(authority.assertAuthority, /expired_or_revoked/);
});
test('image operation rejects forged, expired and repurposed grants', () => {
  const f = fixture();
  const forgeries = [
    { ...f.options, payload: Buffer.from('{}') },
    { ...f.options, observed: { ...f.options.observed, instance: id(99) } },
    { ...f.options, observed: { ...f.options.observed, volumeId: id(99) } },
    { ...f.options, envelope: { ...f.envelope, request: { ...f.envelope.request, method: 'renew' } } },
    { ...f.options, publicKey: c.generateKeyPairSync('ed25519').publicKey },
  ];
  for (const forgery of forgeries) a.throws(() => imageAuthority(forgery));
  f.state.clock = 2000;
  a.throws(() => imageAuthority(f.options), /expired_or_revoked/);
});
