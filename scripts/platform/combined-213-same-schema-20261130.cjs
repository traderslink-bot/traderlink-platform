'use strict';
const fs = require('node:fs');
const path = require('node:path');
const a = require('node:assert/strict');
const crypto = require('node:crypto');
const control = __dirname === '/app/.traderlink-code-only-legacy' ? require('/app/combined-213-control-20261130.cjs') :
  require('./combined-213-control-20261130.cjs');

const sha = raw => crypto.createHash('sha256').update(raw).digest('hex');
const hex = /^[a-f0-9]{64}$/u;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const active = 'activate-runtime.json';
const marker = 'TARGET_WRITES_ADMITTED.json';
const bytes = x => Buffer.from(JSON.stringify(x) + '\n');
const time = x => { a.equal(new Date(x).toISOString(), x); return Date.parse(x); };
const absent = p => fs.lstatSync(p, { throwIfNoEntry: false }) === undefined;

function readPinned(root, ref) {
  a.equal(path.dirname(ref.path), root);
  a.match(ref.sha256, hex);
  const fd = fs.openSync(ref.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const info = fs.fstatSync(fd);
    a(info.isFile() && info.nlink === 1 && info.uid === process.getuid() && (info.mode & 0o077) === 0 &&
      info.size > 0 && info.size <= 32768, 'unsafe_image_protocol_record');
    const raw = fs.readFileSync(fd);
    a.equal(sha(raw), ref.sha256, 'image_protocol_record_digest_mismatch');
    return { raw, value: JSON.parse(raw) };
  } finally { fs.closeSync(fd); }
}
function readLocal(root, name) {
  a.match(name, /^[a-zA-Z0-9_.-]+$/u);
  const file = path.join(root, name);
  const sd = fs.lstatSync(file);
  a(sd.isFile() && sd.nlink === 1 && sd.size > 0 && sd.size <= 32768);
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const info = fs.fstatSync(fd);
    a(info.isFile() && info.uid === process.getuid() && (info.mode & 0o077) === 0 && info.ino === sd.ino && info.dev === sd.dev);
    const raw = fs.readFileSync(fd);
    a.equal(raw.length, info.size);
    return { raw, value: JSON.parse(raw), sha256: sha(raw), path: file };
  } finally { fs.closeSync(fd); }
}

function baseProof(input, lease) {
  const { root, runId, schemaSha256 } = input;
  control.assertLease(lease, root, runId);
  const first = readLocal(root, marker);
  a.equal(first.sha256, input.writeMarkerSha256);
  a.equal(first.value.runId, runId);
  a.equal(first.value.targetSchemaSha256, schemaSha256);
  const state = control.readState(root, runId);
  a.equal(state.phase, 'TARGET_WRITES_ADMITTED');
  a.equal(state.targetSchemaSha256, schemaSha256);
  a.equal(state.nativeSetupPending, false);
  const inode = fs.lstatSync(input.databasePath, { bigint: true });
  a(inode.isFile() && inode.nlink === 1n);
  for (const [key, value] of Object.entries({ device: String(inode.dev), inode: String(inode.ino), uid: String(inode.uid) }))
    a.equal(state.originalLiveIdentity[key], value, 'active_database_identity_changed:' + key);
  return { first, state };
}

// 2026-12-03 03:58 UTC — Verify existing envelope wire formats before publishing a factual renewal.
function signedFields(raw, key, domain, length) {
  const { fields, signature, ...other } = JSON.parse(raw);
  a.deepEqual(other, {});
  a(Array.isArray(fields) && fields.length === length && fields[0] === domain);
  a.match(signature, /^[a-zA-Z0-9_-]{86}$/u);
  a.equal(key.asymmetricKeyType, 'ed25519');
  a(crypto.verify(null, Buffer.from(JSON.stringify(fields)), key, Buffer.from(signature, 'base64url')),
    'renewal_signature_invalid');
  return fields;
}

// 2026-12-03 03:58 UTC — Trusted host supplies the pinned records and checks its authoritative lease at each effect.
function createImageOperations({ verifier, assertImageTarget, clock = Date.now }) {
  function guard(input, lease) {
    a.equal(input.assertAuthority(), true, 'image_operation_not_authorized');
    a(clock() >= time(input.notBeforeUtc) && clock() < Math.min(time(input.operationExpiresAtUtc),
      time(input.staticAuthorizationExpiresAt)), 'image_operation_window_closed');
    assertImageTarget(input);
    return baseProof(input, lease);
  }

  function suspendPredecessor(input) {
    const { root, controlLease, operationId } = input;
    a.match(operationId, uuid);
    const { state } = guard(input, controlLease);
    const current = readLocal(root, active);
    a.equal(state.targetSource, input.source);
    a.equal(state.activeRuntimeAdmission.source, input.source);
    a.equal(state.activeRuntimeAdmission.imageDigest, input.imageDigest);
    a.equal(current.value.source, input.source);
    a.equal(current.value.deployment, input.deployment);
    a.equal(current.value.imageDigest, input.imageDigest);
    a.equal(current.value.admissionReceiptSha256, state.activeRuntimeAdmission.admissionReceiptSha256);
    a.equal(current.value.validUntilUtc, input.staticAuthorizationExpiresAt);
    a.equal(current.sha256, input.expectedActivationSha256);
    a(absent(path.join(root, 'inventory-renewals', 'renewal-lock')));
    const name = 'same-schema-suspended-' + operationId + '.json';
    const archivedPath = path.join(root, name);
    a(absent(archivedPath), 'predecessor_already_suspended');
    guard(input, controlLease);
    fs.renameSync(path.join(root, active), archivedPath);
    const dir = fs.openSync(root, fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW | fs.constants.O_RDONLY);
    try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
    a.equal(readLocal(root, name).sha256, current.sha256);
    return { archivedPath, prior: { sha256: current.sha256 } };
  }

  function prepareAndQualifySameSchema(input) {
    const { root, runId, controlLease, candidate, operationId } = input;
    a.match(operationId, hex);
    const prior = guard(input, controlLease);
    a.equal(prior.state.targetSource, input.predecessor.source);
    a.deepEqual(prior.state.activeRuntimeAdmission, input.predecessor);
    a(absent(path.join(root, active)) && absent(path.join(root, 'inventory-renewals', 'renewal-lock')),
      'active_activation_or_renewal_present');
    a.equal(candidate.source, input.source);
    a.equal(candidate.deployment, input.deployment);
    a.equal(candidate.instance, input.instance);
    a.equal(candidate.imageDigest, input.imageDigest);
    a.equal(candidate.schemaSha256, input.schemaSha256);
    a.match(candidate.deployment, uuid);
    a.match(candidate.imageDigest, /^sha256:[a-f0-9]{64}$/u);
    const original = readPinned(root, input.originalAdmission);
    const suspended = readPinned(root, input.archivedActivation);
    a.equal(suspended.value.source, input.predecessor.source);
    a.equal(suspended.value.imageDigest, input.predecessor.imageDigest);
    a.equal(suspended.value.admissionReceiptSha256, input.originalAdmission.sha256);
    a.equal(suspended.value.validUntilUtc, input.staticAuthorizationExpiresAt);
    a.equal(suspended.value.erasureProfileRef, input.profileRef);
    a.equal(suspended.value.profileGeneration, input.profileGeneration);
    a.equal(original.value.source, input.predecessor.source);
    a.equal(original.value.kind, 'ROOT_ACTUAL213_IMMUTABLE_IMAGE_RUNTIME_AUTHORIZATION');
    a.equal(original.value.imageDigest, input.predecessor.imageDigest);
    a.equal(original.value.schemaSha256, input.schemaSha256);
    a.equal(original.value.validUntilUtc, input.staticAuthorizationExpiresAt);
    a.equal(input.originalAdmission.sha256, input.predecessor.admissionReceiptSha256);
    const review = readPinned(root, input.sourceReview).value;
    a.equal(review.kind, 'ROOT_REVIEWED_SAME_SCHEMA_IMAGE_ADMISSION_V1');
    a.equal(review.decision, 'accepted');
    a(time(review.validUntilUtc) > clock() && time(review.validUntilUtc) <= time(input.staticAuthorizationExpiresAt));
    a.deepEqual(review.candidate, candidate);
    a.equal(review.originalAuthorizationSha256, input.originalAdmission.sha256);
    a.equal(review.writeMarkerSha256, prior.first.sha256);
    a.equal(review.appliedLedgerSha256, input.expectedLedgerSha256);
    a.equal(review.profileRef, input.profileRef);
    a.equal(review.profileGeneration, input.profileGeneration);
    a.equal(review.profileCatalogSha256, input.profileCatalogSha256);
    a.equal(review.staticAuthorizationExpiresAt, input.staticAuthorizationExpiresAt);
    a.equal(review.ordinaryAccountAndCatalogEvidenceSha256, input.ordinaryAccountReview.sha256);
    const ownerCheck = readPinned(root, input.ordinaryAccountReview).value;
    a.equal(ownerCheck.kind, 'ROOT_REVIEWED_SAME_SCHEMA_ORDINARY_ACCOUNT_AND_CATALOG_V1');
    a.equal(ownerCheck.decision, 'accepted');
    a.deepEqual(ownerCheck.candidate, candidate);
    a.equal(ownerCheck.profileCatalogSha256, input.profileCatalogSha256);
    a(time(ownerCheck.validUntilUtc) > clock() && time(ownerCheck.validUntilUtc) <= time(input.staticAuthorizationExpiresAt));
    const structure = verifier.verifyStructure({ databasePath: input.databasePath, expectedSchemaSha256: input.schemaSha256 });
    a.equal(structure.count, control.targetCount);
    a.equal(structure.schemaSha256, input.schemaSha256);
    a.equal(structure.appliedLedgerSha256, input.expectedLedgerSha256);
    guard(input, controlLease);
    const row = { source: candidate.source, imageDigest: candidate.imageDigest, schemaSha256: input.schemaSha256,
      installedImageReviewSha256: input.sourceReview.sha256 };
    const previous = prior.state.qualifiedRecoveryImages.find(x => x.imageDigest === row.imageDigest);
    if (previous) a.deepEqual(previous, row);
    control.write(root, 'same-schema-' + operationId + '-intent.json', { ...row, operationId, predecessor: input.predecessor,
      originalAuthorizationSha256: input.originalAdmission.sha256, writeMarkerSha256: prior.first.sha256 });
    control.write(root, 'state.json', { ...prior.state, sequence: prior.state.sequence + 1, targetSource: candidate.source,
      qualifiedRecoveryImages: previous ? prior.state.qualifiedRecoveryImages : [...prior.state.qualifiedRecoveryImages, row] }, true);
    guard(input, controlLease);
    const name = 'same-schema-' + operationId + '-qualification.json';
    const qualification = verifier.qualifyRuntimePolicyAfterSetup({ ...input, receiptName: name });
    a.equal(qualification.receipt.appliedLedgerSha256, input.expectedLedgerSha256);
    a.equal(qualification.receipt.source, candidate.source);
    a.equal(qualification.receipt.profileGeneration, input.profileGeneration);
    a(time(qualification.receipt.validUntilUtc) > clock() &&
      time(qualification.receipt.validUntilUtc) <= time(input.staticAuthorizationExpiresAt));
    const policyQualificationReceipt = { path: path.join(root, name), sha256: qualification.sha256 };
    guard(input, controlLease);
    const approvalName = 'same-schema-' + operationId + '-admission.json';
    const approval = { ...original.value, kind: 'ROOT_ACTUAL213_IMMUTABLE_IMAGE_RUNTIME_AUTHORIZATION',
      source: candidate.source, deployment: candidate.deployment, imageDigest: candidate.imageDigest, atUtc: new Date(clock()).toISOString(),
      evidence: { ...original.value.evidence, originalAuthorizationSha256: input.originalAdmission.sha256,
        currentIndependentSourceReviewSha256: input.sourceReview.sha256, actualInitialRuntimeQualificationSha256: qualification.sha256 } };
    control.write(root, approvalName, approval);
    return { ...qualification.receipt, deployment: candidate.deployment, imageDigest: candidate.imageDigest,
      originalAuthorizationSha256: input.originalAdmission.sha256, staticValidUntilUtc: input.staticAuthorizationExpiresAt,
      policyQualificationReceipt, admissionReceiptSha256: readLocal(root, approvalName).sha256 };
  }

  function readRenewalSettlement(input, routine) {
    assertImageTarget(input);
    a.match(input.generationId, uuid);
    const { root, generationId } = input;
    control.checkRoot(root);
    const record = name => readLocal(root, name);
    const lock = 'protocol-lock';
    const activeName = routine ? routine.runtimeRecord : active;
    const unsettled = () => !absent(path.join(root, lock)) ||
      (routine && !absent(path.join(root, routine.pendingRecord)));
    if (unsettled()) return { outcome: 'unknown', reason: 'volume_protocol_unsettled' };
    try {
      const head = record('renewal-current.json');
      a.equal(head.value.current.generationId, generationId);
      const current = record('renewal-' + generationId + '-complete.json');
      a.equal(current.sha256, head.value.current.sha256);
      a.equal(current.value.kind, 'CANONICAL_SCHEMA213_RENEWAL_COMPLETE_V1');
      a.equal(current.value.generationId, generationId);
      a.equal(current.value.deployment, input.deployment);
      a.equal(current.value.source, input.source);
      a.equal(current.value.imageDigest, input.imageDigest);
      const worker = record('renewal-' + generationId + '-inline-settlement.json');
      a.equal(current.value.inlineSettlementSha256, worker.sha256);
      a.equal(worker.value.kind, 'CANONICAL_INLINE_RENEWAL_SETTLED_V1');
      a.equal(worker.value.generationId, generationId);
      a.equal(worker.value.childrenLaunched, 0);
      const activation = record(activeName);
      a.equal(activation.sha256, current.value.activationSha256);
      const qualification = readPinned(root, activation.value.policyQualificationReceipt);
      a.equal(activation.value.policyQualificationReceipt.sha256, current.value.qualificationReceipt.sha256);
      const signedBackup = record(input.backupName);
      a.equal(signedBackup.sha256, current.value.backupSha256);
      const currentMarker = record(marker);
      a.equal(currentMarker.sha256, input.writeMarkerSha256);
      const state = control.readState(root, input.runId);
      if (routine) routine.verifyRuntime(activation.value);
      else {
        a.equal(state.targetSource, input.source);
        a.equal(state.activeRuntimeAdmission.admissionReceiptSha256, activation.value.admissionReceiptSha256);
      }
      a.equal(current.value.originalImageAdmissionReceiptSha256, activation.value.admissionReceiptSha256);
      a.equal(current.value.staticValidUntilUtc, input.staticAuthorizationExpiresAt);
      a.equal(activation.value.validUntilUtc, input.staticAuthorizationExpiresAt);
      a.equal(qualification.value.appliedLedgerSha256, input.expectedLedgerSha256);
      a.equal(qualification.value.backupSha256, signedBackup.sha256);
      if (unsettled() || record('renewal-current.json').sha256 !== head.sha256 ||
        record(activeName).sha256 !== activation.sha256 || record(input.backupName).sha256 !== signedBackup.sha256)
        return { outcome: 'unknown', reason: 'renewal_state_changed' };
      return { outcome: 'completed', head, complete: current, worker, backup: signedBackup, activation, qualification };
    } catch {
      const prefix = 'renewal-' + generationId;
      const retained = {};
      for (const name of [prefix + '-intent.json', prefix + '-qualification.json', prefix + '-inline-settlement.json',
        prefix + '-complete.json', 'renewal-current.json', activeName]) {
        try { retained[name] = record(name).sha256; }
        catch (error) { if (error.code !== 'ENOENT') return { outcome: 'unknown', reason: 'unreadable_generation_record', retained }; }
      }
      return { outcome: 'unknown', reason: 'unsettled_or_conflicting_generation', retained };
    }
  }

  function renewSameSchemaInventory(input, routine) {
    const { root, runId, controlLease, generationId } = input;
    a.match(generationId, uuid);
    if (routine) a(absent(path.join(root, routine.pendingRecord)), 'routine_renewal_reconciliation_required');
    const { state, first } = guard(input, controlLease);
    if (!routine) a.equal(state.targetSource, input.source);
    a(absent(path.join(root, 'inventory-renewals', 'renewal-lock')), 'earlier_renewal_lock_present');
    const activeName = routine ? routine.runtimeRecord : active;
    const activation = readLocal(root, activeName);
    const previous = readLocal(root, input.backupName);
    const review = readPinned(root, input.releaseReview);
    const next = readPinned(root, input.candidateBackup);
    const registry = readPinned(root, input.registry);
    const admission = routine ? routine.verifyRuntime(activation.value) : state.activeRuntimeAdmission;
    a.equal(activation.value.source, input.source);
    a.equal(activation.value.deployment, input.deployment);
    a.equal(activation.value.imageDigest, input.imageDigest);
    a.equal(activation.value.admissionReceiptSha256, admission.admissionReceiptSha256);
    a.equal(admission.source, input.source);
    a.equal(admission.imageDigest, input.imageDigest);
    a.equal(activation.value.validUntilUtc, input.staticAuthorizationExpiresAt);
    a.equal(activation.value.erasureProfileRef, input.profileRef);
    a.equal(activation.value.profileGeneration, input.profileGeneration);
    a.equal(activation.value.profileCatalogSha256, input.profileCatalogSha256);
    a.equal(activation.sha256, input.expectedOldActivationSha256);
    a.equal(previous.sha256, input.expectedOldBackupSha256);
    const currentHead = path.join(root, 'renewal-current.json');
    const head = absent(currentHead) ? null : readLocal(root, 'renewal-current.json');
    a.equal(head?.sha256 ?? null, input.expectedOldHeadSha256);
    const reviewFields = signedFields(review.raw, input.reviewPublicKey, 'traderlink:paid-stripe-erasure-release:v5', 25);
    const oldFields = signedFields(previous.raw, input.backupPublicKey, 'traderlink:paid-stripe-backup-inventory:v2', 7);
    const nextFields = signedFields(next.raw, input.backupPublicKey, 'traderlink:paid-stripe-backup-inventory:v2', 7);
    a.equal(reviewFields[1], routine?.reviewAudience ?? 'live');
    a.equal(reviewFields[2], input.schemaSha256);
    a.equal(reviewFields[3], input.profileCatalogSha256);
    a.equal(reviewFields[5], input.expectedLedgerSha256);
    a.equal(reviewFields[8], sha(input.backupPublicKey.export({ type: 'spki', format: 'der' })));
    a.equal(reviewFields[15], input.staticAuthorizationExpiresAt);
    a.equal(reviewFields[23], input.profileRef);
    a.equal(reviewFields[24], 'no_discord_effects');
    a.equal(oldFields[1], reviewFields[9]);
    a.equal(nextFields[1], oldFields[1], 'renewal_inventory_lineage_changed');
    a.equal(nextFields[2], sha(registry.raw));
    a.equal(registry.value.observedAtUtc, nextFields[3]);
    a.equal(registry.value.latestAffectedCreatedAtUtc, nextFields[4]);
    a.equal(nextFields[5].kind, 'until_confirmed_disposition');
    a.deepEqual(nextFields[5].recoveryPointRefs, registry.value.recoveryPointRefs);
    a(nextFields[5].recoveryPointRefs.length > 0 && nextFields[5].recoveryPointRefs.length <= 1000);
    a.deepEqual(nextFields[5].recoveryPointRefs, [...new Set(nextFields[5].recoveryPointRefs)].sort());
    for (const ref of oldFields[5].recoveryPointRefs) a(nextFields[5].recoveryPointRefs.includes(ref), 'prior_recovery_point_dropped');
    const observed = time(nextFields[3]);
    const until = time(nextFields[6]);
    if (routine) a(until > time(oldFields[6]), 'routine_renewal_must_extend_inventory');
    a(time(oldFields[6]) > clock() && time(nextFields[4]) <= observed && observed <= clock() &&
      clock() - observed <= 3600000 && time(input.operationExpiresAtUtc) < until &&
      until <= Math.min(observed + 21600000, time(input.staticAuthorizationExpiresAt)), 'renewal_deadline_invalid');
    const prefix = 'renewal-' + generationId;
    const verifyInput = { ...input, qualificationReceipt: activation.value.policyQualificationReceipt };
    a.equal(verifier.verifyRuntimePolicyArtifacts(verifyInput).qualified, true);
    if (routine) {
      const mounted = verifier.verifyRoutineMountedEvidence(verifyInput, controlLease);
      a.equal(mounted.recovery.authorizationExpiresAt, input.staticAuthorizationExpiresAt);
      a.deepEqual(mounted.databaseIdentity, activation.value.databaseIdentity);
      a.equal(mounted.recovery.lineage, activation.value.lineage);
    }
    guard(input, controlLease);
    if (routine) control.write(root, routine.pendingRecord, { generationId, priorRuntimeSha256: activation.sha256 });
    control.write(root, prefix + '-intent.json', { generationId, writeMarkerSha256: first.sha256, oldBackup: previous.sha256,
      oldActivation: activation.sha256, nextBackup: sha(next.raw), priorHead: head?.sha256 ?? null });
    control.write(root, prefix + '-previous-backup.json', previous.value);
    control.write(root, prefix + '-previous-activation.json', activation.value);
    guard(input, controlLease);
    const staged = prefix + '-backup-pending.json';
    control.write(root, staged, next.value);
    a.equal(readLocal(root, staged).sha256, sha(next.raw), 'signed_backup_bytes_not_canonical');
    a.equal(readLocal(root, input.backupName).sha256, previous.sha256);
    fs.renameSync(path.join(root, staged), path.join(root, input.backupName));
    const dir = fs.openSync(root, fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW | fs.constants.O_RDONLY);
    try { fs.fsyncSync(dir); } finally { fs.closeSync(dir); }
    guard(input, controlLease);
    const qualificationName = prefix + '-qualification.json';
    const qualification = verifier.qualifyRuntimePolicyAfterSetup({ ...input,
      source: routine ? state.targetSource : input.source, receiptName: qualificationName });
    a.equal(qualification.receipt.backupSha256, sha(next.raw));
    a.equal(qualification.receipt.reviewSha256, sha(review.raw));
    a.equal(qualification.receipt.appliedLedgerSha256, input.expectedLedgerSha256);
    const qualificationReceipt = { path: path.join(root, qualificationName), sha256: qualification.sha256 };
    const nextActivation = { ...activation.value, policyQualificationReceipt: qualificationReceipt };
    a.equal(verifier.verifyRuntimePolicyArtifacts({ ...input, qualificationReceipt }).qualified, true);
    guard(input, controlLease);
    a.equal(readLocal(root, activeName).sha256, activation.sha256);
    if (routine) routine.verifyRuntime(activation.value);
    control.write(root, activeName, nextActivation, true);
    guard(input, controlLease);
    const settlement = prefix + '-inline-settlement.json';
    control.write(root, settlement, { kind: 'CANONICAL_INLINE_RENEWAL_SETTLED_V1', generationId, childrenLaunched: 0 });
    const completed = prefix + '-complete.json';
    control.write(root, completed, { kind: 'CANONICAL_SCHEMA213_RENEWAL_COMPLETE_V1', generationId,
      source: input.source, deployment: input.deployment, imageDigest: input.imageDigest,
      originalImageAdmissionReceiptSha256: admission.admissionReceiptSha256,
      staticValidUntilUtc: input.staticAuthorizationExpiresAt, backupSha256: sha(next.raw),
      activationSha256: readLocal(root, activeName).sha256, qualificationReceipt,
      inlineSettlementSha256: readLocal(root, settlement).sha256 });
    const complete = readLocal(root, completed);
    guard(input, controlLease);
    a.equal(absent(currentHead) ? null : readLocal(root, 'renewal-current.json').sha256, head?.sha256 ?? null);
    control.write(root, 'renewal-current.json', { current: { generationId, sha256: complete.sha256 }, previous: head?.value.current ?? null }, true);
    if (routine) {
      fs.unlinkSync(path.join(root, routine.pendingRecord));
      const directory = fs.openSync(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
      try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
    }
    return { completeSha256: complete.sha256 };
  }

  function publishSameSchemaActivation(input) {
    const { root, controlLease, operationId } = input;
    a.match(operationId, hex);
    const { state } = guard(input, controlLease);
    a.equal(state.targetSource, input.source);
    a(absent(path.join(root, active)));
    const prefix = 'same-schema-' + operationId;
    const intent = readLocal(root, prefix + '-intent.json');
    const qualification = readLocal(root, prefix + '-qualification.json');
    const admission = readLocal(root, prefix + '-admission.json');
    a.equal(intent.value.operationId, operationId);
    a.equal(intent.value.source, input.source);
    a.equal(intent.value.imageDigest, input.imageDigest);
    a.equal(admission.value.deployment, input.deployment);
    a.equal(admission.value.source, input.source);
    a.equal(admission.value.imageDigest, input.imageDigest);
    a.equal(admission.value.validUntilUtc, input.staticAuthorizationExpiresAt);
    a.equal(admission.value.evidence.originalAuthorizationSha256, input.originalAdmission.sha256);
    a.equal(admission.value.evidence.actualInitialRuntimeQualificationSha256, qualification.sha256);
    const policyQualificationReceipt = { path: qualification.path, sha256: qualification.sha256 };
    const result = verifier.verifyRuntimePolicyArtifacts({ ...input, qualificationReceipt: policyQualificationReceipt });
    a.equal(result.qualified, true);
    a.equal(result.source, input.source);
    a.equal(result.runId, input.runId);
    guard(input, controlLease);
    control.write(root, active, { kind: 'ROOT_REVIEWED213_RUNTIME_ACTIVATION', source: input.source, deployment: input.deployment,
      imageDigest: input.imageDigest, schemaSha256: input.schemaSha256, profileCatalogSha256: input.profileCatalogSha256,
      erasureProfileRef: input.profileRef, profileGeneration: input.profileGeneration, validUntilUtc: input.staticAuthorizationExpiresAt,
      admissionReceiptSha256: admission.sha256, policyQualificationReceipt, actualRuntimeOrdinaryAccountAndCatalogQualified: true }, true);
    const recorded = readLocal(root, active);
    return { outcome: 'published', activationSha256: recorded.sha256, policyQualificationReceipt };
  }

  function armSameSchemaKeeper(input) {
    return control.locked(input.root, input.runId, controlLease => {
      const held = { ...input, controlLease };
      prepareAndQualifySameSchema(held);
      return publishSameSchemaActivation(held);
    });
  }

  function runRenewal(input) {
    return control.locked(input.root, input.runId, controlLease => renewSameSchemaInventory({ ...input, controlLease }));
  }

  // 2026-12-03 05:50 UTC — The isolated runtime supplies a live writer check. Legacy dispatch still uses runRenewal.
  function runRoutineRenewal(input, routine) {
    return control.locked(input.root, input.runId, controlLease =>
      renewSameSchemaInventory({ ...input, controlLease }, routine));
  }

  return { suspendPredecessor, prepareAndQualifySameSchema, publishSameSchemaActivation, armSameSchemaKeeper,
    renewSameSchemaInventory, runRenewal, runRoutineRenewal, readRenewalSettlement, guard };
}

// 2026-12-03 03:58 UTC — Image-local entry. Importing it does not open SQLite or read credentials.
function installedImageOperations() {
  a.equal(process.cwd(), '/app');
  a.equal(process.getuid(), 0);
  const roleRaw = readLocal('/app', 'combined210-image-role.json');
  const role = roleRaw.value;
  a.equal(role.role, 'final213');
  a.equal(role.nativeTargetContract, control.nativeTargetContract);
  a.equal(role.targetCount, control.targetCount);
  const verifierPath = '/app/combined213-readonly-verifier.cjs';
  a.equal(sha(fs.readFileSync(verifierPath)), role.readOnlyVerifierSha256);
  const verifier = require(verifierPath);
  function assertImageTarget(input) {
    a.equal(input.roleSha256, roleRaw.sha256);
    a.equal(input.runId, role.runId);
    a.equal(input.schemaSha256, role.schemaSha256);
    a.equal(input.databasePath, role.databasePath);
    a.equal(input.source, role.applicationSource);
    for (const [name, value] of Object.entries({ RAILWAY_PROJECT_ID: role.projectId,
      RAILWAY_ENVIRONMENT_ID: role.environmentId, RAILWAY_SERVICE_ID: role.serviceId,
      RAILWAY_GIT_COMMIT_SHA: role.applicationSource, RAILWAY_DEPLOYMENT_ID: input.deployment,
      TRADERLINK_210_PROTOCOL_ROOT: input.root, TRADERLINK_PLATFORM_DB_PATH: role.databasePath,
      PARTNER_ALERT_ERASURE_PROFILE_CATALOG_SHA256: input.profileCatalogSha256 })) a.equal(process.env[name], value);
    a.equal(process.env.RAILWAY_REPLICA_ID || process.env.RAILWAY_INSTANCE_ID, input.instance);
    if (input.backupName) a.equal(process.env.PARTNER_ALERT_STRIPE_ERASURE_BACKUP_PATH, path.join(input.root, input.backupName));
    if (input.releaseReview) a.equal(process.env.PARTNER_ALERT_STRIPE_ERASURE_REVIEW_PATH, input.releaseReview.path);
  }
  const operations = createImageOperations({ verifier, assertImageTarget });
  const withInstalledKeys = input => ({
    ...input,
    reviewPublicKey: crypto.createPublicKey(process.env.PARTNER_ALERT_STRIPE_ERASURE_REVIEW_PUBLIC_KEY),
    backupPublicKey: crypto.createPublicKey(process.env.PARTNER_ALERT_STRIPE_ERASURE_BACKUP_PUBLIC_KEY),
  });
  return {
    ...operations,
    renewSameSchemaInventory: input => operations.renewSameSchemaInventory(withInstalledKeys(input)),
    runRenewal: input => operations.runRenewal(withInstalledKeys(input)),
  };
}

module.exports = { createImageOperations, installedImageOperations, readPinned, readLocal, bytes, sha };
