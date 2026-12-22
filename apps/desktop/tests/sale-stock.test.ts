import { afterEach, expect, it } from 'vitest';
import { fixture } from './business-fixture';
import { ReportService } from '../src/main/services/reports';
const fixtures: ReturnType<typeof fixture>[] = [];
function setup() { const f = fixture(); fixtures.push(f); return f; }
afterEach(() => fixtures.splice(0).forEach(f => f.db.close()));
function sale(f: ReturnType<typeof fixture>) {
  const draft = f.invoke('order.create', { customer_id: f.customer.id, lines: [{ item_id: f.item.id, kind: 'sale' }] });
  return f.invoke('order.confirm', { id: draft.id });
}

it('projects existing confirmed sales as sold pending handover without rewriting their financial history', () => {
  const f = setup(); const order = sale(f);
  // This is the exact legacy state observed for the two reported dresses.
  expect(f.db.prepare('SELECT status FROM items WHERE id=?').get(f.item.id)).toEqual({ status: 'available' });
  for (const role of ['admin', 'worker'] as const) {
    f.setRole(role);
    const dashboard = f.invoke('dashboard.get');
    expect(dashboard.pickups).toEqual([]);
    expect(dashboard.returns).toEqual([]);
    expect(dashboard.sales).toMatchObject([{ item_id: f.item.id, kind: 'sale', line_status: 'reserved' }]);
    expect(dashboard.counts.available).toBe(0);
    expect(f.invoke('item.list')[0]).toMatchObject({ status: 'sold', sale_pending: true, available_today: false });
    expect(f.invoke('item.get', { id: f.item.id })).toMatchObject({ status: 'sold', sale_pending: true });
    expect(f.invoke('item.scan', { code: f.item.code })).toMatchObject({ status: 'sold', sale_pending: true });
    expect(f.invoke('item.list', { status: 'available' })).toEqual([]);
    expect(f.invoke('item.list', { status: 'sold' })).toHaveLength(1);
    expect(f.invoke('item.list', { from: '2026-10-15', to: '2026-10-16' })).toEqual([]);
    if (role === 'worker') expect(f.invoke('item.get', { id: f.item.id })).toHaveProperty('purchase_cost');
  }
  expect(f.invoke('order.get', { id: order.id }).lines[0].picked_up_at).toBeNull();
  expect(f.db.prepare('SELECT COUNT(*) n FROM ledger_entries').get()).toEqual({ n: 0 });
});

it('blocks another sale, rental draft, status override or fitting for an item committed to a sale', () => {
  const f = setup(); sale(f);
  for (const role of ['admin', 'worker'] as const) {
    f.setRole(role);
    for (const kind of ['sale', 'rental']) expect(() => f.invoke('order.create', { customer_id: f.customer.id, lines: [{ item_id: f.item.id, kind, pickup_date: '2026-10-15', due_date: '2026-10-16' }] })).toThrow('errors.itemUnavailable');
    expect(() => f.invoke('item.status', { id: f.item.id, status: 'at_laundry' })).toThrow('errors.itemUnavailable');
  }
  f.setRole('admin');
  expect(() => f.invoke('appointment.save', { customer_id: f.customer.id, start_at: '2026-10-15T10:00', end_at: '2026-10-15T10:30', item_ids: [f.item.id] })).toThrow('errors.itemUnavailable');
});

it('rejects a sale while a future fitting is still scheduled', () => {
  const f = setup();
  f.invoke('appointment.save', { customer_id: f.customer.id, start_at: '2026-10-15T10:00', end_at: '2026-10-15T10:30', item_ids: [f.item.id] });
  expect(() => sale(f)).toThrow('errors.saleAppointmentConflict');
  expect(f.invoke('item.list')[0].status).toBe('available');
});

it('keeps rental pickups separate from sales in mixed orders and excludes both from ready-to-rent stock', () => {
  const f = setup();
  const other = f.invoke('item.save', { category_id: f.category.id, name_en: 'Rental', name_ar: 'إيجار' });
  const draft = f.invoke('order.create', { customer_id: f.customer.id, lines: [{ item_id: f.item.id, kind: 'sale' }, { item_id: other.id, kind: 'rental', pickup_date: '2026-10-10', due_date: '2026-10-12' }] });
  f.invoke('order.confirm', { id: draft.id });
  const dashboard = f.invoke('dashboard.get');
  expect(dashboard.pickups).toMatchObject([{ item_id: other.id, kind: 'rental', line_status: 'reserved' }]);
  expect(dashboard.sales).toMatchObject([{ item_id: f.item.id, kind: 'sale' }]);
  expect(dashboard.counts.available).toBe(0);
  expect(f.invoke('booking.list')).toHaveLength(1);
});

it('keeps pending handovers visible across days and records sold revenue only on handover', () => {
  const f = setup(); const order = sale(f);
  f.setTime('2026-10-15T10:00:00Z');
  expect(f.invoke('dashboard.get').sales).toHaveLength(1);
  const reports = new ReportService(f.db, () => ({ userId: 1, role: 'admin', name: 'Owner' }));
  const query = { report: 'profit' as const, from: '2026-10-01', to: '2026-10-31', language: 'en' as const };
  expect(reports.query(query).totals.revenue).toBe(0);
  f.invoke('order.pickup', { line_id: order.lines[0].id });
  expect(f.invoke('item.list')[0]).toMatchObject({ status: 'sold', sale_pending: false, available_today: false });
  expect(f.invoke('dashboard.get').sales).toMatchObject([{ line_status: 'picked_up' }]);
  expect(reports.query(query).totals.revenue).toBe(f.item.sale_price);
  expect(() => f.invoke('order.return', { line_id: order.lines[0].id })).toThrow('errors.orderState');
  f.setTime('2026-10-16T10:00:00Z');
  expect(f.invoke('dashboard.get').sales).toEqual([]);
  expect(f.invoke('dashboard.get').pickups).toEqual([]);
  expect(f.invoke('item.list')[0].status).toBe('sold');
});

it.each(['cancel', 'void'])('releases a pending sale correctly after %s, without leaving a ghost sold item', action => {
  const f = setup(); const order = sale(f);
  f.invoke(`order.${action}`, { order_id: order.id, reason: 'Correction', ...(action === 'cancel' ? { method: 'cash' } : {}) });
  expect(f.invoke('dashboard.get').sales).toEqual([]);
  expect(f.invoke('dashboard.get').counts.available).toBe(1);
  expect(f.invoke('item.list', { status: 'sold' })).toEqual([]);
  expect(f.invoke('item.list')[0]).toMatchObject({ status: 'available', sale_pending: false, available_today: true });
});

it('does not silently put a handed-over sale back in stock after refund or a custody-confirmed void', () => {
  const f = setup(); const order = sale(f);
  f.invoke('order.payment', { order_id: order.id, amount: f.item.sale_price, method: 'cash' });
  f.invoke('order.pickup', { line_id: order.lines[0].id });
  f.invoke('order.refund', { order_id: order.id, amount: f.item.sale_price, method: 'cash', reason: 'Refund' });
  expect(f.invoke('item.list')[0].status).toBe('sold');
  f.invoke('order.void', { order_id: order.id, reason: 'Returned to shop', items_recovered: true });
  expect(f.invoke('dashboard.get').sales).toEqual([]);
  expect(f.invoke('item.list')[0]).toMatchObject({ status: 'in_repair', sale_pending: false });
});
