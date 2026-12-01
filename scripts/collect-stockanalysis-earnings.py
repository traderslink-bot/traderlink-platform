#!/usr/bin/env python3
"""Collect a bounded Stock Analysis earnings preview on demand."""

import argparse
import csv
import fcntl
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import json
from math import isfinite
from http.client import HTTPConnection, HTTPException
import os
from pathlib import Path
import re
import stat
import socket
import subprocess
import tempfile
from time import sleep
from urllib.parse import urlencode, urlsplit
from zoneinfo import ZoneInfo


CALENDAR = "https://stockanalysis.com/stocks/earnings-calendar/"
DATA_URL = "https://stockanalysis.com/_api/endpoints/earnings-calendar"
MAX_RESPONSE_BYTES = 5_000_000
PROXY_SECRET = Path.home() / ".config/traderlink/proxies/shifter-fundamentals-20261129.proxy"
CONNECTION_ERRORS = {5, 6, 7, 18, 28, 52, 55, 56, 92}
REFRESH_INTERVAL = timedelta(days=7)
FIELDS = ("date", "ticker", "company_name", "reports", "revenue_est", "eps_est")
REPORTS = {"bmo": "Before Open", "amc": "After Close", None: "-", "": "-", "-": "-"}
TICKER = re.compile(r"[A-Z0-9][A-Z0-9./-]{0,23}")


class CalendarRequestError(ValueError):
    def __init__(self, message, *, connection_failure=False, retry_until=None):
        super().__init__(message)
        self.connection_failure = connection_failure
        self.retry_until = retry_until


def proxy_config(secret_path):
    try:
        with os.fdopen(os.open(secret_path, os.O_RDONLY | os.O_NOFOLLOW), "r", encoding="utf-8") as secret:
            details = os.fstat(secret.fileno())
            if not stat.S_ISREG(details.st_mode) or details.st_uid != os.getuid() or details.st_mode & 0o777 != 0o600:
                raise ValueError("The proxy credential file must be owner-only")
            url = secret.read(4097).strip()
        endpoint = urlsplit(url)
        if (len(url) > 4096 or any(ord(char) < 32 for char in url) or endpoint.scheme not in ("http", "https")
                or not endpoint.hostname or not endpoint.port or not endpoint.username or not endpoint.password
                or endpoint.path not in ("", "/") or endpoint.query or endpoint.fragment):
            raise ValueError("Invalid proxy configuration")
    except (OSError, ValueError):
        raise CalendarRequestError("The private Shifter configuration is unavailable or invalid") from None
    return f"proxy = {json.dumps(url, ensure_ascii=False)}\n".encode()


def retry_deadline(hint, now):
    if re.fullmatch(r"[0-9]{1,9}", hint):
        return now + timedelta(seconds=max(60, int(hint)))
    try:
        date_hint = parsedate_to_datetime(hint)
        if date_hint.tzinfo is not None:
            return max(now + timedelta(seconds=60), date_hint.astimezone(timezone.utc))
    except (ValueError, TypeError, OverflowError):
        pass
    return now + timedelta(hours=1)


def fetch_calendar_response(proxy=None):
    command = ["curl", "--disable", "--silent", "--max-time", "20",
               "--max-filesize", str(MAX_RESPONSE_BYTES), "--noproxy", "*" if proxy is None else "",
               "--write-out", "\n%{http_code}\n%{http_connect}\n%{content_type}\n%header{retry-after}"]
    if proxy is not None:
        command += ["--config", "-"]
    try:
        result = subprocess.run(command + [DATA_URL], input=proxy, capture_output=True, timeout=22)
    except subprocess.TimeoutExpired:
        raise CalendarRequestError("Calendar connection timed out", connection_failure=True) from None

    fields = result.stdout.rsplit(b"\n", 4)
    if len(fields) != 5 or not all(re.fullmatch(rb"[0-9]{3}", value) for value in fields[1:3]):
        raise CalendarRequestError(f"Calendar client failed (curl {result.returncode})")
    data, http, connect, content_type, retry_after = fields
    code, tunnel = int(http), int(connect)
    if code == 403 or tunnel == 403:
        raise CalendarRequestError("The calendar request was refused (HTTP 403)")
    if code == 429 or tunnel == 429:
        hint = retry_after.decode("ascii", errors="ignore").strip()
        delay = f" Retry-After: {hint}." if re.fullmatch(r"[A-Za-z0-9,: -]{1,80}", hint) else ""
        raise CalendarRequestError("The calendar request was rate limited (HTTP 429)." + delay,
                                   retry_until=retry_deadline(hint, datetime.now(timezone.utc)))
    if tunnel == 407:
        raise CalendarRequestError("Shifter rejected the proxy credentials (HTTP 407)")
    if result.returncode:
        connection_failure = result.returncode in CONNECTION_ERRORS and code in (0, 200) and tunnel in (0, 200, 502, 503, 504)
        raise CalendarRequestError(f"Calendar connection failed (curl {result.returncode})",
                                   connection_failure=connection_failure)
    if code != 200 or not re.fullmatch(rb"application/json(?:;.*)?", content_type):
        raise CalendarRequestError(f"The source did not return a usable calendar response (HTTP {code})")
    if len(data) > MAX_RESPONSE_BYTES:
        raise CalendarRequestError("The calendar response exceeded its size limit")
    return data


def fetch_via_shifter(secret_path):
    proxy = proxy_config(secret_path)
    try:
        return fetch_calendar_response(proxy)
    except CalendarRequestError as error:
        if not error.connection_failure:
            raise
        sleep(2)
        return fetch_calendar_response(proxy)


def read_calendar(connection="auto", secret_path=PROXY_SECRET):
    if connection == "shifter":
        data = fetch_via_shifter(secret_path)
    else:
        try:
            data = fetch_calendar_response()
        except CalendarRequestError as error:
            if connection != "auto" or not error.connection_failure:
                raise
            data = fetch_via_shifter(secret_path)
    payload = json.loads(data)
    if not isinstance(payload, dict) or payload.get("status") != 200 or not isinstance(payload.get("data"), dict):
        raise ValueError("The calendar response was unavailable")
    return payload["data"]


def weekdays(start, end):
    return [
        day.isoformat()
        for offset in range((end - start).days + 1)
        if (day := start + timedelta(days=offset)).weekday() < 5
    ]


def index_days(days, requested, label):
    if not isinstance(days, list):
        raise ValueError(f"Missing {label} from the source")
    indexed = {}
    for entry in days:
        if not isinstance(entry, dict) or not isinstance(entry.get("date"), str):
            raise ValueError(f"Invalid entry in {label}")
        day = entry["date"]
        if day not in requested:
            continue
        if day in indexed or type(entry.get("count")) is not int or entry["count"] < 0:
            raise ValueError(f"Invalid or duplicate {label} count for {day}")
        indexed[day] = entry
    return indexed


def estimate(value, day, ticker, name):
    if value is None or (type(value) in (int, float) and isfinite(value)):
        return value
    raise ValueError(f"Invalid {name} estimate for {ticker} on {day}")


def checked_rows(calendar, requested):
    days = index_days(calendar.get("days"), requested, "date header")
    weeks = calendar.get("weeks")
    if not isinstance(weeks, list) or any(not isinstance(week, dict) or not isinstance(week.get("days"), list) for week in weeks):
        raise ValueError("Missing weekly detail from the source")
    details = index_days([day for week in weeks for day in week["days"]], requested, "date detail")

    rows = []
    counts = {}
    for day in requested:
        if day not in days or day not in details:
            raise ValueError(f"Requested weekday missing from the source: {day}")
        expected = days[day]["count"]
        source_rows = details[day].get("symbols")
        if source_rows is None and expected == 0:
            source_rows = []
        if not isinstance(source_rows, list) or details[day]["count"] != expected or len(source_rows) != expected:
            raise ValueError(f"Row count differs from the source date header for {day}")

        tickers = set()
        for entry in source_rows:
            if not isinstance(entry, dict):
                raise ValueError(f"Invalid company row for {day}")
            ticker, name, timing = entry.get("s"), entry.get("n"), entry.get("t")
            if not isinstance(ticker, str) or not TICKER.fullmatch(ticker) or ticker in tickers:
                raise ValueError(f"Invalid or duplicate ticker for {day}")
            if not isinstance(name, str) or not name.strip():
                raise ValueError(f"Missing company name for {ticker} on {day}")
            if (timing is not None and not isinstance(timing, str)) or timing not in REPORTS:
                raise ValueError(f"Unexpected report timing for {ticker} on {day}")
            tickers.add(ticker)
            rows.append({
                "date": day,
                "ticker": ticker,
                "company_name": name.strip(),
                "reports": REPORTS[timing],
                "revenue_est": estimate(entry.get("r"), day, ticker, "revenue"),
                "eps_est": estimate(entry.get("e"), day, ticker, "EPS"),
            })
        counts[day] = len(tickers)
    return rows, counts


def calendar_summary(start, end, rows, counts):
    return {
        "source": CALENDAR,
        "collected_at_utc": datetime.now(timezone.utc).isoformat(),
        "from": start.isoformat(),
        "to": end.isoformat(),
        "weekday_counts": counts,
        "rows": rows,
    }


def write_preview(destination, start, end, rows, counts):
    if destination.exists() or destination.is_symlink():
        raise FileExistsError("Output directory already exists. Use a new directory for each run.")
    stem = f"earnings-{start.isoformat()}-to-{end.isoformat()}"
    summary = calendar_summary(start, end, rows, counts)
    with tempfile.TemporaryDirectory(prefix=".earnings-preview-", dir=destination.parent) as staging:
        complete = Path(staging) / "complete"
        complete.mkdir(mode=0o700)
        with (complete / f"{stem}.csv").open("w", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        with (complete / f"{stem}.json").open("w", encoding="utf-8") as stream:
            json.dump(summary, stream, ensure_ascii=False, indent=2, allow_nan=False)
            stream.write("\n")
        complete.rename(destination)


def write_json_atomically(path, data):
    with tempfile.TemporaryDirectory(prefix=".earnings-refresh-", dir=path.parent) as staging:
        pending = Path(staging) / path.name
        contents = (json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode("utf-8")
        with pending.open("wb") as stream:
            stream.write(contents)
            stream.flush()
            os.fsync(stream.fileno())
        pending.replace(path)
        parent = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(parent)
        finally:
            os.close(parent)


def missing_dates(calendar, previous, now):
    start = now.astimezone(ZoneInfo("America/Toronto")).date()
    covered = (previous or {}).get("weekday_counts", {})
    if covered:
        start = min(start, date.fromisoformat(min(covered)))
    daily_headers = calendar.get("days")
    if not isinstance(daily_headers, list):
        raise ValueError("Missing date headers from the source")
    available = set()
    for header in daily_headers:
        if not isinstance(header, dict) or not isinstance(header.get("date"), str):
            raise ValueError("Invalid date header from the source")
        published = header["date"]
        day = date.fromisoformat(published)
        if day.isoformat() != published or published in available:
            raise ValueError("Invalid or duplicate date header from the source")
        if day >= start and day.weekday() < 5:
            available.add(published)
    if not available:
        raise ValueError("The source contains no eligible weekdays")
    return sorted(available.difference(covered))


class EarningsDatabaseConnection(HTTPConnection):
    def __init__(self, path):
        super().__init__("localhost", timeout=20)
        self.socket_path = str(path)

    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.settimeout(20)
        self.sock.connect(self.socket_path)


def database_request(socket_path, resource, payload=None):
    connection = EarningsDatabaseConnection(socket_path)
    try:
        if payload is None:
            connection.request("GET", resource)
        else:
            body = json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")
            connection.request("POST", resource, body, {"Content-Type": "application/json"})
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError(f"Company earnings database returned HTTP {response.status}")
        return json.loads(response.read())
    except HTTPException as error:
        raise ValueError("The company earnings database did not complete the request") from error
    finally:
        connection.close()


def seed_database(socket_path, path, verify_only=False):
    with path.open(encoding="utf-8") as stream:
        data = json.load(stream)
    if not verify_only:
        database_request(socket_path, "/append", data)
    stored = database_request(socket_path, "/verify?" + urlencode({"from": data["from"], "to": data["to"]}))
    key = lambda row: (row["date"], row["ticker"])
    covered = data["weekday_counts"]
    stored_counts = {day: count for day, count in stored["weekday_counts"].items() if day in covered}
    stored_rows = [row for row in stored["rows"] if row["date"] in covered]
    if stored_counts != covered or sorted(stored_rows, key=key) != sorted(data["rows"], key=key):
        raise ValueError("The database differs from the saved earnings JSON")
    print(json.dumps({"status": "verified", "rows": len(stored_rows), "weekdays": len(stored_counts)}))


def refresh_snapshot(directory, connection, secret_path, socket_path, force=False):
    with (directory / "refresh.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        now = datetime.now(timezone.utc)
        previous = database_request(socket_path, "/status")
        collected = previous.get("collected_at_utc")
        if not force and collected and datetime.fromisoformat(collected) + REFRESH_INTERVAL > now:
            return
        retry_state = directory / "retry-after.json"
        if retry_state.exists():
            with retry_state.open(encoding="utf-8") as stream:
                retry_until = datetime.fromisoformat(json.load(stream)["retry_until"])
            if retry_until > now:
                print(json.dumps({"status": "deferred_retry", "retry_until": retry_until.isoformat()}))
                return
        try:
            calendar = read_calendar(connection, secret_path)
            requested = missing_dates(calendar, previous, now)
            rows, counts = checked_rows(calendar, requested) if requested else ([], {})
        except CalendarRequestError as error:
            if error.retry_until is not None:
                write_json_atomically(retry_state, {"retry_until": error.retry_until.isoformat()})
            raise
        batch = {"source": CALENDAR, "collected_at_utc": datetime.now(timezone.utc).isoformat(),
                 "rows": rows, "weekday_counts": counts}
        receipt = database_request(socket_path, "/append", batch)
        print(json.dumps({"status": "updated", **receipt}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from", dest="start", type=date.fromisoformat)
    parser.add_argument("--to", dest="end", type=date.fromisoformat)
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--output", type=Path, help="New preview directory on the VPS")
    target.add_argument("--refresh", type=Path, help="Existing private VPS directory for schedule state")
    target.add_argument("--seed-json", type=Path, help="Import and verify a previously saved VPS snapshot")
    target.add_argument("--verify-json", type=Path, help="Compare a saved VPS snapshot with the database")
    parser.add_argument("--db-socket", type=Path, help="Company Gateway's private earnings writer socket")
    parser.add_argument("--connection", choices=("direct", "shifter", "auto"), default="auto",
                        help="Use the VPS, Shifter, or Shifter after a VPS connection failure")
    parser.add_argument("--proxy-file", type=Path, default=PROXY_SECRET, help="Owner-only Shifter credential file")
    parser.add_argument("--force", action="store_true", help="Refresh immediately even when the current snapshot is fresh")
    args = parser.parse_args()

    os.umask(0o077)
    if args.output is None:
        if args.start is not None or args.end is not None:
            parser.error("Database operations determine their own dates")
        if args.db_socket is None:
            parser.error("The database operation requires --db-socket")
        try:
            if args.refresh is not None:
                refresh_snapshot(args.refresh.expanduser().absolute(), args.connection, args.proxy_file,
                                 args.db_socket, args.force)
            else:
                seed_database(args.db_socket, args.seed_json or args.verify_json, verify_only=args.verify_json is not None)
        except (OSError, ValueError) as error:
            parser.exit(1, f"Earnings database operation failed: {error}\n")
        return
    if args.force:
        parser.error("--force is only available with --refresh")
    if args.start is None or args.end is None:
        parser.error("Choose --from and --to for a preview")
    if not 0 <= (args.end - args.start).days <= 92:
        parser.error("Choose a date range between one and 93 calendar days")
    requested = weekdays(args.start, args.end)
    if not requested:
        parser.error("Choose a range with at least one weekday")
    try:
        rows, counts = checked_rows(read_calendar(args.connection, args.proxy_file), requested)
        write_preview(args.output.expanduser().absolute(), args.start, args.end, rows, counts)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Earnings preview failed: {error}\n")
    print(json.dumps({"rows": len(rows), "weekdays": len(counts), "weekday_counts": counts}))


if __name__ == "__main__":
    main()
