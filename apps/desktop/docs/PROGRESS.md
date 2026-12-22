# Build verification record

## Follow-up debugging review

The subsequent review produced version 1.0.1 with four confirmed backend corrections and 80 passing tests. It also confirmed unresolved UI defects. See [the detailed debugging report](DEBUG-REPORT-2026-10-29.md) for current findings, release limitations and the updated installer hash. The original verification below describes 1.0.0 and must not be interpreted as an exhaustive acceptance certification.

Verified on 29 October 2026 on Windows x64 with Node 24.15.0 and Electron 45.1.0.

The empty workspace was inspected before scaffolding. Modules were integrated in parallel, then checked together; this record does not claim separate green executions for every original milestone.

| Check | Result |
| --- | --- |
| `npm run lint` | Passed, zero warnings |
| `npm run typecheck` | Passed, strict TypeScript |
| `npm test` | Passed: 76 tests across 10 files |
| `npm run build` | Passed, bundled renderer/main/preload and local fonts |
| `npm run native:electron` | Passed: actual SQLite database opened under Electron |
| `npm run dist` | Passed: Windows x64 per-user NSIS installer |
| `node scripts/smoke.mjs --packaged` | Passed against the final packaged executable |
| `npm audit --omit=dev` | Zero known vulnerabilities |

Unit/integration coverage includes inclusive booking boundaries, preparation/cleaning overrides, early/late return, cancelled reservation release, sold stock, trigger rejection (including overdue effective blocks), both golden accounting scenarios, tax rounding, installments, partial payments, void reversals, worker restrictions/redaction, password/recovery/backoff/idle locking, migration upgrade snapshots, encrypted/plain backup round trips with photos, corruption/newer-schema rejection, Excel numeric amounts and RTL, translation parity, and keyboard-wedge parsing.

The packaged smoke check uses isolated test data, never the production userData directory. It checks first-launch setup and recovery-key acknowledgment, all navigation screens at 1280×720 with no page-width overflow, scanner input, rental/payment/return/deposit settlement through IPC, invoice and label PDF creation, image import/resizing and media loading, EN→AR direction switching, and sandbox/context isolation with no renderer Node access. Screenshots are saved under `artifacts/desktop-en.png` and `artifacts/desktop-ar.png`.

Installer: `release/Atelier-Manager-1.0.0-Setup.exe`, 142,064,272 bytes.

SHA-256: `5CFF9A3EE904D23CB7F45353E2869AA8F9247F4909F80FC0150D8AB18F92F536`.

The installer was built; the packaged executable was launched and tested. An interactive install/uninstall cycle, physical printer output, physical scanner hardware, Windows toast delivery on every OS configuration, and a separate Windows 10 machine were not tested. The installer is unsigned. Operational limits are listed in README.md and ASSUMPTIONS.md.

## Version 1.0.2 verification

Lint, strict typecheck and 89 tests across 12 files pass. NSIS production build and packaged smoke checks pass. See FIXES-1.0.2.md for corrections and measured performance.

Installer: release/Atelier-Manager-1.0.2-Setup.exe (142067623 bytes). SHA-256: F5F234BC230E624665E4C5BCE7C25156EA5DF25C9023B83337EAAF1A778F360D.


## Inventory release 1.0.3 — 30 October 2026

Schema 4 adds per-night pricing and nullable item fee presets, snapshotted onto orders. Created four bilingual categories and 350 requested items in an inventory-only backup. Real backup restore and packaged desktop checks passed for all values, EN/AR display, category buffers, two-night pricing and cancellation retention. Lint, typecheck, all 92 tests in 13 files, production build, native check, installer build and packaged smoke passed. Existing shop data was not modified.


## Version 1.0.4 — 5 November 2026

Added the administrator-only, password-confirmed Reset All Data control. Lint, strict typecheck, 99 tests across 14 files, production/native build and NSIS installer passed. Packaged reset checks passed: worker hidden/blocked, correct password required, wrong-password preservation, bold red style, EN/AR, shutdown/restart, removal of old photos/backups and fresh admin setup. The general packaged smoke also passed; its scanner check now awaits lookup content rather than only the dialog shell.

Installer SHA-256: C23C1B8B2FE016BBD684AFFED1452AD1D7840DEA81F42C04DA01E5E218BD4265. Tests used isolated profiles; real shop data was not reset.


## Version 1.0.5 — 5 November 2026

Delivered square category and item photo cards, code/name/category/price searches for both roles, and searchable new-order customer/employee/category/item/type selectors. Existing item actions and role enforcement are preserved. No schema change or production-profile modification.

Verification passed: lint, strict typecheck, 102 tests in 15 files, production/native build, NSIS installer, source and packaged catalogue/order desktop tests, source and packaged general smoke, and scanner/recovery UI audit. Arabic image-to-description proportions, minimum-width layout, imported photo display and real admin/worker order creation were verified.

Installer SHA-256: B4A2D1DB73CDAC8F9CB5AD4632590C301CFFCF2C0448F058DC88E41694DC0545

## Version 1.0.6 — 6 November 2026

Added admin-only Delete item and Delete selected items controls, an EN/AR irreversible-removal confirmation listing the exact selection, and no password/reason prompt. Item creation/editing and deletion are enforced in services and IPC. Bulk deletion is atomic; active orders/bookings/appointments/tasks protect committed stock. Historical item references, invoices and accounting data remain intact through the existing archival mechanism; no restore action is exposed.

Validation passed: lint, strict typecheck, 116 tests across 16 files, production/native build, Windows NSIS packaging, source/packaged item-delete desktop tests, catalogue regression and general packaged smoke. Coverage includes cancellation, selections across categories, stale IDs, database rollback, worker direct-IPC attempts and unchanged historical accounting. Real shop data was not modified.

Installer SHA-256: DA934F4411569D9358AD2400EE7F85642D3890184737E026F0E4ED38C81B9CCE

## Version 1.0.7 — 6 November 2026

Fixed confirmed sales incorrectly appearing as upcoming rentals and available stock. Existing pending sales now project as sold awaiting handover; the dashboard separates sales from rental pickups, sold cards are faded and labeled, and new orders/fittings/status overrides reject sold commitments. Ready-to-rent counts and category starting prices exclude sold inventory. Handover remains explicit, preserving financial recognition and historical timestamps. No schema migration or production-data rewrite.

Validation passed: lint, strict typecheck, 124 tests across 17 files, production/native build and NSIS packaging; source/packaged sales desktop checks; catalogue/deletion regression; packaged general smoke. English/Arabic and both roles verified. A synthetic in-memory fixture with 3,001 items and 1,000 confirmed sales averaged 9 ms for item listing and 3 ms for dashboard queries (five calls; excludes rendering).

Installer SHA-256: 3733707D39D212BA6DF0E5BE764B0B27409EC301F3B61577060F5E1531E1DF34

## Version 1.0.8 — 6 November 2026

Removed the minimize-to-tray hide handler: Minimize always retains the native Windows taskbar entry. Existing tray behavior now applies only to Close (X), with accurate English/Arabic Settings labels. Tray Open/Lock/double-click, app activation and a second instance restore/focus the same window. Closing with tray mode disabled now exits cleanly instead of leaving an unreachable process. No data migration or production changes.

Validation passed: lint, strict typecheck, all 124 tests, production/native build and NSIS installer. Source and packaged window tests verify native taskbar eligibility under both tray settings, restoration from a real second process, unsaved form preservation, close-to-tray reopening and normal Close exit. Packaged general smoke and reset/restart regression tests passed.

Installer SHA-256: 646F1A4750EA75A3B71EEE15E24DBE510BE504EB166A57C7F823659EE5D4BC6B

## Version 1.0.9 — 7 November 2026

All new rentals use one flat list price for the whole interval. Removed the nightly multiplier in main-process pricing and the renderer, removed nightly item controls/labels, and updated the inventory generation data. Schema 005 converts existing stock flags to booking while preserving saved order and ledger snapshots; pre-migration backup and upgrade preservation are tested. New rentals and availability checks default to a three-day interval, with editable dates and chosen duration preserved when pickup moves. Date changes retain admin overrides.

Confirm order now commits immediately and opens the payment popup with the confirmed outstanding balance. Payment remains explicit, allows partial cash/Visa collection, and can be dismissed without undoing confirmation. Later payment and deposit controls remain available. Failed confirmation never opens checkout or posts money.

Validation passed: lint, strict typecheck, 128 tests across 17 files, production/native build, Windows NSIS packaging, source and packaged rental-checkout desktop tests, catalogue regression and packaged general smoke. Desktop checks cover flat prices, date defaults/edits, admin overrides, worker Arabic/RTL, mixed orders, zero-payment rejection, deferred collection, partial cash/Visa and booking-conflict rejection. Screenshots and results are under artifacts/rental-payment-*.png and artifacts/rental-checkout-*.json. Development/testing used isolated profiles; live shop data was not modified.

Installer: release/Atelier-Manager-1.0.9-Setup.exe (142,075,889 bytes).
Installer SHA-256: 6196547C6075ED108CD8A35488AC93D814637CCDB85A0DAC6E058B93DC47ED5D

## Version 1.0.10 — 7 November 2026

Enabled electron-builder's NSIS deleteAppDataOnUninstall setting. Ordinary uninstall removes the local app profile, including accounts, database, photos, settings, logs, migration snapshots and automatic backups. The standard --updated guard preserves data when installing an update over the existing app. External exports/backups remain; deleting an EXE or shortcut is not an uninstall. Existing users must install this version to replace their old uninstaller.

Validation passed: lint, strict typecheck, all 128 tests, production/native build, Windows NSIS packaging and general packaged desktop smoke. The new scripts/test-uninstall-data.mjs compiles and runs the installed electron-builder dependency's actual cleanup branch with only its profile path redirected into .test-data. It verifies file-level update preservation, complete app-folder removal on normal uninstall, and preservation of unrelated files and external backups. Results: artifacts/uninstall-data-results.json. This is a compiled cleanup-branch test, not a full install/uninstall cycle against the Windows registry. No live installation or shop data was removed.

Installer: release/Atelier-Manager-1.0.10-Setup.exe (142,075,663 bytes).
Installer SHA-256: AC58075C19C2278D059BD3AD2D4A45A37895AFA0BBAE866069A461A093187BF2

## Version 1.0.11 — 8 November 2026

Workers now share all shop-operation permissions with administrators: discounts/price overrides, stock/category/photo management and deletion, customers, appointments, all tasks, expenses, refunds/cancellations/voids, fee waivers/deposits, past returns/attendance, payroll, financial fields/profit reports, Excel, backups/restore and audit. Removed both renderer restrictions and service/IPC restrictions/redaction. Worker identity remains unchanged and financial overrides/actions retain actor-specific audit attribution.

Settings remains admin-only: configuration, logo import, worker password management, recovery-key printing and Reset All Data. The worker Settings navigation/render path is blocked, public settings.get data remains limited, and direct calls to restricted services/IPC are tested. Validation, accounting constraints, booking conflicts and locked-session protection are unchanged. No database migration or live data edits.

Validation passed: lint, strict typecheck, all 130 tests across 17 files, production/native build and NSIS packaging. Source desktop regressions cover collection/search, worker item creation/edit/deletion, flat rental pricing and checkout. Source and packaged worker-access checks verify an actual 1,500 EGP rental minus 100 discount, payment/handover, an 80 EGP expense, 1,320 EGP profit, numeric Excel export, photo import, backup creation/inspection, worker audit attribution, Arabic RTL and Settings restrictions. General packaged smoke also passed. Artifacts: worker-access-source.json, worker-access-packaged.json, worker-profit-en.png and worker-profit-ar.png.

Installer: release/Atelier-Manager-1.0.11-Setup.exe (142,075,503 bytes).
Installer SHA-256: 15DEEC26DC48EBD53B11E38372EA83CCE87B3DF7C68AFB3A030EB69CCF361C2B

## Version 1.0.12 — 9 November 2026

Restricted Audit history, Backups and Team & Payroll to admin, retaining the existing Settings restriction. Navigation and page rendering enforce these boundaries, alongside main-process service/IPC checks. Employee administration, attendance, salary operations, backup status/create/inspect/restore and staff report queries/exports reject worker calls. The worker dashboard no longer requests backup status. Automatic daily backups and audit recording continue independently of worker access.

Other worker permissions remain: discounts, inventory/customer/order management, refunds, expenses, profit and other financial exports, fittings and tasks. A separate employee.options endpoint exposes only ID/name/active for order attribution and task/fitting assignment. Staff payroll/contact/account fields remain behind employee.list's admin check. No schema change or live-data edits.

Validation passed: lint, strict typecheck, 155 tests across 18 files, production/native build and Windows NSIS packaging. Service tests verify rejected staff operations leave employees, attendance, salaries, ledger and audit unchanged. IPC tests cover both worker rejection and admin success. Source and packaged desktop checks verify hidden EN/AR sections, 18 direct restricted calls, retained worker discounts/expenses/profit/Excel, employee selection, and admin backup/audit/payroll access. Catalogue/search regression and general packaged smoke passed. Results: artifacts/worker-access-source.json and worker-access-packaged.json.

Installer: release/Atelier-Manager-1.0.12-Setup.exe (142,075,926 bytes).
Installer SHA-256: C2F6CA4613AFA9C9379FF876E3512CDE578FE24B98E5440A540DE00B8FC91D63

## Version 1.0.13 — 13 November 2026

Removed the preset-deposit collection ceiling for both roles. Added admin-only Remove payment beside original received payments/deposits in order history, with reason confirmation, duplicate protection and append-only reversal. Order/invoice/bookings remain unchanged. Receipt removal cannot exceed remaining net paid/held amounts after refunds or settlement. Commission corrections and subsequent voids reverse remaining net accrual without double reversal. English/Arabic labels and audited actor attribution included; no schema change or live-data edits.

Validation passed: lint, typecheck, 162 tests across 19 files, production/native build, NSIS installer, source/packaged payment-removal desktop checks and packaged general smoke. Coverage includes arbitrary deposits with zero preset for both roles, worker service/IPC rejection, admin receipt/deposit reversal, cash/Visa, cancellation of the confirmation, immutable ledger history, unchanged bookings, duplicate/settled-payment rejection, and commission/void interaction. Desktop artifacts: payment-removal-source.json, payment-removal-packaged.json and payment-removal-ar.png.

Installer: release/Atelier-Manager-1.0.13-Setup.exe.

## 1.0.15 — 14 November 2026
Delivered payment/insurance terminology, separate customer-return cash presentation, per-item cancellation/waivers, cascading payment corrections, confirmed-order editing, admin reopening and expense removal, customer operational deletion, and unified Settings/Backups/Audit. Team UI retained only in backend source. See docs/REVISION-IN-PROGRESS.md for exact scope and assumptions. Verified 174 tests, lint/typecheck/build/dist, updated desktop scenarios and packaged order flow. Live shop data untouched.
