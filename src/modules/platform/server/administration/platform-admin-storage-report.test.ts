import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parsePlatformAdminStorageReport, readPlatformAdminStorageReport } from "./platform-admin-storage-report";

const NOW = new Date("2026-11-30T00:00:00.000Z");
function fixture() {
  return {
    version: 1, source: "offline_snapshot",
    samples: [{ snapshotCapturedAtUtc: "2026-11-29T02:00:00.000Z", measuredAtUtc: "2026-11-29T03:00:00.000Z",
      schemaSha256: "a".repeat(64), migrationCount: 213, pageSize: 4096,
      databaseBytes: 40960, freelistBytes: 8192, btreeBytes: 28672 }],
    latestObjects: [
      { name: "orders", type: "table", table: "orders", bytes: 12288 },
      { name: "orders_idx", type: "index", table: "orders", bytes: 8192 },
      { name: "users", type: "table", table: "users", bytes: 4096 },
      { name: "sqlite_schema", type: "internal", table: "sqlite_schema", bytes: 4096 },
    ],
  };
}

describe("cached owner storage reports", () => {
  it("attributes table and index space without double-counting", () => {
    const report = parsePlatformAdminStorageReport(fixture(), NOW);
    expect(report.tables).toEqual([
      { name: "orders", tableBytes: 12288, indexBytes: 8192, totalBytes: 20480 },
      { name: "users", tableBytes: 4096, indexBytes: 0, totalBytes: 4096 },
    ]);
    expect(report.internalBytes).toBe(4096);
    expect(report.latest.unattributedBytes).toBe(4096);
    expect(report.freshness).toBe("fresh");
  });
  it("marks old snapshots stale even if recently scanned", () => {
    const raw = fixture();
    raw.samples[0].snapshotCapturedAtUtc = "2026-11-01T00:00:00.000Z";
    expect(parsePlatformAdminStorageReport(raw, NOW).freshness).toBe("stale");
  });
  it("rejects incorrect byte totals, duplicate objects and invalid history", () => {
    const first = fixture(); first.latestObjects[0].bytes = 4096;
    expect(() => parsePlatformAdminStorageReport(first, NOW)).toThrow();
    const second = fixture(); second.latestObjects[1].name = "orders";
    expect(() => parsePlatformAdminStorageReport(second, NOW)).toThrow();
    const third = fixture(); third.samples.push({ ...third.samples[0] });
    expect(() => parsePlatformAdminStorageReport(third, NOW)).toThrow();
    const fourth = fixture(); fourth.samples[0].freelistBytes = 40960;
    expect(() => parsePlatformAdminStorageReport(fourth, NOW)).toThrow();
    const fifth = fixture(); fifth.samples[0].measuredAtUtc = "2026-12-01T00:00:00.000Z";
    expect(() => parsePlatformAdminStorageReport(fifth, NOW)).toThrow();
  });
  it("discards extra fields rather than passing private input through", () => {
    const raw = { ...fixture(), privatePath: "/not-for-display", secret: "not-for-display" };
    expect(JSON.stringify(parsePlatformAdminStorageReport(raw, NOW)).includes("not-for-display")).toBe(false);
  });
  it("reads only the bounded private report and never opens the database", () => {
    const root = mkdtempSync(join(tmpdir(), "platform-storage-report-"));
    try {
      const db = join(root, "missing.sqlite");
      const dir = join(root, "owner-storage-diagnostics");
      const path = join(dir, "storage-report.json");
      expect(readPlatformAdminStorageReport(db, NOW)).toEqual({ status: "not_collected" });
      mkdirSync(dir, { mode: 0o700 });
      writeFileSync(path, JSON.stringify(fixture()), { mode: 0o600 });
      expect(readPlatformAdminStorageReport(db, NOW).status).toBe("available");
      writeFileSync(path, "not-json");
      expect(readPlatformAdminStorageReport(db, NOW).status).toBe("unavailable");
      writeFileSync(path, Buffer.alloc(512 * 1024 + 1));
      expect(readPlatformAdminStorageReport(db, NOW).status).toBe("unavailable");
      rmSync(path);
      const other = join(root, "other.json");
      writeFileSync(other, JSON.stringify(fixture()), { mode: 0o600 });
      symlinkSync(other, path);
      expect(readPlatformAdminStorageReport(db, NOW).status).toBe("unavailable");
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
