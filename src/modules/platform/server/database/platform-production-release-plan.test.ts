import { calculatePlatformMigrationChecksum, type PlatformMigration } from "./platform-migration-contract";
import type { AppliedPlatformMigrationRow } from "./platform-migration-registry";
import { planPlatformProductionRelease, type ReleaseCompatibilityReview } from "./platform-production-release-plan";

const sourceCommit = "a".repeat(40);
const observedSchemaSha256 = "b".repeat(64);
const initial: PlatformMigration = {
  migrationId: "0001_initial", moduleNamespace: "platform", executionOrder: 1,
  statements: ["CREATE TABLE example (id INTEGER PRIMARY KEY)"],
};
const next: PlatformMigration = {
  migrationId: "0002_next", moduleNamespace: "platform", executionOrder: 2,
  statements: ["CREATE TABLE other (id INTEGER PRIMARY KEY)"],
};
const applied: readonly AppliedPlatformMigrationRow[] = [{
  migration_id: initial.migrationId, module_namespace: initial.moduleNamespace,
  execution_order: initial.executionOrder, checksum_sha256: calculatePlatformMigrationChecksum(initial),
  post_schema_sha256: observedSchemaSha256, applied_at_utc: "2026-11-30T00:00:00.000Z", sqlite_version: "3.53.0",
}];
const base = { sourceCommit, observedSchemaSha256, applied, manifest: [initial, next] };
const review: ReleaseCompatibilityReview = {
  sourceCommit, predecessorSchemaSha256: observedSchemaSha256, targetSchemaSha256: "c".repeat(64),
  pending: [{ migrationId: next.migrationId, executionOrder: next.executionOrder,
    checksumSha256: calculatePlatformMigrationChecksum(next), requiresForeignKeysDisabled: false }],
  classification: "compatible",
};

describe("advisory production release planning", () => {
  it("identifies an unchanged migration ledger without authorizing deployment", () => {
    const plan = planPlatformProductionRelease({ ...base, manifest: [initial] });
    expect(plan.category).toBe("standard_candidate");
    expect(plan.requiresMigration).toBe(false);
    expect(plan.targetSchemaSha256).toBe(observedSchemaSha256);
    expect(plan.productionAuthorized).toBe(false);
  });
  it("requires additional review for unclassified pending migrations", () => {
    const plan = planPlatformProductionRelease(base);
    expect(plan.category).toBe("high_risk_or_unclassified");
    expect(plan.requiresRecoveryPreparation).toBe(true);
    expect(plan.requiresAdditionalReview).toBe(true);
    expect(plan.pending).toEqual(review.pending);
  });
  it("recognizes only an exact review binding as a compatible candidate", () => {
    const plan = planPlatformProductionRelease({ ...base, compatibilityReview: review });
    expect(plan.category).toBe("compatible_candidate");
    expect(plan.targetSchemaSha256).toBe(review.targetSchemaSha256);
    expect(plan.productionAuthorized).toBe(false);
  });
  it("rejects stale review bindings for a different commit, predecessor or migration checksum", () => {
    for (const mismatch of [
      { ...review, sourceCommit: "d".repeat(40) },
      { ...review, predecessorSchemaSha256: "d".repeat(64) },
      { ...review, pending: [{ ...review.pending[0], checksumSha256: "d".repeat(64) }] },
    ]) {
      expect(planPlatformProductionRelease({ ...base, compatibilityReview: mismatch }).category)
        .toBe("high_risk_or_unclassified");
    }
  });
  it("does not downgrade FK-disabled migrations even with a compatible review label", () => {
    const changed = { ...next, requiresForeignKeysDisabled: true };
    const changedReview = { ...review, pending: [{ ...review.pending[0], requiresForeignKeysDisabled: true }] };
    expect(planPlatformProductionRelease({ ...base, manifest: [initial, changed], compatibilityReview: changedReview }).category)
      .toBe("high_risk_or_unclassified");
  });
  it("preserves explicit high-risk classifications", () => {
    expect(planPlatformProductionRelease({ ...base, compatibilityReview: { ...review, classification: "high_risk" } }).category)
      .toBe("high_risk_or_unclassified");
  });
  it("refuses observed schema drift and an empty ledger", () => {
    expect(() => planPlatformProductionRelease({ ...base, observedSchemaSha256: "d".repeat(64) })).toThrow();
    expect(() => planPlatformProductionRelease({ ...base, applied: [] })).toThrow();
  });
  it("refuses an altered applied migration or an unknown applied suffix", () => {
    expect(() => planPlatformProductionRelease({ ...base, applied: [{ ...applied[0], checksum_sha256: "d".repeat(64) }] })).toThrow();
    expect(() => planPlatformProductionRelease({ ...base, manifest: [] })).toThrow();
  });
});
