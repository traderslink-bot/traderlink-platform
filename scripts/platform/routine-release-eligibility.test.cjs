'use strict';

const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { createHash, generateKeyPairSync, randomUUID, sign } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { runInThisContext } = require('node:vm');
const { test } = require('node:test');
const Database = require('better-sqlite3');
const { buildSync } = require('esbuild');
const control = require('./combined-213-control-20261130.cjs');
const { maintenanceHandler } = require('./combined-213-keeper-20261130.cjs');
const { createPlatformReleaseManifest } = require('./release-procedure.cjs');
const { verifyRoutineEligibility } = require('./routine-release-eligibility.cjs');
const { signRequest } = require('./combined-213-operation-authority.cjs');
const { renewRoutineRecovery, readRoutineRecoverySettlement, installedIdentity } = require('./combined-213-routine-runtime.cjs');
const { acquireWriterCustody } = require('./combined-213-writer-custody.cjs');

const digest = raw => createHash('sha256').update(raw).digest('hex');
const hash = data => digest(JSON.stringify(data));
const catalogPath = 'docs/migration/partner-alert-erasure-profile-qualification.json';
const candidate = 'c'.repeat(40), predecessor = 'b'.repeat(40);
const utc = offset => new Date(Date.now() + offset).toISOString();
const privateKey = key => key.export({ type: 'pkcs8', format: 'pem' });
const publicKey = key => key.export({ type: 'spki', format: 'pem' });
const fingerprint = key => digest(key.export({ type: 'spki', format: 'der' }));

test('the isolated installed identity rejects a different target, source, mode or observed volume', () => {
  const role = { role: 'isolatedRoutine213', databasePath: '/data/traderlink-platform.sqlite', origin: 'https://routine.example.invalid',
    projectId: randomUUID(), environmentId: randomUUID(), serviceId: randomUUID(), volumeId: randomUUID(), runId: randomUUID(),
    applicationSource: candidate };
  const profile = { value: role, sha256: digest('isolated role') };
  const env = { NODE_ENV: 'production', RAILWAY_PROJECT_ID: role.projectId, RAILWAY_ENVIRONMENT_ID: role.environmentId,
    RAILWAY_SERVICE_ID: role.serviceId, RAILWAY_VOLUME_ID: role.volumeId, RAILWAY_GIT_COMMIT_SHA: candidate,
    RAILWAY_DEPLOYMENT_ID: randomUUID(), RAILWAY_INSTANCE_ID: randomUUID(), RAILWAY_VOLUME_MOUNT_PATH: '/data',
    TRADERLINK_PLATFORM_DB_PATH: role.databasePath, TRADERLINK_PLATFORM_PUBLIC_ORIGIN: role.origin,
    TRADERLINK_PLATFORM_BACKGROUND_WORKERS_MODE: 'disabled_isolated_routine' };
  const image = 'sha256:' + digest('qualified fixture image');
  assert.equal(installedIdentity(profile, image, env).image, image);
  for (const key of ['RAILWAY_SERVICE_ID', 'RAILWAY_GIT_COMMIT_SHA', 'RAILWAY_VOLUME_ID', 'TRADERLINK_PLATFORM_BACKGROUND_WORKERS_MODE']) {
    assert.throws(() => installedIdentity(profile, image, { ...env, [key]: 'different' }));
  }
});

// 2026-12-03 05:19 UTC — Exercise the same server-only bundle conditions as the installed native verifier.
function nativeBundle() {
  const { outputFiles: [bundle] } = buildSync({
    stdin: { contents: `
      module.exports = {
        ...require('./combined-213-readonly-verifier-20261130.cjs'),
        ...require('./combined-213-native-verification-20261130.cjs').api(),
        ...require('../../src/modules/platform/server/database/platform-migration-contract.ts'),
        ...require('../../src/modules/platform/server/identity/platform-user-repository.ts'),
        ...require('../../src/modules/platform/server/privacy/platform-erasure-closure.ts'),
        ...require('../../src/modules/partner-alerts/server/partner-alert-stripe-erasure-worker-input.ts')
      };`, resolveDir: __dirname, sourcefile: 'routine-test-entry.cjs' },
    bundle: true, write: false, platform: 'node', target: 'node24', format: 'cjs',
    conditions: ['react-server'], external: ['better-sqlite3', './combined-213-control-20261130.cjs'],
    alias: { 'server-only': require.resolve('next/dist/compiled/server-only/empty.js') },
    define: { 'import.meta.url': '__config_url' },
    banner: { js: 'const __config_url = require("node:url").pathToFileURL(require("node:path").resolve("src/modules/platform/server/database/platform-database-config.ts")).href;' },
  });
  return bundle.text;
}

function loadNative(bundle) {
  const result = { exports: {} };
  runInThisContext('(function(module,require){' + bundle + '\n})')(result, require);
  return result.exports;
}

function fixture(t, native) {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'traderlink-routine-'));
  const databasePath = path.join(root, 'local.sqlite');
  const db = new Database(databasePath);
  t.after(() => {
    try { db.close(); } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });
  db.pragma('journal_mode=WAL');
  db.pragma('foreign_keys=ON');
  const structure = native.runPlatformMigrations(db);
  const schemaSha256 = structure.finalSchemaSha256;
  const rawCatalog = fs.readFileSync(catalogPath);
  const profileCatalogSha256 = digest(rawCatalog);
  const [profile] = JSON.parse(rawCatalog).profiles;
  assert.equal(schemaSha256, JSON.parse(rawCatalog).schemaSha256);
  const profileRef = profile.profileRef;
  db.prepare("INSERT INTO platform_erasure_profiles VALUES (?,1,?,?,?,'hold_signer_and_shared_owner',?)")
    .run(profileRef, schemaSha256, profile.retentionPolicyRef, profile.backupPolicyRef, profile.validUntilUtc);
  const runId = randomUUID();
  const f = fs.statSync(databasePath, { bigint: true });
  const databaseIdentity = { device: String(f.dev), inode: String(f.ino), uid: String(f.uid) };
  control.write(root, 'state.json', { version: 1, runId, phase: 'TARGET_WRITES_ADMITTED',
    nativeTargetContract: control.nativeTargetContract, targetCount: control.targetCount, sequence: 4,
    targetSource: predecessor, targetSchemaSha256: schemaSha256, nativeSetupPending: false,
    originalLiveIdentity: databaseIdentity, activeRuntimeAdmission: { source: predecessor } });
  control.write(root, 'TARGET_WRITES_ADMITTED.json', { version: 1, runId, targetSchemaSha256: schemaSha256 });

  const reviewKeys = generateKeyPairSync('ed25519'), inventoryKeys = generateKeyPairSync('ed25519');
  const role = generateKeyPairSync('ed25519');
  const ledgerKey = Buffer.alloc(32, 11), bindingKey = Buffer.alloc(32, 22);
  const ledgerPath = path.join(root, 'tombstones.json');
  const reviewPath = path.join(root, 'review.json'), backupPath = path.join(root, 'backup.json');
  const manifest = native.platformMigrationManifest;
  const descriptor = prefix => manifest.find(row => row.migrationId.startsWith(prefix));
  const checksums = ['0209_', '0210_', '0211_', '0212_'].map(prefix => native.calculatePlatformMigrationChecksum(descriptor(prefix)));
  const approved = ['traderlink:paid-stripe-erasure-release:v5', 'live', schemaSha256, profileCatalogSha256, checksums[0],
    hash(native.readAppliedPlatformMigrations(db)), 'role_fixture', fingerprint(role.publicKey), fingerprint(inventoryKeys.publicKey),
    'synthetic_lineage', null, null, hash([]), [], hash([ledgerPath, 'ledger', digest(ledgerKey), 'binding', digest(bindingKey)]),
    utc(600000), ...['0209_', '0210_', '0211_', '0212_'].flatMap((prefix, i) => i === 0 ?
      [descriptor(prefix).executionOrder] : [descriptor(prefix).executionOrder, checksums[i]]), profileRef, 'no_discord_effects'];
  const inventory = ['traderlink:paid-stripe-backup-inventory:v2', 'synthetic_lineage', digest('registry'),
    utc(-1000), utc(-2000), { kind: 'until_confirmed_disposition', recoveryPointRefs: [randomUUID()] }, utc(300000)];
  function signed(file, fields, key) {
    fs.writeFileSync(file, JSON.stringify({ fields, signature: sign(null, Buffer.from(JSON.stringify(fields)), key).toString('base64url') }),
      { mode: 0o600 });
  }
  signed(reviewPath, approved, reviewKeys.privateKey);
  const writeInventory = () => signed(backupPath, inventory, inventoryKeys.privateKey);
  writeInventory();
  const env = {
    NODE_ENV: 'production', TRADERLINK_PLATFORM_DB_PATH: databasePath,
    PARTNER_ALERT_STRIPE_ERASURE_ENABLED: 'true', PARTNER_ALERT_ERASURE_PROFILE_CATALOG_SHA256: profileCatalogSha256,
    PARTNER_ALERT_STRIPE_ERASURE_REVIEW_PATH: reviewPath, PARTNER_ALERT_STRIPE_ERASURE_REVIEW_PUBLIC_KEY: publicKey(reviewKeys.publicKey),
    PARTNER_ALERT_STRIPE_ERASURE_BACKUP_PATH: backupPath, PARTNER_ALERT_STRIPE_ERASURE_BACKUP_PUBLIC_KEY: publicKey(inventoryKeys.publicKey),
    PARTNER_ALERT_STRIPE_ERASURE_ROLE_PRIVATE_KEY: privateKey(role.privateKey),
    PARTNER_ALERT_STRIPE_ERASURE_TOMBSTONE_PATH: ledgerPath, PARTNER_ALERT_STRIPE_ERASURE_LEDGER_KEY_REF: 'ledger',
    PARTNER_ALERT_STRIPE_ERASURE_BINDING_KEY_REF: 'binding', PARTNER_ALERT_STRIPE_ERASURE_LEDGER_KEY: ledgerKey.toString('base64url'),
    PARTNER_ALERT_STRIPE_ERASURE_BINDING_KEY: bindingKey.toString('base64url'),
  };
  const originalEnv = process.env;
  process.env = { ...env };
  t.after(() => { process.env = originalEnv; });
  const input = { root, runId, source: predecessor, databasePath, schemaSha256, profileCatalogSha256, profileRef, profileGeneration: 1,
    receiptName: 'qualification.json' };
  const qualification = native.qualifyRuntimePolicyAfterSetup(input);
  input.qualificationReceipt = { path: path.join(root, input.receiptName), sha256: qualification.sha256 };
  return { root, db, input, inventory, writeInventory, backupPath, qualification, inventoryKeys, reviewPath };
}

test('routine eligibility applies actual mounted schema, ledger and signed policy checks', async t => {
  const bundle = nativeBundle();
  const native = loadNative(bundle);
  const f = fixture(t, native);
  const mounted = native.verifyRoutineMountedEvidence(f.input);
  const target = { projectId: randomUUID(), environmentId: randomUUID(), serviceId: randomUUID() };
  const review = { volumeId: randomUUID(), databaseIdentity: mounted.databaseIdentity, writeMarkerSha256: mounted.writeMarkerSha256,
    appliedLedgerSha256: mounted.appliedLedgerSha256, recovery: mounted.recovery,
    compatibility: { migrationManifestSha256: mounted.migrationManifestSha256, erasureClosureSha256: digest('compiled reviewed closure'),
      runtimeConfigurationSha256: mounted.recovery.configurationFingerprint, writeContractSha256: digest('reviewed write formats'),
      deploymentConfigurationSha256: digest('stable reviewed deployment configuration') },
    candidate: { image: 'sha256:' + 'a'.repeat(64), ciReceiptSha256: digest('candidate CI'), buildReceiptSha256: digest('candidate build') },
    rollback: { image: 'sha256:' + 'b'.repeat(64), ciReceiptSha256: digest('rollback CI'), buildReceiptSha256: digest('rollback build') } };
  const manifest = createPlatformReleaseManifest({ procedure: 'code_only', target, sourceCommit: candidate,
    predecessorCommit: predecessor, planReferenceSha256: hash(review), predecessorSchemaSha256: mounted.schemaSha256,
    targetSchemaSha256: mounted.schemaSha256, appliedMigrationCount: mounted.count, targetMigrationCount: mounted.count });
  const evidence = { target, volumeId: review.volumeId, releaseState: 'settled', databaseOperation: 'idle', replicaCount: 1,
    writerCustody: 'exclusive', mounted, incumbentImage: review.rollback.image,
    deploymentConfigurationSha256: review.compatibility.deploymentConfigurationSha256,
    candidate: { ...review.candidate, source: candidate, ciOutcome: 'success', compatibility: { ...review.compatibility } },
    rollback: { ...review.rollback, source: predecessor, ciOutcome: 'success', compatibility: { ...review.compatibility } } };
  const reject = (modify, pattern) => {
    const observed = structuredClone(evidence);
    modify(observed);
    assert.throws(() => verifyRoutineEligibility({ manifest, review, evidence: observed }), pattern);
  };

  await t.test('admits exact contribution including the exact predecessor', () => {
    const result = verifyRoutineEligibility({ manifest, review, evidence });
    assert.equal(result.candidateImage, review.candidate.image);
    assert.equal(result.rollbackImage, review.rollback.image);
  });
  await t.test('rejects substituted or incompatible artifacts, wrong mounted volume and unsettled state', () => {
    reject(e => { e.candidate.ciOutcome = 'failed'; }, /routine_ci_not_successful/);
    reject(e => { e.candidate.image = e.rollback.image; }, /routine_artifact_image_mismatch/);
    reject(e => { e.rollback.compatibility.writeContractSha256 = digest('different writes'); }, /routine_artifact_incompatible:writeContract/);
    reject(e => { e.candidate.compatibility.erasureClosureSha256 = digest('different erasure'); }, /routine_artifact_incompatible:erasureClosure/);
    reject(e => { e.rollback.compatibility.deploymentConfigurationSha256 = digest('old provider config'); }, /routine_artifact_incompatible:deploymentConfiguration/);
    reject(e => { e.volumeId = randomUUID(); }, /routine_volume_mismatch/);
    reject(e => { e.releaseState = 'unresolved'; }, /routine_release_state_unsettled/);
    reject(e => { e.writerCustody = 'unknown'; }, /routine_writer_custody_unconfirmed/);
    reject(e => { e.mounted.databaseIdentity.inode = '1234'; }, /routine_database_identity_mismatch/);
  });
  await t.test('refuses maintenance configuration and a second process holding the real protocol lock', () => {
    process.env.TRADERLINK_PLATFORM_MAINTENANCE_CONFIRM = 'synthetic';
    try { assert.throws(() => native.verifyRoutineMountedEvidence(f.input), /routine_maintenance_or_restore_configured/); }
    finally { delete process.env.TRADERLINK_PLATFORM_MAINTENANCE_CONFIRM; }
    control.locked(f.root, f.input.runId, () => {
      assert.throws(() => native.verifyRoutineMountedEvidence(f.input), { code: 'EEXIST' });
      const child = spawnSync(process.execPath, ['-e', 'const c=require(process.argv[1]); c.locked(process.argv[2],process.argv[3],()=>{});',
        require.resolve('./combined-213-control-20261130.cjs'), f.root, f.input.runId], { encoding: 'utf8', timeout: 5000 });
      assert.equal(child.status, 1, child.stderr);
      assert.match(child.stderr, /EEXIST.*protocol-lock/);
    });
  });
  await t.test('checks real ledger descriptors and actual database inode', () => {
    const verify = () => native.verifyRoutineMountedEvidence(f.input);
    const first = f.db.prepare('SELECT * FROM platform_schema_migrations ORDER BY execution_order LIMIT 1').get();
    const last = f.db.prepare('SELECT * FROM platform_schema_migrations ORDER BY execution_order DESC LIMIT 1').get();
    const update = f.db.prepare('UPDATE platform_schema_migrations SET checksum_sha256=? WHERE migration_id=?');
    update.run(digest('wrong'), first.migration_id);
    try { assert.throws(verify); } finally { update.run(first.checksum_sha256, first.migration_id); }
    f.db.prepare('DELETE FROM platform_schema_migrations WHERE migration_id=?').run(last.migration_id);
    try { assert.throws(verify); }
    finally {
      f.db.prepare(`INSERT INTO platform_schema_migrations
        (migration_id,module_namespace,execution_order,checksum_sha256,post_schema_sha256,applied_at_utc,sqlite_version)
        VALUES (@migration_id,@module_namespace,@execution_order,@checksum_sha256,@post_schema_sha256,@applied_at_utc,@sqlite_version)`).run(last);
    }
    const state = control.readState(f.root, f.input.runId);
    control.write(f.root, 'state.json', { ...state, originalLiveIdentity: { ...state.originalLiveIdentity, inode: '1' } }, true);
    try { assert.throws(verify, /routine_database_identity_changed/); }
    finally { control.write(f.root, 'state.json', state, true); }
  });
  await t.test('checks signatures and lineage even when supplied with matching receipt hashes', () => {
    const correct = fs.readFileSync(f.backupPath);
    const correctPin = f.input.qualificationReceipt;
    const qualifyPin = () => {
      const proof = { ...f.qualification.receipt, backupSha256: digest(fs.readFileSync(f.backupPath)) };
      control.write(f.root, f.input.receiptName, proof, true);
      f.input.qualificationReceipt = { ...correctPin, sha256: digest(fs.readFileSync(correctPin.path)) };
    };
    try {
      const invalid = JSON.parse(correct);
      invalid.signature = invalid.signature.replace(/^./, invalid.signature[0] === 'A' ? 'B' : 'A');
      fs.writeFileSync(f.backupPath, JSON.stringify(invalid));
      qualifyPin();
      assert.throws(() => native.verifyRoutineMountedEvidence(f.input), /stripe_erasure_worker_unqualified/);
      f.inventory[1] = 'wrong_lineage';
      f.writeInventory();
      qualifyPin();
      assert.throws(() => native.verifyRoutineMountedEvidence(f.input), /stripe_erasure_worker_unqualified/);
      f.inventory[1] = 'synthetic_lineage';
      f.inventory[6] = utc(-1000);
      f.writeInventory();
      qualifyPin();
      assert.throws(() => native.verifyRoutineMountedEvidence(f.input), /stripe_erasure_worker_unqualified/);
    } finally {
      fs.writeFileSync(f.backupPath, correct);
      control.write(f.root, f.input.receiptName, f.qualification.receipt, true);
      f.input.qualificationReceipt = correctPin;
    }
    assert.deepEqual(native.verifyRoutineMountedEvidence(f.input), mounted);
  });
  await t.test('existing keeper health reports maintenance, even when its HTTP status is successful', () => {
    let http, body;
    maintenanceHandler({ root: f.root, runId: f.input.runId, role: 'final213', deployment: randomUUID() })(
      { method: 'GET', url: '/api/platform/health' }, { writeHead(status) { http = status; }, end(value) { body = JSON.parse(value); } });
    assert.equal(http, 200);
    assert.equal(body.status, 'maintenance_hold');
    assert.equal(body.applicationStarted, false);
  });
  await t.test('isolated keeper starts, renews, and rolls back with the same WAL database', { timeout: 20000 }, async t => {
    await exerciseRoutineLifecycle(t, f, bundle, native, { target, review, evidence });
  });
});

async function exerciseRoutineLifecycle(t, f, bundle, native, initial) {
  const { root, db, input: mount } = f;
  const operation = generateKeyPairSync('ed25519');
  const operationPublicKey = publicKey(operation.publicKey);
  const bundlePath = path.join(root, 'isolated-native.txt');
  fs.writeFileSync(bundlePath, bundle, { mode: 0o600 });
  const gone = randomUUID(), added = randomUUID();
  const fixtureSource = readOnly => `
    const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
    const { spawn } = require('node:child_process');
    const n = globalThis.fixtureNative;
    const db = new n.Database(process.env.TRADERLINK_PLATFORM_DB_PATH);
    db.pragma('foreign_keys=ON');
    const erasure = n.readPartnerAlertStripeErasureWorkerInputs(db);
    if (!erasure) throw Error('erasure guard missing');
    const row = id => Boolean(db.prepare('SELECT 1 FROM platform_users WHERE user_id=?').get(id));
    const server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ status: 'ready', applicationStarted: true, added: row('${added}'), gone: !row('${gone}') }));
    });
    server.listen(0, '127.0.0.1', () => process.send({ port: server.address().port }));
    process.on('message', message => {
      if (message === 'stop') { server.close(() => { db.close(); process.disconnect(); }); return; }
      if (message === 'write' && !${readOnly}) {
        const add = id => new n.PlatformUserRepository(db,{allowedAuthProviders:['email']}).createUser({
          userId:id,authProvider:'email',authSubject:id,displayName:'Synthetic',createdAtUtc:new Date().toISOString(),updatedAtUtc:new Date().toISOString() });
        add('${gone}'); add('${added}');
        db.transaction(() => {
          db.pragma('defer_foreign_keys=ON');
          const closure = n.captureErasureClosure(db, [{table:'platform_users',column:'user_id',value:'${gone}'}]);
          try { closure.deleteRows(); } finally { closure.dispose(); }
        }).immediate();
        process.send({ wrote: true });
      }
      if (message === 'partial') {
        try { erasure.assertCurrentRelease(); process.send({ protected: false }); }
        catch { process.send({ protected: true }); }
      }
      if (message === 'retain-child') {
        const root = path.dirname(db.name), fd = Number(process.env.TRADERLINK_ROUTINE_WRITER_FD);
        const code = \`const fs=require('node:fs'); const path=require('node:path'); const root=process.argv[1];
          if(!fs.readFileSync('/proc/self/fdinfo/3','utf8').includes('FLOCK'))process.exit(2);
          fs.writeFileSync(path.join(root,'descendant-ready'),'ready');
          const poll=setInterval(()=>{if(fs.existsSync(path.join(root,'descendant-stop')))clearInterval(poll);},20);
          const max=setTimeout(()=>{clearInterval(poll);},10000);max.unref();\`;
        spawn(process.execPath,['-e',code,root],{stdio:['ignore','ignore','ignore',fd]}).unref();
      }
    });
  `;
  const files = ['candidate.cjs', 'predecessor.cjs'].map((name, i) => {
    const file = path.join(root, name);
    fs.writeFileSync(file, fixtureSource(Boolean(i)), { mode: 0o600 });
    return file;
  });
  const artifacts = [initial.review.candidate, initial.review.rollback].map((artifact, i) =>
    ({ ...artifact, applicationEntrySha256: digest(fs.readFileSync(files[i])) }));
  const role = digest('isolated routine fixture role');
  const observed = (index = 0) => ({ target: initial.target, source: index ? predecessor : candidate,
    image: artifacts[index].image, volumeId: initial.review.volumeId, role, deployment: randomUUID(), instance: randomUUID() });
  function authorize(identity, manifestSha256, method, payload) {
    const step = method === 'routine' ? 'deploy_and_activate_qualified_artifact' : 'renew_and_rebind_recovery_inventory';
    const attemptId = 'isolated-' + randomUUID(), startRevision = 0;
    const now = Date.now();
    const policy = { enabled: true, epoch: 1, manifestSha256, attemptId, effects: [method], validUntil: now + 30000 };
    control.write(root, 'same-schema-authority.json', policy, true);
    return signRequest({ ...identity, method, step, attemptId, startRevision, manifestSha256, policyEpoch: policy.epoch,
      operationId: hash([manifestSha256, attemptId, step, startRevision]), payloadSha256: hash(payload),
      issuedAt: now, expiresAt: now + 30000 }, operation.privateKey);
  }
  const children = [];
  t.after(async () => {
    fs.writeFileSync(path.join(root, 'descendant-stop'), '');
    for (const child of children) if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGKILL');
      await once(child, 'exit');
    }
  });
  function launch(identity, index = 0, currentMount = mount, alter = () => {}, beforeSpawn = () => {}) {
    const mounted = native.verifyRoutineMountedEvidence(currentMount);
    const review = { ...initial.review, recovery: mounted.recovery, candidate: artifacts[index], rollback: artifacts[1 - index] };
    const observedArtifacts = [index ? initial.evidence.rollback : initial.evidence.candidate,
      index ? initial.evidence.candidate : initial.evidence.rollback];
    const evidence = { ...initial.evidence, incumbentImage: artifacts[1 - index].image,
      candidate: structuredClone(observedArtifacts[0]), rollback: structuredClone(observedArtifacts[1]) };
    alter({ review, evidence });
    const manifest = createPlatformReleaseManifest({ procedure: 'code_only', target: initial.target,
      sourceCommit: identity.source, predecessorCommit: index ? candidate : predecessor,
      planReferenceSha256: hash(review), predecessorSchemaSha256: mount.schemaSha256, targetSchemaSha256: mount.schemaSha256,
      appliedMigrationCount: 213, targetMigrationCount: 213 });
    delete evidence.mounted;
    const payload = { manifest, review, evidence, mount: currentMount, direction: index ? 'rollback' : 'forward' };
    control.write(root, 'routine-start-' + identity.deployment + '.json',
      { envelope: authorize(identity, manifest.manifestSha256, 'routine', payload), payload }, true);
    const childConfig = { root, runId: mount.runId, databasePath: mount.databasePath, observed: identity,
      applicationPath: files[index], operationPublicKey };
    const command = `
      const fs=require('node:fs'), {runInThisContext}=require('node:vm');
      const anchored=require('node:module').createRequire(${JSON.stringify(__filename)});
      const m={exports:{}};
      runInThisContext('(function(module,require){'+fs.readFileSync(${JSON.stringify(bundlePath)},'utf8')+'\\n})')(m,anchored);
      globalThis.fixtureNative=m.exports;
      anchored('./combined-213-keeper-20261130.cjs').main({...JSON.parse(process.argv[1]),verifier:m.exports})
        .catch(error=>{ console.error(error.message); process.exit(78); });`;
    beforeSpawn();
    const child = spawn(process.execPath, ['-e', command, JSON.stringify(childConfig)], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    child.errors = '';
    child.stderr.on('data', data => { child.errors += data; });
    children.push(child);
    return { child, manifest, childConfig };
  }
  const ready = async child => {
    const result = await Promise.race([once(child, 'message'), once(child, 'close').then(() => { throw Error(child.errors); })]);
    return 'http://127.0.0.1:' + result[0].port;
  };
  const expectRejected = async (child, reason) => {
    assert.equal((await once(child, 'close'))[0], 78);
    assert.match(child.errors, reason);
  };

  await expectRejected(launch(observed(), 0, mount, ({ evidence }) => {
    evidence.candidate.compatibility.erasureClosureSha256 = digest('changed deletion implementation');
  }).child, /routine_artifact_incompatible:erasureClosure/);
  const last = db.prepare('SELECT * FROM platform_schema_migrations ORDER BY execution_order DESC LIMIT 1').get();
  try {
    await expectRejected(launch(observed(), 0, mount, undefined, () => {
      db.prepare('DELETE FROM platform_schema_migrations WHERE migration_id=?').run(last.migration_id);
    }).child, /Platform database|MIGRATION|schema/iu);
  } finally {
    db.prepare(`INSERT OR IGNORE INTO platform_schema_migrations
      (migration_id,module_namespace,execution_order,checksum_sha256,post_schema_sha256,applied_at_utc,sqlite_version)
      VALUES (@migration_id,@module_namespace,@execution_order,@checksum_sha256,@post_schema_sha256,@applied_at_utc,@sqlite_version)`).run(last);
  }

  const current = observed();
  const { child: app, manifest, childConfig } = launch(current);
  const url = await ready(app);
  assert.deepEqual(await (await fetch(url)).json(), { status: 'ready', applicationStarted: true, added: false, gone: true });
  await expectRejected(launch(observed()).child, /writer_custody_unavailable/);
  const python = spawnSync('/usr/bin/python3', ['-I', '-B', '-c', `
import runpy, sys
module=runpy.run_path(sys.argv[1])
with module['exclusive_writer_custody'](sys.argv[2]): pass
`, path.join(__dirname, 'combined-213-copy-protocol-20261130.py'), mount.databasePath], { encoding: 'utf8' });
  assert.equal(python.status, 1);
  assert.match(python.stderr, /writer_custody_unavailable/);

  app.send('write');
  assert.deepEqual((await once(app, 'message'))[0], { wrote: true });
  const fresh = await (await fetch(url)).json();
  assert.equal(fresh.added, true);
  assert.equal(fresh.gone, true);

  const active = path.join(root, 'routine-runtime.json');
  const readActive = () => JSON.parse(fs.readFileSync(active, 'utf8'));
  const entry = readActive();
  const put = (name, value) => {
    control.write(root, name, value, true);
    const file = path.join(root, name);
    return { path: file, sha256: digest(fs.readFileSync(file)) };
  };
  const registry = { observedAtUtc: utc(0), latestAffectedCreatedAtUtc: f.inventory[4],
    recoveryPointRefs: f.inventory[5].recoveryPointRefs };
  const registryPin = put('registry.json', registry);
  function renewal(lineage, verifier = native) {
    const fields = [...f.inventory];
    fields[1] = lineage; fields[2] = registryPin.sha256; fields[3] = registry.observedAtUtc; fields[6] = utc(400000);
    const next = put('candidate-backup.json', { fields, signature: sign(null, Buffer.from(JSON.stringify(fields)),
      f.inventoryKeys.privateKey).toString('base64url') });
    const currentHead = path.join(root, 'renewal-current.json');
    const data = { generationId: randomUUID(), backupName: path.basename(f.backupPath),
      releaseReview: { path: f.reviewPath, sha256: digest(fs.readFileSync(f.reviewPath)) },
      candidateBackup: next, registry: registryPin, schemaSha256: mount.schemaSha256,
      writeMarkerSha256: initial.review.writeMarkerSha256, expectedLedgerSha256: initial.review.appliedLedgerSha256,
      expectedOldActivationSha256: digest(fs.readFileSync(active)),
      expectedOldBackupSha256: digest(fs.readFileSync(f.backupPath)),
      expectedOldHeadSha256: fs.existsSync(currentHead) ? digest(fs.readFileSync(currentHead)) : null };
    const envelope = authorize(current, manifest.manifestSha256, 'renew', data);
    return () => renewRoutineRecovery({ ...childConfig, verifier }, envelope, data);
  }
  assert.throws(renewal('wrong_lineage'), /routine|renewal_inventory_lineage_changed/);
  assert.match(renewal(f.inventory[1])().completeSha256, /^[a-f0-9]{64}$/u);
  const renewed = readActive();
  const generationId = JSON.parse(fs.readFileSync(path.join(root, 'renewal-current.json'), 'utf8')).current.generationId;
  const settlementInput = { ...childConfig, verifier: native };
  assert.equal(readRoutineRecoverySettlement(settlementInput, generationId).outcome, 'completed');
  assert.deepEqual(renewed.owner, entry.owner);
  assert.equal(renewed.validUntilUtc, entry.validUntilUtc);
  assert.equal(renewed.admissionReceiptSha256, entry.admissionReceiptSha256);
  assert.notEqual(renewed.policyQualificationReceipt.sha256, entry.policyQualificationReceipt.sha256);
  assert.deepEqual(await (await fetch(url)).json(), fresh);
  assert.equal(fs.existsSync(path.join(root, 'activate-runtime.json')), false);

  const intactBackup = fs.readFileSync(f.backupPath);
  assert.throws(renewal(f.inventory[1], { ...native, qualifyRuntimePolicyAfterSetup() {
    throw Error('isolated interrupted qualification');
  } }), /isolated interrupted qualification/);
  assert.notDeepEqual(fs.readFileSync(f.backupPath), intactBackup);
  const pending = path.join(root, 'routine-renewal-pending.json');
  assert(fs.existsSync(pending));
  assert.deepEqual(readRoutineRecoverySettlement(settlementInput, generationId), { outcome: 'unknown' });
  app.send('partial');
  assert.deepEqual((await once(app, 'message'))[0], { protected: true });
  assert.throws(renewal(f.inventory[1]), /routine_renewal_reconciliation_required/);
  const currentMount = { ...mount, qualificationReceipt: renewed.policyQualificationReceipt };
  app.send('retain-child');
  const waitFor = async fn => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (fn()) return;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw Error('isolated lifecycle observation timed out');
  };
  await waitFor(() => fs.existsSync(path.join(root, 'descendant-ready')));
  app.kill('SIGKILL');
  await once(app, 'exit');
  assert.throws(() => acquireWriterCustody(mount.databasePath), /writer_custody_unavailable/);
  fs.writeFileSync(path.join(root, 'descendant-stop'), '');
  await waitFor(() => {
    try { fs.closeSync(acquireWriterCustody(mount.databasePath).fd); return true; }
    catch (error) { if (!String(error).includes('writer_custody_unavailable')) throw error; return false; }
  });
  fs.writeFileSync(f.backupPath, intactBackup);
  await expectRejected(launch(observed(1), 1, currentMount).child, /routine_renewal_reconciliation_required/);
  fs.unlinkSync(pending);

  await expectRejected(launch(observed(1), 1, currentMount, ({ evidence }) => {
    evidence.candidate.compatibility.writeContractSha256 = digest('incompatible predecessor writes');
  }).child, /routine_artifact_incompatible:writeContract/);
  assert(fs.statSync(mount.databasePath + '-wal').size > 32);
  const rollback = launch(observed(1), 1, currentMount).child;
  assert.deepEqual(await (await fetch(await ready(rollback))).json(), fresh);
  assert.deepEqual(readActive().databaseIdentity, initial.review.databaseIdentity);
  rollback.send('stop');
  assert.equal((await once(rollback, 'exit'))[0], 0);
  fs.closeSync(acquireWriterCustody(mount.databasePath).fd);
}
