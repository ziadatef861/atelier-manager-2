# Migration validation

Status: shared migration tool and fixture tests implemented; production import wizard/baseline sync are not complete. Live v1 was not migrated or modified.

Source: verified v1.0.15 backup, schema 5. A test fixture was derived from that real backup; customer/account/audit text was anonymized while financial records and row counts were preserved. It contains 350 items and one order. Tests validate integrity, all source-table counts, ledger totals by class/method, all eight financial report outputs, booking blocked ranges, deterministic id_map entries, repeat-safe import, credential reset and unchanged source bytes. Modified/unverified input is rejected.

Input must be the verified backup folder with verification.json and SHA256SUMS.json; the tool reads data/atelier.sqlite, never the live profile. Import uses an in-memory SQLite image and an encrypted staging vault, validated before promotion. SQLite's documented WAL deserialize header adjustment is applied only to the memory copy: https://www.sqlite.org/c3ref/deserialize.html .

Photo originals/overflow are retained encrypted in migration archives. Recompression, overflow visibility/filtering and validation against a real photo-heavy fixture remain unfinished. No photo references existed in the supplied live database. No production baseline has been pushed to any server.

In 2.0.1, staging advances to schema 6 and assigns existing account usernames without changing user IDs. All business-table counts remain exact. The schema_migrations metadata table intentionally gains the new version record; validation checks the target supported schema separately. Shared and desktop migration execution now use the same runner.
