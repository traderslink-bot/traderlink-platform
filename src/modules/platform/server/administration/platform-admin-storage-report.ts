import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, normalize } from "node:path";

const MAX_REPORT_BYTES = 512 * 1024;
const MAX_SAMPLES = 13;
const MAX_OBJECTS = 2048;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]{0,127}$/u;
const DIGEST = /^[a-f0-9]{64}$/u;
const UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

type Sample = Readonly<{
  snapshotCapturedAtUtc: string;
  measuredAtUtc: string;
  schemaSha256: string;
  migrationCount: number;
  pageSize: number;
  databaseBytes: number;
  freelistBytes: number;
  btreeBytes: number;
  unattributedBytes: number;
}>;
type TableSize = Readonly<{ name: string; tableBytes: number; indexBytes: number; totalBytes: number }>;
export type PlatformAdminStorageReport = Readonly<{
  latest: Sample;
  history: readonly Sample[];
  tables: readonly TableSize[];
  internalBytes: number;
  freshness: "fresh" | "stale";
}>;
export type PlatformAdminStorageReportResult =
  | Readonly<{ status: "available"; report: PlatformAdminStorageReport }>
  | Readonly<{ status: "not_collected" | "unavailable" }>;

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_report_object");
  return value as Record<string, unknown>;
}
function number(value: unknown, minimum = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) throw new Error("invalid_report_number");
  return value;
}
function timestamp(value: unknown): string {
  if (typeof value !== "string" || !UTC.test(value) || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString() !== value) throw new Error("invalid_report_timestamp");
  return value;
}
function identifier(value: unknown): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new Error("invalid_report_identifier");
  return value;
}
function parseSample(input: unknown, now: number): Sample {
  const row = object(input);
  const snapshotCapturedAtUtc = timestamp(row.snapshotCapturedAtUtc);
  const measuredAtUtc = timestamp(row.measuredAtUtc);
  if (Date.parse(snapshotCapturedAtUtc) > Date.parse(measuredAtUtc) || Date.parse(measuredAtUtc) > now) {
    throw new Error("invalid_report_chronology");
  }
  const schemaSha256 = row.schemaSha256;
  if (typeof schemaSha256 !== "string" || !DIGEST.test(schemaSha256)) throw new Error("invalid_report_schema");
  const migrationCount = number(row.migrationCount, 1);
  const pageSize = number(row.pageSize, 512);
  if (pageSize > 65536 || (pageSize & (pageSize - 1)) !== 0) throw new Error("invalid_report_page_size");
  const databaseBytes = number(row.databaseBytes, pageSize);
  const freelistBytes = number(row.freelistBytes);
  const btreeBytes = number(row.btreeBytes, pageSize);
  if ([databaseBytes, freelistBytes, btreeBytes].some(value => value % pageSize !== 0) ||
      freelistBytes > databaseBytes || btreeBytes > databaseBytes - freelistBytes) {
    throw new Error("invalid_report_page_accounting");
  }
  return Object.freeze({ snapshotCapturedAtUtc, measuredAtUtc, schemaSha256, migrationCount,
    pageSize, databaseBytes, freelistBytes, btreeBytes, unattributedBytes: databaseBytes - freelistBytes - btreeBytes });
}

// 2026-11-30 23:30 EST — Validate and project only aggregate data. Report validity is not backup or deployment authorization.
export function parsePlatformAdminStorageReport(input: unknown, now = new Date()): PlatformAdminStorageReport {
  const raw = object(input);
  if (!Number.isFinite(now.getTime()) || raw.version !== 1 || raw.source !== "offline_snapshot" ||
      !Array.isArray(raw.samples) || raw.samples.length < 1 || raw.samples.length > MAX_SAMPLES ||
      !Array.isArray(raw.latestObjects) || raw.latestObjects.length < 1 || raw.latestObjects.length > MAX_OBJECTS) {
    throw new Error("invalid_storage_report");
  }
  const history = raw.samples.map((sample: unknown) => parseSample(sample, now.getTime()));
  for (let i = 1; i < history.length; i++) {
    if (history[i].snapshotCapturedAtUtc <= history[i - 1].snapshotCapturedAtUtc ||
        history[i].measuredAtUtc <= history[i - 1].measuredAtUtc) throw new Error("invalid_report_history_order");
  }
  const latest = history[history.length - 1];
  const names = new Set<string>();
  const tables = new Map<string, { tableBytes: number; indexBytes: number }>();
  let total = 0;
  let internalBytes = 0;
  for (const inputRow of raw.latestObjects) {
    const row = object(inputRow);
    const name = identifier(row.name);
    const type = row.type;
    const table = identifier(row.table);
    const bytes = number(row.bytes, latest.pageSize);
    if (names.has(name) || bytes % latest.pageSize !== 0 || bytes > latest.btreeBytes - total ||
        (type !== "table" && type !== "index" && type !== "internal") ||
        (type === "table" && name !== table)) throw new Error("invalid_report_btree");
    names.add(name);
    total += bytes;
    if (type === "internal") { internalBytes += bytes; continue; }
    const allocation = tables.get(table) ?? { tableBytes: 0, indexBytes: 0 };
    if (type === "table") allocation.tableBytes += bytes;
    else allocation.indexBytes += bytes;
    tables.set(table, allocation);
  }
  if (total !== latest.btreeBytes) throw new Error("incomplete_report_btree");
  const ranked = [...tables].map(([name, sizes]) => Object.freeze({ name, ...sizes,
    totalBytes: sizes.tableBytes + sizes.indexBytes })).sort((a, b) => b.totalBytes - a.totalBytes || a.name.localeCompare(b.name));
  return Object.freeze({ latest, history: Object.freeze(history), tables: Object.freeze(ranked), internalBytes,
    freshness: now.getTime() - Date.parse(latest.snapshotCapturedAtUtc) > WEEK_MS ? "stale" : "fresh" });
}

function privateMode(mode: number, uid: number): boolean {
  return typeof process.getuid === "function" && (uid === process.getuid() || uid === 0) && (mode & 0o077) === 0;
}

// 2026-11-30 23:30 EST — Read at most one bounded private aggregate file; never scan SQLite or create a report on page load.
export function readPlatformAdminStorageReport(databasePath: string, now = new Date()): PlatformAdminStorageReportResult {
  if (!isAbsolute(databasePath) || normalize(databasePath) !== databasePath) return { status: "unavailable" };
  const root = join(dirname(databasePath), "owner-storage-diagnostics");
  const reportPath = join(root, "storage-report.json");
  let fd: number | undefined;
  try {
    const directory = lstatSync(root);
    if (!directory.isDirectory() || realpathSync(root) !== root || !privateMode(directory.mode, directory.uid)) {
      return { status: "unavailable" };
    }
    fd = openSync(reportPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const before = fstatSync(fd);
    if (!before.isFile() || before.nlink !== 1 || !privateMode(before.mode, before.uid) ||
        before.size < 1 || before.size > MAX_REPORT_BYTES) return { status: "unavailable" };
    const buffer = Buffer.alloc(before.size);
    let offset = 0;
    while (offset < buffer.length) {
      const length = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (length === 0) return { status: "unavailable" };
      offset += length;
    }
    const after = fstatSync(fd);
    if (after.size !== before.size || after.mtimeMs !== before.mtimeMs || after.ctimeMs !== before.ctimeMs ||
        after.nlink !== 1) return { status: "unavailable" };
    const report = parsePlatformAdminStorageReport(JSON.parse(buffer.toString("utf8")), now);
    return { status: "available", report };
  } catch (error) {
    return { status: (error as NodeJS.ErrnoException).code === "ENOENT" ? "not_collected" : "unavailable" };
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}
