# Stock Analysis earnings database cutover

The VPS Company Data Gateway stores earnings dates, entries, and the last successful check in its existing Company Details SQLite database. A confirmed zero-entry weekday has a date record. Writes add complete, validated dates in one transaction and leave existing dates intact. The existing calendar read route switches to Stock Analysis after the first successful import. It reports which dates are covered and returns names and estimates from the stored rows.

The scheduled scraper keeps its existing ten-minute timer. It checks the database before requesting Stock Analysis. After success it waits at least seven days. A transport failure leaves the stored data intact and the next eligible timer check can retry. Each weekly download yields one batch containing missing dates only. Existing HTTP cooldown and Shifter handling are preserved.

## Release sequence

1. Stop the Stock Analysis timer while moving its writer. Keep the live snapshot and pre-change gateway package. Verify the exact gateway build, existing storage identity and available disk space with the Release Coordinator.
2. Restart the gateway with `TRADERLINK_COMPANY_EARNINGS_SOCKET` pointing to an owner-only runtime directory. On this VPS use `%t/traderlink-company-earnings/collector.sock` with `RuntimeDirectory=traderlink-company-earnings` and `RuntimeDirectoryMode=0700`. The gateway uses the same SQLite file. Keep profile, Company Details and scanner readers on the same process.
3. Run the updated scraper on the VPS with `--db-socket <socket> --seed-json <current.json>`. It compares every source row and per-date count returned by the database with the saved file. Repeating the import is safe. The existing calendar API uses the database after this import.
4. Update the scraper service to pass `--db-socket <socket>` with its existing `--refresh` directory and Auto mode. Re-enable its existing timer. Verify the service skips upstream collection while the seeded timestamp is current.
5. Release the matching calendar UI and check the signed-in Month, Week and Day views, the Stock Analysis source label, and the original Company Details service. Include a covered zero-result day and an uncovered day. Confirm the ordinary calendar API reads stored data.
6. Run `--verify-json` against the old runtime `current.json` again. After the new reader and timer are healthy and the exact row and date comparison passes, remove the standalone runtime JSON the owner approved for removal. The private preview exports and earlier recovery evidence are separate files.

Only the VPS gateway writes the company database. Its import socket is filesystem-protected and is not exposed on the public HTTP listener. Railway continues to read the same VPS calendar API route.
