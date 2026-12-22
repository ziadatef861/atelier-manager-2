# Implementation checkpoint — 2.0.1, 18 November 2026

**The requested complete 2.0 product is not finished. This installer is a development build, not a production handoff.** Keep v1 as the working application. The acceptance suite for the complete specification has not passed because several required workflows do not exist yet.

## Protected v1

Verified backup: `D:/Work/Elavera Ateilier 2.0/backups/v1-pre-2.0-20261118T001349Z`. It includes the source snapshot, latest 1.0.15 installer, complete copied local profile, consistent SQLite backup, raw WAL/SHM copy, checksums and verification results. Restore integrity, table counts and photo checks passed. No photos existed in the current live item-photo table; this is not evidence of large photo-archive restore performance.

Both isolated baseline and final v1 checks passed lint, typecheck, 174 tests and production build. SHA-256 comparison of 26,813 original files found no changes, additions or missing files. V1 source and live data were never opened for writing. See `V1_BACKUP_REPORT.md` and `v1-final-hash-check.json`.

## Implemented and verified

- Separate desktop identity/profile/protocol/installer; copied v1 business services in a shared package, with no runtime imports from original v1.
- Existing inventory, rental/sale, payment and report workflows; new worker list-price/inventory restrictions.
- Encrypted local memory-backed SQLite snapshot, encrypted photos, Windows-protected random shop key, separate recovery wrapper, and same-profile encrypted daily/manual backups.
- Offline signed license activation and offline issuer outside customer-data workflows. Invalid saved licenses allow authenticated read-only operation, exports and backup. Same-shop replacement license retains the encrypted data.
- Local API prototype with token-derived shop and role checks; per-shop database constraints. It is not a deployed production service.
- Deterministic conflict-projection primitives and rollback on invalid incoming changes; these are not yet a functioning desktop synchronization system.
- Read-only verified-backup migration with staging, deterministic mapping, repeat safety, real-v1-derived fixture, money/report/booking comparisons and new imported-admin credential setup. The import wizard and baseline upload are absent.
- Adjustable photo limit (default five), local storage byte count, and explicit unavailable cloud-usage display. Offline banner explains the other laptop's unsynced actions are unknown.
- In-memory printing content, user-triggered PDF/Excel output, archive-only policy replacing the inherited bulk-reset control.

## Evidence and artifacts

`accounts-final-verification.log`: lint, both strict typechecks, **29 foundation tests and 180 desktop tests**, plus API, tools and desktop production builds passed.

`artifacts/desktop-smoke.json`, `artifacts/packaged-smoke.json`, `artifacts/accounts-smoke.json` and `artifacts/accounts-packaged-smoke.json`: both the development and packaged executable passed actual Electron workflows for setup, encrypted DB/photos, backup, PDF generation, restart persistence, Arabic RTL, worker restrictions, recovery password reset, invalid-license read-only backup and valid-license reactivation preserving the paid balance. Physical printer/scanner hardware and fresh Windows installation were not tested.

Installer: `apps/desktop/release/Atelier-Manager-2-2.0.1-Setup.exe`, 142,149,277 bytes. The earlier 2.0.0 installer remains alongside it as a historical development artifact.

SHA-256: `5c945b657270a7d9820540694a36e3214d87ce9bc38293e58eb9d5204fe4c598`.

The installer is unsigned and uses the default Electron icon. The unpacked packaged application was tested; an interactive NSIS installation/uninstallation was not performed. Packaging log: `accounts-package-results.log`. The installer bundles the same application files tested in the packaged smoke run.

## Commands

From `D:/Work/Elavera Ateilier 2.0/atelier-2.0`:

```powershell
npm ci
npm --prefix apps/desktop ci
npm run verify
npm start
npm run dist
```

The successfully tested packaging invocation reused the installed Electron distribution after a download-based attempt stalled:

```powershell
cd apps/desktop
npx electron-builder --win nsis --x64 --config.electronDist=node_modules/electron/dist
```

Desktop smoke testing uses a developer-issued test license under ignored `.test-data`, not a production shop license. Run `node scripts/smoke-v2.mjs`, then `node scripts/smoke-v2.mjs --packaged`. The packaged test copies only its test activation and Electron Local State into a fresh test profile so Windows key protection remains valid; no customer profile is copied or altered.

## Remaining release blockers

Durable hosted sync and photo transport; connected booking enforcement and complete financial conflict resolution; desktop-to-API invite pairing and disable/reset propagation; distributed two-device binding and signed replacement/revocation/reset-code flows; portable backup recovery and guided new-Windows unlock; import wizard; signed update feed and installation workflow; cloud storage warnings/enforcement; production TLS, rate limiting, RLS/storage policies and complete tenant/IDOR acceptance tests. These must be implemented and tested before production use.

The desktop now has named worker accounts, individual password resets and enable/disable controls. Actual forms were tested in English and Arabic, including in the packaged app (`artifacts/accounts-packaged-smoke.json`). The API now supports single-use expiring invites, device-proof redemption and one-time device login challenges. These endpoints are not yet connected to desktop pairing or offline propagation. See `ACCOUNTS_AND_PAIRING.md`. Device registry and update helpers likewise do not constitute complete shipping flows.

## Hosting and cost status

Supabase Free is only the provisional relational design choice. Its documented 500 MB database/project, 1 GB storage, two active projects and inactivity pausing constrain use. At 350 items × five photos × 200 KB, two modeled shops fit the 1 GB file allowance with reserved overhead; three exceed it. The current native SQLite API needs a PostgreSQL/cloud adapter. Current card-free signup and specific commercial eligibility remain UNVERIFIED, as do several provider/SLA/legal details. No account was created, no data uploaded and no paid subscription authorized. Supabase Pro starts at a recurring $25/month; it is not enabled. See `HOSTING_COSTS.md` for official URLs, access date, comparisons and all unresolved figures.

Current dependency audit reports **12 moderate, zero high and zero critical** findings, primarily development/build dependencies. They remain unremediated; see `artifacts/dependency-audit.json`. Earlier counts in working notes were from an older audit and are superseded by this capture. No independent security review has been completed.
