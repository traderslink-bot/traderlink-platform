'use strict';
// Runs only inside the canonical builder AFTER Next has produced standalone.
// Builds the reviewed operations entries; never constructs a database, creates
// approval/signatures or reads production credentials.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),a=require('node:assert/strict');
const {buildSync}=require('esbuild');
const root=process.cwd(),out=path.join(root,'combined213-package');
const source=process.env.RAILWAY_GIT_COMMIT_SHA;
a.match(source||'',/^[a-f0-9]{40}$/u);a.equal(root,'/app');
const schema='f33725372503b7104b3b0ccc6094f2066953ad237690177bcad5e5dc1b102ff9';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'
 ?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,item])=>[key,canonical(item)])):value;
const catalogPath='docs/migration/partner-alert-erasure-profile-qualification.json';
const catalog=JSON.parse(fs.readFileSync(path.join(root,catalogPath)));
a.equal(catalog.schemaSha256,schema);a.equal(catalog.reviewStatus,'INDEPENDENTLY_REVIEWED');
a.equal(catalog.independentReview?.status,'accepted');a(Date.parse(catalog.qualificationValidUntilUtc)>Date.now());
const {independentReview,...reviewedContent}=catalog;
a.equal(independentReview.catalogContentSha256,hash(Buffer.from(JSON.stringify(canonical(reviewedContent)))));
a.deepEqual(catalog.profiles.map(profile=>profile.profileRef),['community_account_erasure_213_v1']);
const scopePath='docs/migration/platform-213-erasure-scope-evidence-20261130.json';
a.equal(hash(fs.readFileSync(scopePath)),catalog.schemaEvidence.artifactSha256);
a.equal(JSON.parse(fs.readFileSync('node_modules/better-sqlite3/package.json')).version,'12.9.0');
a(!fs.existsSync(out));fs.mkdirSync(out,{mode:0o700});
const rawEntries={
 'server.js':'scripts/platform/combined-213-keeper-20261130.cjs',
 'combined-213-control-20261130.cjs':'scripts/platform/combined-213-control-20261130.cjs',
 'combined-213-same-schema-20261130.cjs':'scripts/platform/combined-213-same-schema-20261130.cjs',
 'combined-213-operation-authority.cjs':'scripts/platform/combined-213-operation-authority.cjs',
 'combined-213-image-dispatch.cjs':'scripts/platform/combined-213-image-dispatch.cjs',
 'combined-213-image-entrypoint.cjs':'scripts/platform/combined-213-image-entrypoint.cjs',
 'combined-213-copy-protocol-20261130.py':'scripts/platform/combined-213-copy-protocol-20261130.py',
 'combined-213-raw-install-20261130.py':'scripts/platform/combined-213-raw-install-20261130.py',
 'combined213-image-predeploy.cjs':'scripts/platform/combined-213-image-predeploy-20261130.cjs',
 'combined213-resource-collector.py':'scripts/platform/combined-213-resource-collector-20261130.py',
};
// 2026-12-03 06:20 UTC — Routine launcher dependencies are installed only in the explicit isolated role.
const routineProfile=process.env.TRADERLINK_213_ROUTINE_ISOLATED_PROFILE;
if(routineProfile){
 a(!process.env.TRADERLINK_213_ISOLATED_IMAGE_TARGET,'isolated_image_roles_conflict');
 for(const name of ['combined-213-routine-runtime.cjs','combined-213-writer-custody.cjs',
   'routine-release-eligibility.cjs','release-procedure.cjs','release-attempt-state.cjs']) rawEntries[name]='scripts/platform/'+name;
}
const entries={
 'community-selected-delivery.cjs':'scripts/platform/community-selected-delivery-command.cjs',
 'combined213-readonly-verifier.cjs':'scripts/platform/combined-213-readonly-verifier-20261130.cjs',
 'combined213-native-profile-setup.cjs':'scripts/platform/combined-213-native-profile-setup-20261130.cjs',
 'combined213-offline-runner.cjs':'scripts/platform/combined-213-offline-runner-20261130.cjs',
 'combined213-native-verification.cjs':'scripts/platform/combined-213-native-verification-20261130.cjs',
};
const allInputs=new Map();
for(const [destination,relative]of Object.entries(rawEntries)){
 const input=path.join(root,relative);const s=fs.lstatSync(input);a(s.isFile()&&!s.isSymbolicLink());
 const raw=fs.readFileSync(input);fs.writeFileSync(path.join(out,destination),raw,{mode:0o400,flag:'wx'});
 allInputs.set(relative,hash(raw));
}
for(const [destination,entry]of Object.entries(entries)){
 const result=buildSync({absWorkingDir:root,entryPoints:[entry],outfile:path.join(out,destination),bundle:true,
  platform:'node',target:'node24',format:'cjs',metafile:true,conditions:['react-server'],
  external:['better-sqlite3','./combined-213-control-20261130.cjs'],
  alias:{'server-only':require.resolve('next/dist/compiled/server-only/empty.js')},
  define:{'import.meta.url':'__community210_config_url'},
  banner:{js:'const __community210_config_url=require("node:url").pathToFileURL("/app/src/modules/platform/server/database/platform-database-config.ts").href;'},
  logLevel:'warning'});
 for(const relative of Object.keys(result.metafile.inputs)){
  const absolute=path.resolve(root,relative);a(absolute.startsWith(root+path.sep));
  allInputs.set(path.relative(root,absolute),hash(fs.readFileSync(absolute)));
 }
}
const copies=[catalogPath,scopePath,
 'src/modules/platform/server/membership/platform-premium-authority-repository.ts',
 'src/modules/platform/server/membership/platform-premium-whop-native.ts',
 'src/modules/platform/server/privacy/platform-premium-signer-redaction.ts',
 'src/modules/platform/server/database/platform-database-config.ts'];
for(const relative of copies){const raw=fs.readFileSync(path.join(root,relative)),destination=path.join(out,relative);
 fs.mkdirSync(path.dirname(destination),{recursive:true,mode:0o700});fs.writeFileSync(destination,raw,{mode:0o400,flag:'wx'});
 allInputs.set(relative,hash(raw));}
const provenance={version:1,source,node:process.versions.node,abi:process.versions.modules,
 sourceInputs:[...allInputs].sort(([a],[b])=>a<b?-1:a>b?1:0),
 meaning:'Physical compiler inputs and copied source only; no database/runtime qualification or review minted.'};
fs.writeFileSync(path.join(out,'combined210-build-provenance.json'),JSON.stringify(provenance,null,2)+'\n',{mode:0o400,flag:'wx'});
const installedSourcePins={};
for(const name of [...Object.keys(rawEntries),...Object.keys(entries),'combined210-build-provenance.json',...copies])
 installedSourcePins['/app/'+name]=hash(fs.readFileSync(path.join(out,name)));
const applicationEntrySha256=hash(fs.readFileSync(path.join(root,'.next/standalone/server.js')));
const role={version:1,role:'final213',expectedRuntimeUid:0,expectedRuntimeGid:0,runId:'6d1b1927-ade2-47b4-8489-5041ab9d8413',targetCount:213,nativeTargetContract:'platform_213_v1',
 projectId:'49fc9197-07c9-45c7-b528-57d0393c2cca',environmentId:'666e1624-a1eb-4e94-8e16-5ed73ad4b4af',serviceId:'fda2d2e9-d5ae-47b5-9cc1-42b371eaa4fb',
 databasePath:'/data/traderlink-platform.sqlite',applicationSource:source,schemaSha256:schema,
 applicationEntrySha256,readOnlyVerifierSha256:installedSourcePins['/app/combined213-readonly-verifier.cjs'],installedSourcePins,
 purpose:'Keeper-first final and same immutable artifact forward recovery. Never old-checkpoint copyback after target write admission.'};
// 2026-12-03 04:11 UTC — An explicit isolated image target cannot reuse a default production identifier.
if(process.env.TRADERLINK_213_ISOLATED_IMAGE_TARGET){
 const target=JSON.parse(process.env.TRADERLINK_213_ISOLATED_IMAGE_TARGET);
 const fields=['environmentId','projectId','runId','serviceId'];
 a.deepEqual(Object.keys(target).sort(),fields);
 for(const name of fields){
  a.match(target[name],/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u);
  a.notEqual(target[name],role[name],'isolated_image_targets_production');
 }
 Object.assign(role,target);
}
if(routineProfile){
 const profile=JSON.parse(routineProfile);
 const fields=['environmentId','projectId','runId','serviceId','volumeId'];
 a.deepEqual(Object.keys(profile).sort(),[...fields,'operationPublicKey','origin'].sort());
 for(const name of fields){
  a.match(profile[name],/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u);
  a.notEqual(profile[name],role[name],'isolated_image_targets_production');
 }
 const publicKey=crypto.createPublicKey(profile.operationPublicKey);
 a.equal(publicKey.asymmetricKeyType,'ed25519');
 a.equal(profile.operationPublicKey,publicKey.export({format:'pem',type:'spki'}));
 const origin=new URL(profile.origin);
 a(origin.protocol==='https:'&&origin.origin===profile.origin&&!origin.port&&
   origin.hostname.includes('.')&&!/(^|\.)traderslink\.pro$/u.test(origin.hostname),'isolated_origin_required');
 Object.assign(role,profile,{role:'isolatedRoutine213',purpose:'Isolated routine admission acceptance only.'});
}
const rawRole=JSON.stringify(role,null,2)+'\n';a(Buffer.byteLength(rawRole)<32768);
fs.writeFileSync(path.join(out,'combined210-image-role.json'),rawRole,{mode:0o400,flag:'wx'});
console.log(JSON.stringify({stage:'combined213_operations_packaged',source,sourceInputCount:allInputs.size,
 sourceInputsSha256:hash(Buffer.from(JSON.stringify(provenance.sourceInputs))),roleSha256:hash(Buffer.from(rawRole)),
 installedPinCount:Object.keys(installedSourcePins).length,applicationEntrySha256}));
