import { accessSync, constants, existsSync, lstatSync, realpathSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

import {
  TRADERLINK_PLATFORM_JOURNAL_EVIDENCE_VAULT_ROOT_ENV,
  TRADERLINK_PLATFORM_JOURNAL_PROTECTED_STORAGE_ROOTS_JSON_ENV,
} from "@/src/modules/journal/server/imports/journal-evidence-vault";
import { TRADERLINK_PLATFORM_JOURNAL_UPLOAD_STAGING_ROOT_ENV } from "@/src/modules/journal/server/imports/journal-upload-staging";

import { TRADERLINK_PLATFORM_DB_PATH_ENV } from "../database/platform-database-config";
import { readAppliedPlatformMigrations } from "../database/platform-migration-registry";
import { openReadonlyPlatformDatabase } from "../database/open-readonly-platform-database";
import { resolvePlatformBackgroundWorkerMode } from "../runtime/platform-background-worker-mode";
import {
  requirePlatformSingleNodeSqliteStorage,
  TRADERLINK_PLATFORM_SQLITE_SINGLE_NODE_BACKEND,
} from "../database/platform-storage-backend";

export const TRADERLINK_PLATFORM_HOSTED_BACKUP_ROOT_ENV =
  "TRADERLINK_PLATFORM_HOSTED_BACKUP_ROOT" as const;
export const RAILWAY_VOLUME_MOUNT_PATH_ENV = "RAILWAY_VOLUME_MOUNT_PATH" as const;
export const TRADERLINK_PLATFORM_HOSTED_VOLUME_ROOT = "/data" as const;

export type PlatformHostedRuntimeReadiness = Readonly<{
  status: "ready";
  migrationCount: number;
  storage: typeof TRADERLINK_PLATFORM_SQLITE_SINGLE_NODE_BACKEND;
}>;

function requireExactAbsolutePath(
  environment: NodeJS.ProcessEnv,
  key: string,
  expectedPath: string,
): string {
  const configured = environment[key];
  if (
    !configured ||
    configured.trim() !== configured ||
    !isAbsolute(configured) ||
    resolve(configured) !== resolve(expectedPath)
  ) {
    throw new Error("TRADERLINK_HOSTED_RUNTIME_CONFIGURATION_INVALID");
  }
  return resolve(configured);
}

function requireDirectory(path: string, writable: boolean, privateDirectory = false): void {
  if (
    !existsSync(path) ||
    lstatSync(path).isSymbolicLink() ||
    !lstatSync(path).isDirectory() ||
    resolve(realpathSync(path)) !== resolve(path)
  ) {
    throw new Error("TRADERLINK_HOSTED_RUNTIME_STORAGE_INVALID");
  }
  if (privateDirectory) {
    const metadata = lstatSync(path);
    if ((metadata.mode & 0o777) !== 0o700 ||
      ![0, process.getuid?.()].includes(metadata.uid)) {
      throw new Error("TRADERLINK_HOSTED_RUNTIME_STORAGE_INVALID");
    }
  }
  accessSync(path, constants.R_OK | (writable ? constants.W_OK : 0) |
    (privateDirectory ? constants.X_OK : 0));
}

function requireProtectedBackupRoot(
  environment: NodeJS.ProcessEnv,
  backupRoot: string,
): void {
  const encoded = environment[
    TRADERLINK_PLATFORM_JOURNAL_PROTECTED_STORAGE_ROOTS_JSON_ENV
  ];
  let parsed: unknown;
  try {
    parsed = encoded ? JSON.parse(encoded) : null;
  } catch {
    throw new Error("TRADERLINK_HOSTED_RUNTIME_CONFIGURATION_INVALID");
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 1 ||
    typeof parsed[0] !== "string" ||
    !isAbsolute(parsed[0]) ||
    resolve(parsed[0]) !== backupRoot
  ) {
    throw new Error("TRADERLINK_HOSTED_RUNTIME_CONFIGURATION_INVALID");
  }
}

type ReadinessTimingPhase = "filesystem" | "open" | "ledger" | "close";
let lastSlowReadinessTimingAt = Number.NEGATIVE_INFINITY;

export function verifyPlatformHostedRuntimeReadiness(
  environment: NodeJS.ProcessEnv = process.env,
): PlatformHostedRuntimeReadiness {
  const started = performance.now();
  const durations: Record<ReadinessTimingPhase, number> = { filesystem: 0, open: 0, ledger: 0, close: 0 };
  let phase: ReadinessTimingPhase = "filesystem";
  let phaseStarted = started;
  const next = (value: ReadinessTimingPhase) => {
    const now = performance.now();
    durations[phase] += now - phaseStarted;
    phaseStarted = now;
    phase = value;
  };
  try {
  if (environment.NODE_ENV !== "production") {
    throw new Error("TRADERLINK_HOSTED_RUNTIME_PRODUCTION_REQUIRED");
  }
  requirePlatformSingleNodeSqliteStorage(
    "TRADERLINK_PLATFORM_STORAGE_VALIDATION_FAILED",
    environment,
  );

  const volumeRoot = requireExactAbsolutePath(
    environment,
    RAILWAY_VOLUME_MOUNT_PATH_ENV,
    TRADERLINK_PLATFORM_HOSTED_VOLUME_ROOT,
  );
  requireDirectory(volumeRoot, true);

  // Hosted review uses its own synthetic namespace on the staging volume.
  // Resolve the complete immutable Railway/artifact guard before accepting it.
  const isolatedStaging =
    environment.TRADERLINK_PLATFORM_BACKGROUND_WORKERS_MODE === "disabled_isolated_staging";
  if (isolatedStaging &&
    resolvePlatformBackgroundWorkerMode(environment) !== "disabled_isolated_staging") {
    throw new Error("TRADERLINK_HOSTED_RUNTIME_CONFIGURATION_INVALID");
  }
  if (environment.TRADERLINK_PLATFORM_BACKGROUND_WORKERS_MODE === "disabled_isolated_routine" &&
    (resolvePlatformBackgroundWorkerMode(environment) !== "disabled_isolated_routine" || !environment.TRADERLINK_ROUTINE_WRITER_FD)) {
    throw new Error("TRADERLINK_HOSTED_RUNTIME_CONFIGURATION_INVALID");
  }
  const dataRoot = isolatedStaging
    ? join(volumeRoot, "community-combined-review-20261117")
    : volumeRoot;
  const journalRoot = isolatedStaging ? join(dataRoot, "journal") : dataRoot;
  if (isolatedStaging) {
    requireDirectory(dataRoot, true, true);
    requireDirectory(journalRoot, true, true);
  }
  const databasePath = requireExactAbsolutePath(
    environment,
    TRADERLINK_PLATFORM_DB_PATH_ENV,
    join(dataRoot, isolatedStaging ? "platform.sqlite" : "traderlink-platform.sqlite"),
  );
  const evidenceVaultRoot = requireExactAbsolutePath(
    environment,
    TRADERLINK_PLATFORM_JOURNAL_EVIDENCE_VAULT_ROOT_ENV,
    join(journalRoot, "evidence-vault"),
  );
  const uploadStagingRoot = requireExactAbsolutePath(
    environment,
    TRADERLINK_PLATFORM_JOURNAL_UPLOAD_STAGING_ROOT_ENV,
    join(journalRoot, "upload-staging"),
  );
  const backupRoot = requireExactAbsolutePath(
    environment,
    TRADERLINK_PLATFORM_HOSTED_BACKUP_ROOT_ENV,
    join(dataRoot, "backups"),
  );
  requireDirectory(evidenceVaultRoot, true, isolatedStaging);
  requireDirectory(uploadStagingRoot, true, isolatedStaging);
  requireDirectory(backupRoot, true, isolatedStaging);
  requireProtectedBackupRoot(environment, backupRoot);

  next("open");
  const database = openReadonlyPlatformDatabase({ databasePath, environment });
  next("ledger");
  const migrationCount = readAppliedPlatformMigrations(database).length;
  next("close");
  database.close();

  return Object.freeze({
    migrationCount,
    status: "ready" as const,
    storage: TRADERLINK_PLATFORM_SQLITE_SINGLE_NODE_BACKEND,
  });
  } finally {
    try {
      const now = performance.now();
      durations[phase] += now - phaseStarted;
      const elapsed = now - started;
      if (elapsed >= 1_000 && now - lastSlowReadinessTimingAt >= 60_000) {
        lastSlowReadinessTimingAt = now;
        console.info("health_readiness_timing", {
          total_ms: Math.round(elapsed), filesystem_ms: Math.round(durations.filesystem),
          readonly_open_ms: Math.round(durations.open), ledger_ms: Math.round(durations.ledger),
          close_ms: Math.round(durations.close),
        });
      }
    } catch { /* Diagnostics cannot change readiness success or failure. */ }
  }
}
