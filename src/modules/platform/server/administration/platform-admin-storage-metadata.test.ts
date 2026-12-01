import { mkdtempSync, rmSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readPlatformAdminStorageMetadata } from "./platform-admin-storage-metadata";

const NOW = new Date("2026-11-30T00:00:00.000Z");

describe("owner storage file metadata", () => {
  it("separates main file, WAL and sidecar sizes without opening a database", () => {
    const root = mkdtempSync(join(tmpdir(), "platform-storage-meta-"));
    try {
      const path = join(root, "database.sqlite");
      writeFileSync(path, Buffer.alloc(8192));
      writeFileSync(`${path}-wal`, Buffer.alloc(4096));
      writeFileSync(`${path}-shm`, Buffer.alloc(512));
      const report = readPlatformAdminStorageMetadata(path, NOW);
      expect(report.databaseBytes).toBe(8192);
      expect(report.walBytes).toBe(4096);
      expect(report.fileDetails.shmBytes).toBe(512);
      expect(report.fileDetails.journalBytes).toBe(0);
      expect(report.fileDetails.measuredAtUtc).toBe(NOW.toISOString());
      const allocated = statSync(path).blocks * 512;
      expect(report.fileDetails.databaseAllocatedBytes).toBe(Number.isSafeInteger(allocated) ? allocated : null);
      expect(JSON.stringify(report).includes(root)).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it("distinguishes missing optional files from unavailable measurements", () => {
    const root = mkdtempSync(join(tmpdir(), "platform-storage-meta-"));
    try {
      const path = join(root, "database.sqlite");
      mkdirSync(`${path}-wal`);
      const report = readPlatformAdminStorageMetadata(path, NOW);
      expect(report.databaseBytes).toBe(null);
      expect(report.walBytes).toBe(null);
      expect(report.fileDetails.shmBytes).toBe(0);
      expect(report.note === null).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
