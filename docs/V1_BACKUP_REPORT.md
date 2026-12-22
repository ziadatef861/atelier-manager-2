# V1 backup report

```json
{
  "version": "1.0.15",
  "commit": null,
  "source": "D:\\Work\\Elavera Ateilier",
  "live_profile": "C:\\Users\\Ziad_Atef\\AppData\\Roaming\\Atelier Manager",
  "backup": "D:\\Work\\Elavera Ateilier 2.0\\backups\\v1-pre-2.0-20261118T001349Z",
  "restored_to": "C:\\Users\\ZIAD_A~1\\AppData\\Local\\Temp\\atelier-v1-restore-bsc6d2ne",
  "integrity": [
    [
      "ok"
    ]
  ],
  "restore_integrity": [
    [
      "ok"
    ]
  ],
  "row_counts": {
    "schema_migrations": 5,
    "users": 2,
    "employees": 0,
    "settings": 0,
    "categories": 4,
    "items": 350,
    "item_photos": 0,
    "item_status_events": 0,
    "customers": 1,
    "appointments": 0,
    "orders": 1,
    "order_lines": 1,
    "bookings": 1,
    "installments": 0,
    "fees": 0,
    "ledger_entries": 2,
    "expenses": 0,
    "commission_entries": 0,
    "attendance": 0,
    "salary_records": 0,
    "tasks": 1,
    "reminder_log": 1,
    "audit_log": 10,
    "backup_log": 4,
    "counters": 2
  },
  "row_counts_match": true,
  "missing_photos": [],
  "photos_match": true,
  "verified": true
}
```

Source is not a Git repository. Complete v1-tree-before.json records all original files. v1-source-before.json separately records 115 source, root, documentation, configuration and test files. Source snapshot and latest installer are in app; dependencies and historical artifacts also remain in the supplied complete ZIP.

Live profile copied while no Atelier process was running. Original WAL/SHM copied to data-raw. SQLite backup API produced data/atelier.sqlite after WAL recovery on a copy only. Settings, logs, photos, existing backups and browser preferences are included. A temporary SQLite connection delayed cleanup of consistent.sqlite; the process has exited, and that additional consistent snapshot is retained.

Isolated npm run verify PASS: lint, strict typecheck, 174 tests in 21 files and production build. See v1-baseline.log. Original source/data were never opened for writing.

Final recheck: 26,813 original files compared by SHA-256 with no additions, changes or missing files (`v1-final-hash-check.json`). A second isolated v1 verification passed lint, typecheck, 174 tests and production build (`../../.verification/v1-final.log`).

After the 2.0.1 account changes, v1 verification passed again (174 tests plus build; `../../.verification/v1-accounts-final.log`) and a fresh full 26,813-file SHA-256 comparison again found no changes, additions or missing files.
