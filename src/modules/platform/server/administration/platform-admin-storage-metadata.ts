import { statfsSync, statSync } from "node:fs";
import { dirname } from "node:path";

type FileMeasurement = Readonly<{ apparentBytes: number | null; allocatedBytes: number | null }>;

function safeBytes(value: number): number | null {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function measureFile(path: string, optional: boolean): FileMeasurement {
  try {
    const stat = statSync(path);
    if (!stat.isFile()) return { apparentBytes: null, allocatedBytes: null };
    return { apparentBytes: safeBytes(stat.size), allocatedBytes: safeBytes(stat.blocks * 512) };
  } catch (error) {
    const absent = optional && (error as NodeJS.ErrnoException).code === "ENOENT";
    return { apparentBytes: absent ? 0 : null, allocatedBytes: absent ? 0 : null };
  }
}

// 2026-11-30 23:13 EST — Metadata only: no SQLite connection, recursive walk,
// copying, hashing, checkpointing or file content reads.
export function readPlatformAdminStorageMetadata(databasePath: string, now = new Date()) {
  const main = measureFile(databasePath, false);
  const wal = measureFile(`${databasePath}-wal`, true);
  const shm = measureFile(`${databasePath}-shm`, true);
  const journal = measureFile(`${databasePath}-journal`, true);
  let volumeTotalBytes: number | null = null;
  let volumeFreeBytes: number | null = null;
  let volumeUsedBytes: number | null = null;
  try {
    const volume = statfsSync(dirname(databasePath));
    volumeTotalBytes = safeBytes(volume.blocks * volume.bsize);
    volumeFreeBytes = safeBytes(volume.bavail * volume.bsize);
    volumeUsedBytes = safeBytes((volume.blocks - volume.bfree) * volume.bsize);
  } catch {
    // 2026-11-30 23:13 EST — Filesystem measurements may be unsupported.
  }
  const unavailable = main.apparentBytes === null || wal.apparentBytes === null ||
    shm.apparentBytes === null || journal.apparentBytes === null ||
    volumeTotalBytes === null || volumeFreeBytes === null || volumeUsedBytes === null;
  return Object.freeze({
    databaseBytes: main.apparentBytes,
    walBytes: wal.apparentBytes,
    volumeTotalBytes,
    volumeFreeBytes,
    note: unavailable ? "Some storage measurements are unavailable on this runtime." : null,
    fileDetails: Object.freeze({
      measuredAtUtc: now.toISOString(),
      databaseAllocatedBytes: main.allocatedBytes,
      walAllocatedBytes: wal.allocatedBytes,
      shmBytes: shm.apparentBytes,
      journalBytes: journal.apparentBytes,
      volumeUsedBytes,
    }),
  });
}
