# Sale classification and sold inventory — 1.0.7

## Cause

Both reported codes, 10044 and 10034, were confirmed sale lines awaiting recorded handover. Two UI/data mismatches combined: the dashboard selected reserved lines without filtering rental/sale, then labeled every result Rental; inventory displayed the item's physical available status without considering the confirmed sale reservation. Scheduled was a fallback label because the dashboard query omitted line status.

## Corrections

- Rental-only Coming up queries with actual line status; sales have a separate Sold items panel and open the related order.
- Confirmed sale commitments project as sold in list/detail/scanner responses, including old orders. Pending handovers are identified explicitly without silently backdating revenue or changing payment records.
- Sold catalogue cards have faded imagery and a large Sold overlay. Sold/Available filters and new-order choices use the same effective stock classification. Unsold stock supplies category starting prices.
- Ready-to-rent counts exclude committed sales and active rental buffers for today. Mixed orders keep rental pickups separate from sale handovers.
- Service checks reject new sale/rental drafts, status changes and future fittings for committed sold items. Sale confirmation/handover also protects unresolved scheduled fittings.
- Sale order lines show Sold or Sold · awaiting handover. The action is Hand over sold item rather than the generic rental handover label.
- Canceled/voided pending sales return to available stock. Refunds do not silently restock handed-over items; existing custody-confirmed void rules still apply.
- UI identifiers for rental/fitting agenda entries are namespaced to avoid duplicate keys.

## Validation

124 unit/integration tests cover legacy pending-sale state, service permissions, mixed orders, date-range stock checks, status/fitting protection, cancellation/void/refund behavior, and unchanged pre-handover revenue. Desktop checks cover the actual dashboard, sold overlays and filters, scanner, new-order exclusion, handover action, English/Arabic and worker views. Existing catalogue/deletion and packaged general smoke checks also run for regression coverage.

Real shop data was inspected read-only only; all mutation tests use isolated profiles. No database migration or data rewrite is necessary. The updater is `release/Atelier-Manager-1.0.7-Setup.exe`.
