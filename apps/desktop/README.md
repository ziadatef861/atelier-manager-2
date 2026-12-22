# Atelier Manager

Offline Windows 10/11 x64 desktop application for a single wedding/formalwear atelier. Electron, strict TypeScript, React, Vite, SQLite, local Arabic fonts and English/Arabic layouts. Production starts empty; the first-launch wizard creates the administrator and displays a recovery key. A second worker login remains disabled until an administrator sets its password.

## Run and verify

Requires Node.js 24+ and npm for development. The installed application needs neither.

```powershell
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npm run smoke
npm run dist
node scripts/smoke.mjs --packaged
```

The NSIS installer is written to `release/Atelier-Manager-1.0.13-Setup.exe`. It installs per user with shortcuts. It is unsigned; Windows SmartScreen may show an unknown-publisher warning. Shop data lives under `%APPDATA%/Atelier Manager`, outside the install directory, and is preserved during upgrades. Uninstalling version 1.0.10 or newer deletes the local shop data, including accounts, database, photos, settings, logs and automatic backups. Exported files and external/USB backups remain in their chosen locations. There is no auto-update or network service.

`better-sqlite3` 13 uses a bundled Node-API Windows x64 binary. ABI-specific electron-rebuild is unnecessary and can incorrectly attempt a source build. `native:electron` opens an actual SQLite database under Electron to verify the addon. The whole module is explicitly unpacked from ASAR. `dist` runs this native check before packaging.

## First use

1. Create an administrator password and securely save/print the one-time recovery key.
2. Set the shop identity, tax configuration if applicable, business hours and worker password in Settings.
3. Create categories, then items with prices, shelf locations and optional photos. Create customers.
4. Create and confirm orders. Confirmation reserves rental blocks and assigns gapless invoice numbers. Confirmation opens cash/Visa payment immediately; refundable deposits remain separate.
5. Hand over available items, record returns, complete cleaning, and settle deposits as either administrator or worker. Reports and Excel exports use the same queries.
6. Keep an external USB backup. Automatic local backups protect against accidental changes, not loss of the shop PC. Manual backups include all data/photos and a separate period cash workbook.

## Architecture and security

The renderer has no Node or database access. A sandboxed, isolated preload exposes one validated command bridge. Payloads are checked again in the main process, where session identity, roles and all business rules live. SQL writes affecting bookings or money use immediate transactions; triggers reject booking overlap and modification/deletion of ledger/audit rows. Corrections append reversals. External content, navigation, permissions and downloads are blocked.

Source: `src/renderer`, `src/preload`, `src/main/services`, `src/main/db`, `src/shared`. Numbered SQL migrations are forward-only and make a consistent snapshot before upgrading an existing database. Logs rotate locally and contain action/error identifiers rather than payloads.

See [API](docs/API.md), [accounting](docs/ACCOUNTING.md), [assumptions](docs/ASSUMPTIONS.md), [references](docs/REFERENCES.md), and [verification record](docs/PROGRESS.md).

## Operational limits

- A late return that conflicts with an existing future reservation requires an operator to resolve/cancel that reservation before recording the return; the error identifies the conflict.
- Appointment timestamps are Cairo local wall-clock values. Overnight appointments are not supported.
- Backup archives have a 2 GiB limit and are assembled in memory. Passwords for encrypted backups cannot be recovered. The live SQLite database is not encrypted.
- Imports, cloud services, thermal printers and signatures are outside this release. The optional CSV/XLSX import stretch feature is not implemented.
- An unsigned installer and automated checks are not a substitute for piloting real shop workflows and maintaining external backups.

## Version 1.0.2

See [fixes and performance](docs/FIXES-1.0.2.md). Copy the Setup.exe installer to each shop PC; source files and Node.js are unnecessary. Each PC has independent accounts and data. Do not copy only the executable inside win-unpacked, which requires its adjacent runtime files.


## Requested inventory package (1.0.3)

See [350-item stock package and restoration instructions](release/Inventory-2026-10-30/START-HERE.md). The backup is for initializing inventory, replaces the restored database, and contains no accounts or test orders. Fee presets require 1.0.3 or newer. Version 1.0.9 converts this older package to flat rental prices when restored.


## Reset All Data (1.0.4)

Settings has an admin-only reset button with bold red text and glow. It requires the current admin password and explicit confirmation, removes local shop records/accounts/photos/backups and returns to first-time setup after restart. External exported files are not removed. See [reset behavior and verification](docs/RESET-1.0.4.md).


## Collection cards and order search (1.0.5)

Collection opens with square category cards; selecting one opens paginated image-first item cards. Cards show rental/sale prices and current availability. Search accepts item code, bilingual name, category name or an exact rental/sale price in EGP (including commas and Arabic digits). Both roles can search. Item photos supply category covers automatically; categories/items without photos show a labeled placeholder. Import real photos in the item's details.

New-order customer, employee, category, item and rental/sale fields support typing to filter and keyboard selection. Category filtering is optional; items can be searched directly by code or either language's name. Selecting a category clears the previous item and price. Searching does not change the selected record until an option is chosen. Escape first closes the options. Search inputs accept rapid typing/scanner codes as search text; the global scanner still works elsewhere and with Ctrl+K.

Run `node scripts/test-catalogue-desktop.mjs` for gallery/order-search desktop regression checks, or append `--packaged` after building the installer. Test profiles are isolated from real shop data. See `docs/CATALOGUE-1.0.5.md`.

## Delete items (1.0.6)

Administrators can use **Delete item** inside item details or select item cards and choose **Delete selected items** above the collection. The confirmation names the selected items and warns that deletion cannot be undone; no password is requested. Cancel changes nothing. Bulk deletion is all-or-nothing. Items with unfinished orders, bookings, appointments or pending tasks must be resolved first.

Deleted items disappear from the collection, scanning and new orders. Historical invoice/accounting references remain intact, and there is no in-app restore action. Workers can neither add/edit nor delete items, including through direct IPC calls.

Run `node scripts/test-item-delete-desktop.mjs` (or append `--packaged`) for the single/bulk confirmation and worker-protection checks.

## Sold stock and dashboard (1.0.7)

Confirmed sales now leave available stock immediately, even when physical handover is still pending. The dashboard's Coming up section contains rental pickups and fittings only. A separate **Sold items** section shows pending sale handovers plus sales handed over today; click a row to open its order.

Sold stock remains visible as faded cards with a prominent **Sold** overlay, preserving historical lookup. It is excluded from the Available filter, new-order item choices, date-range availability and new fitting choices. Pending handovers say **Sold · awaiting handover**; use **Hand over sold item** in the order when the buyer receives it. This preserves the existing rule that earned sale revenue is recognized on handover.

The fix applies automatically to existing confirmed sales without rewriting payments or timestamps. Canceled/voided pending sales are released; a refund alone does not put a physically handed-over dress back into stock. Run `node scripts/test-sales-desktop.mjs` (add `--packaged` to check the packaged application).

## Window and taskbar behavior (1.0.8)

Minimize now always uses the Windows taskbar; it does not hide the application in the system tray. The Settings option is now labeled **Keep running in the system tray when the window is closed**, and applies only to the Close (X) button. With that option off, closing the window exits the application.

Opening the app again, or using the tray Open/Lock/double-click actions, restores and focuses the existing window. Unsaved forms remain intact. Reminders continue while minimized. Run `node scripts/test-window-desktop.mjs` (add `--packaged` for the packaged application) to verify native taskbar window styles, minimize/restore, second-instance reopening, close-to-tray and normal exit.

## Flat rental prices and payment checkout (1.0.9)

Rental prices cover the entire interval: a 1,500 EGP dress costs 1,500 EGP whether rented for one, three or seven days. Pickup defaults to today and return to three calendar days later (10th to 13th). Both dates are editable; moving pickup preserves the chosen duration. Date changes do not reset an administrator's price override. Preparation/cleaning buffers still affect availability only.

**Confirm order** now confirms the booking and immediately opens the payment popup with the outstanding balance. Choose cash/Visa and a full or partial amount, then save. Closing payment leaves a confirmed unpaid order; Record payment remains available for later installments. Deposits are still recorded separately.

Schema 5 converts existing stock to flat pricing after an automatic pre-migration snapshot. Existing saved orders (including drafts), invoices, payments and reports retain their original financial snapshots. Recreate an old draft if it contains a previously multiplied price. Older inventory backups remain restorable and upgrade on restart.

Run `node scripts/test-rental-checkout-desktop.mjs` (or append `--packaged`) for pricing, editable dates, automatic checkout, partial payments, failed confirmations, mixed orders and Arabic worker checks.

## Uninstall removes local data (1.0.10)

Install this version to replace the old uninstaller. Removing Atelier Manager through Windows Settings or its Uninstall shortcut then deletes its local data as well. Upgrading by running a newer Setup.exe over the installed app preserves data; do not uninstall first if you want to keep it. Deleting only a desktop shortcut or manually deleting the executable does not run the uninstaller.

The change uses electron-builder's built-in NSIS data cleanup and its update guard. `node scripts/test-uninstall-data.mjs` compiles and executes that cleanup branch with profile paths redirected to an isolated test folder, checking actual deletion, update preservation, and unrelated/external-file preservation. This check requires the cached NSIS tools from `npm run dist` and does not uninstall the live shop application.

## Worker access (1.0.11; narrowed in 1.0.12 below)

Both accounts can now use every shop feature except Settings. Workers can set discounts and prices, manage categories/items/photos, edit/archive customers, manage fittings and all tasks, enter expenses, settle deposits, refund/cancel/void orders, manage attendance and payroll, see purchase costs and profit, export Excel, create/restore backups, and view audit history. Existing validation, booking conflicts and transaction safeguards still apply; actions are audited under the account that performed them.

Settings remains administrator-only, including tax/shop configuration, logo changes, worker password management, recovery-key printing and Reset All Data. Workers receive only the existing public shop name/contact/language subset from settings.get. Language switching remains available to both roles. This policy supersedes the worker restrictions described in older release notes. No database migration or account recreation is needed.

Run `node scripts/test-worker-access-desktop.mjs` (or append `--packaged`) to verify worker discounts, expenses/profit, Excel, photo imports, backups, Arabic layout, and Settings protection in the actual desktop app.

## Admin-only Audit, Backups and Team & Payroll (1.0.12)

Audit history, Backups, and Team & Payroll are now admin-only, along with Settings. Workers cannot open these sections or invoke their protected commands. Employee administration, attendance, salary payments, and the staff report/Excel export are restricted to admin. Automatic daily backups continue in the background.

Worker discounts, stock/customer/order management, tasks/fittings, expenses, profit and other financial reports/exports remain available. Order and task selectors use a limited employee.options lookup (ID/name/active only); salary, commission, phone and user-account details are not returned. General cash/profit reports retain their accounting totals, including aggregate staff costs.

Run `node scripts/test-worker-access-desktop.mjs` (or append `--packaged`) to check worker access restrictions and retained permissions, plus admin access to all four protected sections. Install this update over the existing version to keep your shop data.

## Flexible deposits and payment removal (1.0.13)

Collect any deposit amount without setting it beforehand on the order/item. Deposit presets still apply to the optional pickup requirement, but no longer limit collection.

Admins can open an order's payment history and choose **Remove payment**, enter a reason and save. The selected receipt is reversed and the balance updated; the order stays active. Workers cannot remove payments. Original entries remain marked Removed for accounting history. Fully or partly refunded/settled amounts cannot be removed when doing so would make collected funds negative.

## Lost admin password and recovery key

A maintainer-only offline recovery utility is available. See [Support recovery](docs/SUPPORT-RECOVERY.md). Passwords remain hashed; no master password is added.


## Customer names in reports (1.0.14)

Cash-flow reports now include Customer name / اسم العميل beside the invoice, including order payments, deposits, refunds and corrections. Excel exports include the same column in both languages. Sales, rentals, profit and outstanding reports retain their customer names. Unrelated expense rows have no customer.


## Payment and permission revision (1.0.15)

See [revision details](docs/REVISION-IN-PROGRESS.md) for advance payments, insurance, per-item cancellation fees, corrections, order editing, customer removal and the unified Settings section. Run `node scripts/test-revised-workflows-desktop.mjs` and `node scripts/test-settings-hub-desktop.mjs` for the updated desktop workflows. Historical desktop scripts may still assert older labels/navigation.

