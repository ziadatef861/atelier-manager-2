import {it,expect,afterEach} from 'vitest';
import {fixture} from './business-fixture';
import {rentalNights, rentalReturnDate} from '../src/shared/rental';
import {items,categories} from '../scripts/inventory-data';
const fixtures:ReturnType<typeof fixture>[]=[];afterEach(()=>fixtures.splice(0).forEach(f=>f.db.close()));
it('prepares exactly the requested four categories and 350 unique item codes',()=>{expect(categories.map(c=>c.name_ar)).toEqual(['فساتين الزفاف','فساتين السهرة','الزهور','إكسسوارات أخرى']);expect(items).toHaveLength(350);expect(new Set(items.map(i=>i.code)).size).toBe(350);expect(items.filter(i=>i.category_index===3)).toHaveLength(100);expect(items[0]).toMatchObject({code:'10001',rental_price:1000000,sale_price:2500000,cancellation_fee:250000,damage_fee:250000});expect(items[99].code).toBe('10100');expect(items[199].code).toBe('20100');expect(items[249].code).toBe('30050');expect(items[299].code).toBe('40050');expect(items[349]).toMatchObject({code:'41050',cancellation_fee:null,damage_fee:10000});});
it('counts duration for history without using it as a price multiplier',()=>{expect(rentalNights('2026-10-29','2026-10-31')).toBe(2);expect(rentalNights('2026-10-29','2026-10-29')).toBe(1);expect(()=>rentalNights('2026-10-31','2026-10-29')).toThrow('errors.dateRange');});

it.each(['admin','worker'] as const)('charges a flat 1500 EGP for %s for short and long rentals, including legacy nightly items',role=>{
 const f=fixture();fixtures.push(f);
 const item=f.invoke('item.save',{category_id:f.category.id,name_en:'Wedding',name_ar:'زفاف',rental_basis:'night',rental_price:150000,cancellation_fee:25000,damage_fee:25000});
 expect(item.rental_basis).toBe('booking');
 // Even a legacy nightly flag must never multiply the authoritative list price.
 f.db.prepare("UPDATE items SET rental_basis='night' WHERE id=?").run(item.id);
 f.setRole(role);
 for(const due of ['2026-10-10','2026-10-11','2026-10-13','2026-10-17']) {
  const order=f.invoke('order.create',{customer_id:f.customer.id,lines:[{item_id:item.id,kind:'rental',pickup_date:'2026-10-10',due_date:due}]});
  expect(order.total).toBe(150000);
  expect(order.lines[0]).toMatchObject({unit_price:150000,cancellation_fee:25000,damage_fee:25000});
 }
});

it('keeps admin overrides, tax and discounts as whole-period amounts',()=>{
 const f=fixture();fixtures.push(f);f.setting('tax_enabled',true);f.setting('tax_rate',1400);f.setting('tax_inclusive',false);
 const order=f.invoke('order.create',{customer_id:f.customer.id,lines:[{item_id:f.item.id,kind:'rental',pickup_date:'2026-10-10',due_date:'2026-10-17',unit_price:150000,discount:10000}]});
 expect(order.lines[0]).toMatchObject({unit_price:150000,discount:10000,tax:19600,line_total:159600});
});

it('defaults to three days and preserves a custom duration across month, leap-year and DST boundaries',()=>{
 expect(rentalReturnDate('2026-11-10')).toBe('2026-11-13');
 expect(rentalReturnDate('2026-10-30')).toBe('2026-11-02');
 expect(rentalReturnDate('2028-02-27')).toBe('2028-03-01');
 expect(rentalReturnDate('2026-11-10','2026-10-29','2026-10-31')).toBe('2026-11-12');
 expect(rentalReturnDate('2026-11-10','2026-11-01','2026-11-06')).toBe('2026-11-15');
 expect(rentalReturnDate('2026-11-10','2026-11-01','2026-11-01')).toBe('2026-11-10');
 expect(rentalReturnDate('','2026-11-01','2026-11-04')).toBe('2026-11-04');
 expect(items.every(item=>item.rental_basis==='booking')).toBe(true);
});
