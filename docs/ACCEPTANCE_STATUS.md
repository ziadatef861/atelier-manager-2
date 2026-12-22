# Acceptance status — NOT READY FOR PRODUCTION

The full user request is not complete. Passing foundation tests must not be interpreted as the requested final acceptance gate.

| Area | Status |
|---|---|
| V1 source/build/data located; backup restored and checked | Passed |
| V1 baseline lint/typecheck/174 tests/build in isolated copy | Passed |
| Separate 2.0 source, app ID/profile/protocol/installer identity | Implemented |
| Shared v1 business/accounting services and validation | Implemented |
| Requested worker inventory/list-price restrictions | Implemented; intentional v1 difference |
| Encrypted DB/photo vault and same-key backup primitives | Desktop smoke passed; portable recovery incomplete |
| Ed25519 license issuer and separate data/recovery keys | Implemented primitives; invalid-license read-only and same-shop replacement smoke passed; distributed lifecycle incomplete |
| Two-shop API and raw DB tenant constraints | Local tests; production cloud isolation incomplete |
| HLC/idempotency/field/booking conflict projection | Core tests only; not connected to desktop sync |
| Real-v1-derived migration fixture and validation | Passed core tests; wizard/baseline upload incomplete |
| Multiple-worker accounts, invites/pairing/disable propagation | Named desktop workers and local reset/disable implemented; API invite/device-proof primitives tested; desktop pairing and offline propagation incomplete |
| Durable cloud relay, photo transfer, sync triggers/UI | Incomplete |
| Financial conflict resolution, alerts and convergence | Incomplete |
| Distributed device limit/replacement/revocation/read-only | Incomplete |
| Portable backup recovery and new-Windows recovery UI | Incomplete |
| Update feed, approved installer launch and startup rollback | Helpers only; incomplete |
| Photo quota controls and cloud-usage UI | Adjustable 1–20 photo limit (default 5), local bytes and explicit unknown cloud usage; cloud warnings incomplete |
| Hosting commercial/card/terms verification and deployment | Research partial; UNVERIFIED entries remain |
| Full required acceptance suite and final release gate | Not passed |

Historical v1 docs copied under apps/desktop/docs describe v1, not proof of 2.0 features. New work is documented in this directory.

## Verification on 18 November 2026

`npm run verify` passed: lint, both strict typechecks, 23 foundation tests, 180 desktop tests, API/tool/desktop builds. `scripts/smoke-v2.mjs` passed using a new isolated test shop: encrypted DB/photos/manual backup, PDF generation, restart persistence, Arabic RTL, worker inventory denial, recovery reset, invalid saved-license read-only access with backup, and valid same-shop license replacement retaining the order balance. This does not test the unimplemented cloud workflows.

Final v1 isolated verification again passed 174 tests and build. `v1-final-hash-check.json` records 26,813 checked files, no missing/changed files and no additions.

Intentional differences: bulk reset is unavailable in 2.0 to honor archive-only records; encrypted backups no longer generate an unsolicited plaintext Excel sidecar. Invoice and recovery print content now uses an ephemeral in-memory browser session instead of plaintext temporary HTML. The Windows spooler/user-selected PDF export is outside the encrypted vault.

## 2.0.1 account continuation

Schema 6 supports named worker accounts while preserving user IDs and money. Full verification passed 29 foundation tests and 180 desktop tests (209 total), lint/typechecks and builds; see `accounts-final-verification.log`. The account UI smoke passed in English and Arabic. See `ACCOUNTS_AND_PAIRING.md` for implemented flows and the precise remaining integration gaps.
