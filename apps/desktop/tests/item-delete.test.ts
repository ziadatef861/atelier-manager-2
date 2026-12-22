import { afterEach, expect, it } from 'vitest';
import { fixture } from './business-fixture';
import { ReportService } from '../src/main/services/reports';

const fixtures: ReturnType<typeof fixture>[] = [];
function setup() { const f = fixture(); fixtures.push(f); return f; }
afterEach(() => fixtures.splice(0).forEach(f => f.db.close()));
function extra(f: ReturnType<typeof fixture>) { return f.invoke('item.save', { category_id: f.category.id, name_en: 'Another dress', name_ar: 'فستان آخر' }); }

it('permanently removes selected items from catalogue and lookup, once per ID, with an audit trail', () => {
  const f = setup(), second = extra(f);
  expect(f.invoke('item.delete', { ids: [f.item.id, second.id, second.id], confirmed: true })).toEqual({ ids: [f.item.id, second.id], count: 2 });
  expect(f.invoke('item.list')).toHaveLength(0);
  expect(() => f.invoke('item.get', { id: f.item.id })).toThrow('errors.archivedCode');
  expect(() => f.invoke('item.scan', { code: f.item.code })).toThrow('errors.archivedCode');
  expect(() => f.invoke('item.save', { id: f.item.id, category_id: f.category.id, name_en: 'Restore', name_ar: 'استعادة' })).toThrow('errors.archivedCode');
  expect(() => f.invoke('item.status', { id: f.item.id, status: 'available' })).toThrow('errors.archivedCode');
  expect(() => f.invoke('order.create', { customer_id: f.customer.id, lines: [{ item_id: f.item.id, kind: 'sale' }] })).toThrow('errors.itemUnavailable');
  expect(f.db.prepare("SELECT entity_id FROM audit_log WHERE action='item.delete' ORDER BY entity_id").all()).toEqual([{ entity_id: f.item.id }, { entity_id: second.id }]);
});

it('requires explicit confirmation and rejects malformed or untrusted fields without changing items', () => {
  const f = setup();
  for (const payload of [{ ids: [f.item.id] }, { ids: [], confirmed: true }, { ids: [f.item.id], confirmed: false }, { ids: [-1], confirmed: true }, { ids: [f.item.id], confirmed: true, role: 'admin' }]) {
    expect(() => f.invoke('item.delete', payload)).toThrow('errors.validation');
  }
  expect(f.invoke('item.list')).toHaveLength(1);
});

it('denies worker inventory mutations while keeping stock readable',()=>{
 const f=setup();f.setRole('worker');
 expect(()=>f.invoke('item.save',{category_id:f.category.id,name_en:'New',name_ar:'جديد'})).toThrow('errors.forbidden');
 expect(()=>f.invoke('item.save',{id:f.item.id,category_id:f.category.id,name_en:'Edited',name_ar:'تعديل'})).toThrow('errors.forbidden');
 expect(()=>f.invoke('item.delete',{ids:[f.item.id],confirmed:true})).toThrow('errors.forbidden');
 expect(f.invoke('item.get',{id:f.item.id}).name_en).toBe('Rose');
});

it.each(['draft', 'rental', 'sale', 'appointment', 'task', 'overdue'])('rejects the whole selection if one item has %s commitments', kind => {
  const f = setup(), second = extra(f);
  if (kind === 'draft' || kind === 'sale') {
    const order = f.invoke('order.create', { customer_id: f.customer.id, lines: [{ item_id: f.item.id, kind: 'sale' }] });
    if (kind === 'sale') f.invoke('order.confirm', { id: order.id });
  } else if (kind === 'rental' || kind === 'overdue') {
    const order = f.order();
    if (kind === 'overdue') { f.invoke('order.pickup', { line_id: order.lines[0].id }); f.setTime('2026-11-01T10:00:00Z'); }
  } else if (kind === 'appointment') {
    f.invoke('appointment.save', { customer_id: f.customer.id, start_at: '2026-10-10T10:00', end_at: '2026-10-10T10:30', item_ids: [f.item.id] });
  } else f.invoke('task.save', { type: 'other', due_date: '2026-10-10', item_id: f.item.id });
  expect(() => f.invoke('item.delete', { ids: [second.id, f.item.id], confirmed: true })).toThrow('errors.itemDeleteInUse');
  expect(f.invoke('item.list')).toHaveLength(2);
  expect(f.db.prepare("SELECT id FROM audit_log WHERE action='item.delete'").all()).toHaveLength(0);
});

it('leaves the whole selection intact if a stale ID or database write fails', () => {
  const f = setup(), second = extra(f);
  expect(() => f.invoke('item.delete', { ids: [f.item.id, 999999], confirmed: true })).toThrow('errors.notFound');
  f.db.exec(`CREATE TRIGGER reject_delete_audit BEFORE INSERT ON audit_log WHEN NEW.action='item.delete' AND NEW.entity_id=${second.id} BEGIN SELECT RAISE(ABORT,'test write failure'); END`);
  expect(() => f.invoke('item.delete', { ids: [f.item.id, second.id], confirmed: true })).toThrow();
  expect(f.invoke('item.list')).toHaveLength(2);
  expect(f.db.prepare("SELECT id FROM audit_log WHERE action='item.delete'").all()).toHaveLength(0);
});

it('keeps completed rental invoices, ledger amounts and profitability unchanged after deletion', () => {
  const f = setup(), order = f.order();
  f.invoke('order.payment', { order_id: order.id, amount: 100000, method: 'cash' });
  f.invoke('order.pickup', { line_id: order.lines[0].id });
  f.invoke('order.return', { line_id: order.lines[0].id, actual_return_date: '2026-10-10' });
  const tasks = f.invoke('task.list', { item_id: f.item.id });
  for (const task of tasks as any) if (task.status === 'pending') f.invoke('task.complete', { id: task.id });
  f.setTime('2026-10-15T10:00:00Z');
  const reports = new ReportService(f.db, () => ({ userId: 1, role: 'admin', name: 'Owner' }));
  const query = { report: 'profit' as const, from: '2026-10-01', to: '2026-10-31', language: 'en' as const };
  const before = reports.query(query).totals, invoice = f.invoke('order.get', { id: order.id });
  f.invoke('item.delete', { ids: [f.item.id], confirmed: true });
  expect(f.invoke('order.get', { id: order.id })).toEqual(invoice);
  expect(reports.query(query).totals).toEqual(before);
  expect(f.invoke('item.list')).toHaveLength(0);
  expect(f.db.pragma('foreign_key_check')).toEqual([]);
});
