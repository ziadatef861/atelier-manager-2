# Accounting model

All money is stored as integer piasters. One EGP = 100 piasters. Rates use basis points, so 1400 means 14%. Tax is disabled by default. Every line rounds half-up using integer/BigInt ratios; exports convert piasters to numeric EGP cells.

## Order balances and deposits

`order_total = sum(line gross) + non-waived fees`. Deposits are excluded. `paid = payment_in + deposit_applied - refund_out`; `balance = order_total - paid`. Negative balance is customer credit. `deposit_held = deposit_in - deposit_out - deposit_applied` is a liability.

Cash in includes payment_in and deposit_in. Cash out includes refund_out, deposit_out, expense_out, inventory_purchase_out, salary_out and commission_out. deposit_applied is non-cash. Cash and Visa are reported separately. A reversal uses the original class, negative amount, opposite direction and reverses_entry_id; signed class totals net the original entry without deleting it.

Exclusive tax adds rounded tax to the discounted net price. Inclusive tax extracts rounded `gross × rate / (10000 + rate)`. Fees are untaxed. Neither deposits nor collected tax are profit.

## Earned income and profit

Rental income is earned on pickup, sale income on handover, and fees on entry unless waived. Cancelled orders earn `max(0, payments - refunds)`. Refunds on other orders reduce income by their net-of-tax share. Reports compute cumulative state at the end date and subtract the state before the start date; outstanding debts use the end-date state and due-date aging.

`net_profit = earned revenue excluding tax - sold item purchase-cost snapshots - operating expenses - paid staff cost`. Inventory purchases affect cash only. Item-linked expenses are included once in operating costs and separately attributed in item reports; they are not subtracted twice from total profit. Unpaid earned income affects profit, never cash.

## Per-item contribution

`earnings = rental_income + fee_income + alteration_income + sale_net`.

`net_contribution = earnings - direct_costs`.

`net_profit = net_contribution - purchase_cost`.

`recovery_pct = net_contribution / purchase_cost × 100`, or unavailable for zero purchase cost. `break_even = net_profit >= 0`; `remaining = max(0, -net_profit)`. Rental count includes handed-over rentals and excludes cancelled/voided orders. In-range and lifetime columns are separate. Payments are allocated pro rata across line charges, using largest-remainder allocation so no piaster is lost; collected/outstanding values are separate from earned income.

## Commission and salary

When enabled, each payment accrues the attributed employee's percentage of the payment excluding its tax share. Deposits accrue no commission. Refunds reverse accrued commission pro rata. Salary preparation includes unassigned commission through the salary month, including negative carry-forward; payment posts base/bonus/deduction separately from positive commission. Paid salary records cannot be paid twice.

## Golden scenarios

A: rental 1,000 EGP, deposit 500, purchase cost 3,000. Payments 300 cash + 200 Visa + 500 cash; deposit 500 cash. Damage fee 150, apply 150 deposit and refund 350. Cash in 1,500, out 350, balance zero, deposit held zero, earned income 1,150. Laundry cost 80 yields net cash/profit 1,070; item contribution 1,070, item profit -1,930, recovery 35.6667%, remaining 1,930.

B: booking 1,000, payments 400 and deposit 500. Cancel, refund payment 250 and deposit 500. Cash in 900, out 750, cancellation income 150. At 10% commission, 40 accrued minus 25 reversed leaves 15. Reservations are released.

These scenarios, rounding, partial payments, installments, reversals and report/export totals are exercised in Vitest against temporary SQLite databases.

## Flat rental pricing (1.0.9)

For every new rental line, the default pricing input is the item's rental_price once for the entire selected interval. Duration never multiplies the price: 1,500 EGP for three days is 1,500 EGP, as is seven days. Price overrides/discounts by either logged-in role and the existing inclusive/exclusive tax calculation apply once per line. Both roles may override the flat list price or enter a discount; each such change is audited with the acting user ID. Preparation/cleaning only block availability and add no rental charge.

The legacy rental_nights column remains an informational duration snapshot (minimum 1); it is not used in accounting formulas. Existing item flags migrate from night to booking; legacy item-save payloads normalize to booking. Previously saved order totals, taxes, discounts, payments and fee snapshots are preserved, including drafts, rather than attempting to infer whether an old price was intentional. Recreate an old draft to use the new price calculation. Fee presets are not revenue until approved through the fee/cancellation workflows.

Confirmation only commits the order and opens payment entry. It does not post a ledger entry or imply collection. The payment popup defaults to the authoritative confirmed balance; saving posts only the entered cash/Visa amount. Dismissing it leaves the balance outstanding. Deposits remain a separate liability and are excluded from that suggested payment amount.

## Receipt corrections (1.0.13)

Payment removal appends a negative payment_in or deposit_in referencing the original entry. It reduces recorded cash in for that method; it does not create refund revenue deductions or cancel earned rental/sale revenue. Balances and held deposits use signed sums. Commissions reverse proportionally against remaining accrued commission; a later void reverses the remaining net employee commissions. Deposit collection is no longer capped by the configured deposit requirement.

## Revised cash presentation — 1.0.15

Advance payments are payment_in and count toward the order price; insurance remains deposit_in/deposit_out/deposit_applied internally for backward compatibility. Cash out now contains expense_out only. Customer returns = refund_out + deposit_out; other movements = inventory_purchase_out + salary_out + commission_out. Net cash = payment_in + deposit_in - expense_out - customer returns - other movements. Insurance remains a liability, never rental revenue. Cancellation retains per-item fees capped at order payments, returns excess order payments and all held insurance, and releases stock. Removing a payment reverses dependent returned amounts where needed and keeps the remaining order balance and insurance nonnegative. Financial corrections remain in audit history. See docs/REVISION-IN-PROGRESS.md for legacy allocation assumptions.

