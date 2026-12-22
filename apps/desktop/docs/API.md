# Local IPC API

`window.atelier.invoke(action, payload)` sends an action and validated payload to the main process. All money is **integer piasters**. Dates use YYYY-MM-DD; appointment datetime is local Cairo `YYYY-MM-DDTHH:mm`. Every action is checked against the main-process session. Lists return row arrays. Save/create/get operations return a row or full detail. Rows use snake_case. See `src/shared/contracts.ts` for exact validation/defaults.

* category.list `{}` → categories; category.save `{id?,type,name_en,name_ar,default_prep_days?,default_cleaning_days?,default_deposit?}`.
* item.list `{search?,status?,category_id?,from?,to?,limit?,offset?}` → items. item.get `{id}` and item.scan `{code}` → item with `photos`, `bookings`, `next_booking`, `availability` (today). item.save `{id?,category_id,name_en,name_ar,code?,size?,color?,purchase_cost?,rental_price?,sale_price?,condition?,shelf_location?,prep_days_override?,cleaning_days_override?,deposit_override?,record_purchase?,method?}`. item.archive `{id,reason}`. item.status `{id,status:available|at_laundry|in_repair,status_until?,reason?}`.
* customer.list filters → customers. customer.save `{id?,name,phone,event_date?,measurements?:object,notes?}`. customer.archive `{id,reason}`.
* booking.check `{item_id,pickup_date,due_date,prep_days?,cleaning_days?}` → `{available,block_start,block_end,prep_days,cleaning_days,conflicts:[{...booking,reason}],reason?}`.
* appointment.list filters → rows. appointment.save `{id?,customer_id,start_at,end_at,item_ids:[],status:scheduled|completed|cancelled,assigned_to?}` → row with warnings array.
* order.list filters → order rows (with balance, paid, deposit_held). order.get `{id}` → row with `lines`, `fees`, `ledger`, `installments`, `paid`, `balance`, `deposit_held`. order.create `{customer_id,sold_by_employee_id?,lines:[{item_id,kind:rental|sale,pickup_date?,due_date?,unit_price?,discount?,prep_days?,cleaning_days?}]}` → draft order detail. order.confirm `{id}` → confirmed order (assigns invoice and reservations). item price is automatic unless either authenticated role overrides it.
* order.payment `{order_id,amount,method:cash|visa,kind:payment|deposit,line_id?,reference?}` → order detail; deposit requires line_id. order.pickup `{line_id}`; order.return `{line_id,actual_return_date?}` → order detail.
* order.fee `{order_id,line_id?,type:late|damage|alteration|other,amount,reason}`; order.waiveFee `{id,reason}`; order.refund `{order_id,amount,method,reason}`; order.cancel `{order_id,refund_amount,deposit_refund,method,reason}`; order.void `{order_id,reason}` → order detail.
* order.settleDeposit `{line_id,apply_amount,refund_amount,forfeit_amount,method,reason}` → order detail. Forfeit creates an explicit fee then applies the corresponding held deposit. order.installments `{order_id,installments:[{due_date,amount}]}` → order detail.
* expense.list filters → rows. expense.create `{category,amount,method,date,item_id?,cost_type?:cleaning|repair|alteration|other,note?}`.
* employee.options `{}` → id/name/active only for authenticated order/task/fitting selectors. employee.list `{}` → full employee rows (admin only). employee.save `{id?,name,phone?,base_salary?,commission_rate_bps?,user_id?,active?}`.
* attendance.list filters. attendance.save `{employee_id,date,status:present|absent|late|leave,time_in?,time_out?,notes?}`.
* salary.list filters. salary.save `{employee_id,month:YYYY-MM,base?,bonus?,deduction?}`; salary.pay `{id,method}`.
* task.list filters → rows. task.save `{id?,type:prepare|clean|return|other,due_date,item_id?,assigned_to?,title?,status?}`; task.complete `{id}`.
* reminder.list `{}` → deduplicated due reminders. dashboard.get `{}` → counts, today's pickups/returns/appointments/tasks, backup freshness.

Domain errors have an i18n `key` and structured `details`; the transport maps these to a safe response. As of 1.0.11, both roles receive the same inventory, employee, order, dashboard and report financial fields. Shop operations, reports/exports, backups/restore and audit require an authenticated session. Settings mutation, logo import, worker-account management, recovery-key printing and Reset All Data still require the main-process admin session. settings.get returns only public shop name/contact/language for workers.

### Permissions from 1.0.12

Admin-only: audit.list; backup.status/create/inspect/restore; employee.list/save; attendance.list/save; salary.list/save/pay; report.query/export when report=staff; and all previously restricted Settings/account-management actions. These restrictions supersede the 1.0.11 permissions described above. Employee options, other financial reports (including profit), discounts and other shop operations remain available to both authenticated roles. Background automatic backups and audit recording continue.

### Deposits and receipt corrections (1.0.13)

order.payment with kind=deposit accepts any positive validated amount for a rental line, independent of its preset deposit_amount. order.removePayment `{entry_id,reason}` is admin-only and returns updated order detail. It reverses one positive payment_in/deposit_in receipt once, preserving the original ledger entry and order state. It rejects already reversed entries and removal exceeding remaining net paid/held funds. The reversal references the original via reverses_entry_id.
