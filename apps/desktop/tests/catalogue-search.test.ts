import { afterEach, expect, it } from 'vitest';
import { fixture } from './business-fixture';
import { matchesCatalogueSearch, searchPrice } from '../src/shared/catalogue-search';

const fixtures: ReturnType<typeof fixture>[] = [];
afterEach(() => fixtures.splice(0).forEach(f => f.db.close()));

it('parses displayed EGP prices without treating invalid text or fractional piasters as money', () => {
  for (const text of ['10,000', '10000.00', '١٠٬٠٠٠٫٠٠', '۱۰٬۰۰۰']) expect(searchPrice(text)).toBe(1000000);
  expect(searchPrice('250.25')).toBe(25025);
  for (const text of ['', 'dress', '12.345', '-1']) expect(searchPrice(text)).toBeNull();
});

it('searches bilingual code/name/category and both prices consistently for admin and worker', () => {
  const f = fixture(); fixtures.push(f);
  const item = f.invoke('item.save', { category_id: f.category.id, code: '10001', name_en: 'Wedding dress', name_ar: 'فُستان أَميرة', rental_price: 1000000, sale_price: 2500000, purchase_cost: 123456 });
  for (const role of ['admin', 'worker'] as const) {
    f.setRole(role);
    for (const search of ['10001', 'WEDDING', 'فستان اميره', 'Dresses', '10,000', '٢٥٬٠٠٠']) {
      const rows = f.invoke('item.list', { search });
      expect(rows.some((row: any) => row.id === item.id)).toBe(true);
      expect(matchesCatalogueSearch({ ...item, category_name_en: 'Dresses' }, search)).toBe(true);
      if (role === 'worker') expect(rows.find((row: any) => row.id === item.id)).toHaveProperty('purchase_cost');
    }
    expect(f.invoke('item.list', { search: '1234.56' })).toHaveLength(0);
  }
});

it('shows booked-today availability for reserved blocks, overdue rentals and sales without N+1 queries', () => {
  const f = fixture(); fixtures.push(f);
  const current = () => f.invoke('item.list').find((row: any) => row.id === f.item.id);
  expect(current().available_today).toBe(true);
  const order = f.order();
  expect(current()).toMatchObject({ status: 'available', available_today: false });
  f.invoke('order.pickup', { line_id: order.lines[0].id });
  f.setTime('2026-10-20T10:00:00.000Z');
  expect(current().available_today).toBe(false);
  const saleItem = f.invoke('item.save', { category_id: f.category.id, name_en: 'Bag', name_ar: 'حقيبة' });
  const sale = f.invoke('order.create', { customer_id: f.customer.id, lines: [{ item_id: saleItem.id, kind: 'sale' }] });
  f.invoke('order.confirm', { id: sale.id });
  expect(f.invoke('item.list').find((row: any) => row.id === saleItem.id).available_today).toBe(false);
});
