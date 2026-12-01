import argparse
import json
import os
import sqlite3
import stat
import time
from pathlib import Path


def regular_file(path):
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or path.resolve() != path:
        raise ValueError("Expected a regular file at an absolute, non-symlink path")
    return info


def sizes(info):
    return {"apparent_bytes": info.st_size, "allocated_bytes": info.st_blocks * 512}


def file_report(database):
    report = {"mode": "file_metadata_only", "files": {"main": sizes(regular_file(database))}}
    for label, suffix in (("wal", "-wal"), ("shm", "-shm"), ("journal", "-journal")):
        path = Path(str(database) + suffix)
        try:
            report["files"][label] = sizes(regular_file(path))
        except FileNotFoundError:
            report["files"][label] = None
    fs = os.statvfs(database.parent)
    report["filesystem"] = {"capacity_bytes": fs.f_blocks * fs.f_frsize,
                            "used_bytes": (fs.f_blocks - fs.f_bfree) * fs.f_frsize,
                            "available_bytes": fs.f_bavail * fs.f_frsize}
    return report


def snapshot_report(database, snapshot):
    live = regular_file(database)
    before = regular_file(snapshot)
    if (live.st_dev, live.st_ino) == (before.st_dev, before.st_ino):
        raise ValueError("Snapshot must not be the live database or a hard link to it")
    for suffix in ("-wal", "-shm", "-journal"):
        if os.path.lexists(str(snapshot) + suffix):
            raise ValueError("Snapshot has a sidecar; require a standalone offline database")
    deadline = time.monotonic() + 90
    connection = sqlite3.connect(snapshot.as_uri() + "?mode=ro&immutable=1", uri=True)
    try:
        connection.execute("PRAGMA query_only=ON")
        connection.set_progress_handler(lambda: int(time.monotonic() > deadline), 1000)
        page_size = connection.execute("PRAGMA page_size").fetchone()[0]
        page_count = connection.execute("PRAGMA page_count").fetchone()[0]
        free_count = connection.execute("PRAGMA freelist_count").fetchone()[0]
        owners = {name: (kind, table) for name, kind, table in connection.execute(
            "SELECT name,type,tbl_name FROM sqlite_schema WHERE type IN ('table','index')")}
        rows = []
        tables = {}
        for name, allocated, payload, unused in connection.execute(
            "SELECT name,pgsize,payload,unused FROM dbstat WHERE aggregate=TRUE"):
            kind, table = owners.get(name, ("internal", name))
            rows.append({"name": name, "type": kind, "table": table, "bytes": allocated,
                         "payload_bytes": payload, "unused_bytes": unused})
            tables[table] = tables.get(table, 0) + allocated
        if not rows:
            raise ValueError("DBSTAT aggregate results unavailable; no size attribution")
        after = regular_file(snapshot)
        if (before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns) != (
                after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns):
            raise ValueError("Snapshot changed during analysis; discard results")
        if any(os.path.lexists(str(snapshot) + suffix) for suffix in ("-wal", "-shm", "-journal")):
            raise ValueError("Snapshot sidecar appeared during analysis; discard results")
        return {"mode": "offline_snapshot_only", "file": sizes(after),
                "page_size": page_size, "page_count": page_count,
                "freelist_pages": free_count, "freelist_bytes": free_count * page_size,
                "btree_bytes": sum(row["bytes"] for row in rows),
                "tables_with_indexes": sorted(({"table": table, "bytes": size}
                    for table, size in tables.items()), key=lambda row: -row["bytes"]),
                "objects": sorted(rows, key=lambda row: -row["bytes"])}
    finally:
        connection.close()


def main():
    parser = argparse.ArgumentParser(description="Read-only SQLite storage metadata; no row values, changes, or backups.")
    parser.add_argument("database", type=Path, help="Absolute path to the live database; only stat is used on this file")
    parser.add_argument("--offline-snapshot", type=Path, help="Existing verified standalone copy, never a live or writable DB")
    parser.add_argument("--confirm-offline", action="store_true", help="Attest the snapshot is stable and isolated from all writers")
    args = parser.parse_args()
    if bool(args.offline_snapshot) != args.confirm_offline:
        parser.error("Snapshot analysis requires --offline-snapshot and --confirm-offline together")
    try:
        result = snapshot_report(args.database, args.offline_snapshot) if args.offline_snapshot else file_report(args.database)
        print(json.dumps(result, indent=2))
    except (OSError, sqlite3.Error, ValueError) as exc:
        parser.exit(1, "Storage audit refused or failed: " + type(exc).__name__ + "\n")


if __name__ == "__main__":
    main()
