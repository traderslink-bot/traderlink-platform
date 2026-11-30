'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Database = require('better-sqlite3');
const { installPlatformProfile } = require('../../src/modules/platform/server/privacy/platform-profile-install-primitive.ts');

const oldSchema = 'e2b148f268e6ca409263612d1bc3b3457955db2e6ef07c390c3ba8a45e063016';
const targetSchema = 'f33725372503b7104b3b0ccc6094f2066953ad237690177bcad5e5dc1b102ff9';
const nowUtc = '2026-11-24T08:00:00.000Z';
const command = {
  profileRef: 'community_account_erasure_213_v1',
  expectedGeneration: null,
  retentionPolicyRef: 'paid_partner_retention_7d_v2',
  backupPolicyRef: 'paid_partner_restore_safety_v2',
  validUntilUtc: '2027-11-19T05:14:42.950Z',
};
function installProfileSchema(database,input,schema,now){
  assert(database.inTransaction,'profile rebind must share the owner audit transaction');
  return installPlatformProfile({database,schemaSha256:schema,profiles:[command],command:input,
    authorizeOwner:()=>{},reference:value=>value,canonicalUtc:value=>value,nowUtc:()=>now,
    reject:()=>{throw new Error('profile rejected');}});
}

function fixture(t) {
  const database = new Database(':memory:');
  t.after(() => database.close());
  database.exec(`
    CREATE TABLE platform_erasure_profiles (
      profile_ref TEXT PRIMARY KEY, generation INTEGER NOT NULL, schema_sha256 TEXT NOT NULL,
      retention_policy_ref TEXT NOT NULL, backup_policy_ref TEXT NOT NULL,
      reference_policy TEXT NOT NULL, valid_until_utc TEXT NOT NULL
    ) STRICT;
    CREATE TABLE platform_erasure_lifecycles (
      lifecycle_ref TEXT PRIMARY KEY, phase TEXT NOT NULL, profile_generation INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE platform_erasure_module_operations (
      operation_ref TEXT PRIMARY KEY, phase TEXT NOT NULL, profile_generation INTEGER NOT NULL
    ) STRICT;
    INSERT INTO platform_erasure_lifecycles VALUES ('first','live',1),('second','live',1),('third','settling',1);
    INSERT INTO platform_erasure_module_operations VALUES ('unsettled','ready',1);
  `);
  database.prepare('INSERT INTO platform_erasure_profiles VALUES (?,?,?,?,?,?,?)').run(
    'community_account_erasure_210_v1', 1, oldSchema, command.retentionPolicyRef, command.backupPolicyRef,
    'hold_signer_and_shared_owner', command.validUntilUtc,
  );
  return database;
}

test('a separate 213 profile is installed while the 211 profile and in-flight work remain unchanged', t => {
  const database = fixture(t);
  const profiles = () => database.prepare('SELECT * FROM platform_erasure_profiles ORDER BY profile_ref').all();
  const lifecycles = () => database.prepare('SELECT * FROM platform_erasure_lifecycles ORDER BY lifecycle_ref').all();
  const operations = () => database.prepare('SELECT * FROM platform_erasure_module_operations').all();
  const before = { profiles: profiles(), lifecycles: lifecycles(), operations: operations() };
  database.transaction(() => installProfileSchema(database, command, targetSchema, nowUtc)).immediate();
  assert.deepEqual(profiles(), [...before.profiles, {
    profile_ref: command.profileRef, generation: 1, schema_sha256: targetSchema,
    retention_policy_ref: command.retentionPolicyRef, backup_policy_ref: command.backupPolicyRef,
    reference_policy: 'hold_signer_and_shared_owner', valid_until_utc: command.validUntilUtc,
  }].sort((a,b)=>a.profile_ref.localeCompare(b.profile_ref)));
  assert.deepEqual(lifecycles(), before.lifecycles);
  assert.deepEqual(operations(), before.operations);
  assert.throws(database.transaction(() => installProfileSchema(database, command, targetSchema, nowUtc)), /rejected/u);
});

test('wrong policy, expiry and generation leave the predecessor profile unchanged', t => {
  const database = fixture(t);
  const apply = database.transaction((input, schema, now) => installProfileSchema(database, input, schema, now));
  assert.throws(() => installProfileSchema(database, command, targetSchema, nowUtc), /audit transaction/u);
  assert.throws(() => apply({ ...command, expectedGeneration: 2 }, targetSchema, nowUtc), /rejected/u);
  assert.throws(() => apply({ ...command, retentionPolicyRef: 'different_policy' }, targetSchema, nowUtc));
  assert.throws(() => apply({ ...command, validUntilUtc: '2028-01-01T00:00:00.000Z' }, targetSchema, nowUtc));
  assert.throws(() => apply(command, targetSchema, command.validUntilUtc));
  assert.deepEqual(database.prepare('SELECT profile_ref,schema_sha256 FROM platform_erasure_profiles').all(),
    [{profile_ref:'community_account_erasure_210_v1',schema_sha256:oldSchema}]);
});
