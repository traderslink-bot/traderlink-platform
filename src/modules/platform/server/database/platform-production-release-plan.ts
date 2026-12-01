import {
  calculatePlatformMigrationChecksum,
  isLowercaseSha256,
  type PlatformMigration,
} from "./platform-migration-contract";
import {
  validateAppliedPlatformMigrationPrefix,
  type AppliedPlatformMigrationRow,
} from "./platform-migration-registry";

export type ReleaseMigrationIdentity = Readonly<{
  migrationId: string;
  executionOrder: number;
  checksumSha256: string;
  requiresForeignKeysDisabled: boolean;
}>;

export type ReleaseCompatibilityReview = Readonly<{
  sourceCommit: string;
  predecessorSchemaSha256: string;
  targetSchemaSha256: string;
  pending: readonly ReleaseMigrationIdentity[];
  classification: "compatible" | "high_risk";
}>;

export type ProductionReleasePlan = Readonly<{
  sourceCommit: string;
  currentMigrationCount: number;
  targetMigrationCount: number;
  pending: readonly ReleaseMigrationIdentity[];
  category: "standard_candidate" | "compatible_candidate" | "high_risk_or_unclassified";
  reviewBinding: "not_required_for_schema_only" | "matches" | "missing_or_mismatched";
  targetSchemaSha256: string | null;
  requiresMigration: boolean;
  requiresRecoveryPreparation: boolean;
  requiresAdditionalReview: boolean;
  productionAuthorized: false;
}>;

function sameMigration(left: ReleaseMigrationIdentity, right: ReleaseMigrationIdentity): boolean {
  return left.migrationId === right.migrationId &&
    left.executionOrder === right.executionOrder &&
    left.checksumSha256 === right.checksumSha256 &&
    left.requiresForeignKeysDisabled === right.requiresForeignKeysDisabled;
}

// 2026-11-30 23:13 EST — Advisory planning only; does not open SQLite,
// authorize writes, verify signatures, acquire a release lock or execute a deployment.
export function planPlatformProductionRelease(input: Readonly<{
  sourceCommit: string;
  observedSchemaSha256: string;
  applied: readonly AppliedPlatformMigrationRow[];
  manifest: readonly PlatformMigration[];
  compatibilityReview?: ReleaseCompatibilityReview;
}>): ProductionReleasePlan {
  if (!/^[0-9a-f]{40}$/u.test(input.sourceCommit) ||
      !isLowercaseSha256(input.observedSchemaSha256) || input.applied.length === 0) {
    throw new Error("PRODUCTION_RELEASE_OBSERVATION_INVALID");
  }
  const manifest = validateAppliedPlatformMigrationPrefix(input.applied, input.manifest);
  if (input.applied.at(-1)?.post_schema_sha256 !== input.observedSchemaSha256) {
    throw new Error("PRODUCTION_RELEASE_SCHEMA_OBSERVATION_MISMATCH");
  }
  const pending = Object.freeze(manifest.slice(input.applied.length).map((migration) => Object.freeze({
    migrationId: migration.migrationId,
    executionOrder: migration.executionOrder,
    checksumSha256: calculatePlatformMigrationChecksum(migration),
    requiresForeignKeysDisabled: migration.requiresForeignKeysDisabled === true,
  })));
  const review = input.compatibilityReview;
  const matches = review !== undefined &&
    review.sourceCommit === input.sourceCommit &&
    review.predecessorSchemaSha256 === input.observedSchemaSha256 &&
    isLowercaseSha256(review.targetSchemaSha256) &&
    (review.classification === "compatible" || review.classification === "high_risk") &&
    review.pending.length === pending.length &&
    pending.every((migration, index) => sameMigration(migration, review.pending[index]));
  const requiresMigration = pending.length > 0;
  const compatible = requiresMigration && matches && review.classification === "compatible" &&
    pending.every((migration) => !migration.requiresForeignKeysDisabled);
  const category = !requiresMigration ? "standard_candidate" :
    compatible ? "compatible_candidate" : "high_risk_or_unclassified";
  return Object.freeze({
    sourceCommit: input.sourceCommit,
    currentMigrationCount: input.applied.length,
    targetMigrationCount: manifest.length,
    pending,
    category,
    reviewBinding: !requiresMigration ? "not_required_for_schema_only" :
      matches ? "matches" : "missing_or_mismatched",
    targetSchemaSha256: !requiresMigration ? input.observedSchemaSha256 :
      matches ? review.targetSchemaSha256 : null,
    requiresMigration,
    requiresRecoveryPreparation: requiresMigration,
    requiresAdditionalReview: category === "high_risk_or_unclassified",
    productionAuthorized: false,
  });
}
