'use strict';
const a = require('node:assert/strict');
const c = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { test } = require('node:test');
const control = require('./combined-213-control-20261130.cjs');
const { createImageOperations, readLocal, sha, bytes } = require('./combined-213-same-schema-20261130.cjs');
const { activateVerifiedTarget } = require('./combined-213-keeper-20261130.cjs');

const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const h = n => n.repeat(64);
const image = n => 'sha256:' + h(n);
const iso = offset => new Date(Date.now() + offset).toISOString();
const sign = (key, fields) => ({ fields, signature: c.sign(null, Buffer.from(JSON.stringify(fields)), key).toString('base64url') });
const schema = h('1');
const ledger = h('2');
const catalog = h('3');
const current = 'a'.repeat(40);
const candidate = { source: 'b'.repeat(40), schemaSha256: schema, imageDigest: image('b'), deployment: id(1), instance: id(2) };

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'schema213-image-wiring-'));
  t.after(() => fs.rmSync(root, { force: true, recursive: true }));
  const runId = id(3);
  const databasePath = path.join(root, 'fixture.sqlite');
  fs.writeFileSync(databasePath, 'fixture metadata only');
  const db = fs.statSync(databasePath, { bigint: true });
  const put = (name, value) => {
    control.write(root, name, value);
    const { path: file, sha256 } = readLocal(root, name);
    return { path: file, sha256 };
  };
  const staticAuthorizationExpiresAt = iso(3600000);
  const originalAdmission = put('original-admission.json', { kind: 'ROOT_ACTUAL213_IMMUTABLE_IMAGE_RUNTIME_AUTHORIZATION',
    source: current, imageDigest: image('a'),
    schemaSha256: schema, validUntilUtc: staticAuthorizationExpiresAt, evidence: { historical: true } });
  const predecessor = { source: current, imageDigest: image('a'), admissionReceiptSha256: originalAdmission.sha256 };
  const writeMarkerSha256 = put('TARGET_WRITES_ADMITTED.json', { runId, targetSchemaSha256: schema,
    admissionReceiptSha256: h('0'), purpose: 'native_setup' }).sha256;
  const profileRef = 'fixture-profile';
  const profileGeneration = 1;
  const archivedActivation = put('archived.json', { ...predecessor, validUntilUtc: staticAuthorizationExpiresAt,
    erasureProfileRef: profileRef, profileGeneration });
  const ordinaryAccountReview = put('account-review.json', { kind: 'ROOT_REVIEWED_SAME_SCHEMA_ORDINARY_ACCOUNT_AND_CATALOG_V1',
    decision: 'accepted', candidate, profileCatalogSha256: catalog, validUntilUtc: iso(30000) });
  const sourceReview = put('source-review.json', { kind: 'ROOT_REVIEWED_SAME_SCHEMA_IMAGE_ADMISSION_V1', decision: 'accepted',
    candidate, originalAuthorizationSha256: originalAdmission.sha256, writeMarkerSha256, appliedLedgerSha256: ledger,
    profileRef, profileGeneration, profileCatalogSha256: catalog, staticAuthorizationExpiresAt, validUntilUtc: iso(30000),
    ordinaryAccountAndCatalogEvidenceSha256: ordinaryAccountReview.sha256 });
  put('state.json', { version: 1, runId, sequence: 4, nativeTargetContract: control.nativeTargetContract, targetCount: 213,
    phase: 'TARGET_WRITES_ADMITTED', nativeSetupPending: false, targetSource: current, targetSchemaSha256: schema,
    originalLiveIdentity: { device: String(db.dev), inode: String(db.ino), uid: String(db.uid) },
    qualifiedRecoveryImages: [], activeRuntimeAdmission: predecessor });
  const state = { faults: {}, authorized: true };
  const verifier = {
    verifyStructure() { return { count: 213, schemaSha256: schema, appliedLedgerSha256: state.faults.ledger || ledger }; },
    qualifyRuntimePolicyAfterSetup(input) {
      control.assertLease(input.controlLease, root, runId);
      if (state.faults.interruptQualification) throw Error('simulated_native_qualification_interruption');
      const receipt = { source: input.source, runId, appliedLedgerSha256: ledger, profileGeneration, validUntilUtc: iso(45000),
        reviewSha256: state.review?.sha256, backupSha256: state.backupName && readLocal(root, state.backupName).sha256 };
      const { sha256 } = put(input.receiptName, receipt);
      return { receipt, sha256 };
    },
    verifyRuntimePolicyArtifacts() { return { qualified: true, source: candidate.source, runId }; },
  };
  const ops = createImageOperations({ verifier, assertImageTarget(input) {
    a.equal(input.root, root);
    a.equal(input.runId, runId);
  } });
  const input = { root, runId, databasePath, candidate, ...candidate, predecessor, originalAdmission, archivedActivation,
    sourceReview, ordinaryAccountReview, operationId: h('4'), notBeforeUtc: iso(-10000), operationExpiresAtUtc: iso(15000),
    staticAuthorizationExpiresAt, writeMarkerSha256, expectedLedgerSha256: ledger, profileRef, profileGeneration,
    profileCatalogSha256: catalog, assertAuthority: () => state.authorized };
  const run = (method, extra = {}) => control.locked(root, runId, controlLease => ops[method]({ ...input, ...extra, controlLease }));
  const prepare = () => run('prepareAndQualifySameSchema');
  const activate = qualified => {
    const activation = { kind: 'ROOT_REVIEWED213_RUNTIME_ACTIVATION', source: candidate.source, deployment: candidate.deployment,
      imageDigest: candidate.imageDigest, schemaSha256: schema, profileCatalogSha256: catalog, erasureProfileRef: profileRef,
      profileGeneration, validUntilUtc: staticAuthorizationExpiresAt, admissionReceiptSha256: qualified.admissionReceiptSha256,
      policyQualificationReceipt: qualified.policyQualificationReceipt, actualRuntimeOrdinaryAccountAndCatalogQualified: true };
    const published = run('publishSameSchemaActivation');
    a.deepEqual(readLocal(root, 'activate-runtime.json').value, activation);
    a.equal(published.activationSha256, readLocal(root, 'activate-runtime.json').sha256);
    activateVerifiedTarget({ root, role: { runId, applicationSource: candidate.source, schemaSha256: schema, databasePath }, activation }, () => verifier);
    return activation;
  };
  function renewal() {
    const approval = prepare();
    const activation = activate(approval);
    const reviewKey = c.generateKeyPairSync('ed25519');
    const backupKey = c.generateKeyPairSync('ed25519');
    const lineage = id(98);
    const point = id(99);
    const signedReview = Array(25).fill(null);
    Object.assign(signedReview, { 0: 'traderlink:paid-stripe-erasure-release:v5', 1: 'live', 2: schema, 3: catalog, 5: ledger,
      8: sha(backupKey.publicKey.export({ format: 'der', type: 'spki' })), 9: lineage,
      15: staticAuthorizationExpiresAt, 23: profileRef, 24: 'no_discord_effects' });
    state.review = put('signed-review.json', sign(reviewKey.privateKey, signedReview));
    state.backupName = 'backup.json';
    const registryValue = { observedAtUtc: iso(-1000), latestAffectedCreatedAtUtc: iso(-2000), recoveryPointRefs: [point] };
    const registry = put('registry.json', registryValue);
    const fields = ['traderlink:paid-stripe-backup-inventory:v2', lineage, registry.sha256,
      registryValue.observedAtUtc, registryValue.latestAffectedCreatedAtUtc,
      { kind: 'until_confirmed_disposition', recoveryPointRefs: [point] }, iso(90000)];
    const backup = put(state.backupName, sign(backupKey.privateKey, fields));
    const nextFields = [...fields.slice(0, 6), iso(120000)];
    const args = { generationId: id(5), backupName: state.backupName, releaseReview: state.review, registry,
      candidateBackup: put('signed-next-backup.json', sign(backupKey.privateKey, nextFields)),
      reviewPublicKey: reviewKey.publicKey, backupPublicKey: backupKey.publicKey,
      expectedOldActivationSha256: sha(bytes(activation)), expectedOldBackupSha256: backup.sha256, expectedOldHeadSha256: null };
    return { args, backup, backupKey, nextFields };
  }
  return { input, ops, root, run, prepare, activate, renewal, state };
}

test('schema-213 forward admission reuses real lock and keeper, preserving the first write marker', t => {
  const f = fixture(t);
  const qualified = f.prepare();
  a.equal(qualified.originalAuthorizationSha256, f.input.originalAdmission.sha256);
  const act = f.activate(qualified);
  a.equal(act.validUntilUtc, f.input.staticAuthorizationExpiresAt);
  a.equal(readLocal(f.root, 'TARGET_WRITES_ADMITTED.json').sha256, f.input.writeMarkerSha256);
  a.equal(control.readState(f.root, f.input.runId).activeRuntimeAdmission.admissionReceiptSha256, act.admissionReceiptSha256);
});
test('forward admission rejects changed ledger and stale authority before state or intent', t => {
  const f = fixture(t);
  f.state.faults.ledger = h('e');
  a.throws(f.prepare);
  f.state.authorized = false;
  a.throws(f.prepare, /image_operation_not_authorized/);
  a.equal(control.readState(f.root, f.input.runId).targetSource, current);
});
test('combined mounted arm uses one native lease and publishes the keeper envelope', t => {
  const f = fixture(t);
  const result = f.ops.armSameSchemaKeeper(f.input);
  const active = readLocal(f.root, 'activate-runtime.json');
  a.equal(result.activationSha256, active.sha256);
  a.equal(active.value.kind, 'ROOT_REVIEWED213_RUNTIME_ACTIVATION');
  a.equal(active.value.validUntilUtc, f.input.staticAuthorizationExpiresAt);
  a.equal(readLocal(f.root, 'TARGET_WRITES_ADMITTED.json').sha256, f.input.writeMarkerSha256);
  a(!fs.existsSync(path.join(f.root, 'protocol-lock')));
  a.throws(() => f.ops.armSameSchemaKeeper(f.input));
});
test('inline renewal publishes signed backup, canonical qualification and settled generation', t => {
  const f = fixture(t);
  const { args } = f.renewal();
  const result = f.run('renewSameSchemaInventory', args);
  const settled = f.ops.readRenewalSettlement({ ...f.input, ...args });
  a.equal(settled.outcome, 'completed');
  a.equal(settled.complete.sha256, result.completeSha256);
  a.equal(settled.activation.value.validUntilUtc, f.input.staticAuthorizationExpiresAt);
  a.equal(readLocal(f.root, 'TARGET_WRITES_ADMITTED.json').sha256, f.input.writeMarkerSha256);
});
test('renewal rejects a newly signed different lineage before writing', t => {
  const f = fixture(t);
  const { args, backup, backupKey, nextFields } = f.renewal();
  nextFields[1] = id(97);
  control.write(f.root, 'wrong-lineage.json', sign(backupKey.privateKey, nextFields));
  const bad = readLocal(f.root, 'wrong-lineage.json');
  a.throws(() => f.run('renewSameSchemaInventory', { ...args, candidateBackup: bad }), /renewal_inventory_lineage_changed/);
  a.equal(readLocal(f.root, args.backupName).sha256, backup.sha256);
});
test('lost qualification leaves partial renewal unknown and refuses original replay', t => {
  const f = fixture(t);
  const { args } = f.renewal();
  f.state.faults.interruptQualification = true;
  a.throws(() => f.run('renewSameSchemaInventory', args), /simulated_native_qualification_interruption/);
  a.equal(f.ops.readRenewalSettlement({ ...f.input, ...args }).outcome, 'unknown');
  a.throws(() => f.run('renewSameSchemaInventory', args));
});
