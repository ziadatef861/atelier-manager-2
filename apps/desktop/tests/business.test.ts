import { afterEach, describe, expect, it } from 'vitest';
import { fixture } from './business-fixture';
const opened:ReturnType<typeof fixture>[]=[];
function setup(){const f=fixture();opened.push(f);return f;}
afterEach(()=>opened.splice(0).forEach(f=>f.db.close()));
describe('service permissions and operations',()=>{
 it('allows workers to see full stock, customers, bookings, tasks and create list-price orders',()=>{const f=setup();const employee=f.invoke('employee.save',{name:'Worker',user_id:2,base_salary:700000,commission_rate_bps:1000});f.setRole('worker');for(const result of [f.invoke('item.get',{id:f.item.id}),f.invoke('item.scan',{code:f.item.code})])expect(result.purchase_cost).toBe(300000);const staff=f.business.execute('employee.options',{}) as Array<Record<string,unknown>>;expect(staff[0]).toEqual({id:employee.id,name:'Worker',active:1});const customer=f.invoke('customer.save',{name:'New',phone:'٠١٠ ١٢٣٤ ٥٦٧٨'});expect(customer.phone).toBe('01012345678');const order=f.order();expect(order.lines[0].purchase_cost_snapshot).toBe(300000);f.invoke('order.payment',{order_id:order.id,amount:1000,method:'cash'});f.invoke('order.pickup',{line_id:order.lines[0].id});f.invoke('order.return',{line_id:order.lines[0].id});f.invoke('item.status',{id:f.item.id,status:'available'});expect(()=>f.invoke('attendance.save',{employee_id:employee.id,date:'2026-10-10',status:'present'})).toThrow('errors.forbidden');expect(f.business.execute('task.list',{})).toBeInstanceOf(Array);expect(f.business.execute('appointment.list',{})).toBeInstanceOf(Array);});
 it('denies worker price, discount and booking-buffer overrides without writing records',()=>{
  const f=setup();f.setRole('worker');
  for(const override of [{unit_price:150000},{discount:25000},{prep_days:0},{cleaning_days:2}])expect(()=>f.invoke('order.create',{customer_id:f.customer.id,lines:[{item_id:f.item.id,kind:'rental',pickup_date:'2026-10-15',due_date:'2026-10-18',...override}]})).toThrow('errors.forbidden');
  expect(f.db.prepare('SELECT COUNT(*) n FROM orders').get()).toEqual({n:0});
  expect(f.order().total).toBe(100000);
 });
 it('allows workers to manage all assigned tasks and past returns but not attendance',()=>{
  const f=setup();const employee=f.invoke('employee.save',{name:'Owner employee',user_id:1,base_salary:100000});
  const task=f.invoke('task.save',{type:'other',due_date:'2026-10-10',assigned_to:employee.id});
  const order=f.order();f.invoke('order.pickup',{line_id:order.lines[0].id});f.setTime('2026-10-12T10:00:00Z');f.setRole('worker');
  expect(f.invoke('task.list')).toEqual(expect.arrayContaining([expect.objectContaining({id:task.id})]));
  expect(f.invoke('task.complete',{id:task.id}).status).toBe('completed');
  expect(()=>f.invoke('attendance.save',{employee_id:employee.id,date:'2026-10-09',status:'present'})).toThrow('errors.forbidden');
  f.invoke('order.return',{line_id:order.lines[0].id,actual_return_date:'2026-10-11'});
  expect(f.invoke('order.get',{id:order.id}).lines[0].actual_return_date).toBe('2026-10-11');
  const appointment=f.invoke('appointment.save',{customer_id:f.customer.id,start_at:'2026-10-13T10:00',end_at:'2026-10-13T10:30'});
  expect(appointment.id).toBeGreaterThan(0);
 });
 it('rejects invalid fields, spoofed roles, missing sessions and concurrent repeated confirmation',()=>{const f=setup();expect(()=>f.invoke('item.get',{id:f.item.id,role:'admin'})).toThrow('errors.validation');const order=f.order();expect(()=>f.invoke('order.confirm',{id:order.id})).toThrow('errors.orderState');f.setRole(null);expect(()=>f.invoke('item.list',{})).toThrow('errors.locked');});
 it('requires deposit before pickup when enabled, allows admin fee waiver and pending settlement',()=>{const f=setup();f.setting('require_deposit_before_pickup',true);const order=f.order();expect(()=>f.invoke('order.pickup',{line_id:order.lines[0].id})).toThrow('errors.depositRequired');f.invoke('order.payment',{order_id:order.id,line_id:order.lines[0].id,kind:'deposit',amount:50000,method:'cash'});f.invoke('order.pickup',{line_id:order.lines[0].id});const fee=f.invoke('order.fee',{order_id:order.id,type:'late',amount:1000,reason:'Late'}).fees[0];expect(f.invoke('order.waiveFee',{id:fee.id,reason:'Courtesy'}).total).toBe(100000);f.invoke('order.return',{line_id:order.lines[0].id});expect(()=>f.invoke('order.settleDeposit',{line_id:order.lines[0].id,apply_amount:1000,method:'cash',reason:'No fee'})).toThrow('errors.depositFeesOnly');const settled=f.invoke('order.settleDeposit',{line_id:order.lines[0].id,forfeit_amount:1000,refund_amount:49000,method:'cash',reason:'Cleaning fee'});expect(settled).toMatchObject({total:101000,deposit_held:0,paid:1000});});
 it('pays salaries once and posts split staff cost; workers can complete tasks assigned to any employee',()=>{const f=setup();const worker=f.invoke('employee.save',{name:'Worker',user_id:2,base_salary:100000});const other=f.invoke('employee.save',{name:'Other'});const task=f.invoke('task.save',{type:'other',due_date:'2026-10-10',assigned_to:other.id});const salary=f.invoke('salary.save',{employee_id:worker.id,month:'2026-10',bonus:10000,deduction:5000});expect(salary.net).toBe(105000);f.invoke('salary.pay',{id:salary.id,method:'cash'});expect(()=>f.invoke('salary.pay',{id:salary.id,method:'cash'})).toThrow('errors.salaryPaid');expect(f.db.prepare("SELECT amount FROM ledger_entries WHERE class='salary_out'").get()).toEqual({amount:105000});f.setRole('worker');expect(f.invoke('task.complete',{id:task.id}).status).toBe('completed');});
 it('deduplicates reminders and can generate while locked',()=>{const f=setup();f.order('2026-10-12','2026-10-14');const first=f.business.remindersTick();expect(first.length).toBe(1);f.setRole(null);expect(f.business.remindersTick().length).toBe(1);expect(f.db.prepare('SELECT COUNT(*) count FROM reminder_log').get()).toEqual({count:1});});
});
