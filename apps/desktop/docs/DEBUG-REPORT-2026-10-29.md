# Atelier Manager — detailed debugging and review report

> Historical 1.0.1 findings. The open-issue status below is superseded by [version 1.0.2 fixes and verification](FIXES-1.0.2.md).

Date: 29 October 2026. Original version examined: 1.0.0. Corrective build produced: 1.0.1. Environment: Windows x64, Node 24.15.0, Electron 45.1.0. All runtime exercises used isolated `.test-data` directories. Existing shop records were not opened or modified.

## Executive assessment

The application launches and its principal workflows work in automated tests. However, this review found real bugs beyond the original passing suite. Four backend bugs were reproduced with failing tests, corrected, and retested. Three additional UI bugs were reproduced in the packaged application and remain open. Further implementation gaps are documented below from source review.

**Recommendation: controlled pilot use only until the high-priority open issues are resolved.** Do not interpret the passing suite or successful installer build as certification that every original acceptance criterion is satisfied. In particular, scanner interaction with unsaved forms, recovery-key presentation, and the physical-stock consequences of voiding deserve attention before deploying broadly across shops.

## Verification results

| Verification | Result and scope |
| --- | --- |
| Existing lint and strict typecheck | Passed |
| Original test suite | 76 tests passed |
| New regression tests before correction | All four failed, confirming the defects below |
| Full suite after correction | 80 tests passed in 11 files |
| Production build | Passed |
| Native SQLite under Electron | Actual in-memory database creation passed |
| Windows x64 NSIS installer | Version 1.0.1 built successfully |
| Packaged application smoke | Passed setup, navigation, scanner lookup, rental/deposit flow, PDF creation, photos, RTL and renderer isolation |
| Minimum window size | All navigation pages checked at 1280×720 without document-width overflow |
| Targeted packaged UI audit | Confirmed three unresolved defects; this is an observation script, not a passing regression suite |
| Production dependency audit | 
pm audit --omit=dev`: zero reported vulnerabilities at review time |

Packaged smoke uses Playwright to run the actual Electron executable. It exercises setup through visible controls and many business operations through the public preload bridge. It does **not** click every field and every action in every screen. Runtime PDF checks verify successful creation and nonempty output, not visual correctness of every possible invoice layout.

## Confirmed bugs corrected in 1.0.1

### F1 — A shared fee could be paid twice from different deposits — high priority

Reproduction: create a two-dress rental, collect both deposits, return both dresses, add one order-level damage fee of 100 EGP, then apply 100 EGP from each dress's deposit. Both settlements previously succeeded because the check counted earlier applications only for the current line. The same shared fee consumed 200 EGP of deposits.

Correction: eligibility now accounts for applications across the order. Applications consume line-specific fees first, with excess consuming the shared fee pool. Each line can use only its remaining specific fees and the remaining shared pool. The mutation and validation stay within the same immediate transaction.

Evidence: `tests/audit-regressions.test.ts`, “does not apply the same shared order fee from two separate deposits.” Failed before the fix; passed afterward. Historical incorrect settlements, if any exist in a real database, are not automatically rewritten by this update.

### F2 — A fee already paid in cash could also consume a deposit — high priority

Reproduction: pay the rental and its damage fee completely, then apply the held deposit to that same fee. The old fee-only check allowed the application, reducing a refundable liability and creating unintended customer credit.

Correction: for non-cancelled orders, deposit application is also capped by the remaining order balance. Cancelled-order forfeitures retain their explicit fee and cancellation-income handling.

Evidence: regression “does not consume deposit for fees already paid in cash.” Failed before; passed after. Partial fee allocation still uses the order/line accounting conventions described above rather than a separate ledger allocation record for each fee.

### F3 — Early handover was possible outside the reserved rental range — high priority

Reproduction: on 10 October, confirm a rental starting 15 October and immediately hand it over. The previous service changed the item to rented out although the booking remained blocked only around the future dates. Returning it before 15 October could then fail date validation.

Correction: rental pickup before the scheduled pickup date is rejected. The failed action leaves inventory and financial state unchanged. This is a conservative restriction; a dedicated workflow for rescheduling a confirmed rental is still absent.

Evidence: regression “rejects pickup before the reserved start rather than creating an unblocked rental.” Failed before; passed after. Same-day and normal pickup smoke tests still pass.

### F4 — A second filesystem failure could remove restore rollback files — high priority

Reproduction: inject failure while installing the restored database, then another failure while renaming the original database back. The unconditional cleanup in `finally` deleted the rollback directory even when recovery failed.

Correction: rollback cleanup now occurs only after a successful replacement. Failed restore/recovery retains rollback files for manual recovery, alongside the pre-restore snapshot. This may leave recovery directories consuming disk space after failure; preserving recoverable data takes priority.

Evidence: fault-injection regression “preserves the rollback database when both restore installation and rollback rename fail.” Failed before; passed after. This simulates rename failures; it is not a physical disk-failure or power-loss test.

## Confirmed UI bugs still open

These were exercised against the packaged 1.0.1 executable. Results are saved in `artifacts/ui-audit.json`; reproduction code is `scripts/audit-ui.mjs`.

### O1 — Scanning modifies an active text field — high priority

Open Customers → Add customer, enter a name, leave focus in the name field, and scan an item code. The scan dialog opens, but the barcode characters have already been appended to the unsaved customer name. The global handler prevents Enter after recognizing a burst; it does not intercept the earlier characters.

Observed: `scanner_appended_to_unsaved_name: true`. Until fixed, scan only when no data-entry field has focus, or open the dedicated scanner first. A robust correction needs input-buffer handling that distinguishes ordinary typing from scanner bursts and preserves controlled React field state and selection.

### O2 — Escape closes both stacked dialogs — medium priority

With the customer form open, scanning opens another dialog. Pressing Escape closes both the scanner and the customer form, discarding the unsaved form state. Both modal instances install document-level Escape handlers; propagation stopping does not isolate listeners on that same target.

Observed: `customer_form_survives_escape: false`. A modal stack should give keyboard dismissal exclusively to the top dialog. Keyboard focus restoration needs testing with that change.

### O3 — The rotated recovery key disappears before acknowledgment — high priority

Lock an authenticated session, choose recovery, reset the password with the recovery key, and leave the new-key screen open. The periodic auth refresh sees the newly unlocked session and dismisses the lock/recovery component before the user acknowledges saving the new key.

Observed after waiting 11 seconds: `recovery_key_still_visible_after_poll: false`. First-launch key acknowledgment passed the general smoke test; the failing path is recovery from an already-established locked session. Suspend that transition until explicit acknowledgment and test both startup and locked-session recovery. An owner who misses the new key must preserve access to the newly chosen password.

## Additional findings from source review

The following are source-confirmed behavior or gaps, not all independently reproduced through the UI.

| ID / priority | Finding, consequence and proposed next step |
| --- | --- |
| O4 / High | `voidOrder` marks a picked-up item available and releases its booking. A financial correction therefore assumes physical custody has returned, including a sold item. Require an explicit custody decision or completed physical return; otherwise an item still with a customer can appear available. |
| O5 / Medium | Global prep/cleaning fallback is effectively unreachable for ordinary categories: category fields are non-null and default to 1. Changing the global values does not override category values. Add explicit “inherit global” category settings and migration support. |
| O6 / Medium | Calendar category filtering is applied to rental queries but is not sent to appointment queries. A category-filtered calendar can still show fittings for other categories. Apply consistent item/category filtering to both event sources. |
| O7 / Medium | Toast IDs are deduplicated by an in-memory Set. On restart, unread reminder rows can trigger notifications again, including older rows. Persist delivery state separately from read state. In-app reminder generation itself is database-deduplicated. |
| O8 / Medium | Catalogue list responses do not supply the `thumb_url` the list UI expects. Imported photos load in item details, as verified by the smoke test, but collection rows use the placeholder icon. Join a primary thumbnail into list responses. |
| O9 / Medium | Profit reporting accepts a payment-method filter, but revenue calculation does not use that filter while cash expense selection does. Direct callers can obtain an inconsistent filtered profit result. Define which filters make sense per report and reject unsupported combinations. The current report screen exposes numeric item/customer/employee/category filters, not a payment-method selector. |
| O10 / Medium | List/report queries often load whole tables, filter in JavaScript, and issue per-item availability queries. Rendering is virtualized but the data work is not. Several-thousand-item performance, report memory use, and long-history responsiveness were not benchmarked. |
| O11 / Medium | Restore staging/restart does not put the application into a maintenance state that rejects all further writes. A short restart delay and asynchronous preparation leave a potential window for a later mutation to be lost from the chosen restored state. Serialize restore with writes and visibly disable editing. Race not fault-injected in this review. |
| O12 / Low | Audit action/entity identifiers, some raw field values, and hardcoded version text remain technical rather than fully localized. EN/AR translation-key parity passes; that alone does not prove every displayed string is translated. |
| O13 / Low | The internal footer shows a general 1.0 label while package/installer is 1.0.1. Read the exact version from a safe application-info command. |

## Feature-by-feature assessment

| Area | Implemented and exercised | Limits / remaining work |
| --- | --- | --- |
| Installation | Self-contained x64 NSIS build; packaged executable runs with native SQLite | Unsigned, default Electron installer icon; real install/upgrade/uninstall cycle not exercised |
| First launch | Empty application, create admin, disabled worker slot, recovery key acknowledgment | No default production password; recovery-overlay defect O3 remains |
| Authentication | Salted scrypt hashes, failed-login backoff, offline recovery/rotation, idle lock | Tests cover service behavior; no external security penetration test |
| Permissions | Session comes from main process; protected business/admin IPC tests pass; cost/payroll redaction tested | This is selected matrix coverage, not an exhaustive combinatorial proof of every response field |
| Inventory | Category/item CRUD, codes, prices, locations, search, archival, state changes | Global buffer inheritance and catalogue thumbnails need correction; no large inventory benchmark |
| Photos | Actual native import, resizing to at most 1600 px, thumbnail generation, local URL loading | UI lacks photo deletion/reordering; no disk-full image-write test |
| Scanner | Fast keyboard-wedge lookup, lowercase normalization, unknown/archived tests | Active-form contamination and stacked-dialog behavior O1/O2; physical scanner not tested |
| Labels | Code128/QR generated; actual nonempty PDF saved | No physical A4 sheet alignment, scanner readability, or printer margin verification |
| Customers | Creation, admin editing/archiving, normalized phone, event date, measurement notes | Measurements are free text stored in JSON, not a dedicated body-measurement editor |
| Availability | Inclusive prep/rental/cleaning blocks; service and SQL trigger rejection; overdue effective block tests | Late return colliding with future booking requires admin resolution first; global defaults issue O5 |
| Appointments | Slots, business hours, days off, overlap checks, unavailability warning | No overnight appointments; category calendar filtering incomplete |
| Calendar | Month/week/day/agenda navigation, event details and actions | Day/week presentation is a dated grid, not a drag-and-drop time scheduler; filters need O6 correction |
| Orders | Mixed individual rental/sale lines, confirmation numbers, tax snapshots, admin overrides | Confirmed-order rescheduling/edit/correction is not a complete dedicated workflow |
| Payments | Partial cash/Visa payments, receipts, installments, no card-number field | Overpayment becomes credit; credit-use workflow across different orders is not implemented |
| Returns/cleaning | Return updates blocks/status, cleaning tasks and available transition | Physical workflow still depends on accurate staff input; early handover now blocked |
| Fees/deposits | Admin fees/waivers, pending settlement, refund/application/forfeiture, cancelled deposit settlement | Two discovered double-consumption defects fixed; historical records are not auto-corrected |
| Refund/cancel/void | Append-only financial entries/reversals, reservation release, commission reversals | Voiding physical inventory needs custody safeguard O4 |
| Expenses | Cash/Visa expense posting, item-linked cleaning/repair/alteration costs | No general-purpose expense correction/void UI; current correction workflows are mainly order-focused |
| Staff | Multiple employee records, two login roles, attendance, salary preparation/payment, commissions | Payroll is operational bookkeeping, not statutory payroll; extensive multi-month negative carry-forward scenarios not independently audited |
| Tasks/reminders | Assigned tasks, worker completion restrictions, preparation/cleaning creation, daily overdue generation | Windows delivery depends on OS notification policy; restart toast dedupe needs O7 |
| Reports | Eight report types; golden scenarios, tax/refund calculations, as-of debt aging and sale COGS tests | Filter semantics and performance need work; independently reconciling a real business history was outside this test |
| Excel | Same query as screen, numeric money, summary/details sheets, styled headers, RTL read-back tests | Numeric-ID filter controls are usable but not friendly; visual QA of every report permutation not performed |
| Invoices/receipts | Actual Electron PDF creation, bilingual template, shop settings, separate deposits | Long invoices, unusual Unicode names and physical printers need visual/hardware QA |
| Backups | Online SQLite snapshot, photos, manifest/checksums, AES-GCM optional encryption, round trips and newer-schema rejection | 2 GiB/in-memory package limit; local automatic copies do not protect against PC loss; encrypted password unrecoverable |
| Restore/migrations | Staged restore, pre-restore snapshot, numbered migration upgrade fixture | Double-failure rollback preservation fixed; maintenance gating O11 remains; power loss not tested |
| Offline/security | Sandboxed renderer, context isolation, no renderer Node, CSP and remote-request restrictions, rotating payload-free logs | Runtime packet capture was not performed; live database is not encrypted against an OS user with file access |
| Accessibility/RTL | English/Arabic direction switch, local fonts, visible focus, keyboard modal logic, minimum-width navigation checks | No formal WCAG AA audit, screen-reader evaluation, full keyboard traversal, or systematic DPI matrix |
| Multiple shops | Each installation has its own local database and accounts | No synchronization, central management, remote deployment, cloud backup or shared cross-shop reporting |

## Accounting test evidence

Golden A remains correct: 1,500 EGP cash/Visa in; 350 deposit refund before laundry; 1,150 revenue; 80 laundry expense; 1,070 net cash and net profit; dress contribution 1,070, item profit -1,930, recovery about 35.67%, remaining 1,930. Deposits remain liabilities until applied or refunded; purchase cost is not double-counted as an operating expense.

Golden B remains correct: 900 in, 750 out, 150 cancellation income; 40 commission accrued and 25 reversed, leaving 15. Booking is released. Additional tests cover exclusive/inclusive tax rounding, partial payments, void reversal, salary payment duplication, as-of balances and export totals. These are specified scenarios, not a professional audit of arbitrary historical books.

## Reproduction and deliverables

Run 
pm run lint`, 
pm run typecheck`, 
pm test`, 
pm run dist`, then 
ode scripts/smoke.mjs --packaged`. Run 
ode scripts/audit-ui.mjs` for the three unresolved UI observations; it outputs booleans and deliberately does not report those defects as successful regression tests.

Updated installer: `release/Atelier-Manager-1.0.1-Setup.exe`.

SHA-256: `53B0243D0EDC2842A58B157CB13243532441C706222707E561E5562568CF226E`.

The 1.0.0 installer remains present for traceability. Distribute 1.0.1 for the four backend corrections. Back up existing shop data before updating. No schema migration was needed for these corrections, and no existing financial records were modified.

## Release priorities

1. Resolve O1–O3 with automated UI regression assertions, then retest preservation of unsaved forms and recovery acknowledgment.
2. Safeguard voiding against incorrect physical-stock release and gate all writes during restore.
3. Correct category inheritance/filtering, thumbnail projection, persistent toast delivery and report-filter semantics.
4. Run a realistic multi-month dataset, inventory load test, real scanner/printer checks, install/upgrade/uninstall verification and Windows 10/DPI/accessibility testing.

A complete feature inventory is provided here, but exhaustive testing of every input, device, filesystem failure and business-history combination is not possible in this run. Open findings are explicit so they are not hidden by the green build.

## Superseding update
The open-issue statuses above are historical. See [version 1.0.2 fixes and verification](FIXES-1.0.2.md) for their resolution.

