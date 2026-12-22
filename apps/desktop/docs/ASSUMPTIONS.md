# Implementation assumptions

- Workspace inspection on 29 October 2026 found an empty directory, no parent AGENTS.md and no Git repository. The specified default stack is used; no user files were removed.
- One local shop database and two login slots (administrator and worker); additional employees are payroll records. The worker login is disabled until the administrator sets a password.
- EGP is stored as integer piasters. Tax rates and employee commission percentages use integer basis points (1400 = 14%). Tax is off initially, with no assumed rate.
- The shop timezone is Africa/Cairo. Date-only rental values remain Gregorian ISO strings; timestamps are UTC. English numerals are used in both languages.
- Manual backups always contain the full restorable database and photos. The requested date range controls a separate period workbook beside the backup, not which records are backed up.
- No default inventory, customer, orders or passwords are shipped. Default settings and login slots are configuration, not demonstration data.
- External network access is used only by development tooling to obtain dependencies. The installed application rejects HTTP(S) requests and uses only bundled assets.
- The Windows installer is per-user and unsigned. Windows SmartScreen may require “More info” then “Run anyway”; production distribution can add code signing separately. Shop data is stored outside the installation directory. As requested on 7 November 2026, version 1.0.10 removes it on uninstall and preserves it on upgrade.
- An operating-system user with access to shop files can access the unencrypted live SQLite database. Optional backup encryption protects backup packages, not the running database.
- The recovery key is displayed only at creation/rotation. The administrator must print or securely record it. Encrypted-backup passwords are unrecoverable.
- SQLite driver version 13 ships a Node-API native binary. An actual Electron database-open check replaces unnecessary ABI rebuilding; packaging explicitly unpacks the module. This was verified in both development and packaged executables.
- Appointment creation/editing is administrator-only; the worker can view the schedule, matching the specified worker capabilities.
- Cancellation may leave a deposit pending; the administrator can subsequently refund it or convert an explicitly recorded forfeiture fee into deposit_applied. That applied amount is included in cancellation income.
- Measurement notes are entered as free text and persisted in a JSON object. Day-off/reminder lists use comma-separated numbers in settings.

- Version 1.0.2 adds explicit category inheritance for global preparation/cleaning defaults; existing categories and booking snapshots keep their previous values.
- Voiding handed-over inventory requires administrator confirmation of physical recovery. Recovered rentals enter laundry; recovered sales enter repair/inspection until explicitly released.
- Audit action/entity labels are translated. Original audit JSON and user-entered text remain verbatim under a technical-data disclosure.


## Inventory request — 30 October 2026

- Supplied inventory is a separate, uninitialized stock-only backup: no production database was modified. Restore replaces existing data and requires fresh administrator setup.
- Names are required, so bilingual type-and-code placeholders are used. Other descriptive fields are blank. Required numeric purchase cost defaults to zero; no financial entries are created.
- Wedding/formal category preparation and cleaning are 5/5 and 3/3 days; unspecified flower/accessory periods inherit global defaults. Bags and fans share Other Accessories.
- New inventory uses calendar nights (due minus pickup, minimum one), excluding preparation/cleaning days. Existing stock retains per-booking pricing.
- Fees are administrator-confirmed presets. Cancellation retains at most the configured fee from payments already collected; no additional cancellation debt is automatically created. Damage fees have a prefilled per-line action.
- See release/Inventory-2026-10-30/START-HERE.md for the complete data specification and restoration steps.


## Reset request — 5 November 2026

- Reset means deleting all local application business records, all accounts, settings, photos, local backups/snapshots and temporary documents. Externally exported files are outside its scope.
- It requires an active admin session, the current admin password and explicit confirmation. No automatic backup is made because local backups are also being erased. Startup resumes an interrupted reset before opening SQLite.
- Fresh schema metadata and empty-profile startup logs/backups are normal after reset. This is application reset, not forensic disk erasure.


## Category cards and search — 5 November 2026

- Existing item photographs are reused; a category cover is the first matching item's available thumbnail. Without a photograph, the card shows a category-specific icon and “No photos added.” No stock/product photographs are invented.
- Category cards summarize the currently filtered items: minimum rental/sale prices, matching item count and available-today count. An empty category shows dashes for prices. Item cards show their exact prices and nightly pricing where configured.
- Price search means an exact rental or sale price in EGP, also accepting thousands separators and Arabic numerals. Code and bilingual name/category matching are partial and case/Arabic-normalization aware. Purchase costs are never searchable by workers.
- Cards are square and responsive, with 24 items per page and lazy thumbnail loading. This replaces table virtualization while keeping the number of rendered cards bounded.
- Category selection in orders is an optional filter; changing it clears that line's item/price. Record selectors retain IDs, require a real selected option, and search both item/category languages. A maximum of 80 filtered options is rendered; a message asks for a narrower search when more match.
- Current availability includes active bookings/preparation/cleaning blocks and confirmed reserved sales, as well as item status. Future availability remains subject to the existing date-range check.
- This release requires no schema migration, does not reseed inventory and does not modify the real shop profile during testing.

## Item deletion — 6 November 2026

- Delete means permanent removal from the live collection, scanner and new-order choices, with no in-app undo/restore. Consistent with the original accounting requirement, the SQLite item row and historical references/photos are retained using `archived_at`; financial records, invoices and historical reports are not erased. Deleted item codes remain reserved so historical identity stays unambiguous. Reset All Data remains the separate feature for erasing the shop profile.
- Both individual and bulk deletion require only the logged-in administrator's confirmation; no password or reason entry is required. The warning states that deletion cannot be undone and that accounting history is kept.
- A selection is processed atomically. Missing/already removed items, active rentals, unfinished draft/confirmed lines, active current/future booking blocks, scheduled current/future appointments or pending item tasks stop the entire deletion. The administrator must resolve those commitments first.
- Item creation/editing and deletion remain restricted in the main-process service, regardless of renderer controls or direct IPC attempts. Selected items from different pages/categories are listed explicitly in the confirmation.
- No production items were deleted during development: service tests and desktop tests use isolated databases/profiles. No new migration is required.

## Sold-stock bug — 6 November 2026

- Read-only inspection confirmed that codes 10044 and 10034 are sale lines in confirmed orders, still reserved, with no recorded handover. The dashboard previously queried all reserved pickups and hardcoded Rental, while item status stayed available until handover.
- A confirmed sale commits the unique item to its buyer immediately: all stock responses project it as sold, with `sale_pending` distinguishing pending physical handover. Raw stock state and financial timestamps remain unchanged until the existing handover action. No production records were edited or automatically marked handed over.
- Coming up is rental pickups/fittings only. Sold items shows all outstanding sale handovers plus handovers on the current Cairo date. Completed older sales remain in orders/reports and as sold catalogue cards.
- Faded cards with Sold overlays were chosen over hiding the records, as explicitly permitted by the request. Category minimum prices exclude sold items, and ready-to-rent counts exclude sale commitments and today's rental blocks.
- New orders, status overrides and scheduled fittings reject committed/sold stock in services. A new sale also rejects an unresolved scheduled fitting. Cancellations and voids release pending sale commitments; a refund alone does not imply the dress was physically returned.
- No schema migration is required. Existing schema-4 backups and inventory packages remain compatible. Sale-membership queries use uncorrelated item-ID sets to avoid scanning every sale separately for each catalogue row.

## Taskbar minimize fix — 6 November 2026

- The reported disappearance came from the explicit minimize-to-tray hide handler, enabled by default. The latest request supersedes the original minimize-to-tray requirement: Minimize now always behaves like a normal Windows taskbar application.
- The existing `minimize_to_tray` storage key is retained for backup/schema compatibility but now controls Close (X) only. Its English and Arabic setting labels state this explicitly. The tray Open, Lock and double-click actions, and second-instance activation, restore/focus the same window.
- If close-to-tray is disabled, closing the main window quits rather than leaving an inaccessible tray process with a destroyed window. Explicit Exit, restore/reset restart, and existing data preservation remain unchanged.
- Native Windows checks confirm the minimized window remains visible to Win32 and eligible for the taskbar; Electron's `isVisible()` alone is not reliable for minimized windows. Tests preserve unsaved form input and use isolated profiles.

## Flat rental period and automatic payment — 7 November 2026

- The latest flat-price request supersedes the earlier per-night stock instructions for all items and all new rental orders. Amounts stored on items remain unchanged; only their pricing basis changes. Legacy IPC item payloads are accepted and normalized to booking for compatibility. Main-process pricing independently ignores nightly flags.
- New order lines and catalogue/scanner availability checks default to today through today + 3 Cairo calendar days. Both dates are editable. Moving pickup preserves a valid chosen duration (including a same-day interval); invalid/incomplete previous dates fall back to three days. Rental length never changes list price or resets an admin override.
- Confirm order commits the draft immediately and then opens payment; no additional confirmation popup or separate initial payment-button click is needed. Saving payment is still explicit. Partial cash/Visa payments remain supported; Cancel/Escape leaves the confirmed order unpaid. The later Record payment action remains necessary for installments, deferred payments and balances. Deposits stay separate.
- Schema migration 005 normalizes stock to booking without altering existing saved orders, invoices, ledger entries, reports or admin overrides. A pre-migration snapshot is automatic. Old drafts retain their entered amounts and should be recreated if their prior nightly totals are unwanted. Schema-4 inventory backups upgrade on restart. No live shop records were changed during development.

## Delete data on uninstall — 7 November 2026

- The latest instruction supersedes the original requirement to retain data after uninstall. Normal Windows uninstall removes the app-owned roaming profile, including all users, database records, photos, settings, logs, migration snapshots and automatic backups. No admin password inside the app is required by the Windows uninstaller.
- Updating the installed application must keep data. The built-in NSIS cleanup runs for ordinary uninstall, while the installer passes --updated when removing an old version during an upgrade.
- Externally saved exports, PDFs, spreadsheets and USB/folder backups are user-owned files outside the app profile and remain. Deleting a shortcut or manually removing an EXE cannot trigger this behavior; use Windows Uninstall. Existing installations need this updated installer before their uninstaller gains data removal.
- Validation executes the installed dependency's actual NSIS cleanup branch with only its profile path redirected into a fresh .test-data directory. It preserves unrelated files and external-backup sentinels. No live profile, registry installation or real shop data was deleted.

## Shared shop permissions — 8 November 2026

- The latest instruction supersedes the original worker permission matrix and earlier admin-only stock/deletion requirements. Both authenticated roles have equal access to all shop operations, financial fields/reports, staff/payroll, all assigned tasks, audit, exports, and backup/restore. This includes discounts, price and buffer overrides, cancellations/refunds/voids, fee waivers, deposit settlement, past attendance/returns and item/category/photo/customer management.
- Settings is the sole restricted feature group: settings editing, logo import, worker password reset, recovery-key printing and Reset All Data remain admin-only in services/IPC. settings.get continues to expose only shop name/contact/language to workers for shared displays; it does not expose the Settings page or configuration controls. Offline recovery still requires its recovery secret.
- Backups and guided full restore are available to workers because they are a separate feature explicitly included by 'everything except Settings'; a full restore necessarily restores the saved accounts/settings along with shop records. It retains checksum/schema validation, pre-restore snapshots and restart behavior.
- A worker remains a worker in the session/database and audit attribution, with no password or account changes. Equal shop permissions do not remove validation, stock/booking conflicts, refund/deposit limits, paid-salary checks, append-only accounting or locked-session protection. There is no schema migration. Development tests use isolated profiles and do not edit live shop data.

## Worker exclusions — 9 November 2026

- The latest request supersedes 1.0.11 for Audit history, Backups and Team & Payroll only. These pages, their reads/writes, manual backup/create/inspect/restore/status commands, employee administration, attendance and salary operations are admin-only. Settings remains admin-only. Staff report queries and exports are also restricted so payroll is not exposed through that alternate screen.
- Employee names are still needed to attribute orders and assign tasks/fittings. A separate authenticated employee.options endpoint returns only id/name/active for these selectors; employee.list and financial/contact/account fields are admin-only. Workers retain the remaining stock, order, discount, refund, expense, profit and task permissions. General financial reports keep their existing cash/profit figures, including aggregate staff costs.
- Worker dashboards do not request or show backup status. Daily automatic backups still run independently of login role; only manual controls are restricted. Audit recording continues for worker actions, and the admin can inspect it. No data migration, account recreation or production-data mutation is needed.

## Flexible deposits and payment removal — 13 November 2026

- Both roles may collect any positive, validated deposit amount per rental line, including when its preset deposit is zero. The preset remains only a pickup requirement when enabled; it is no longer a collection ceiling. Deposits remain separate from revenue and rental payments.
- Admin-only order.removePayment reverses one received payment/deposit in full, with a reason and audit record. The original ledger entry remains and is marked Removed in history; duplicate removal is rejected. Orders, invoices and bookings remain unchanged. Worker direct IPC calls are rejected.
- Removal is a correction, not another customer refund. It posts a negative amount of the original ledger class/method, recalculates balance/held deposit and reverses accrued commission proportionally. Amounts already refunded/applied/settled that would produce negative net collected funds cannot be removed in full. Already voided orders are also protected. Voiding later reverses the remaining net commissions, avoiding double reversal. No database migration or live data edits.

- Offline support recovery assumes the shop owner authorizes a maintainer with local database access. It resets credentials rather than revealing passwords, requires a safety snapshot, and preserves shop data. It is a project command-line utility, not an installed-app feature.


- Reports show Customer name / اسم العميل for order-linked rows, including cash receipts, deposits and refunds. Unrelated expenses have no customer. Item/staff aggregate reports remain aggregate reports.


- 1.0.15: User clarified confirmed-order editing is for admin and worker, and excess cancellation payments are returned separately from insurance. Returns are excluded from displayed Cash out but deducted separately from Net cash. Customer removal hides/reverses linked operational records while preserving internal audit and externally exported files. Legacy unlinked returns are reconciled newest-first within their order/insurance line. Administrator overrides do not permit invalid values or double bookings.

