# Collection cards and searchable orders — 1.0.5

## Delivered

- Collection begins with category cards. Click a category to browse its items; use the Categories button to return.
- Square cards dedicate the larger area to the photograph and the smaller area to name, prices and status. First item photo becomes its thumbnail; the first matching photo in a category becomes the category cover. Labeled placeholders appear when no photos have been imported.
- Item details, photo imports, editing, archiving, availability checks, barcode-label selection, category management and existing filters remain available with their existing permissions.
- Both roles search categories/items by code, English/Arabic name or rental/sale price. The same search semantics are supported by the item service. Price search accepts 10,000, 10000.00 and Arabic digits.
- Category summaries use filtered membership, minimum prices and current available counts. Current availability accounts for active rental buffers, overdue bookings and confirmed reserved sales.
- New-order fields remain in the form: searchable customer (name/phone), sold-by employee, optional category, item (code/bilingual name/category) and rental/sale type. Changing the category clears the prior item/price. Date-dependent nightly pricing and worker list-price enforcement remain intact.
- Search selectors support keyboard navigation, Enter selection, Escape to close options and Tab navigation. Arbitrary free text cannot become an item/customer ID. Fast typing in search no longer opens the scanner accidentally. Ctrl+K remains the scan shortcut.
- Item grids render at most 24 cards, thumbnails load lazily, and selector lists render at most 80 matching options with a narrow-search prompt. Local catalogue searches reuse the loaded data instead of repeatedly requesting SQLite for each keystroke.

## Validation

- Lint, strict TypeScript, 102 Vitest tests and production build.
- New unit tests: price parsing, Arabic/name/category/code matching, both role results/cost redaction, current blocked status and reserved sales.
- Desktop tests: square card geometry, category navigation, pagination, exact-price/code/name search, empty results, labels, details, Arabic RTL, invalid selector text, category-change clearing, staff/customer/item lookup, real admin and worker order submission, worker readonly price, category/item photo display and minimum-width overflow.
- Existing desktop smoke: initialization, page navigation, scanner, rental/deposit settlement, PDF invoices/labels, imported images and renderer isolation.
- Existing UI audit: scanner does not corrupt unsaved input; closing scan preserves the underlying form; recovery-key display persists.

## Files and packaging

Main changes: `Catalogue.tsx`, `SearchableSelect.tsx`, `ui.tsx`, `Orders.tsx`, `App.tsx`, `styles.css`, bilingual locale JSON, shared `catalogue-search.ts`, and the item-list service. No database migration or shop-data replacement.

Installer: `release/Atelier-Manager-1.0.5-Setup.exe`. Existing external backups and earlier installers remain untouched. Production photographs and data remain in userData. Tests create fresh private profiles under `.test-data`.

Commands: `npm run verify`, `node scripts/test-catalogue-desktop.mjs`, `npm run smoke`, `node scripts/audit-ui.mjs`, `npm run dist`, `node scripts/test-catalogue-desktop.mjs --packaged`.
