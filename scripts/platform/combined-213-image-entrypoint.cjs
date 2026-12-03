'use strict';
const fs = require('node:fs');
const path = require('node:path');
const a = require('node:assert/strict');
const c = require('node:crypto');
const { createImageDispatch } = require('./combined-213-image-dispatch.cjs');
const { installedImageOperations, readLocal, sha } = require('./combined-213-same-schema-20261130.cjs');

// 2026-12-03 04:18 UTC — Exact-instance SSH invokes this fixed entrypoint with a structured operation on stdin.
async function main() {
  a.equal(process.cwd(), '/app');
  a.equal(process.getuid(), 0);
  const selectedRole = JSON.parse(fs.readFileSync('/app/combined210-image-role.json', 'utf8'));
  if (selectedRole.role === 'isolatedRoutine213') {
    const result = await require('./combined-213-routine-runtime.cjs').runInstalledRoutineRequest();
    process.stdout.write(JSON.stringify(result) + '\n');
    return;
  }
  const root = process.env.TRADERLINK_210_PROTOCOL_ROOT;
  a(typeof root === 'string' && path.isAbsolute(root) && fs.realpathSync(root) === root && root.startsWith('/data/'));
  const deployment = process.env.RAILWAY_DEPLOYMENT_ID;
  a.match(deployment, /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u);
  const profile = readLocal(root, 'same-schema-invocation-' + deployment + '.json').value;
  a.equal(profile.root, root);
  const role = readLocal('/app', 'combined210-image-role.json');
  a.equal(role.sha256, profile.roleSha256);
  const modules = ['combined-213-image-entrypoint.cjs', 'combined-213-image-dispatch.cjs',
    'combined-213-same-schema-20261130.cjs', 'combined-213-operation-authority.cjs'];
  const legacy = __dirname === '/app/.traderlink-code-only-legacy';
  a(legacy || __dirname === '/app', 'unapproved_image_entrypoint_path');
  if (legacy) {
    const directory = fs.lstatSync(__dirname);
    a(directory.isDirectory() && !directory.isSymbolicLink() && directory.uid === 0 && (directory.mode & 0o777) === 0o700);
    a.equal(profile.mode, 'legacy-incumbent-suspension');
    a.deepEqual(Object.keys(profile.legacyModuleSha256).sort(), [...modules].sort());
  }
  for (const name of modules) {
    const pathname = path.join(__dirname, name);
    const metadata = fs.lstatSync(pathname);
    a(metadata.isFile() && metadata.nlink === 1 && metadata.uid === 0 && (metadata.mode & 0o022) === 0);
    a.equal(sha(fs.readFileSync(pathname)),
      legacy ? profile.legacyModuleSha256[name] : role.value.installedSourcePins[pathname], 'image_operation_bundle_mismatch');
  }
  a.equal(role.value.applicationSource, profile.source);
  a.equal(role.value.schemaSha256, profile.schemaSha256);
  a.equal(role.value.runId, profile.runId);
  for (const key of ['projectId', 'environmentId', 'serviceId']) a.equal(role.value[key], profile.target[key]);
  const volume = fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').filter(line => line.split(' ')[4] === '/data');
  a.equal(volume.length, 1, 'mounted_volume_missing');
  const std = fs.fstatSync(0);
  a(!std.isFile() || std.size <= 256 * 1024);
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    a(size <= 256 * 1024, 'image_request_exceeds_bound');
    chunks.push(chunk);
  }
  const args = JSON.parse(Buffer.concat(chunks));
  if (legacy) a(['suspend', 'suspension'].includes(args.method), 'legacy_image_operation_not_allowed');
  if (typeof args.payload === 'string') {
    const base64 = args.payload;
    args.payload = Buffer.from(base64, 'base64');
    a.equal(args.payload.toString('base64'), base64);
  }
  const dispatch = createImageDispatch({
    profile, publicKey: c.createPublicKey(profile.invocationPublicKey),
    observeIdentity: () => {
      const identity = { target: { projectId: process.env.RAILWAY_PROJECT_ID, environmentId: process.env.RAILWAY_ENVIRONMENT_ID,
        serviceId: process.env.RAILWAY_SERVICE_ID }, source: process.env.RAILWAY_GIT_COMMIT_SHA,
        deployment: process.env.RAILWAY_DEPLOYMENT_ID, instance: process.env.RAILWAY_REPLICA_ID || process.env.RAILWAY_INSTANCE_ID,
        role: role.sha256, image: profile.imageDigest, volumeId: profile.volumeId };
      a.equal(identity.deployment, profile.deployment);
      a.equal(identity.instance, profile.instance);
      return identity;
    },
    observeHealth: async () => {
      const response = await fetch('http://127.0.0.1:' + Number(process.env.PORT || 3000) + '/api/platform/health',
        { signal: AbortSignal.timeout(2000) });
      a.equal(response.status, 200);
      return response.json();
    },
    operations: installedImageOperations(),
    readPolicy: () => readLocal(root, 'same-schema-authority.json').value,
  });
  process.stdout.write(JSON.stringify(await dispatch(args), (_key, value) =>
    value?.type === 'Buffer' && Array.isArray(value.data) ? Buffer.from(value.data).toString('base64') : value) + '\n');
}

if (require.main === module) main().catch(error => {
  process.stderr.write('schema213_exact_image_request_held:' + (error.code || error.name) + '\n');
  process.exitCode = 78;
});
module.exports = { main };
