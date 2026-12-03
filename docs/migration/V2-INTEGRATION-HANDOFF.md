# Code-only V2 integration handoff

This branch descends from the reviewed schema-213 implementation checkpoint, which already descends from the shared controller development branch. Both prior branch tips are preserved. No merge to main.

`release-procedure.cjs` adds explicit V2 selection for code-only releases using the exact 20 steps in [CODE-ONLY-V2.md](CODE-ONLY-V2.md). V1 remains the default for callers without a version, including schema changes. A compatibility test compares V1 manifest, sequence and first operation digests with the previous GitHub source. Version 2 with schema changes, unknown versions, modified sequences and cross-version attempt records are rejected. No shared controller or state-engine rewrite was needed.

The private VPS dispatcher advances one canonical step with the existing lease, durable target claim, receipt store and controller. It recovers the encrypted gate at its original operation, independently reads later provider and mounted evidence, and holds an uncertain effect without redispatch. The same dispatcher completed all 20 checkpoints for two compatible fixture candidates with distinct source and image identities. The private transport exercised the actual image dispatch and native archive operation in isolation, and independently refused wrong instance, deployment, artifact, volume, authority and payload.

The packaged fixed image dispatch accepts typed requests and independently verifies a short-lived Ed25519 grant linked to the exact target, deployment, instance, role, image, volume and canonical operation identity. It hashes the request payload, checks current policy at each native effect and uses a deterministic UUID projection only for legacy archive naming. The full operation hash remains in the evidence. It exposes native keeper and renewal settlement reads. A protected fixed-module shim supports predecessor suspension for a schema-213 incumbent without the new package, after separate approval and positive pin checks.

Partial keeper publication, unsettled renewal, revocation, image mismatch, expired signer and a provider timeout without sufficient evidence hold the original operation. The schema-213 settlement reader keeps the actual partial record digests traceable and never mutates data to resolve them. The original irreversible database marker is preserved.

Earlier reported totals referred to different commands. The 57-test focused run used the private adapter, code-only provider, runtime bindings, hosted prerequisites and schema-213 wiring suites. The 63-test publication run added the six shareable schema-213 admission/renewal cases also represented in the private wiring suite. Neither earlier total included a hosted image build.

The V2 checkpoint ran 106 test executions: the same six repeated image cases, plus the versioned procedure/controller/state suites, exact-instance transport cases, signed authority, scheduler readback and the end-to-end fixture V2 scenarios. Private host code and its tests remain on the VPS. The shared source's focused subset can be run with:

```sh
node --test scripts/platform/release-{attempt-state,procedure,controller}.test.cjs scripts/platform/combined-213-{same-schema,operation-authority}.test.cjs
```

Local integration uses real state files, operation receipts, lineage/signatures, image dispatch and volume locks with fixture keys and simulated provider/native boundaries. Follow the exact scoped exercise in [HOSTED-CODE-ONLY-ACCEPTANCE.md](HOSTED-CODE-ONLY-ACCEPTANCE.md). The next authorization request can be limited to that isolated exercise. Its first gates are exact package/image build qualification, private policy and transport provisioning, and verification of the provider's actual executed gate on retained-image redeploy. Production readiness requires that evidence and a separate release decision.
