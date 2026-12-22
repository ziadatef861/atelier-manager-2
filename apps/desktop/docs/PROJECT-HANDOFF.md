# Atelier Manager — complete project handoff

Prepared 1 November 2026, Africa/Cairo. Current application: **1.0.3**. Current database schema: **4**.

This is a continuation brief for another AI chat or developer. It describes the actual project, the original requirements, subsequent decisions, delivered files, verification history and remaining limitations. Read this together with the source. Do not infer that every original requirement is perfectly implemented merely because it appears here. Code and regression tests are the authority for current behavior; intended requirements and unverified areas are identified separately.

## 1. Instructions to the next assistant

You are continuing an existing application called Atelier Manager. Reuse this implementation rather than starting over. The original workspace is `D:\Work\Elavera Ateilier` on Windows. On a different computer, locate the extracted project root and use that path instead. The separate Codex visualization directory listed in the original conversation is not part of the application.

Before changing anything, inspect AGENTS.md if present in the new workspace or applicable parents, README, CONTRIBUTING if present, docs, package.json, package-lock.json, configs, source, tests, and Git status/history if available. This original workspace still is not a Git repository as of this handoff; there are no commits or branches to reference. Do not fabricate Git history. No applicable AGENTS.md was found during original construction. New workspace instructions may differ.

The user prefers action without clarification questions: make reasonable assumptions and record them in docs/ASSUMPTIONS.md. Never delete user files or overwrite live shop records as part of testing. Continue the specific new request while preserving the existing features. Use isolated test data and migrations for schema changes. Do not silently rewrite historical financial transactions. Do not introduce cloud services, telemetry, network dependencies at runtime or default passwords. Explain material limitations honestly.

The previous work built the app, audited and fixed it, improved measured response times, and prepared a specific inventory package. No new feature request is implied just by receiving this handoff. Once the user supplies the next task, inspect its affected code, implement it, test it, and build a new release if application code changes require one.

## 2. Product, purpose and scope

Atelier Manager is a fully local Windows desktop management application for a wedding/formalwear shop that rents or sells individually identified dresses, accessories and flowers. Each physical item has a unique code and its own availability history. An order may contain multiple items and mix rental and sale lines; it is not a product-quantity or bundle system.

Target OS: Windows 10/11 x64. Primary deployment: one shop PC, one local SQLite database. Multiple shops can each install the same installer, with separate accounts, inventory, transactions and backups. There is no synchronization or shared central database. Copying the installer is enough to install the software; copying only the executable from win-unpacked is not enough because it relies on adjacent Electron files.

Languages: English LTR and Arabic RTL, with live direction switching and local Arabic fonts. Currency: Egyptian pounds, EGP. The date system is Gregorian; shop timezone is Africa/Cairo. The app is designed for mouse, keyboard and keyboard-wedge scanners, with touch optional.

Out of scope: storefront, online booking, cloud backup/sync, online payments, SMS/WhatsApp, e-signatures, thermal printers, Hijri calendar and automatic updates. CSV/XLSX import with mapping and dry-run was only an optional stretch goal and is not implemented. The supplied inventory JSON is a reference export, not a supported in-app import format.

## 3. Release history and present state

| Release | Work delivered |
| --- | --- |
| 1.0.0 | Initial Electron/React/SQLite desktop app, core workflows, tests, documentation, installer. |
| 1.0.1 | Corrected shared-fee deposit double application, applying deposits to already paid fees, pickup before reservation start, and restore rollback preservation under repeated filesystem failure. Produced the detailed debug report. |
| 1.0.2 | Addressed the 13 issues from that audit: scanner/form interference, stacked dialogs, recovery-key visibility, custody on void, category inheritance, appointment filtering, toast deduplication, thumbnails, invalid profit filters, performance, restore maintenance, localization and exact version display. |
| 1.0.3 | Added per-night rental pricing and item cancellation/damage presets; created and restore-tested the requested four-category, 350-item inventory package. |

The last completed application verification, on 30 October 2026, passed lint, strict typecheck, 92 Vitest tests in 13 files, production build, native SQLite check, Windows NSIS build and packaged desktop smoke tests. This handoff preparation inspected the files on 1 November; it does not claim to have rerun the full suite today. Re-run verification after new code changes.

## 4. Technology and dependencies

The project uses Electron, TypeScript with strict checking, React and Vite. Main/preload bundles are produced with esbuild. SQLite access uses better-sqlite3. Zod defines shared request validation; i18next handles translations; ExcelJS produces workbooks; bwip-js produces Code128/QR labels; Electron prints and saves PDFs. Tests use Vitest, temporary SQLite databases and Playwright-driven real Electron processes. Packaging uses electron-builder NSIS.

Current manifest versions/ranges include Electron 45.1.0, better-sqlite3 13.0.3, React/react-dom 19.3.1, Vite 8.3.5, TypeScript ^5.9.3, Zod 4.6.7, Vitest 5.0.5, electron-builder 26.18.0, esbuild ^0.28.1, Playwright ^1.64.1, i18next ^25.6.0, ExcelJS ^4.4.0, bwip-js ^4.8.0, adm-zip ^0.6.1, lucide-react ^0.468.0, and @fontsource/noto-sans-arabic 5.3.0. The lockfile fixes installed dependency resolutions; do not assume caret ranges or the plugin-react `latest` manifest entry describe the exact installed version. Use npm ci when reproducing this release.

Development requires Node.js 24+ and npm; original checks used Node 24.15.0. End-user PCs do not need Node/npm. The project package is ESM (`type: module`) but main/preload output is CommonJS.

**Native module warning:** better-sqlite3 13 uses a bundled Windows x64 Node-API binary. The project deliberately uses an actual Electron SQLite-open test rather than electron-rebuild. Blindly adding electron-rebuild can cause an unnecessary failing source build. Packaging sets npmRebuild:false and unpacks the entire better-sqlite3 module from ASAR. Preserve this setup unless a tested dependency/platform change requires otherwise.

## 5. Source layout and ownership

| Location | Responsibility |
| --- | --- |
| src/main/main.ts | Electron lifecycle, single instance, app identity, window/tray, protocols, network restrictions, dialogs, platform operations, notifications, periodic backup work and IPC sender checks. |
| src/main/router.ts | Validated command dispatch, authentication boundary, role checks for platform operations, maintenance gate during restore, safe error envelopes. |
| src/main/services/auth.ts | Admin/worker accounts, password/recovery hashing, sessions, idle lock, failed-login backoff. |
| src/main/services/business.ts | Categories, stock, customers, availability, appointments, orders, deposits, ledger mutations, fees/refunds/voids, staff/payroll, tasks/reminders and dashboard. This is a large combined service, not separate classes for every domain listed in the original request. |
| src/main/services/settings.ts | Defaults, validated settings, worker redaction, logo storage and audit. |
| src/main/services/reports.ts | Shared report queries, accounting projections, pro-rata allocation, Excel generation. |
| src/main/services/backups.ts | Online SQLite backups, photos, checksummed archive, encryption, validation, daily retention, restore staging and startup swap. |
| src/main/services/notifications.ts | Atomic persisted notification claim, independent of read state. |
| src/main/printing.ts | Bilingual invoice/receipt HTML, labels, print/PDF generation and local font embedding. |
| src/main/logger.ts | Rotating local logs with sanitized event/action identifiers. |
| src/main/db/index.ts | Open SQLite, pragmas, custom Cairo-date function, migration/version handling and pre-migration snapshot. |
| src/main/db/repository.ts | Common repository wrapper; table identifiers are internal service constants, not renderer inputs. |
| src/main/db/migrations | Four numbered SQL migrations. |
| src/preload/index.ts | Minimal contextBridge API; validates requests and unwraps main-process responses. |
| src/shared/contracts.ts | Business command Zod schemas/defaults. |
| src/shared/desktop-contracts.ts | Auth/settings/report/backup/printing schemas, complete schema map and response types. |
| src/shared/domain.ts | Entity types, session/role types, domain errors and authorization helpers. |
| src/shared/money.ts | Integer money/tax/balance/profit calculations. |
| src/shared/dates.ts | Cairo date formatting, date validation, inclusive overlap and date arithmetic. |
| src/shared/rental.ts | Calendar-night count with one-night minimum. |
| src/shared/normalization.ts | Search/phone normalization. |
| src/renderer/App.tsx | Shell/navigation, auth polling, scan capture, role switching, lock/maintenance presentation and version footer. |
| src/renderer/Auth.tsx | First launch, sign-in, recovery, key acknowledgment and locked overlay. |
| src/renderer/ui.tsx | Forms, field conversion, tables, modal stack, focus handling, errors, toasts, debounced data-loading hook. |
| src/renderer/api.ts | Typed bridge wrapper, formatting helpers and restore lifecycle events. |
| src/renderer/i18n.ts + locales | English/Arabic text and live language/dir behavior. |
| src/renderer/scanner.ts | Timing-based wedge scanner parser. |
| src/renderer/styles.css | Boutique theme, layouts, logical CSS, focus and responsive presentation. |
| src/renderer/pages | Dashboard, Catalogue, Customers, Orders, Calendar, Operations and Administration screens. |
| tests | Business fixtures and 13 test suites described below. |
| scripts | Build/native checks, desktop smoke/regression checks, inventory definitions/export/desktop verification. |
| docs | Accounting, assumptions, API, references, progress, historical audit, fixes report and this handoff. |
| build | Generated main/preload bundles and migration copies. |
| dist | Generated renderer and local font assets. This is not the installer directory. |
| release | NSIS installers, win-unpacked runtime and separate inventory package. |
| artifacts | Build logs, screenshots, performance measurements and verification evidence. |
| .test-data | Disposable isolated test profiles/databases; never treat these as the user's shop database. |

Some TypeScript interfaces use flexible Entity/Row properties with `any`, despite strict compiler settings. Do not describe the code as completely statically modeled. Source is often compressed into long lines; refactor carefully with regression checks if maintainability work is requested.

## 6. Security and process boundaries

Renderer is React UI only; it has no direct Node, filesystem or database access. BrowserWindow uses contextIsolation:true, nodeIntegration:false and sandbox:true. A strict local CSP and navigation/download/permission restrictions are installed. The main process rejects requests from an untrusted webContents or frame. Installed runtime HTTP(S) resource requests are blocked; fonts and assets are bundled locally. Development tooling may need internet to install packages, but business use is offline.

The public bridge is `window.atelier.invoke(action, payload)`. Zod validates in preload and again in main/services. Payloads do not choose their role; main's session owns identity. Strict schemas reject unexpected properties. Safe IPC responses are `{ok:true,data}` or `{ok:false,error:{key,details}}`; preload exposes data or a structured failure to the renderer. A global error boundary handles render failures.

Financial and booking mutations use immediate SQLite transactions. Ledger/audit records are append-only under triggers; corrections append reversals. Items/customers archive instead of deletion. Log rotation occurs around 1 MiB, retaining rotated files; logged content is sanitized event/action identifiers, not request bodies or passwords. Live SQLite is not encrypted. A Windows user with access to shop files can read them; optional encryption applies to exported backups only.

## 7. Accounts, recovery and permission model

Exactly two login roles exist: administrator and worker. First launch creates the admin without a default password, and creates a worker slot with an empty hash that cannot authenticate until configured. Admin sets/resets worker name/password in Settings. There may be more than two employees for payroll; employees are separate records and can optionally link to one login.

Passwords are 8–128 characters at setup/reset, salted with scrypt; comparison uses timingSafeEqual. The recovery key is generated offline, shown once, printable and stored hashed. Recovery resets the admin password and rotates the key. The UI must retain the new key until explicit acknowledgment, including when recovering from a locked session.

Idle lock defaults to five minutes, configurable 1–120. The lock preserves mounted unsaved forms. Failed authentication starts backoff at five failures: 30 seconds, increasing exponentially and capped at 15 minutes. Failed-attempt state is stored locally. No administrator password or recovery key is embedded in the supplied inventory package.

| Capability | Admin | Worker |
| --- | --- | --- |
| Scan/view stock, bookings, schedule and tasks | Yes | Yes |
| Create customers | Yes | Yes |
| Edit/archive customers | Yes | No |
| Create rental/sale orders at list price | Yes | Yes |
| Cash/Visa payments and deposits | Yes | Yes |
| Pickup/return workflow and normal laundry status | Yes | Yes |
| Today attendance | Yes | Yes |
| Historical attendance edits | Yes | No |
| Create/edit/archive items/categories, photos/cost/prices | Yes | No |
| Discounts, overrides, custom booking buffer overrides | Yes | No |
| Fees, waivers, refunds, cancellations, voids, deposit settlement | Yes | No |
| Repair-state administration | Yes | No |
| Appointment creation/editing | Yes | No; worker views |
| Expenses, employees/payroll/commission administration | Yes | No |
| Reports, Excel exports, settings, backups/restore, audit | Yes | No |

Worker responses omit purchase-cost data, employee payroll details and administrator configuration/report data. Worker can see order amounts needed to take payment; do not confuse those with administrator financial reports. Assigned task completion enforces assignment where present. Check both service and IPC tests when changing permissions; hiding buttons is not authorization.

## 8. UI and design

Screens: Dashboard; Collection; Calendar; Customers; Orders & Payments; Tasks & Reminders; Expenses; Staff/Payroll; Reports; Backups; Settings; Audit History. Admin-only routes are filtered from navigation. Shared staff functionality still supports the worker's attendance needs.

Visual palette: background #F8F3EA, latte #B48A6A, darker primary #8B6347, baby pink #F6CAD6, text #3A2B22. Noto Sans Arabic is bundled locally under OFL. Intended standards include readable AA contrast, visible focus, keyboard operation, logical CSS and mirrored RTL layouts/icons. Automated navigation/overflow and screenshot checks are not a complete accessibility certification.

Target minimum window is 1280×720; original comfort target was 1366×768 with DPI-safe layout. Catalogue uses virtual rows, resets the real scroll position when filters change and adapts row count to taller windows. Ordinary tables elsewhere are not all virtualized. Search IPC requests debounce 120 ms while typing; stale responses cannot overwrite newer results. Dashboard obtains aggregate counts instead of transferring full stock just to count it.

Modal dismissal belongs to the top modal only. Locked/inert background modals ignore keyboard dismissal. Scanner burst handling restores the focused form's value and selection, including React's controlled state, so scanning doesn't append codes to unsaved customer names. Known validation messages are translated, including password mismatch. Original audit JSON and user-entered content remain verbatim under a clearly labeled technical-data disclosure.

## 9. Inventory, scanning, photos and labels

Each item has one unique case-insensitive code. Normal generated codes use category type prefixes such as DR-, AC- and FL- with a sequence. The requested initial stock uses explicitly provided numeric codes instead. Category types remain dress/accessory/flower; display categories can be independently named in English and Arabic.

Catalogue supports code/name/size/color search, category/status filters, condition filtering and availability for a date range. Arabic-aware normalization removes diacritics and normalizes common alef/ya/ta-marbuta variants. Scan lookup displays status, location, prices, today's availability and booking information. Unknown and archived codes yield distinct errors. Ctrl+K opens scan; wedge readers emit rapid keystrokes followed by Enter. Detection is heuristic (65 ms gap, minimum length 3), so a physically identical fast human keystroke sequence cannot be distinguished perfectly.

Item statuses: available, rented_out, at_laundry, in_repair, sold. Sold items are unavailable. Laundry/repair can have status_until. Prices/costs, condition, size, color, shelf, multilingual names, prep/cleaning/deposit overrides, nightly basis and fee presets are supported.

Photos import through main-process dialogs; nativeImage resizes to a maximum 1600 px and creates a maximum 320 px thumbnail. Files live under userData/photos and are included in backups. Primary thumbnail is projected into catalogue lists. Local images are served through a restricted atelier-media protocol. Import limits include up to 30 selected images per operation and a 25 MiB individual file check. No remote image service is used.

A4 label generation combines Code128, QR, code and item name. QR encodes the same item code. The label request schema permits 1–200 selected IDs. Physical printer/scanner hardware has not been validated; PDF/media generation and simulated scans have been exercised.

## 10. Availability, rental dates and appointments

Rental date strings are local `YYYY-MM-DD`; timestamps use UTC ISO. Display is normally dd/mm/yyyy with Western digits. Native HTML date-input presentation may follow browser/OS locale. Appointment timestamps are local Cairo wall-clock `YYYY-MM-DDTHH:mm`; overnight fittings are unsupported.

Preparation/cleaning precedence: explicit booking override > item override > category explicit value > global fallback. Category inheritance flags make the fallback reachable; existing categories preserve explicit values during migration. Values are snapshotted into order lines/bookings. Changes to settings do not retroactively rewrite existing bookings.

Blocked range is inclusive: start = pickup minus prep; end = actual return if recorded, otherwise due or today if already picked up and overdue, plus cleaning. Example: pickup 10th, due 12th, prep/cleaning 1 gives block 9–13. A new pickup 14th has start 13 and conflicts; pickup 15th has start 14 and is allowed. Service validation supplies friendly details and an immediate transaction rechecks it. SQL triggers independently reject active overlaps, including effective overdue extensions using cairo_today().

Confirmed sale reservations block sale/rental availability; selling requires future active rental bookings to be resolved first. Pickup requires available physical status and cannot precede the rental's reserved pickup date. Return records actual_return_date, recalculates blocks and releases unused early-return time. A cleaning period sends the item to laundry and creates a clean task; no cleaning days means available. Completing cleaning returns it to availability. A late return that would overlap another reservation currently requires the admin to resolve/cancel that reservation before the return can be recorded; do not silently discard this limitation.

Appointments use configurable business hours, days off and slot size (default 30 minutes). The same item cannot be reserved in overlapping scheduled fittings; unavailable rental/laundry dates produce warnings. Calendar provides month/week/day/agenda presentations, filters and links/actions. Category filtering applies to both rentals and appointments. Verify status semantics in each event source if extending filters.

## 11. Orders, charges, payments and documents

Orders progress through draft, confirmed, closed, cancelled or voided. Lines are rental or sale and are reserved, picked_up, returned or cancelled. Confirmation assigns a sequential invoice number with configurable prefix. Voided invoices retain their number. Monetary totals and tax configuration are snapshots.

Multiple individual lines and mixed rental/sale orders are allowed; no bundles. The same physical item cannot occur twice in one order. Worker must use current list price; admin can change price/discount with audit. Deposit is per rental line, resolved item override > category default > zero. Deposit-before-pickup is configurable; default warns instead of blocking.

Payments are cash or Visa, partial payments are supported, and receipts have sequence numbers. Only an optional reference is stored for Visa, never card numbers. Installment schedules carry dates/amounts, independent of the actual cash ledger.

Version 1.0.3 adds `rental_basis` of booking or night. Old items default to booking to preserve behavior. Night pricing uses max(1, due_date−pickup_date in calendar days); prep/cleaning days do not count. Same-day rental is one night. The default rental charge is rate×nights. The admin price field represents the entire rental charge, not a nightly override. Tax/discount apply to that whole-line amount. Sale pricing is unchanged. Lines snapshot rental_nights and fee presets; historical lines are not repriced when an item changes.

Invoices/receipts are bilingual A4 and include configured shop identity/contact/logo, individual lines, deposits separately as refundable, paid/balance and tax information. They can print or save as PDF through Electron. The recovery key also has a printable page. Actual print output still needs device testing.

## 12. Accounting rules — preserve exactly

Money is integer piasters: EGP 1 = 100. Rates are integer basis points: 1400 = 14%. Display/export uses two decimals; Excel money cells are numeric EGP. Rounding is half-up per line using integer/BigInt arithmetic. Tax starts off, rate zero; no legal/tax rate is assumed. Fees are untaxed. Exclusive tax adds tax to discounted net; inclusive tax extracts the tax share from gross.

```text
order_total = sum(line gross) + sum(non-waived fees)
paid = payment_in + deposit_applied - refund_out
balance = order_total - paid                 (negative = customer credit)
deposit_held = deposit_in - deposit_out - deposit_applied

cash_in = payment_in + deposit_in
cash_out = refund_out + deposit_out + expense_out
         + inventory_purchase_out + salary_out + commission_out
deposit_applied is non-cash

net_profit = earned revenue excluding tax - COGS
           - operating expenses - paid staff costs
```

Deposits and collected tax are liabilities, never profit. Cash/Visa are broken out by method. Unpaid balances are never cash. Rental revenue is earned on pickup, sale revenue on handover, fees on entry unless waived. Cancellation income is retained payments (including applicable deposit conversion), floored at zero. Refunds on non-cancelled orders reduce revenue by their net-of-tax share. COGS uses purchase-cost snapshots of sold items. Inventory purchase ledger entries are cash-out, not an additional profit deduction. Item-linked expenses count once in shop profit.

Per item: rental_count counts handed-over, noncancelled/nonvoided rentals; earnings = rental_income + fee_income + alteration_income + sale_net; direct_costs are linked cleaning/repair/alteration expenses; net_contribution = earnings−direct_costs; item net_profit = net_contribution−purchase_cost; recovery_pct = net_contribution/purchase_cost×100 (unavailable for cost zero); break_even = net_profit>=0; remaining = max(0,−net_profit). Collected and outstanding are separate from earned income, using pro-rata allocation. Largest-remainder allocation preserves each piaster where used. In-range and lifetime columns are distinct.

Golden scenario A: rent 1,000, deposit 500, cost 3,000 EGP. Collect payments 300 cash + 200 Visa + 500 cash and deposit 500 cash. Add damage 150, apply 150 deposit, refund 350 deposit. Cash in 1,500, cash out 350, balance/deposit held zero, revenue 1,150. Linked laundry 80 gives net cash/shop profit 1,070; item contribution 1,070, item profit −1,930, recovery about 35.67%, remaining 1,930.

Golden scenario B: booking 1,000, payment 400 and deposit 500. Cancel and refund payment 250 plus deposit 500. Cancellation income 150; cash in 900, out 750. At 10% commission, 40 accrued and 25 reversed leaves 15; reservation released.

## 13. Fees, cancellations, refunds and voids

Manual late/damage/alteration/other fees are admin-only; no global hardcoded charge is silently posted. Waivers need a reason. Worker return leaves the deposit pending settlement. Admin can apply held deposit to eligible fees, refund it, or create an explicit forfeiture fee and apply deposit to it.

Prior fixes prevent reusing the same shared fee against multiple deposits and applying deposits to fees already paid. Eligibility considers line-specific and shared fees plus outstanding balance; cancelled-order treatment is separate. Refunds are bounded by collected amounts. Cancellation before handover releases bookings and reverses commission pro rata; admin chooses refunds and can leave deposit pending.

Item-level cancellation_fee and damage_fee are nullable presets introduced in 1.0.3. They are copied onto new lines. Damage has a prefilled per-line admin action; the admin supplies a reason and confirms. The cancellation UI suggests refund = max(0, paid−sum(preset cancellation fees)); it retains only money already collected and does not automatically create additional cancellation debt. Refunds remain editable and deposits separate. Presets themselves do not become ledger entries or revenue merely by existing.

Void never deletes financial rows. It appends negative amounts in the original classes, flips direction, references reversed entries and reverses commission. Voiding a handed-over item requires explicit admin confirmation of physical recovery (`items_recovered`). Recovered rental items enter laundry, recovered sale items repair/inspection; a financial correction must not falsely make an item still with a customer available.

## 14. Staff, expenses, reminders and settings

Employees have contact details, base salary, optional login link, active flag and commission rate. Attendance supports present/absent/late/leave and optional times; worker writes are limited to today. Salary records are monthly: base, commission, bonus, deduction, net, payment status/time. Payment posts salary_out/commission_out; paid records cannot be paid twice. Commission optionally accrues on payments excluding deposits/tax, and refunds create negative entries. Negative carry-forward is supported. Salary preparation/payment detect changed commission totals.

Expenses have category, date, amount, cash/Visa method, optional item link and cleaning/repair/alteration/other cost type. Tasks include prepare/clean/return/other with due dates, assignment and completion. Clean completion can release laundry stock.

Reminders include pickup offsets, prepare at block_start and daily overdue returns. Generation is deduplicated in SQLite. Delivery claim uses notified_at, separately from read_at, so unread notifications are not redisplayed on every restart. Windows notifications run while the app is open/minimized; tray behavior is configurable. No service runs notifications while the app is fully closed. Toast presentation depends on Windows settings.

Default settings: shop name Atelier Manager; contact blank; language en; idle 5 minutes; global prep/cleaning 1/1; deposit-before-pickup false; tax off/rate0/exclusive; invoice prefix AT-; commissions off; hours 10:00–20:00; no days off; slot 30 minutes; pickup offsets [2,1]; stale-backup warning 2 days; minimize-to-tray true. Logo is imported separately. Settings and dangerous operations are audited.

## 15. Reports and Excel

Admin reports: Sales, Rentals, Cash Flow, Expenses, Profit, Outstanding Debts with aging, Dress Profitability, and Staff Salaries/Commissions. UI has month presets and custom dates, detail rows and totals, and Excel export. Current filters include numeric item/customer/employee/category IDs; this is a basic UI, not a polished searchable entity-picker for every report.

Screen and export call the same query code. Workbook has Summary and Details, filter/language/generated-at context, numeric money cells, formatting, styled headers, frozen panes, bounded widths and RTL sheets for Arabic. Export language can differ from screen language. Report dates and values must remain consistent.

Payment-method filters are rejected for accrual profit, dress, sales/rentals and debt reports to avoid inconsistent partial filtering. Cash/expense and paid staff flows support method filtering; salary bases and accrued commissions are not method-specific cash quantities. Existing query contracts and report tests describe exact supported behavior.

## 16. Persistence, migrations, backups and restore

Live files are under `%APPDATA%/Atelier Manager`, outside installation. Main database is atelier.sqlite; imported images are in photos; logs and automatic backups are local subdirectories. Upgrade/uninstall preserve userData. Use `ATELIER_TEST_DATA` to redirect to a disposable test profile when testing; do not set it to production accidentally.

SQLite pragmas: WAL, foreign_keys ON, busy_timeout 5000. Migrations are numbered forward-only SQL and applied transactionally. Existing databases get a consistent pre-migration VACUUM INTO snapshot. Newer-schema data is refused. Four migrations are included: 001 initial schema/triggers; 002 overdue-aware booking triggers; 003 category inheritance, notification state and performance indexes; 004 nightly pricing and fee snapshots. Full SQL is included in the appendices below.

Backups use online SQLite backup, photos and a manifest with format/app/schema versions and SHA-256 checksums. Optional password encryption uses AES-256-GCM with a scrypt-derived key; lost passwords cannot be recovered. Backup archives currently have a 2 GiB limit and are assembled in memory.

Automatic backup runs at startup/periodically, at most once per successful Cairo day, retaining the latest 90 automatic files. Manual backup always includes all restorable data and photos. Its from/to date range controls a separate cash XLSX exported beside it; it does not filter the backup's database. The separately generated inventory-only package is not a manual period report and contains no transaction workbook.

Restore: native file selection → inspect manifest/checksums/schema → expiring selection token/summary → admin confirmation → snapshot current data → stage replacement → pending-restore marker → restart → startup swap. Newer schema and corrupt packages are refused. Rollback preserves original data on failure, including a prior fix retaining rollback files when rollback itself fails. Main-process maintenance blocks other commands while restore stages/awaits restart; UI becomes inert, and failure restores interaction. This is replacement, never merging.

## 17. Requested inventory package — exact contents

On 30 October the user requested the following categories and initial stock. All price figures below are EGP; stored values are multiplied by 100.

| Category | Arabic | Count | Codes inclusive | Rent/night | Sale | Cancellation preset | Damage preset | Prep / cleaning |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | --- |
| Wedding Dresses | فساتين الزفاف | 100 | 10001–10100 | 10,000 | 25,000 | 2,500 | 2,500 | 5 / 5 days |
| Formal Dresses | فساتين السهرة | 100 | 20001–20100 | 3,000 | 5,000 | 500 | 500 | 3 / 3 days |
| Flowers | الزهور | 50 | 30001–30050 | 250 | 1,000 | Unset | 100 | Inherit global |
| Other Accessories: Bags | إكسسوارات أخرى: حقائب | 50 | 40001–40050 | 250 | 1,000 | Unset | 100 | Inherit global |
| Other Accessories: Fans | إكسسوارات أخرى: مراوح يدوية | 50 | 41001–41050 | 250 | 1,000 | Unset | 100 | Inherit global |

There are four categories, not five: bags and fans both belong to Other Accessories. Total 350 physical items, each with a unique numeric string code. All explicitly use nightly pricing.

User requested everything else blank. Required names therefore use bilingual type/code placeholders, e.g. Wedding Dress 10001 / فستان زفاف 10001; Formal Dress / فستان سهرة; Flowers / زهور; Bag / حقيبة; Fan / مروحة يدوية. Size/color/condition/shelf/photos are empty. Item buffer overrides and deposit overrides are unset. Wedding/formal duration values are category defaults. Flowers/accessories inherit global defaults (1 day each in the fresh profile), since no durations were specified. Required nonnegative purchase costs are zero, and no purchase cash-out is posted. Category deposits default zero; items start available. Required technical IDs/status/timestamps necessarily exist.

Files in `release/Inventory-2026-10-30/`: Atelier-350-items.atelier, inventory.json, inventory-en.png, inventory-ar.png and START-HERE.md. JSON lists all items and categories and explicitly declares money_unit=piasters; it is a reference, not an app import.

**The backup contains inventory but no users/passwords, customers, orders, payments, employees or photos.** It includes a preparation audit record. It was created from a separate inventory database, restored into a separate verification copy and tested there. All test accounts/transactions remained only in that verification copy. Existing shop data was not modified.

To use: install 1.0.3+, sign in/create a temporary admin to access Backups, back up any existing data, inspect/restore the .atelier file, then after restart create the shop's real admin and save the new recovery key. This inventory backup replaces the complete database and accounts. Never restore it to an active shop expecting a non-destructive stock merge; a separate import feature would need implementation.

The desktop inventory test compared all 350 records against the reference, verified category buffers and RTL, then tested a two-night wedding charge of EGP20,000 and a cancellation retaining EGP2,500. Screenshots show actual restored stock. The clean distributable backup is unaffected by these transactions.

## 18. Performance work and evidence

The 1.0.2 benchmark used the same PC, temporary in-memory SQLite, 3,001 items and 3,001 orders, median of three warm runs after warm-up. It measures service execution, not app launch, IPC transfer or rendering. History is sparse; do not extrapolate to millions of records or slow hardware.

| Operation | Before | After |
| --- | ---: | ---: |
| Date-range availability list | 487.70 ms | 13.90 ms |
| Orders plus balances | 25.33 ms | 3.54 ms |
| Profit report | 1,219.84 ms | 41.43 ms |
| Basic stock list | 3.06 ms | 6.39 ms |

Basic stock adds a few milliseconds because it now projects thumbnails and inheritance metadata. Improvements removed per-item/per-order SQL repetition, grouped report history by IDs, reused Cairo formatters, added indexes and avoided irrelevant computations. Fresh indexes are built per report; there is no persistent cross-session financial cache. Some queries still load whole histories into memory. Keep performance claims tied to the actual workload and measurements.

## 19. Test inventory and how to reproduce

Suite files: accounting.test.ts; auth.test.ts; booking.test.ts; business.test.ts; reports.test.ts; backup.test.ts; migrations.test.ts; ipc.test.ts; hardening.test.ts; i18n-scanner.test.ts; audit-regressions.test.ts; performance.test.ts; inventory-rates.test.ts. business-fixture.ts is shared setup, not an additional suite.

Coverage includes inclusive prep/cleaning boundaries, category/item/booking overrides, early/late returns, cancelled release, sold stock, trigger rejection, two accounting golden scenarios, half-up tax, partial payments/installments/voids, worker authorization/redaction, password/backoff/recovery/idle locks, upgrade snapshots, encrypted/plain backup round trips with photos and invalid archives, Excel readback/RTL/totals, i18n parity, scanner parsing, duplicate deposit bugs, custody quarantine, restore maintenance, notification claims, bulk-vs-individual availability and nightly pricing/preset snapshots.

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run native:electron
npm run dist
node scripts/smoke.mjs --packaged
node scripts/audit-ui.mjs
```

`npm run dev` builds and launches Electron; it is not a conventional live Vite dev server. `npm start` launches the already built app. `npm run verify` combines lint, typecheck, tests and build. `npm run test:watch` starts Vitest watch. `npm run smoke` uses the development executable; add --packaged to the script for the release runtime.

scripts/smoke.mjs verifies setup/key acknowledgment, all navigation at minimum window size, scanner, rental/payment/return/settlement, invoice/label PDFs, photo import/resize/media, language direction and renderer sandbox isolation. scripts/audit-ui.mjs checks scanner preservation of unsaved customer input, top-modal Escape, recovery-key survival beyond auth polling, and saving the original customer name afterward. Tests use isolated profiles and close their Electron instances.

Inventory generation is special: scripts/inventory-data.ts holds the exact definitions; scripts/export-inventory.ts creates an empty source profile, inserts validated stock without accounts, exports the clean backup/reference, restores into another profile and writes artifacts/inventory-verification.json. It uses a fixed output directory and intentionally fails if it already exists. Do not blindly rerun/delete the delivered folder. For a revised export, choose a new versioned directory and update the generator/test paths deliberately.

Original generator commands:

```powershell
npx esbuild scripts/export-inventory.ts --bundle --platform=node --format=cjs --external:better-sqlite3 --outfile=artifacts/inventory-generator.cjs
node artifacts/inventory-generator.cjs
node scripts/test-inventory-desktop.mjs
```

The inventory desktop script reads the restored test directory from artifacts/inventory-verification.json and expects first launch. After one successful run that profile is initialized and has test transactions, so rerunning needs a fresh restored test profile. A source archive intentionally does not contain the old .test-data directory; do not interpret absent old machine paths as a production issue. Test passwords in scripts are isolated fixtures, never production credentials.

## 20. Installer and deployment

electron-builder creates per-user x64 NSIS with desktop/Start Menu shortcuts, installation-directory selection and userData preservation. appId is com.atelier.manager. Current installer is `release/Atelier-Manager-1.0.3-Setup.exe`. `release/win-unpacked/Atelier Manager.exe` is useful for packaged tests only with its whole runtime folder. No updater is configured.

Installer is unsigned and currently uses the default Electron icon. Windows may show SmartScreen's unknown-publisher warning. Build success and unpacked runtime success do not prove a full install/upgrade/uninstall lifecycle on all target PCs. Separate Windows 10 and physical device tests are still needed.

Delivered hashes recorded after 1.0.3 build:

```text
Installer SHA-256
94F2EC452DA5643BE77F40DE5095F26F4FD85D743323EDB775AD9DFF5FE79CF2

Atelier-350-items.atelier SHA-256
AB6FBE4F8F7D0066A81149C01D3CF1DE5E3FCA182D94F0980D3F4949273C7424
```

## 21. Known limits and areas to re-check

Do not promise the program is bug-free or that every original acceptance criterion was exhaustively certified. The old audit's named issues were corrected and targeted tests passed; that is a bounded statement.

- Physical scanner/printer, USB fault conditions, Windows toast visibility across configurations, actual installer upgrade/uninstall and a separate Windows 10 PC were not exercised.
- Backups are full replacements, no stock merge/import. JSON/Excel report exports are not importable inventory files.
- Live DB is unencrypted; no cloud backup/sync, licensing server, remote admin or multi-PC concurrency design exists.
- Monetary/report history is loaded into memory in parts; benchmark scale was thousands, not millions. Not every table is virtualized or server-paginated.
- Category selection and generic administration screens are functional but some inputs remain technical/basic (numeric report filters, comma-separated day/reminder lists, measurement notes stored as JSON).
- Complete string-localization/accessibility/manual workflow review is not guaranteed by translation-key parity. User names, item names and original JSON intentionally preserve supplied text.
- The cancellation fee preset does not create an unpaid cancellation charge if collected money is insufficient. Automatic deposit collection or card charging is absent.
- Past incorrect transactions are not silently repaired when updating; reconciliation would be a separately authorized task.
- Some source documentation predates newer fields. In particular the older API overview omits inheritance flags, custody confirmation, nightly basis/fees and some desktop actions. Exact shared schemas, migration SQL and this handoff's appendices supersede those omissions.
- Bulk timing/scanner detection is heuristic. Native date inputs can display OS-specific placeholders despite dd/mm/yyyy formatting elsewhere.
- The original desired layer list included many separately named services; actual business logic is consolidated in business.ts. Refactoring is a possible future improvement, not already delivered.

## 22. Original project acceptance targets to preserve

Future changes should retain working scan status/location/next booking; service and trigger booking conflict enforcement; return/laundry/clean transitions; both-role permission checks via direct IPC; golden accounting scenarios A/B; separate deposit/tax/cash/earned figures; accurate per-dress contribution/recovery; numeric bilingual Excel whose totals equal screens; full backup/restore with photos and stale warnings; EN/AR direction switching; and green lint/typecheck/tests/build/installer. Maintain unique physical stock codes, offline operation, source/license hygiene and persistent audit trails.

Reference repositories were used for workflow/design inspiration only. The recorded review identified MIT for moyshiginzburg/dress-rental-business-management, AGPL-3.0 for Synapsr/Louez, and AGPL-3.0-only source with separately licensed packaged components for Posnic/POS. No reference source code was copied. Noto Sans Arabic is OFL licensed. See docs/REFERENCES.md; these are recorded project findings, not a fresh license re-audit on the handoff date.

## 23. Moving this work to another chat/project

Attach this document and the source archive prepared alongside it. The new assistant needs actual source files; a prose description alone cannot reliably reproduce all implementation details or fixes. Extract the archive into a working folder, preserve package-lock.json and the four migrations, inspect instructions, install dependencies with npm ci, and run checks before changing anything. Keep production databases/backups separate from development fixtures.

The source handoff archive contains source, tests, scripts, docs, root configs/manifests and the separate requested stock package. It omits node_modules, build/dist, win-unpacked runtime, old .test-data and live userData. Generated files can be rebuilt. The installer is delivered separately and is not needed merely to edit code. No real shop passwords or recovery keys should be sent to a new chat.

Suggested message to paste with the attachments:

> Continue my existing Atelier Manager project from the attached source and PROJECT-HANDOFF.md. The current release is 1.0.3 and SQLite schema is 4. Read the handoff, README, assumptions, accounting, shared contracts, migrations and tests before changing anything. Preserve the offline Windows Electron app, English/Arabic RTL, money/booking rules, role enforcement, existing fixes and inventory package. Do not scaffold a replacement or touch live shop data. Use isolated profiles, migrations and regression tests. Make reasonable assumptions without asking routine questions and document them. My next requested change is: [describe the new work here].

## 24. Exact implementation reference appendices

The appendices below are copied from this workspace at handoff time so the description contains the exact migration definitions and request schemas, including every database field, index/trigger definition and validation default. They are reference material; edit the actual source files when implementing changes. Migration order matters: later migrations replace/add to earlier definitions.

### Reference: src/main/db/migrations/001_initial.sql

```sql
CREATE TABLE users (id INTEGER PRIMARY KEY, role TEXT NOT NULL UNIQUE CHECK(role IN ('admin','worker')), name TEXT NOT NULL, password_hash TEXT NOT NULL DEFAULT '', recovery_hash TEXT, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until TEXT, created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE TABLE employees (id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', user_id INTEGER UNIQUE REFERENCES users(id), base_salary INTEGER NOT NULL DEFAULT 0 CHECK(base_salary>=0), commission_rate_bps INTEGER NOT NULL DEFAULT 0 CHECK(commission_rate_bps BETWEEN 0 AND 10000), active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE settings (id INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, value TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE TABLE categories (id INTEGER PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('dress','accessory','flower')), name_en TEXT NOT NULL, name_ar TEXT NOT NULL, default_prep_days INTEGER NOT NULL DEFAULT 1, default_cleaning_days INTEGER NOT NULL DEFAULT 1, default_deposit INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE items (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE, category_id INTEGER NOT NULL REFERENCES categories(id), name_en TEXT NOT NULL, name_ar TEXT NOT NULL, size TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '', purchase_cost INTEGER NOT NULL DEFAULT 0 CHECK(purchase_cost>=0), rental_price INTEGER NOT NULL DEFAULT 0 CHECK(rental_price>=0), sale_price INTEGER NOT NULL DEFAULT 0 CHECK(sale_price>=0), condition TEXT NOT NULL DEFAULT 'good', shelf_location TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available','rented_out','at_laundry','in_repair','sold')), status_until TEXT, prep_days_override INTEGER, cleaning_days_override INTEGER, deposit_override INTEGER, archived_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX idx_items_code_status ON items(code,status);
CREATE TABLE item_photos (id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES items(id), path TEXT NOT NULL, thumb_path TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE item_status_events (id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES items(id), previous_status TEXT, status TEXT NOT NULL, status_until TEXT, reason TEXT NOT NULL DEFAULT '', user_id INTEGER REFERENCES users(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, event_date TEXT, measurements TEXT NOT NULL DEFAULT '{}', notes TEXT NOT NULL DEFAULT '', archived_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX idx_customers_phone ON customers(phone);
CREATE TABLE appointments (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), start_at TEXT NOT NULL, end_at TEXT NOT NULL, item_ids TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','completed','cancelled')), assigned_to INTEGER REFERENCES employees(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE orders (id INTEGER PRIMARY KEY, invoice_no TEXT UNIQUE, customer_id INTEGER NOT NULL REFERENCES customers(id), status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','confirmed','closed','cancelled','voided')), sold_by_employee_id INTEGER REFERENCES employees(id), subtotal INTEGER NOT NULL DEFAULT 0, tax_total INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, tax_enabled INTEGER NOT NULL DEFAULT 0, tax_rate INTEGER NOT NULL DEFAULT 0, tax_inclusive INTEGER NOT NULL DEFAULT 0, created_by INTEGER NOT NULL REFERENCES users(id), confirmed_at TEXT, cancelled_at TEXT, closed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX idx_orders_invoice ON orders(invoice_no);
CREATE TABLE order_lines (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), item_id INTEGER NOT NULL REFERENCES items(id), kind TEXT NOT NULL CHECK(kind IN ('rental','sale')), unit_price INTEGER NOT NULL CHECK(unit_price>=0), discount INTEGER NOT NULL DEFAULT 0 CHECK(discount>=0), tax INTEGER NOT NULL DEFAULT 0, line_total INTEGER NOT NULL, purchase_cost_snapshot INTEGER NOT NULL DEFAULT 0, pickup_date TEXT, due_date TEXT, actual_return_date TEXT, picked_up_at TEXT, deposit_amount INTEGER NOT NULL DEFAULT 0, deposit_status TEXT NOT NULL DEFAULT 'pending', line_status TEXT NOT NULL DEFAULT 'reserved' CHECK(line_status IN ('reserved','picked_up','returned','cancelled')), prep_days INTEGER NOT NULL DEFAULT 1, cleaning_days INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE bookings (id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES items(id), order_line_id INTEGER NOT NULL UNIQUE REFERENCES order_lines(id), prep_days INTEGER NOT NULL, cleaning_days INTEGER NOT NULL, block_start TEXT NOT NULL, block_end TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, CHECK(block_end>=block_start));
CREATE INDEX idx_bookings_item_dates ON bookings(item_id,block_start,block_end);
CREATE TRIGGER booking_no_overlap_insert BEFORE INSERT ON bookings WHEN NEW.active=1 BEGIN SELECT RAISE(ABORT,'booking_overlap') WHERE EXISTS(SELECT 1 FROM bookings WHERE item_id=NEW.item_id AND active=1 AND block_start<=NEW.block_end AND block_end>=NEW.block_start); END;
CREATE TRIGGER booking_no_overlap_update BEFORE UPDATE ON bookings WHEN NEW.active=1 BEGIN SELECT RAISE(ABORT,'booking_overlap') WHERE EXISTS(SELECT 1 FROM bookings WHERE item_id=NEW.item_id AND active=1 AND id<>NEW.id AND block_start<=NEW.block_end AND block_end>=NEW.block_start); END;
CREATE TABLE installments (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), due_date TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE fees (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), line_id INTEGER REFERENCES order_lines(id), type TEXT NOT NULL CHECK(type IN ('late','damage','alteration','other')), amount INTEGER NOT NULL CHECK(amount>0), waived_by INTEGER REFERENCES users(id), reason TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE ledger_entries (id INTEGER PRIMARY KEY, occurred_at TEXT NOT NULL, direction TEXT NOT NULL CHECK(direction IN ('in','out')), class TEXT NOT NULL CHECK(class IN ('payment_in','deposit_in','deposit_out','deposit_applied','refund_out','expense_out','inventory_purchase_out','salary_out','commission_out')), method TEXT NOT NULL CHECK(method IN ('cash','visa')), amount INTEGER NOT NULL CHECK(amount<>0), order_id INTEGER REFERENCES orders(id), line_id INTEGER REFERENCES order_lines(id), item_id INTEGER REFERENCES items(id), employee_id INTEGER REFERENCES employees(id), reverses_entry_id INTEGER UNIQUE REFERENCES ledger_entries(id), receipt_no TEXT UNIQUE, reference TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX idx_ledger_occurred_class ON ledger_entries(occurred_at,class);
CREATE TRIGGER ledger_no_update BEFORE UPDATE ON ledger_entries BEGIN SELECT RAISE(ABORT,'ledger_append_only'); END;
CREATE TRIGGER ledger_no_delete BEFORE DELETE ON ledger_entries BEGIN SELECT RAISE(ABORT,'ledger_append_only'); END;
CREATE TABLE expenses (id INTEGER PRIMARY KEY, category TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0), method TEXT NOT NULL CHECK(method IN ('cash','visa')), date TEXT NOT NULL, item_id INTEGER REFERENCES items(id), cost_type TEXT CHECK(cost_type IN ('cleaning','repair','alteration','other')), ledger_entry_id INTEGER REFERENCES ledger_entries(id), note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE commission_entries (id INTEGER PRIMARY KEY, employee_id INTEGER NOT NULL REFERENCES employees(id), order_id INTEGER NOT NULL REFERENCES orders(id), payment_entry_id INTEGER NOT NULL REFERENCES ledger_entries(id), amount INTEGER NOT NULL, salary_record_id INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE attendance (id INTEGER PRIMARY KEY, employee_id INTEGER NOT NULL REFERENCES employees(id), date TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('present','absent','late','leave')), time_in TEXT, time_out TEXT, notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(employee_id,date));
CREATE TABLE salary_records (id INTEGER PRIMARY KEY, employee_id INTEGER NOT NULL REFERENCES employees(id), month TEXT NOT NULL, base INTEGER NOT NULL DEFAULT 0, commission INTEGER NOT NULL DEFAULT 0, bonus INTEGER NOT NULL DEFAULT 0, deduction INTEGER NOT NULL DEFAULT 0, net INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','paid')), paid_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(employee_id,month));
CREATE TABLE tasks (id INTEGER PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('prepare','clean','return','other')), due_date TEXT NOT NULL, item_id INTEGER REFERENCES items(id), order_line_id INTEGER REFERENCES order_lines(id), assigned_to INTEGER REFERENCES employees(id), title TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE reminder_log (id INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, message_key TEXT NOT NULL, order_line_id INTEGER REFERENCES order_lines(id), item_id INTEGER REFERENCES items(id), due_date TEXT NOT NULL, read_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE audit_log (id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), action TEXT NOT NULL, entity TEXT NOT NULL, entity_id INTEGER, before_json TEXT, after_json TEXT, reason TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT,'audit_append_only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT,'audit_append_only'); END;
CREATE TABLE backup_log (id INTEGER PRIMARY KEY, path TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'manual', status TEXT NOT NULL DEFAULT 'success', checksum TEXT, created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE TABLE counters (id INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, value INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')));

```

### Reference: src/main/db/migrations/002_overdue_guards.sql

```sql
DROP TRIGGER booking_no_overlap_insert;
DROP TRIGGER booking_no_overlap_update;
CREATE TRIGGER booking_no_overlap_insert BEFORE INSERT ON bookings WHEN NEW.active=1 BEGIN
 SELECT RAISE(ABORT,'booking_overlap') WHERE EXISTS(
 SELECT 1 FROM bookings b JOIN order_lines l ON l.id=b.order_line_id
 WHERE b.item_id=NEW.item_id AND b.active=1 AND b.block_start<=NEW.block_end
 AND MAX(b.block_end, CASE WHEN l.line_status='picked_up' AND l.due_date<cairo_today() THEN date(cairo_today(),'+'||b.cleaning_days||' days') ELSE b.block_end END)>=NEW.block_start);
END;
CREATE TRIGGER booking_no_overlap_update BEFORE UPDATE ON bookings WHEN NEW.active=1 BEGIN
 SELECT RAISE(ABORT,'booking_overlap') WHERE EXISTS(
 SELECT 1 FROM bookings b JOIN order_lines l ON l.id=b.order_line_id
 WHERE b.id<>NEW.id AND b.item_id=NEW.item_id AND b.active=1 AND b.block_start<=NEW.block_end
 AND MAX(b.block_end, CASE WHEN l.line_status='picked_up' AND l.due_date<cairo_today() THEN date(cairo_today(),'+'||b.cleaning_days||' days') ELSE b.block_end END)>=NEW.block_start);
END;

```

### Reference: src/main/db/migrations/003_workflow_performance.sql

```sql
ALTER TABLE categories ADD COLUMN inherit_prep INTEGER NOT NULL DEFAULT 0 CHECK(inherit_prep IN (0,1));
ALTER TABLE categories ADD COLUMN inherit_cleaning INTEGER NOT NULL DEFAULT 0 CHECK(inherit_cleaning IN (0,1));
ALTER TABLE reminder_log ADD COLUMN notified_at TEXT;
CREATE INDEX idx_photos_item ON item_photos(item_id,id);
CREATE INDEX idx_ledger_order ON ledger_entries(order_id,class);
CREATE INDEX idx_ledger_line ON ledger_entries(line_id,class);
CREATE INDEX idx_lines_order ON order_lines(order_id);
CREATE INDEX idx_fees_order ON fees(order_id,line_id);
CREATE INDEX idx_items_category_status ON items(category_id,status);
CREATE INDEX idx_appointments_dates ON appointments(start_at,end_at,status);
CREATE INDEX idx_commissions_employee_salary ON commission_entries(employee_id,salary_record_id,created_at);

```

### Reference: src/main/db/migrations/004_inventory_rates.sql

```sql
ALTER TABLE items ADD COLUMN rental_basis TEXT NOT NULL DEFAULT 'booking' CHECK(rental_basis IN ('booking','night'));
ALTER TABLE items ADD COLUMN cancellation_fee INTEGER CHECK(cancellation_fee IS NULL OR cancellation_fee>=0);
ALTER TABLE items ADD COLUMN damage_fee INTEGER CHECK(damage_fee IS NULL OR damage_fee>=0);
ALTER TABLE order_lines ADD COLUMN rental_nights INTEGER NOT NULL DEFAULT 1 CHECK(rental_nights>=1);
ALTER TABLE order_lines ADD COLUMN cancellation_fee INTEGER CHECK(cancellation_fee IS NULL OR cancellation_fee>=0);
ALTER TABLE order_lines ADD COLUMN damage_fee INTEGER CHECK(damage_fee IS NULL OR damage_fee>=0);

```

### Reference: src/shared/contracts.ts

```typescript
import { z } from 'zod';
import { validDate } from './dates';
export { DomainError } from './domain';
export type { Entity, Session, Role, Item, Booking, OrderLine } from './domain';
const id=z.number().int().positive();
const money=z.number().int().min(0).max(1000000000000);
const date=z.string().refine(validDate,'Invalid calendar date');
const text=z.string().trim().max(4000);
const short=z.string().trim().max(200);
const method=z.enum(['cash','visa']);
const noArgs=z.object({}).strict();
const byId=z.object({id}).strict();
const days=z.number().int().min(0).max(365);
const dateRange={from:date.optional(),to:date.optional()};
const list=z.object({search:short.optional(),status:short.optional(),category_id:id.optional(),item_id:id.optional(),customer_id:id.optional(),employee_id:id.optional(),...dateRange,limit:z.number().int().min(1).max(10000).optional(),offset:z.number().int().nonnegative().optional()}).strict();
const orderLine=z.object({item_id:id,kind:z.enum(['rental','sale']),unit_price:money.optional(),discount:money.default(0),pickup_date:date.optional(),due_date:date.optional(),prep_days:days.optional(),cleaning_days:days.optional()}).strict();
export const schemas = {
 'category.list':noArgs,
 'category.save':z.object({id:id.optional(),type:z.enum(['dress','accessory','flower']),name_en:short.min(1),name_ar:short.min(1),default_prep_days:days.default(1),default_cleaning_days:days.default(1),inherit_prep:z.boolean().default(false),inherit_cleaning:z.boolean().default(false),default_deposit:money.default(0)}).strict(),
 'item.list':list,
 'item.get':byId,
 'item.scan':z.object({code:short.min(1)}).strict(),
 'item.save':z.object({id:id.optional(),category_id:id,code:short.optional(),name_en:short.min(1),name_ar:short.min(1),size:short.default(''),color:short.default(''),purchase_cost:money.default(0),rental_price:money.default(0),rental_basis:z.enum(['booking','night']).default('booking'),cancellation_fee:money.nullable().default(null),damage_fee:money.nullable().default(null),sale_price:money.default(0),condition:short.default('good'),shelf_location:short.default(''),prep_days_override:days.nullable().default(null),cleaning_days_override:days.nullable().default(null),deposit_override:money.nullable().default(null),record_purchase:z.boolean().default(false),method:method.default('cash')}).strict(),
 'item.archive':z.object({id,reason:short.min(1)}).strict(),
 'item.status':z.object({id,status:z.enum(['available','at_laundry','in_repair']),status_until:date.nullable().optional(),reason:short.default('')}).strict(),
 'customer.list':list,
 'customer.save':z.object({id:id.optional(),name:short.min(1),phone:short.min(3),event_date:date.nullable().optional(),measurements:z.record(z.string(),z.union([z.string(),z.number()])).default({}),notes:text.default('')}).strict(),
 'customer.archive':z.object({id,reason:short.min(1)}).strict(),
 'booking.list':list,
 'booking.check':z.object({item_id:id,pickup_date:date,due_date:date,prep_days:days.optional(),cleaning_days:days.optional()}).strict(),
 'appointment.list':list,
 'appointment.save':z.object({id:id.optional(),customer_id:id,start_at:z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/).refine(v=>validDate(v.slice(0,10))),end_at:z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/).refine(v=>validDate(v.slice(0,10))),item_ids:z.array(id).default([]),status:z.enum(['scheduled','completed','cancelled']).default('scheduled'),assigned_to:id.nullable().optional()}).strict(),
 'order.list':list,
 'order.get':byId,
 'order.create':z.object({customer_id:id,sold_by_employee_id:id.nullable().optional(),lines:z.array(orderLine).min(1).max(100)}).strict(),
 'order.confirm':byId,
 'order.payment':z.object({order_id:id,amount:money.refine(x=>x>0),method,kind:z.enum(['payment','deposit']).default('payment'),line_id:id.optional(),reference:short.default('')}).strict(),
 'order.pickup':z.object({line_id:id}).strict(),
 'order.return':z.object({line_id:id,actual_return_date:date.optional()}).strict(),
 'order.fee':z.object({order_id:id,line_id:id.nullable().optional(),type:z.enum(['late','damage','alteration','other']),amount:money.refine(x=>x>0),reason:short.min(1)}).strict(),
 'order.waiveFee':z.object({id,reason:short.min(1)}).strict(),
 'order.settleDeposit':z.object({line_id:id,apply_amount:money.default(0),refund_amount:money.default(0),forfeit_amount:money.default(0),method,reason:short.min(1)}).strict(),
 'order.refund':z.object({order_id:id,amount:money.refine(x=>x>0),method,reason:short.min(1)}).strict(),
 'order.cancel':z.object({order_id:id,refund_amount:money.default(0),deposit_refund:money.default(0),method,reason:short.min(1)}).strict(),
 'order.void':z.object({order_id:id,reason:short.min(1),items_recovered:z.boolean().default(false)}).strict(),
 'order.installments':z.object({order_id:id,installments:z.array(z.object({due_date:date,amount:money.refine(x=>x>0)}).strict()).max(100)}).strict(),
 'expense.list':list,
 'expense.create':z.object({category:short.min(1),amount:money.refine(x=>x>0),method,date,item_id:id.nullable().optional(),cost_type:z.enum(['cleaning','repair','alteration','other']).nullable().optional(),note:short.default('')}).strict(),
 'employee.list':noArgs,
 'employee.save':z.object({id:id.optional(),name:short.min(1),phone:short.default(''),base_salary:money.default(0),commission_rate_bps:z.number().int().min(0).max(10000).default(0),user_id:id.nullable().optional(),active:z.boolean().default(true)}).strict(),
 'attendance.list':list,
 'attendance.save':z.object({employee_id:id,date,status:z.enum(['present','absent','late','leave']),time_in:short.optional(),time_out:short.optional(),notes:short.default('')}).strict(),
 'salary.list':list,
 'salary.save':z.object({employee_id:id,month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),base:money.optional(),bonus:money.default(0),deduction:money.default(0)}).strict(),
 'salary.pay':z.object({id,method}).strict(),
 'task.list':list,
 'task.save':z.object({id:id.optional(),type:z.enum(['prepare','clean','return','other']),due_date:date,item_id:id.nullable().optional(),assigned_to:id.nullable().optional(),title:short.default(''),status:z.enum(['pending','completed']).default('pending')}).strict(),
 'task.complete':byId,
 'reminder.list':noArgs,
 'dashboard.get':noArgs,
} satisfies Record<string,z.ZodType>;
export type BusinessAction=keyof typeof schemas;
export function validatePayload(action:string,payload:unknown):unknown { const schema=(schemas as Record<string,z.ZodType>)[action];if(!schema)throw new Error('errors.unknownAction');return schema.parse(payload??{}); }

```

### Reference: src/shared/desktop-contracts.ts

```typescript
import { z } from 'zod';
import { schemas } from './contracts';
import { validDate } from './dates';
export const settingsSchema=z.object({
 shop_name:z.string().trim().min(1).max(120), shop_contact:z.string().max(300), language:z.enum(['en','ar']),
 idle_minutes:z.number().int().min(1).max(120),global_prep_days:z.number().int().min(0).max(365),global_cleaning_days:z.number().int().min(0).max(365),
 require_deposit_before_pickup:z.boolean(),tax_enabled:z.boolean(),tax_rate:z.number().int().min(0).max(10000),tax_inclusive:z.boolean(),
 invoice_prefix:z.string().regex(/^[A-Za-z0-9-]{1,20}$/),commission_enabled:z.boolean(),business_open:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),business_close:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),business_days_off:z.array(z.number().int().min(0).max(6)).max(7),appointment_slot_minutes:z.number().int().min(5).max(120),reminder_offsets:z.array(z.number().int().min(0).max(30)).max(10),stale_backup_days:z.number().int().min(1).max(30),minimize_to_tray:z.boolean()
}).strict();
export type Settings=z.infer<typeof settingsSchema>;
const noArgs=z.object({}).strict();
const date=z.string().refine(validDate);
const password=z.string().min(8).max(128);
const id=z.number().int().positive();
export const reportSchema=z.object({report:z.enum(['sales','rentals','cash','expenses','profit','outstanding','dress','staff']),from:date,to:date,language:z.enum(['en','ar']).default('en'),filters:z.object({item_id:id.optional(),customer_id:id.optional(),employee_id:id.optional(),category_id:id.optional(),method:z.enum(['cash','visa']).optional(),status:z.string().max(50).optional()}).strict().optional()}).strict().refine(v=>v.from<=v.to);
export const desktopSchemas={
 'system.info':noArgs,
 'auth.status':noArgs,'auth.setup':z.object({name:z.string().trim().min(1).max(100),password}).strict(),
 'auth.login':z.object({role:z.enum(['admin','worker']),password:z.string().max(128)}).strict(),
 'auth.recover':z.object({recoveryKey:z.string().min(1).max(200),password}).strict(),
 'auth.lock':noArgs,'auth.activity':noArgs,'auth.logout':noArgs,
 'auth.worker':z.object({name:z.string().trim().min(1).max(100),password}).strict(),
 'settings.get':noArgs,'settings.save':settingsSchema.partial(),
 'audit.list':z.object({limit:z.number().int().min(1).max(2000).default(250),from:date.optional(),to:date.optional()}).strict(),
 'report.query':reportSchema,'report.export':reportSchema,
 'backup.status':noArgs,'backup.create':z.object({from:date,to:date,password:password.optional()}).strict().refine(v=>v.from<=v.to),
 'backup.inspect':z.object({password:z.string().max(128).optional()}).strict(),
 'backup.restore':z.object({token:z.string().uuid(),password:z.string().max(128).optional()}).strict(),
 'item.photosImport':z.object({itemId:id}).strict(),
 'system.logoImport':noArgs,
 'system.invoice':z.object({orderId:id,receiptId:id.optional(),print:z.boolean().optional()}).strict(),
 'system.labels':z.object({itemIds:z.array(id).min(1).max(200),print:z.boolean().optional()}).strict(),
 'system.printRecovery':z.object({recoveryKey:z.string().min(1).max(200)}).strict(),
 'reminder.read':z.object({id}).strict(),
};
export const allSchemas:Record<string,z.ZodType>={...schemas,...desktopSchemas};
export const requestSchema=z.object({action:z.string().max(60),payload:z.unknown().optional()}).strict();
export interface IPCError { key:string; details:Record<string,unknown> }
export type IPCResponse={ok:true;data:unknown}|{ok:false;error:IPCError};

```

### Reference: src/shared/money.ts

```typescript
import { DomainError } from './domain';
export function roundRatio(amount:number,numerator:number,denominator:number):number { if(!Number.isSafeInteger(amount)||!Number.isSafeInteger(numerator)||!Number.isSafeInteger(denominator)||denominator<=0)throw new DomainError('errors.invalidMoney'); const n=BigInt(amount)*BigInt(numerator);const d=BigInt(denominator);return Number(n<0n?-((-n+d/2n)/d):(n+d/2n)/d); }
export function parseMoney(text:string):number { if(!/^\d+(\.\d{1,2})?$/.test(text.trim()))throw new DomainError('errors.invalidMoney');const [whole,fraction='']=text.trim().split('.');const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));if(!Number.isSafeInteger(result))throw new DomainError('errors.invalidMoney');return result; }
export function formatMoney(value:number):string { return new Intl.NumberFormat('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value/100); }
export function lineAmounts(price:number,discount:number,rateBps:number,inclusive:boolean):{net:number;tax:number;gross:number} { const priceAfterDiscount=price-discount;if(priceAfterDiscount<0)throw new DomainError('errors.invalidMoney');const tax=inclusive?roundRatio(priceAfterDiscount,rateBps,10000+rateBps):roundRatio(priceAfterDiscount,rateBps,10000);return {net:inclusive?priceAfterDiscount-tax:priceAfterDiscount,tax,gross:inclusive?priceAfterDiscount:priceAfterDiscount+tax}; }
export function orderBalance(total:number,ledger:Array<{class:string;amount:number}>):{paid:number;balance:number;deposit_held:number} {const sum=(key:string)=>ledger.filter(x=>x.class===key).reduce((s,x)=>s+x.amount,0);const paid=sum('payment_in')+sum('deposit_applied')-sum('refund_out');return {paid,balance:total-paid,deposit_held:sum('deposit_in')-sum('deposit_out')-sum('deposit_applied')};}
export function dressProfit(purchaseCost:number,rentalIncome:number,feeIncome:number,alterationIncome:number,saleNet:number,directCosts:number){const earnings=rentalIncome+feeIncome+alterationIncome+saleNet;const net_contribution=earnings-directCosts;const net_profit=net_contribution-purchaseCost;return {earnings,net_contribution,net_profit,recovery_pct:purchaseCost?net_contribution/purchaseCost*100:null,break_even:net_profit>=0,remaining:Math.max(0,-net_profit)};}

```

### Reference: src/shared/rental.ts

```typescript
import {validDate} from './dates';
import {DomainError} from './domain';
/** Calendar-night count: same-day rentals have a one-night minimum; prep/cleaning never add chargeable nights. */
export function rentalNights(pickup:string,due:string):number {
 if(!validDate(pickup)||!validDate(due)||due<pickup)throw new DomainError('errors.dateRange');
 return Math.max(1,(Date.parse(due+'T12:00:00Z')-Date.parse(pickup+'T12:00:00Z'))/86400000);
}

```

### Reference: scripts/inventory-data.ts

```typescript
export const categories=[
 {type:'dress',name_en:'Wedding Dresses',name_ar:'فساتين الزفاف',default_prep_days:5,default_cleaning_days:5,inherit_prep:false,inherit_cleaning:false},
 {type:'dress',name_en:'Formal Dresses',name_ar:'فساتين السهرة',default_prep_days:3,default_cleaning_days:3,inherit_prep:false,inherit_cleaning:false},
 {type:'flower',name_en:'Flowers',name_ar:'الزهور',inherit_prep:true,inherit_cleaning:true},
 {type:'accessory',name_en:'Other Accessories',name_ar:'إكسسوارات أخرى',inherit_prep:true,inherit_cleaning:true},
];
const groups=[
 {category:0,count:100,start:10001,en:'Wedding Dress',ar:'فستان زفاف',rent:10000,sale:25000,cancel:2500,damage:2500},
 {category:1,count:100,start:20001,en:'Formal Dress',ar:'فستان سهرة',rent:3000,sale:5000,cancel:500,damage:500},
 {category:2,count:50,start:30001,en:'Flowers',ar:'زهور',rent:250,sale:1000,cancel:null,damage:100},
 {category:3,count:50,start:40001,en:'Bag',ar:'حقيبة',rent:250,sale:1000,cancel:null,damage:100},
 {category:3,count:50,start:41001,en:'Fan',ar:'مروحة يدوية',rent:250,sale:1000,cancel:null,damage:100},
];
export const items=groups.flatMap(g=>Array.from({length:g.count},(_,i)=>({category_index:g.category,code:String(g.start+i),name_en:`${g.en} ${g.start+i}`,name_ar:`${g.ar} ${g.start+i}`,rental_basis:'night',rental_price:g.rent*100,sale_price:g.sale*100,cancellation_fee:g.cancel===null?null:g.cancel*100,damage_fee:g.damage*100,condition:'',size:'',color:'',shelf_location:''})));

```
