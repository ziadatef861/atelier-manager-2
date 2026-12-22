import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import ExcelJS from 'exceljs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/main/db';
import { BusinessService } from '../src/main/services/business';
import { ReportService, allocateProRata } from '../src/main/services/reports';
import type { Entity, Session } from '../src/shared/domain';

describe('Accounting reports and Excel',()=>{
  let db:Database.Database,business:BusinessService,reports:ReportService,directory:string;
  let session:Session|null,clock:Date,item:Entity,customer:Entity;
  const call=(action:string,payload:unknown={}):Entity=>business.execute(action,payload) as Entity;
  const query=(report:string,overrides:Record<string,unknown>={})=>reports.query({report,from:'2026-10-01',to:'2026-10-31',language:'en',...overrides});
  const setting=(key:string,value:unknown)=>db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
  const order=(overrides:Record<string,unknown>={})=>{const draft=call('order.create',{customer_id:customer.id,lines:[{item_id:item.id,kind:'rental',pickup_date:'2026-10-10',due_date:'2026-10-12'}],...overrides});return call('order.confirm',{id:draft.id});};
  beforeEach(()=>{
    directory=mkdtempSync(join(tmpdir(),'atelier-reports-'));db=openDatabase(join(directory,'data.sqlite'));
    db.prepare("INSERT INTO users(role,name) VALUES('admin','Owner')").run();session={userId:1,role:'admin',name:'Owner'};
    clock=new Date('2026-10-10T09:00:00Z');business=new BusinessService(db,()=>session,()=>clock);reports=new ReportService(db,()=>session,()=>clock);
    const category=call('category.save',{type:'dress',name_en:'Bridal',name_ar:'زفاف',default_deposit:50000});
    item=call('item.save',{category_id:category.id,name_en:'Pearl gown',name_ar:'فستان اللؤلؤ',purchase_cost:300000,rental_price:100000,sale_price:500000});
    customer=call('customer.save',{name:'Mona',phone:'01001234567'});
  });
  afterEach(()=>{if(db.open)db.close();rmSync(directory,{recursive:true,force:true});});

  it('golden A keeps deposits out of revenue/profit and purchase cost out of operating profit',()=>{
    const booking=order(),line=booking.lines[0];
    call('order.payment',{order_id:booking.id,amount:30000,method:'cash'});
    call('order.payment',{order_id:booking.id,amount:20000,method:'visa'});
    call('order.payment',{order_id:booking.id,line_id:line.id,amount:50000,kind:'deposit',method:'cash'});
    call('order.pickup',{line_id:line.id});call('order.payment',{order_id:booking.id,amount:50000,method:'cash'});
    call('order.return',{line_id:line.id});call('order.fee',{order_id:booking.id,line_id:line.id,type:'damage',amount:15000,reason:'Repair damage'});
    const settled=call('order.settleDeposit',{line_id:line.id,apply_amount:15000,refund_amount:35000,method:'cash',reason:'Settle returned dress'});
    expect(settled.balance).toBe(0);expect(settled.deposit_held).toBe(0);
    const beforeExpense=query('cash');expect(beforeExpense.totals).toMatchObject({cash_in:150000,cash_out:0,returns:35000,net_cash:115000,deposit_held:0,cash_in_cash:130000,cash_in_visa:20000});
    call('expense.create',{category:'Laundry',amount:8000,method:'cash',date:'2026-10-10',item_id:item.id,cost_type:'cleaning'});
    const cashReport=query('cash');expect(cashReport.totals.net_cash).toBe(107000);expect(cashReport.rows.filter(row=>row.invoice).every(row=>row.customer==='Mona')).toBe(true);expect(cashReport.rows.find(row=>row.kind==='expense_out')?.customer).toBe('');
    expect(query('profit').totals).toMatchObject({revenue:115000,cogs:0,operating_expenses:8000,staff_cost:0,net_profit:107000});
    const dress=query('dress').rows[0];expect(dress).toMatchObject({rental_count:1,rental_income:100000,fee_income:15000,direct_costs:8000,net_contribution:107000,net_profit:-193000,remaining:193000,collected:115000,outstanding:0});
    expect(dress.recovery_pct).toBeCloseTo(35.6666667,5);
  });

  it('golden B cancellation income and commission use payment/refund only',()=>{
    db.prepare('UPDATE items SET cancellation_fee=15000 WHERE id=?').run(item.id);setting('commission_enabled',true);const employee=call('employee.save',{name:'Nour',commission_rate_bps:1000});
    const booking=order({sold_by_employee_id:employee.id});call('order.payment',{order_id:booking.id,amount:40000,method:'cash'});
    call('order.payment',{order_id:booking.id,line_id:booking.lines[0].id,amount:50000,kind:'deposit',method:'cash'});
    call('order.cancel',{order_id:booking.id,refund_amount:25000,deposit_refund:50000,method:'cash',reason:'Wedding postponed'});
    expect(query('profit').totals).toMatchObject({revenue:15000,net_profit:15000,cogs:0});
    expect(query('cash').totals).toMatchObject({cash_in:90000,cash_out:0,returns:75000,net_cash:15000,deposit_held:0});
    expect(query('staff').totals.commission).toBe(1500);
    expect(query('dress').rows[0]).toMatchObject({rental_count:0,rental_income:0,fee_income:15000,collected:15000,outstanding:0});
  });

  it('tax-exclusive revenue, partial collections and refunds retain their net-of-tax share',()=>{
    setting('tax_enabled',true);setting('tax_rate',1400);setting('tax_inclusive',false);
    const booking=order();expect(booking.total).toBe(114000);
    call('order.payment',{order_id:booking.id,amount:57000,method:'cash'});call('order.pickup',{line_id:booking.lines[0].id});
    expect(query('profit').totals).toMatchObject({revenue:100000,tax:7000});
    call('order.refund',{order_id:booking.id,amount:11400,method:'cash',reason:'Adjustment'});
    expect(query('profit').totals).toMatchObject({revenue:90000,tax:5600});
    expect(query('dress').rows[0]).toMatchObject({rental_income:90000,collected:45600,outstanding:68400});
  });

  it('as-of outstanding excludes later payments and honors installment aging',()=>{
    const booking=order();call('order.installments',{order_id:booking.id,installments:[{due_date:'2026-10-10',amount:40000},{due_date:'2026-11-10',amount:60000}]});
    call('order.payment',{order_id:booking.id,amount:30000,method:'cash'});
    clock=new Date('2026-11-15T09:00:00Z');call('order.payment',{order_id:booking.id,amount:70000,method:'visa'});
    expect(query('outstanding').rows[0]).toMatchObject({balance:70000,paid:30000,days_1_30:10000,current:60000,aging_days:21});
    expect(query('outstanding',{to:'2026-11-30'}).rows).toEqual([]);
  });

  it('void reversals zero cash and revenue without deleting financial rows',()=>{
    const booking=order();call('order.payment',{order_id:booking.id,amount:100000,method:'cash'});call('order.pickup',{line_id:booking.lines[0].id});
    clock=new Date('2026-10-20T09:00:00Z');call('order.void',{order_id:booking.id,reason:'Entry correction',items_recovered:true});
    expect(query('cash').totals.net_cash).toBe(0);expect(query('profit').totals.net_profit).toBe(0);
    expect(query('profit',{to:'2026-10-19'}).totals.revenue).toBe(100000);
    expect(query('profit',{from:'2026-10-20'}).totals.revenue).toBe(-100000);
    expect(db.prepare('SELECT COUNT(*) AS n FROM ledger_entries').get()).toEqual({n:2});
  });

  it('sale cost is recognized on handover, inventory purchases only reduce cash',()=>{
    call('item.save',{id:item.id,category_id:item.category_id,name_en:item.name_en,name_ar:item.name_ar,purchase_cost:300000,rental_price:100000,sale_price:500000});
    const sale=order({lines:[{item_id:item.id,kind:'sale'}]});
    expect(query('profit').totals.net_profit).toBe(0);
    call('order.pickup',{line_id:sale.lines[0].id});
    expect(query('profit').totals).toMatchObject({revenue:500000,cogs:300000,net_profit:200000});
    expect(query('cash').totals.net_cash).toBe(0);
  });

  it.each(['en','ar']as const)('Excel %s has numeric money, matching totals, freeze panes and RTL',async(language)=>{
    const booking=order();call('order.payment',{order_id:booking.id,amount:30000,method:'visa'});
    const payload={report:'cash' as const,from:'2026-10-01',to:'2026-10-31',language};const screen=reports.query(payload);
    expect(screen.columns.find(column=>column.key==='customer')?.label).toBe(language==='ar'?'اسم العميل':'Customer name');expect(screen.rows[0].customer).toBe('Mona');
    const file=join(directory,`cash-${language}.xlsx`);const exported=await reports.exportWorkbook(payload,file);expect(exported.totals).toEqual(screen.totals);
    const workbook=new ExcelJS.Workbook();await workbook.xlsx.readFile(file);expect(workbook.worksheets).toHaveLength(2);
    const summary=workbook.worksheets[0],details=workbook.worksheets[1];expect(details.views[0].rightToLeft).toBe(language==='ar');expect(details.views[0].state).toBe('frozen');
    expect(details.getRow(2).getCell(4).value).toBe('Mona');expect(details.getRow(2).getCell(7).value).toBe(300);expect(typeof details.getRow(2).getCell(7).value).toBe('number');
    let cashTotal:ExcelJS.CellValue=null;summary.eachRow(row=>{if(row.getCell(1).value===screen.total_labels.cash_in)cashTotal=row.getCell(2).value;});expect(cashTotal).toBe(300);
  });

  it('workers can use financial reports but not staff reports; locked sessions cannot read reports',()=>{
    session={userId:1,role:'worker',name:'Worker'};
    for(const report of ['sales','rentals','cash','expenses','profit','outstanding','dress'])expect(()=>query(report)).not.toThrow();
    expect(()=>query('staff')).toThrow('errors.forbidden');
    session=null;
    for(const report of ['sales','rentals','cash','expenses','profit','outstanding','dress','staff'])expect(()=>query(report)).toThrow('errors.locked');
  });

  it('pro-rata allocation preserves piasters and is deterministic for negative amounts and zero prices',()=>{
    expect(allocateProRata(100,[1,1,1])).toEqual([34,33,33]);expect(allocateProRata(-100,[1,1,1])).toEqual([-34,-33,-33]);expect(allocateProRata(5,[0,0])).toEqual([3,2]);expect(allocateProRata(1,[])).toEqual([]);
  });
});
