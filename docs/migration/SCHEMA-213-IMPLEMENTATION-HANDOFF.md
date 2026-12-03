# Schema-213 code-only implementation checkpoint

The isolated source now includes the schema-213 gate, native same-schema admission and inventory renewal/readback. The shared release controller and canonical V1 procedure were left untouched.

| Layer | Source and behavior |
|---|---|
| Private gate | `schema213-gate.cjs` renders the established private listener with a schema-213-specific signed grant domain and existing image qualification. It binds the exact deployment, role, no-volume image proof, fresh challenge and deadlines. The runtime adapter selects it for the schema-213 contract. |
| Image packaging | `Dockerfile` and `scripts/platform/build-combined-213-release-20261130.cjs` package the native module and pin it in the image role. An explicit isolated build target can stamp a distinct target tuple. The default role remains unchanged. |
| Pre-deployment | `scripts/platform/combined-213-image-predeploy-20261130.cjs` verifies the reviewed target against both image and runtime metadata. It retains the existing proof, installed file pins, ABI and volume fences. |
| Admission | `scripts/platform/combined-213-same-schema-20261130.cjs` validates the original marker, archive, approval, independent source/account evidence, unchanged structure and ledger. `armSameSchemaKeeper` prepares admission and atomically publishes the native keeper envelope under the existing volume protocol lock. The original irreversible marker remains in place. |
| Canonical policy | `scripts/platform/combined-213-readonly-verifier-20261130.cjs` can reuse a validated native lease. It still runs its existing canonical qualification path. |
| Recovery renewal | The same schema-213 module verifies the signed review and backup formats, unchanged lineage, finite deadlines and prior recovery references; publishes the new backup, qualification and matching activation; and commits the renewal head only after complete inline settlement. Readback distinguishes completed, missing and partial records without repeating any effect. |

The focused run passed 57 tests. This includes real native protocol lock and keeper admission calls against isolated files, cryptographic grant verification and signed inventory tests, plus simulated SQLite qualification and provider effects. No image build, GitHub publish, workflow activation, Railway change or production action was performed.

Hosted acceptance remains separate. Build and qualify the exact isolated image, wire the private authenticated exact-instance transport to the packaged operations and test actual canonical SQLite and Railway behavior. The current V1 private runtime must receive explicit exact-instance methods for predecessor suspension, keeper readback, arm, renewal and independent settlement. Pin the approved transport and enforce the existing host lease and owner authority when dispatching. A schema-213 predecessor built before this repackaging needs an explicitly reviewed suspension path through the existing mounted control module. Do not assume it already contains the new entry point.

The supported build target override, safe test setup, acceptance receipts and remaining hosted gates are in [HOSTED-CODE-ONLY-ACCEPTANCE.md](HOSTED-CODE-ONLY-ACCEPTANCE.md). Preserve both the [V2 integration contract](CODE-ONLY-V2.md) and V1 compatibility. Do not include private signer custody, the gate renderer or provider operational code in a public change.
