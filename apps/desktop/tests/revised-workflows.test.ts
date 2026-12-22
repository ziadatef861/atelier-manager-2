import {afterEach,it,expect} from 'vitest';
import {fixture} from './business-fixture';
import {ReportService} from '../src/main/services/reports';
const opened:ReturnType<typeof fixture>[]=[];
const setup=()=>{const f=fixture();opened.push(f);return f;};
afterEach(()=>opened.splice(0).forEach(f=>f.db.close()));
const reports=(f:ReturnType<typeof fixture>,report:string)=>new ReportService(f.db,()=>({userId:1,role:'admin',name:'Owner'})).query({report,from:'2026-10-01',to:'2026-10-31',language:'en'});
it('separates advances, insurance and expenses and returns four item fees correctly',()=>{
 const f=setup();const items=Array.from({length:4},(_,index)=>f.invoke('item.save',{category_id:f.category.id,name_en:'Item '+index,name_ar:'قطعة',rental_price:100000,cancellation_fee:25000}));
 let order=f.invoke('order.create',{customer_id:f.customer.id,lines:items.map(item=>({item_id:item.id,kind:'rental',pickup_date:'2026-10-10',due_date:'2026-10-13'}))});order=f.invoke('order.confirm',{id:order.id});
 f.setRole('worker');f.invoke('order.payment',{order_id:order.id,kind:'advance',amount:150000,method:'cash'});f.invoke('order.payment',{order_id:order.id,kind:'deposit',line_id:order.lines[0].id,amount:50000,method:'cash'});
 expect(()=>f.invoke('order.cancel',{order_id:order.id,waive_fees:true,method:'cash',reason:'waive'})).toThrow('errors.forbidden');
 const cancelled=f.invoke('order.cancel',{order_id:order.id,method:'cash',reason:'Customer cancelled'});
 expect(cancelled).toMatchObject({paid:100000,deposit_held:0,status:'cancelled'});expect(cancelled.fees.map((fee:any)=>fee.amount)).toEqual([25000,25000,25000,25000]);
 expect(reports(f,'cash').totals).toMatchObject({cash_in:200000,cash_out:0,returns:100000,net_cash:100000});
 expect(reports(f,'dress').rows.filter(row=>items.some(item=>item.code===row.code)).map(row=>row.fee_income)).toEqual([25000,25000,25000,25000]);
 f.setRole('admin');f.invoke('order.waiveFee',{id:cancelled.fees[0].id,reason:'Owner waiver'});expect(f.invoke('order.get',{id:order.id}).paid).toBe(75000);
});
it.each(['admin','worker'] as const)('%s can edit confirmed orders within account price rights without losing receipts',role=>{
 const f=setup();const order=f.order();const customer=f.invoke('customer.save',{name:'New customer',phone:'01012345678'});
 f.invoke('order.payment',{order_id:order.id,kind:'advance',amount:20000,method:'visa'});f.setRole(role);
 const edited=f.invoke('order.edit',{id:order.id,customer_id:customer.id,reason:'Correct order',lines:[{id:order.lines[0].id,item_id:f.item.id,kind:'rental',unit_price:role==='admin'?150000:100000,discount:role==='admin'?10000:0,pickup_date:'2026-10-11',due_date:'2026-10-15'}]});
 expect(edited).toMatchObject({invoice_no:order.invoice_no,customer_id:customer.id,total:role==='admin'?140000:100000,paid:20000,balance:role==='admin'?120000:80000});expect(edited.ledger).toHaveLength(1);
 expect(f.db.prepare('SELECT block_start,block_end,active FROM bookings').get()).toEqual({block_start:'2026-10-10',block_end:'2026-10-16',active:1});
});
it('rolls back an edit that conflicts with another reservation',()=>{
 const f=setup(),first=f.order(),second=f.order('2026-10-20','2026-10-23');
 expect(()=>f.invoke('order.edit',{id:first.id,customer_id:f.customer.id,reason:'Conflict',lines:[{id:first.lines[0].id,item_id:f.item.id,kind:'rental',pickup_date:'2026-10-20',due_date:'2026-10-23'}]})).toThrow('errors.bookingConflict');
 expect(f.invoke('order.get',{id:first.id}).lines[0].pickup_date).toBe('2026-10-10');expect(f.invoke('order.get',{id:second.id}).status).toBe('confirmed');
 expect(f.db.prepare('SELECT SUM(active) n FROM bookings').get()).toEqual({n:2});
});
it('worker removal hides customer orders, cash reports and documents and releases bookings',()=>{
 const f=setup(),order=f.order();f.invoke('order.payment',{order_id:order.id,amount:20000,method:'cash'});f.setRole('worker');f.invoke('customer.archive',{id:f.customer.id,reason:'Agreed deletion'});
 expect(f.invoke('customer.list')).toEqual([]);expect(f.invoke('order.list')).toEqual([]);expect(()=>f.invoke('order.get',{id:order.id})).toThrow('errors.notFound');expect(reports(f,'cash').rows).toEqual([]);expect(f.db.prepare('SELECT active FROM bookings').get()).toEqual({active:0});
});
it('admin removes expense effects from reports while worker is denied',()=>{
 const f=setup();const expense=f.invoke('expense.create',{category:'Laundry',amount:8000,method:'cash',date:'2026-10-10',item_id:f.item.id});f.setRole('worker');expect(()=>f.invoke('expense.remove',{id:expense.id,reason:'Error'})).toThrow('errors.forbidden');f.setRole('admin');f.invoke('expense.remove',{id:expense.id,reason:'Duplicate'});expect(f.invoke('expense.list')).toEqual([]);expect(reports(f,'cash').totals.cash_out).toBe(0);expect(reports(f,'profit').totals.operating_expenses).toBe(0);
});
it('unconfirmed cancellation disappears without invoices or financial entries',()=>{
 const f=setup();const order=f.invoke('order.create',{customer_id:f.customer.id,lines:[{item_id:f.item.id,kind:'sale'}]});expect(f.invoke('order.cancel',{order_id:order.id,method:'cash',reason:'Changed mind'})).toEqual({removed:true});expect(f.invoke('order.list')).toEqual([]);expect(f.db.prepare('SELECT COUNT(*) n FROM ledger_entries').get()).toEqual({n:0});expect(f.db.prepare("SELECT COUNT(*) n FROM counters WHERE key='invoice'").get()).toEqual({n:0});
});
it('insurance and damage cannot be entered on sales; workers collect insurance only on pickup day',()=>{
 const f=setup(),rental=f.order('2026-10-20','2026-10-23');f.setRole('worker');expect(()=>f.invoke('order.payment',{order_id:rental.id,line_id:rental.lines[0].id,kind:'deposit',amount:10000,method:'cash'})).toThrow('errors.insurancePickupDay');expect(f.invoke('order.payment',{order_id:rental.id,kind:'advance',amount:10000,method:'cash'}).paid).toBe(10000);
 f.setRole('admin');expect(f.invoke('order.payment',{order_id:rental.id,line_id:rental.lines[0].id,kind:'deposit',amount:10000,method:'cash'}).deposit_held).toBe(10000);
 const item=f.invoke('item.save',{category_id:f.category.id,name_en:'Sale',name_ar:'بيع',sale_price:100000});let sale=f.invoke('order.create',{customer_id:f.customer.id,lines:[{item_id:item.id,kind:'sale'}]});sale=f.invoke('order.confirm',{id:sale.id});
 expect(()=>f.invoke('order.payment',{order_id:sale.id,line_id:sale.lines[0].id,kind:'deposit',amount:10000,method:'cash'})).toThrow('errors.validation');expect(()=>f.invoke('order.fee',{order_id:sale.id,line_id:sale.lines[0].id,type:'damage',amount:10000,reason:'wrong type'})).toThrow('errors.validation');
});
it('admin can reopen a cancellation without consuming another invoice number',()=>{
 const f=setup(),order=f.order();f.invoke('order.cancel',{order_id:order.id,method:'cash',reason:'cancel'});f.setRole('worker');expect(()=>f.invoke('order.reopen',{id:order.id,reason:'resume'})).toThrow('errors.forbidden');f.setRole('admin');const reopened=f.invoke('order.reopen',{id:order.id,reason:'resume'});expect(reopened).toMatchObject({status:'confirmed',invoice_no:order.invoice_no,total:100000});expect(f.db.prepare("SELECT value FROM counters WHERE key='invoice'").get()).toEqual({value:1});expect(f.db.prepare('SELECT active FROM bookings').get()).toEqual({active:1});
});
it('removing insurance also reconciles a subsequently returned insurance application',()=>{
 const f=setup(),order=f.order(),line=order.lines[0];const insurance=f.invoke('order.payment',{order_id:order.id,line_id:line.id,kind:'deposit',amount:20000,method:'cash'}).ledger[0];f.invoke('order.pickup',{line_id:line.id});f.invoke('order.return',{line_id:line.id});f.invoke('order.fee',{order_id:order.id,line_id:line.id,type:'damage',amount:10000,reason:'damage'});f.invoke('order.settleDeposit',{line_id:line.id,apply_amount:10000,refund_amount:10000,method:'cash',reason:'settle'});f.invoke('order.refund',{order_id:order.id,amount:10000,method:'cash',reason:'correction'});const result=f.invoke('order.removePayment',{entry_id:insurance.id,reason:'incorrect receipt'});expect(result).toMatchObject({paid:0,deposit_held:0});expect(reports(f,'cash').totals.net_cash).toBe(0);
});
