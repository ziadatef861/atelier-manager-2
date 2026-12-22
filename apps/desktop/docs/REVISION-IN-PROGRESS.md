# Payment and permission revision — 1.0.15, 14 November 2026

Implemented using the user's clarification: "admin and customer" means admin and worker. Advance payments belong to the order price. Rental insurance is separate. On cancellation, retain per-item cancellation fees and return the remaining order payment plus insurance separately.

- Advance payment has a dedicated button for both roles and reduces the order balance. Existing insurance ledger classes are retained for compatibility; English labels and invoices now say insurance.
- Workers collect insurance on the scheduled or actual pickup day. Admin may record an exception. Sales never receive rental insurance or damage charges. Worker damage entry requires a returned rental; admins can correct an earlier fee.
- Cancellation uses each line's snapshotted cancellation fee, capped at collected order money and proportionally allocated when funds are insufficient. Remaining order payments and insurance are returned. Admin can waive all fees at cancellation or waive an individual cancellation fee later. Cancelled draft orders disappear without consuming an invoice number or creating money entries.
- Cash out means expense entries only. Customer returns and other movements are separate columns/totals. Net cash subtracts all three, so returned money is never counted as still held.
- Admin payment removal accepts received payments, insurance, returns and applications. It reverses dependent returns as needed, including previously settled insurance. Legacy returns have no source-receipt link; reconciliation works within the same order (and same insurance line), newest eligible return first, retaining any unaffected remainder. Corrections are append-only and audited.
- Both roles can edit confirmed orders: customer, items, dates, prices and discounts. Existing receipts and invoice number survive. Booking checks occur in the same immediate transaction. Workers cannot replace/remove an item currently with the customer; admin can correct custody. Admin can reopen cancelled/voided confirmed orders using the original invoice number.
- Either role can remove a customer after the confirmation/reason dialog. Associated orders, payments and documents disappear from operational screens and reports; bookings/fittings/tasks are released. Original records remain internally for audit and integrity. Files already exported outside the app and historical backups are not erased.
- Admin can remove expenses and open an order-linked report row to correct its source order. Totals are recalculated from source records, not manually overwritten.
- Settings, Backups and Audit History share one Settings section. Workers see backup creation only and cannot use encryption, inspect/validate/restore backups, open general settings/audit, reset worker passwords or reset all data.
- Team/Payroll, staff report, commission setting and staff selectors are hidden in the active UI. Backend code/data remain available for later development.

Administrator access is broad but does not disable data-integrity validation: malformed amounts/dates, duplicate identifiers and overlapping bookings are still rejected. Resolve another reservation by editing/cancelling it first. No master database-edit button or silent overlap bypass is provided.

No production shop data was edited during development. No schema migration is required. Existing historical entries are preserved; new cancellations follow these rules. Install over the existing application, without uninstalling.

## Verification and delivery
- lint, strict TypeScript, all 174 tests across 21 files, production build and NSIS installer passed.
- Actual Electron desktop tests passed for worker confirmed-order editing, advance payment, admin cancellation, removal after cancellation, report columns, unified Settings permissions and RTL. The revised order workflow also passed against the packaged executable.
- Installer: release/Atelier-Manager-1.0.15-Setup.exe (142078687 bytes).
- SHA-256: 781DF388BCA1322A2E3DEA7B53CC946210B9A012C1C8B01D752A1DB8372B1AC0.
- Earlier desktop scripts that explicitly assert the retired Team navigation, separate Backups navigation or old insurance labels require updating before reuse. They were not counted as passing checks for this revision.
