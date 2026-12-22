# Atelier Manager 1.0.2 — fixes and performance

29 October 2026. This report supersedes the open-issue status in the earlier 1.0.1 debug report. Work was performed against isolated test databases; existing shop data was not used or modified. Version 1.0.2 includes the previous deposit-allocation, early-pickup and restore-rollback fixes.

## Audit issue resolution

| Issue | Correction | Verification |
| --- | --- | --- |
| O1: scanner corrupts an unsaved field | Snapshot the focused input and its selection before a scanner burst. Restore both the native value and React's controlled state when a scan completes. | Packaged desktop test scans into an unsaved customer name, dismisses the scanner, and saves the customer with the original name. |
| O2: Escape closes stacked dialogs | Only the top modal handles Escape and Tab. Stable handlers stop repeated autofocus on every form edit; inactive dialogs under the lock screen ignore key events. | Packaged test confirms the underlying customer form survives Escape. |
| O3: recovery key disappears | Suspend auth-screen transitions until the user explicitly acknowledges the new key, including an already-in-flight auth poll. | Packaged test performs recovery from a locked session and waits longer than the poll interval. |
| O4: void incorrectly makes physical stock available | A picked-up order cannot be voided without administrator confirmation that all handed-over pieces are physically back. Recovered rentals go to laundry; recovered sale items go to repair/inspection. They remain unavailable until explicitly released. | Service regression checks rejection without custody confirmation, unchanged order state, quarantine after confirmation, and blocked availability. Existing ledger-reversal tests still pass. |
| O5: global preparation/cleaning defaults unreachable | Schema 3 adds explicit category inheritance flags. Administrators can create or edit categories and select inheritance. Existing categories retain their prior explicit values; existing reservations retain their snapshots. | Global fallback and booking-snapshot regression, plus existing override tests. |
| O6: calendar category filter misses appointments | Send category to both event sources; appointment queries require at least one item in that category. | Regression tests matching and nonmatching categories. |
| O7: repeat toasts after restart | Persist an atomic notification delivery claim in SQLite, separately from read state. Only today's unread, undelivered reminders qualify. | Regression verifies one claim only, unread state retained, and old notices skipped. Windows display remains subject to OS notification settings. |
| O8: catalogue lacks thumbnails | Project the first photo's thumbnail into item list results using the local media protocol. | Service test verifies URL and worker redaction; desktop smoke verifies actual photo import and loading. |
| O9: inconsistent payment-method profit filtering | Reject payment-method filters on accrual, sales/rental, dress and debt reports. Payment-method filtering remains available for cash, expenses and paid staff flows. Salary bases and accrued commissions are not payment-method quantities. | Regression checks the typed rejection for profit. Existing report/Excel tests remain green. |
| O10: slow lists and reports | Bulk-load booking blocks and sale reservations, aggregate order balances once, index report data by IDs, reuse the Cairo date formatter, and add database indexes. Avoid unused financial computations for cash/expense reports. | Reproducible 3,001-item/3,001-order benchmark below, plus accounting and availability regression tests. |
| O11: writes can race restore | Main-process maintenance gate rejects other commands while restore stages and awaits restart. Concurrent platform operations block restore. Reminder/daily-backup ticks skip maintenance. The UI immediately becomes inert under a restore overlay; failed staging restores interaction and its error message. | IPC tests inject an asynchronous staging failure and verify blocked writes, recovery of access, and the persistent gate after successful staging. |
| O12: technical UI text | Translate audit action/entity names, reminder message keys and settings booleans. Collapse original audit JSON under an explicitly labeled technical-data disclosure, preserving the original evidence. | EN/AR key-parity tests and desktop language switching. User-entered text and original JSON are intentionally preserved verbatim. |
| O13: incorrect footer version | Read the actual Electron application version through a minimal validated `system.info` command. | Typecheck and packaged desktop verification. |

## Additional UI and responsiveness corrections

- Dashboard uses aggregate inventory counts instead of transferring up to 10,000 full item records simply to count them.
- Search requests debounce by 120 ms during typing; obsolete requests cannot replace newer results. Writes and ordinary screen navigation are not debounced.
- Catalogue filtering resets the actual scroll container, including condition filtering. The number of virtual rows adapts to taller windows.
- Category editing is exposed alongside the category selector, including global inheritance controls.
- Known translated validation errors such as password mismatch display their intended message instead of a generic failure.
- Restore progress preserves the mounted forms beneath an inert overlay, so a failed restore does not silently discard their state.

## Measured performance

Same local PC, temporary in-memory SQLite, 3,001 items and 3,001 orders, median of three warm executions after a warm-up. These are service execution times, not end-to-end startup or rendering times. The fixture contains a sparse booking/payment history; dense real-world histories and slower shop PCs can produce different results. No performance threshold is enforced as a flaky timing assertion.

| Operation | Before | After | Change |
| --- | ---: | ---: | ---: |
| Date-range stock availability | 487.70 ms | 13.90 ms | 35.1× faster; 97.1% less time |
| Order list and balances | 25.33 ms | 3.54 ms | 7.2× faster; 86.0% less time |
| Profit report | 1,219.84 ms | 41.43 ms | 29.4× faster; 96.6% less time |
| Basic stock list | 3.06 ms | 6.39 ms | 3.33 ms more work, now including primary thumbnails and category inheritance metadata |

Evidence: `artifacts/performance-before.json`, `artifacts/performance-after.json`, and `tests/performance.test.ts`. Reports build fresh indexes for each query; there is no stale cross-session financial-data cache. Bulk stock availability uses the same inclusive ranges, overdue extensions, inherited defaults and laundry/repair rules as individual availability, with an equivalence regression across return states and date boundaries.

## Verification and operation

The automated suite contains 89 passing tests across 12 files, covering the existing financial golden scenarios, permissions/redaction, booking triggers, tax, cancellation, voids, migrations, plain/encrypted backup round trips, Excel values/RTL, authentication, and the new regressions. Lint and strict typecheck pass. The Windows NSIS build and packaged desktop checks are recorded in `artifacts/build-1.0.2.log` and `artifacts/ui-audit.json`.

```powershell
npm run lint
npm run typecheck
npm test
npm run dist
node scripts/smoke.mjs --packaged
node scripts/audit-ui.mjs
```

Use `release/Atelier-Manager-1.0.2-Setup.exe` on each shop PC. This is the installer to copy, not the lone executable inside `win-unpacked`. It installs the bundled runtime without requiring the project folder or Node.js. Each shop has independent accounts and data; there is no synchronization. The first launch creates that shop's administrator, then the administrator configures the worker password. An existing installation retains its accounts and data and migrates to schema 3 after creating a pre-migration database snapshot.

## Limits of this verification

The known audit defects above have corrections and targeted checks; this is not a claim that all possible bugs have been eliminated. No physical scanner, physical printer, USB failure, Windows toast presentation across OS configurations, separate Windows 10 PC, or interactive installer upgrade/uninstall cycle was exercised. The installer remains unsigned and uses the default Electron icon. Report queries still read history into memory, and ordinary tables outside the catalogue are not all virtualized; the measured scale is thousands of records, not millions. Keyboard-wedge detection is timing-based and cannot distinguish scanner input from human typing with identical timing. Historical incorrect transactions are preserved rather than silently rewritten.
