import {afterEach,expect,it} from 'vitest';
import {fixture} from './business-fixture';
import {ReportService} from '../src/main/services/reports';
const opened:ReturnType<typeof fixture>[]=[];
function setup(){const f=fixture();opened.push(f);return f;}
afterEach(()=>opened.splice(0).forEach(f=>f.db.close()));
it.each(['admin','worker'] as const)('accepts arbitrary deposits without prior configuration for %s',role=>{
 const f=setup();f.db.prepare('UPDATE categories SET default_deposit=0').run();f.setRole(role);const order=f.order();
 for(const amount of [20000,90000])f.invoke('order.payment',{order_id:order.id,line_id:order.lines[0].id,kind:'deposit',amount,method:'cash'});
 expect(f.invoke('order.get',{id:order.id})).toMatchObject({deposit_held:110000,total:100000,paid:0,balance:100000});
});
it('removes cash and Visa receipts once, preserves bookings and never deletes ledger history',()=>{
 const f=setup();const order=f.order();const bookings=f.db.prepare('SELECT * FROM bookings').all();
 for(const method of ['cash','visa']){
  const paid=f.invoke('order.payment',{order_id:order.id,amount:20000,method});const entry=paid.ledger.at(-1);
  f.setRole('worker');expect(()=>f.invoke('order.removePayment',{entry_id:entry.id,reason:'mistake'})).toThrow('errors.forbidden');f.setRole('admin');
  expect(f.invoke('order.removePayment',{entry_id:entry.id,reason:'mistake'})).toMatchObject({paid:0,balance:100000,status:'confirmed',invoice_no:order.invoice_no});
  expect(()=>f.invoke('order.removePayment',{entry_id:entry.id,reason:'again'})).toThrow('errors.paymentAlreadyRemoved');
 }
 expect(f.db.prepare('SELECT * FROM bookings').all()).toEqual(bookings);
 expect(f.db.prepare('SELECT COUNT(*) n FROM ledger_entries').get()).toEqual({n:4});
 const report=new ReportService(f.db,()=>({userId:1,name:'Owner',role:'admin'})).query({report:'cash',from:'2026-10-01',to:'2026-10-31',language:'en'});
 expect(report.totals.net_cash).toBe(0);
});
it('removes settled insurance and refunded payments while reversing dependent returns',()=>{
 const f=setup();const order=f.order();const payload={order_id:order.id,line_id:order.lines[0].id,kind:'deposit',amount:20000,method:'cash'};
 let paid=f.invoke('order.payment',payload);const entry=paid.ledger.at(-1);
 expect(f.invoke('order.removePayment',{entry_id:entry.id,reason:'wrong amount'}).deposit_held).toBe(0);
 paid=f.invoke('order.payment',payload);const used=paid.ledger.at(-1);
 f.invoke('order.pickup',{line_id:order.lines[0].id});f.invoke('order.return',{line_id:order.lines[0].id});
 f.invoke('order.settleDeposit',{line_id:order.lines[0].id,refund_amount:20000,method:'cash',reason:'returned'});
 expect(f.invoke('order.removePayment',{entry_id:used.id,reason:'wrong'}).deposit_held).toBe(0);
 paid=f.invoke('order.payment',{order_id:order.id,amount:10000,method:'visa'});const receipt=paid.ledger.at(-1);
 f.invoke('order.refund',{order_id:order.id,amount:5000,method:'visa',reason:'refund'});
 expect(f.invoke('order.removePayment',{entry_id:receipt.id,reason:'wrong'}).paid).toBe(0);
});
it('reverses remaining commission correctly when void follows payment removal',()=>{
 const f=setup();f.setting('commission_enabled',true);const employee=f.invoke('employee.save',{name:'Seller',commission_rate_bps:1000});
 const draft=f.invoke('order.create',{customer_id:f.customer.id,sold_by_employee_id:employee.id,lines:[{item_id:f.item.id,kind:'sale'}]});f.invoke('order.confirm',{id:draft.id});
 const first=f.invoke('order.payment',{order_id:draft.id,amount:10000,method:'cash'}).ledger.at(-1);
 f.invoke('employee.save',{id:employee.id,name:'Seller',commission_rate_bps:2000});f.invoke('order.payment',{order_id:draft.id,amount:10000,method:'cash'});
 f.invoke('order.removePayment',{entry_id:first.id,reason:'duplicate'});f.invoke('order.void',{order_id:draft.id,reason:'correction'});
 expect(f.db.prepare('SELECT SUM(amount) amount FROM commission_entries').get()).toEqual({amount:0});
 expect(f.invoke('order.get',{id:draft.id}).paid).toBe(0);
});
