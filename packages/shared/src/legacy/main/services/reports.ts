import type Database from 'better-sqlite3';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { DomainError, requireSession, requireAdmin, type Session } from '../../shared/domain';
import { addDays, todayCairo, validDate } from '../../shared/dates';
import { dressProfit, roundRatio } from '../../shared/money';

const date = z.string().refine(validDate);
export const reportSchema = z.object({
  report: z.enum(['sales', 'rentals', 'cash', 'expenses', 'profit', 'outstanding', 'dress', 'staff']),
  from: date, to: date, language: z.enum(['en', 'ar']).default('en'),
  filters: z.object({
    item_id: z.number().int().positive().optional(), category_id: z.number().int().positive().optional(),
    customer_id: z.number().int().positive().optional(), employee_id: z.number().int().positive().optional(),
    method: z.enum(['cash', 'visa']).optional(), status: z.string().max(40).optional(),
  }).strict().default({}),
}).strict().refine(value => value.from <= value.to, { message: 'Invalid date range' });
export type ReportInput = z.input<typeof reportSchema>;
type Filter = z.output<typeof reportSchema>['filters'];
export type ReportCell = string | number | null;
export interface ReportColumn { key: string; label: string; type: 'money' | 'number' | 'text' | 'percent' }
export interface ReportResult {
  report: string; from: string; to: string; language: 'en' | 'ar'; generated_at: string;
  filters: Filter; columns: ReportColumn[]; rows: Record<string, ReportCell>[];
  totals: Record<string, number>; total_labels: Record<string, string>;
}
interface Item { id: number; code: string; name_en: string; name_ar: string; category_id: number; purchase_cost: number; status: string }
interface Order { id:number; invoice_no:string|null;customer_id:number;sold_by_employee_id:number|null;status:string;total:number;tax_total:number;created_at:string;confirmed_at:string|null;cancelled_at:string|null;updated_at:string;voided_at?:string|null }
interface Line { id:number;order_id:number;item_id:number;kind:string;line_total:number;tax:number;purchase_cost_snapshot:number;pickup_date:string|null;due_date:string|null;actual_return_date:string|null;picked_up_at:string|null;line_status:string }
interface Ledger {id:number;order_id:number|null;line_id:number|null;item_id:number|null;employee_id:number|null;class:string;direction:string;method:string;amount:number;occurred_at:string;note:string;receipt_no:string|null;reverses_entry_id:number|null}
interface Fee {id:number;order_id:number;line_id:number|null;type:string;amount:number;waived_by:number|null;created_at:string;updated_at:string}
interface Customer {id:number;name:string;phone:string}
interface Employee {id:number;name:string}
interface Salary {id:number;employee_id:number;month:string;base:number;commission:number;bonus:number;deduction:number;net:number;status:string;paid_at:string|null}
interface Commission {id:number;employee_id:number;order_id:number;payment_entry_id:number;amount:number;created_at:string}
interface Installment {order_id:number;due_date:string;amount:number}
interface Data {items:Item[];orders:Order[];lines:Line[];ledger:Ledger[];fees:Fee[];customers:Customer[];employees:Employee[];salaries:Salary[];commissions:Commission[];installments:Installment[]}
function group<T>(rows:T[],key:(row:T)=>number|null):Map<number,T[]>{const result=new Map<number,T[]>();for(const row of rows){const id=key(row);if(id===null)continue;const list=result.get(id)??[];list.push(row);result.set(id,list);}return result;}
function makeIndex(data:Data){return {items:new Map(data.items.map(v=>[v.id,v])),orders:new Map(data.orders.map(v=>[v.id,v])),customers:new Map(data.customers.map(v=>[v.id,v])),lines:group(data.lines,v=>v.order_id),fees:group(data.fees,v=>v.order_id),ledger:group(data.ledger,v=>v.order_id),costs:group(data.ledger.filter(v=>v.class==='expense_out'),v=>v.item_id),installments:group(data.installments,v=>v.order_id)};}
const indexes=new WeakMap<Data,ReturnType<typeof makeIndex>>();
function index(data:Data){let value=indexes.get(data);if(!value){value=makeIndex(data);indexes.set(data,value);}return value;}
interface ItemFigures {rental_count:number;rental_income:number;fee_income:number;alteration_income:number;sale_net:number;cogs:number;collected:number;outstanding:number;tax:number}
const zero = (): ItemFigures => ({rental_count:0,rental_income:0,fee_income:0,alteration_income:0,sale_net:0,cogs:0,collected:0,outstanding:0,tax:0});
const MONEY_IN = new Set(['payment_in','deposit_in']);
const MONEY_OUT = new Set(['expense_out']);
const RETURNS = new Set(['refund_out','deposit_out']);
const OTHER_OUT = new Set(['inventory_purchase_out','salary_out','commission_out']);
const labels: Record<string, [string,string]> = {
  returns:['Customer returns','المبالغ المرتجعة للعملاء'],other_out:['Other cash movements','حركات نقدية أخرى'],
  invoice:['Invoice','الفاتورة'],customer:['Customer name','اسم العميل'],phone:['Phone','الهاتف'],code:['Code','الكود'],name:['Name','الاسم'],date:['Date','التاريخ'],
  kind:['Type','النوع'],status:['Status','الحالة'],method:['Method','الطريقة'],receipt:['Receipt','الإيصال'],note:['Note','ملاحظة'],employee:['Employee','الموظف'],
  pickup_date:['Pickup','الاستلام'],due_date:['Due date','الموعد المستحق'],actual_return_date:['Actual return','الإرجاع الفعلي'],amount:['Amount','المبلغ'],
  gross:['Gross charge','الإجمالي'],tax:['Tax liability (memo)','الضريبة المستحقة (للعلم)'],net:['Net charge','صافي القيمة'],paid:['Paid','المدفوع'],balance:['Balance','الرصيد'],
  cash_in:['Cash / Visa in','التدفقات الداخلة'],cash_out:['Expense payments','مدفوعات المصروفات'],net_cash:['Net cash flow','صافي التدفق النقدي'],
  cash_in_cash:['Cash received','النقد المستلم'],cash_out_cash:['Cash paid','النقد المدفوع'],cash_in_visa:['Visa received','فيزا مستلمة'],cash_out_visa:['Visa paid','فيزا مدفوعة'],
  deposit_in:['Insurance received','التأمينات المستلمة'],deposit_out:['Insurance returned','التأمينات المرتجعة'],deposit_applied:['Deposit applied (non-cash)','التأمين المستخدم (غير نقدي)'],deposit_held:['Insurance held at end','التأمينات المحتجزة في نهاية الفترة'],
  revenue:['Earned revenue ex tax','الإيراد المكتسب دون ضريبة'],cogs:['Cost of sold items','تكلفة القطع المباعة'],operating_expenses:['Operating expenses','مصروفات التشغيل'],staff_cost:['Paid staff cost','تكلفة العاملين المدفوعة'],net_profit:['Net profit','صافي الربح'],
  inventory_purchases:['Inventory purchases (cash only)','مشتريات المخزون (نقدية فقط)'],unrecovered_inventory:['Unrecovered rental inventory cost (memo)','تكلفة المخزون الإيجاري غير المستردة (للعلم)'],
  rental_count:['Rental count','عدد مرات الإيجار'],rental_income:['Rental income','إيراد الإيجار'],fee_income:['Fee / cancellation income','إيراد الرسوم والإلغاء'],alteration_income:['Alteration income','إيراد التعديلات'],sale_net:['Sale net','صافي البيع'],
  direct_costs:['Direct costs','التكاليف المباشرة'],earnings:['Earnings','الإيرادات'],net_contribution:['Net contribution','صافي المساهمة'],purchase_cost:['Purchase cost','تكلفة الشراء'],recovery_pct:['Recovery %','نسبة الاسترداد %'],break_even:['Break even','نقطة التعادل'],remaining:['Remaining to recover','المتبقي للاسترداد'],
  collected:['Collected (allocated)','المحصل (موزع)'],outstanding:['Outstanding (allocated)','المستحق (موزع)'],lifetime_rental_count:['Lifetime rentals','الإيجارات منذ البداية'],lifetime_earnings:['Lifetime earnings','الإيرادات منذ البداية'],lifetime_direct_costs:['Lifetime direct costs','التكاليف المباشرة منذ البداية'],lifetime_net_contribution:['Lifetime contribution','المساهمة منذ البداية'],lifetime_net_profit:['Lifetime net profit','صافي الربح منذ البداية'],
  aging_days:['Days overdue','أيام التأخير'],current:['Not yet due','غير مستحق بعد'],days_1_30:['1–30 days','من 1 إلى 30 يوماً'],days_31_60:['31–60 days','من 31 إلى 60 يوماً'],days_61_90:['61–90 days','من 61 إلى 90 يوماً'],days_over_90:['Over 90 days','أكثر من 90 يوماً'],credit:['Customer credit','رصيد دائن للعميل'],
  month:['Month','الشهر'],base:['Base salary','الراتب الأساسي'],bonus:['Bonus','المكافأة'],deduction:['Deduction','الخصم'],commission:['Accrued commission','العمولة المستحقة'],salary_paid:['Salary paid','الراتب المدفوع'],commission_paid:['Commission paid','العمولة المدفوعة'],
  sales:['Sales','المبيعات'],rentals:['Rentals','الإيجارات'],cash:['Cash flow','التدفق النقدي'],expenses:['Expenses','المصروفات'],profit:['Profit','الأرباح'],dress:['Dress profitability','ربحية الفساتين'],staff:['Salaries and commissions','الرواتب والعمولات'],
};
function label(key:string,language:'en'|'ar'):string { return labels[key]?.[language==='ar'?1:0] ?? key; }
function utcDay(value:string):string { return value.includes('T') ? todayCairo(new Date(value)) : value.slice(0,10); }
function onOrBefore(value:string|null,day:string):boolean { return Boolean(value && utcDay(value)<=day); }
function within(value:string,from:string,to:string):boolean { const day=utcDay(value);return day>=from&&day<=to; }
function sum<T>(rows:T[],get:(row:T)=>number):number {return rows.reduce((total,row)=>total+get(row),0);}

/** Largest-remainder allocation keeps every piaster and has a stable tie break. */
export function allocateProRata(amount:number,weights:number[]):number[] {
  if (!Number.isSafeInteger(amount) || weights.some(value=>!Number.isSafeInteger(value)||value<0)) throw new DomainError('errors.invalidMoney');
  if(!weights.length)return [];
  let total=sum(weights,value=>value);
  if(!total){weights=weights.map(()=>1);total=weights.length;}
  const sign=amount<0?-1:1,absolute=BigInt(Math.abs(amount)),denominator=BigInt(total);
  const parts=weights.map((weight,index)=>{const product=absolute*BigInt(weight);return{index,value:Number(product/denominator),remainder:product%denominator};});
  let left=Math.abs(amount)-sum(parts,part=>part.value);
  for(const part of [...parts].sort((a,b)=>a.remainder===b.remainder?a.index-b.index:(a.remainder>b.remainder?-1:1))){if(left--<=0)break;part.value++;}
  return parts.map(part=>part.value*sign);
}

function loadData(db:Database.Database):Data {
  return {
    items:db.prepare('SELECT * FROM items').all() as Item[], orders:db.prepare('SELECT o.* FROM orders o JOIN customers c ON c.id=o.customer_id WHERE c.archived_at IS NULL').all() as Order[],
    lines:db.prepare('SELECT * FROM order_lines ORDER BY id').all() as Line[],ledger:db.prepare('SELECT * FROM ledger_entries WHERE order_id IS NULL OR order_id IN (SELECT o.id FROM orders o JOIN customers c ON c.id=o.customer_id WHERE c.archived_at IS NULL) ORDER BY id').all() as Ledger[],
    fees:db.prepare('SELECT * FROM fees ORDER BY id').all() as Fee[],customers:db.prepare('SELECT id,name,phone FROM customers').all() as Customer[],
    employees:db.prepare('SELECT id,name FROM employees').all() as Employee[],salaries:db.prepare('SELECT * FROM salary_records').all() as Salary[],
    commissions:db.prepare('SELECT * FROM commission_entries').all() as Commission[],installments:db.prepare('SELECT order_id,due_date,amount FROM installments ORDER BY due_date,id').all() as Installment[],
  };
}
function statusAt(order:Order,day:string):string {
  if(order.status==='voided'&&onOrBefore(order.voided_at??order.updated_at,day))return 'voided';
  if(onOrBefore(order.cancelled_at,day))return 'cancelled';
  return onOrBefore(order.confirmed_at,day)?'confirmed':'draft';
}
function activeFees(data:Data,orderId:number,day:string):Fee[] {return (index(data).fees.get(orderId)??[]).filter(fee=>onOrBefore(fee.created_at,day)&&!(fee.waived_by!==null&&onOrBefore(fee.updated_at,day)));}
function orderLedger(data:Data,orderId:number,day:string):Ledger[]{return (index(data).ledger.get(orderId)??[]).filter(entry=>onOrBefore(entry.occurred_at,day));}
function ledgerSum(entries:Ledger[],classes:string[]):number {return sum(entries.filter(entry=>classes.includes(entry.class)),entry=>entry.amount);}
function orderPaid(entries:Ledger[]):number{return ledgerSum(entries,['payment_in','deposit_applied'])-ledgerSum(entries,['refund_out']);}
function matchesItem(item:Item|undefined,filters:Filter):boolean{return Boolean(item&&(!filters.item_id||item.id===filters.item_id)&&(!filters.category_id||item.category_id===filters.category_id));}
function matchesOrder(order:Order,filters:Filter):boolean{return(!filters.customer_id||order.customer_id===filters.customer_id)&&(!filters.employee_id||order.sold_by_employee_id===filters.employee_id)&&(!filters.status||order.status===filters.status);}

/** Cumulative financial state at a local Cairo day. Range reports subtract two snapshots. */
function orderFigures(data:Data,order:Order,day:string):Map<number,ItemFigures> {
  const result=new Map<number,ItemFigures>(),lines=(index(data).lines.get(order.id)??[]).filter(line=>['cancelled','voided'].includes(order.status)||line.line_status!=='cancelled');
  const get=(itemId:number):ItemFigures=>{let value=result.get(itemId);if(!value){value=zero();result.set(itemId,value);}return value;};
  const status=statusAt(order,day);
  if(!onOrBefore(order.created_at,day)||status==='draft'||status==='voided')return result;
  const entries=orderLedger(data,order.id,day),paid=orderPaid(entries),fees=activeFees(data,order.id,day);
  const weights=lines.map(line=>line.line_total),feePerLine=lines.map(()=>0);
  const feeTypes=lines.map(()=>({other:0,alteration:0}));
  for(const fee of fees){const assigned=lines.findIndex(line=>line.id===fee.line_id);const shares=assigned>=0?lines.map((_line,index)=>index===assigned?fee.amount:0):allocateProRata(fee.amount,weights);shares.forEach((value,index)=>{feePerLine[index]+=value;feeTypes[index][fee.type==='alteration'?'alteration':'other']+=value;});}
  const totalWeights=weights.map((value,index)=>value+feePerLine[index]);
  const paidShares=allocateProRata(paid,totalWeights),refund=ledgerSum(entries,['refund_out']),refundShares=allocateProRata(refund,totalWeights);
  if(status==='cancelled'){
    const retained=Math.max(0,ledgerSum(entries,['payment_in','deposit_applied'])-refund),shares=allocateProRata(retained,feePerLine.some(value=>value>0)?feePerLine:totalWeights);
    lines.forEach((line,index)=>{const figures=get(line.item_id);figures.fee_income+=shares[index];figures.collected+=shares[index];});return result;
  }
  lines.forEach((line,index)=>{
    const figures=get(line.item_id),gross=totalWeights[index],lineNet=line.line_total-line.tax;
    const netRefund=gross?roundRatio(refundShares[index],gross-line.tax,gross):0;
    const deductions=allocateProRata(netRefund,[lineNet,feeTypes[index].other,feeTypes[index].alteration]);
    if(onOrBefore(line.picked_up_at,day)){
      if(line.kind==='rental'){figures.rental_count++;figures.rental_income+=lineNet;}
      else {figures.sale_net+=lineNet;figures.cogs+=line.purchase_cost_snapshot;}
    }
    if(line.kind==='rental')figures.rental_income-=deductions[0];else figures.sale_net-=deductions[0];
    figures.fee_income+=feeTypes[index].other-deductions[1];figures.alteration_income+=feeTypes[index].alteration-deductions[2];
    figures.tax+=gross?roundRatio(paidShares[index],line.tax,gross):0;figures.collected+=paidShares[index];figures.outstanding+=gross-paidShares[index];
  });
  return result;
}
function figuresAt(data:Data,day:string,filters:Filter):Map<number,ItemFigures>{
  const result=new Map<number,ItemFigures>();
  for(const order of data.orders.filter(order=>matchesOrder(order,filters))){for(const[id,figures]of orderFigures(data,order,day)){if(!matchesItem(index(data).items.get(id??-1),filters))continue;const prior=result.get(id)??zero();for(const key of Object.keys(prior)as Array<keyof ItemFigures>)prior[key]+=figures[key];result.set(id,prior);}}
  return result;
}
function diff(a:ItemFigures,b:ItemFigures):ItemFigures{const result=zero();for(const key of Object.keys(result)as Array<keyof ItemFigures>)result[key]=a[key]-b[key];return result;}
function earned(value:ItemFigures):number{return value.rental_income+value.fee_income+value.alteration_income+value.sale_net;}
function expenseMatches(data:Data,entry:Ledger,filters:Filter):boolean {
  if(filters.method&&entry.method!==filters.method)return false;
  if(filters.employee_id&&entry.employee_id!==filters.employee_id)return false;
  if(filters.item_id||filters.category_id){if(!matchesItem(index(data).items.get(entry.item_id??-1),filters))return false;}
  if(filters.customer_id){const order=index(data).orders.get(entry.order_id??-1);if(order?.customer_id!==filters.customer_id)return false;}
  return true;
}
function daysBetween(earlier:string,later:string):number{return Math.max(0,Math.floor((Date.parse(later+'T12:00:00Z')-Date.parse(earlier+'T12:00:00Z'))/86400000));}

export class ReportService {
  constructor(private readonly db:Database.Database,private readonly getSession:()=>Session|null,private readonly now:()=>Date=()=>new Date()){}

  query(payload:unknown):ReportResult {
    requireSession(this.getSession());
    const parsed=reportSchema.safeParse(payload);if(!parsed.success)throw new DomainError('errors.validation');
    const input=parsed.data,{report,from,to,language,filters}=input; if(report==='staff')requireAdmin(this.getSession()); if(filters.method&&!['cash','expenses','staff'].includes(report))throw new DomainError('errors.reportFilter');const data=loadData(this.db),before=addDays(from,-1);
    const result:ReportResult={report,from,to,language,filters,generated_at:this.now().toISOString(),columns:[],rows:[],totals:{},total_labels:{}};
    const columns=(definition:Array<[string,ReportColumn['type']]>):void=>{result.columns=definition.map(([key,type])=>({key,label:label(key,language),type}));};
    const total=(key:string,value:number):void=>{result.totals[key]=value;result.total_labels[key]=label(key,language);};
    const name=(item:Item|undefined):string=>item?(language==='ar'?item.name_ar:item.name_en):'';
    const relevantOrders=data.orders.filter(order=>matchesOrder(order,filters));
    const relevantLedger=data.ledger.filter(entry=>within(entry.occurred_at,from,to)&&expenseMatches(data,entry,filters));
    const afterFigures=['profit','dress'].includes(report)?figuresAt(data,to,filters):new Map<number,ItemFigures>(),beforeFigures=report==='dress'?figuresAt(data,before,filters):new Map<number,ItemFigures>();

    if(report==='cash'){
      columns([['date','text'],['receipt','text'],['invoice','text'],['customer','text'],['kind','text'],['method','text'],['cash_in','money'],['cash_out','money'],['returns','money'],['other_out','money'],['deposit_applied','money'],['note','text']]);
      result.rows=relevantLedger.map(entry=>({order_id:entry.order_id,date:utcDay(entry.occurred_at),receipt:entry.receipt_no,invoice:index(data).orders.get(entry.order_id??-1)?.invoice_no??'',customer:index(data).customers.get(index(data).orders.get(entry.order_id??-1)?.customer_id??-1)?.name??'',kind:entry.class,method:entry.method,cash_in:MONEY_IN.has(entry.class)?entry.amount:0,cash_out:MONEY_OUT.has(entry.class)?entry.amount:0,returns:RETURNS.has(entry.class)?entry.amount:0,other_out:OTHER_OUT.has(entry.class)?entry.amount:0,deposit_applied:entry.class==='deposit_applied'?entry.amount:0,note:entry.note}));
      for(const method of ['cash','visa']){total(`cash_in_${method}`,sum(relevantLedger.filter(entry=>entry.method===method&&MONEY_IN.has(entry.class)),entry=>entry.amount));total(`cash_out_${method}`,sum(relevantLedger.filter(entry=>entry.method===method&&MONEY_OUT.has(entry.class)),entry=>entry.amount));}
      total('cash_in',result.totals.cash_in_cash+result.totals.cash_in_visa);total('cash_out',result.totals.cash_out_cash+result.totals.cash_out_visa);total('returns',sum(relevantLedger.filter(entry=>RETURNS.has(entry.class)),entry=>entry.amount));total('other_out',sum(relevantLedger.filter(entry=>OTHER_OUT.has(entry.class)),entry=>entry.amount));total('net_cash',result.totals.cash_in-result.totals.cash_out-result.totals.returns-result.totals.other_out);
      for(const key of ['deposit_in','deposit_out','deposit_applied'])total(key,ledgerSum(relevantLedger,[key]));
      const through=data.ledger.filter(entry=>onOrBefore(entry.occurred_at,to)&&expenseMatches(data,entry,filters));
      total('deposit_held',ledgerSum(through,['deposit_in'])-ledgerSum(through,['deposit_out','deposit_applied']));
    } else if(report==='expenses'){
      columns([['date','text'],['kind','text'],['code','text'],['name','text'],['method','text'],['amount','money'],['note','text']]);
      result.rows=relevantLedger.filter(entry=>entry.class==='expense_out').map(entry=>{const item=index(data).items.get(entry.item_id??-1);return{date:utcDay(entry.occurred_at),kind:entry.class,code:item?.code??'',name:name(item),method:entry.method,amount:entry.amount,note:entry.note};});
      total('amount',sum(result.rows,row=>Number(row.amount)));
    } else if(report==='dress'){
      columns([['code','text'],['name','text'],['rental_count','number'],['rental_income','money'],['fee_income','money'],['alteration_income','money'],['sale_net','money'],['direct_costs','money'],['earnings','money'],['net_contribution','money'],['purchase_cost','money'],['net_profit','money'],['recovery_pct','percent'],['break_even','text'],['remaining','money'],['collected','money'],['outstanding','money'],['lifetime_rental_count','number'],['lifetime_earnings','money'],['lifetime_direct_costs','money'],['lifetime_net_contribution','money'],['lifetime_net_profit','money']]);
      for(const item of data.items.filter(item=>matchesItem(item,filters))){
        const lifetime=afterFigures.get(item.id)??zero(),period=diff(lifetime,beforeFigures.get(item.id)??zero());
        const expenses=(index(data).costs.get(item.id)??[]).filter(entry=>onOrBefore(entry.occurred_at,to));
        const lifetimeCosts=sum(expenses,entry=>entry.amount),periodCosts=sum(expenses.filter(entry=>within(entry.occurred_at,from,to)),entry=>entry.amount);
        const periodProfit=dressProfit(item.purchase_cost,period.rental_income,period.fee_income,period.alteration_income,period.sale_net,periodCosts);
        const lifetimeProfit=dressProfit(item.purchase_cost,lifetime.rental_income,lifetime.fee_income,lifetime.alteration_income,lifetime.sale_net,lifetimeCosts);
        result.rows.push({code:item.code,name:name(item),...period,direct_costs:periodCosts,earnings:periodProfit.earnings,net_contribution:periodProfit.net_contribution,purchase_cost:item.purchase_cost,net_profit:periodProfit.net_profit,recovery_pct:lifetimeProfit.recovery_pct,break_even:language==='ar'?(lifetimeProfit.break_even?'نعم':'لا'):(lifetimeProfit.break_even?'Yes':'No'),remaining:lifetimeProfit.remaining,collected:lifetime.collected,outstanding:lifetime.outstanding,lifetime_rental_count:lifetime.rental_count,lifetime_earnings:lifetimeProfit.earnings,lifetime_direct_costs:lifetimeCosts,lifetime_net_contribution:lifetimeProfit.net_contribution,lifetime_net_profit:lifetimeProfit.net_profit});
      }
      for(const key of ['rental_count','rental_income','fee_income','alteration_income','sale_net','direct_costs','earnings','net_contribution','purchase_cost','net_profit','remaining','collected','outstanding','lifetime_earnings','lifetime_net_contribution','lifetime_net_profit'])total(key,sum(result.rows,row=>Number(row[key]??0)));
    } else if(report==='profit'){
      columns([['invoice','text'],['customer','text'],['revenue','money'],['tax','money'],['cogs','money'],['operating_expenses','money'],['staff_cost','money'],['net_profit','money']]);
      for(const order of relevantOrders){
        const a=orderFigures(data,order,to),b=orderFigures(data,order,before);let revenue=0,cogs=0,tax=0;
        for(const itemId of new Set([...a.keys(),...b.keys()])){if(!matchesItem(index(data).items.get(itemId??-1),filters))continue;const change=diff(a.get(itemId)??zero(),b.get(itemId)??zero());revenue+=earned(change);cogs+=change.cogs;tax+=change.tax;}
        if(revenue||cogs||tax)result.rows.push({order_id:order.id,invoice:order.invoice_no??'',customer:index(data).customers.get(order.customer_id)?.name??'',revenue,tax,cogs,operating_expenses:0,staff_cost:0,net_profit:revenue-cogs});
      }
      const operating=sum(relevantLedger.filter(entry=>entry.class==='expense_out'),entry=>entry.amount),staff=sum(relevantLedger.filter(entry=>entry.class==='salary_out'||entry.class==='commission_out'),entry=>entry.amount);
      if(operating||staff)result.rows.push({invoice:'',customer:language==='ar'?'التكاليف المدفوعة':'Paid costs',revenue:0,tax:0,cogs:0,operating_expenses:operating,staff_cost:staff,net_profit:-operating-staff});
      for(const key of ['revenue','tax','cogs','operating_expenses','staff_cost','net_profit'])total(key,sum(result.rows,row=>Number(row[key])));
      total('inventory_purchases',sum(relevantLedger.filter(entry=>entry.class==='inventory_purchase_out'),entry=>entry.amount));
      total('unrecovered_inventory',sum(data.items.filter(item=>item.status!=='sold'&&matchesItem(item,filters)),item=>{const figure=afterFigures.get(item.id)??zero();const costs=sum((index(data).costs.get(item.id)??[]).filter(entry=>onOrBefore(entry.occurred_at,to)),entry=>entry.amount);return Math.max(0,item.purchase_cost-earned(figure)+costs);}));
    } else if(report==='outstanding'){
      columns([['invoice','text'],['customer','text'],['phone','text'],['due_date','text'],['gross','money'],['paid','money'],['balance','money'],['credit','money'],['aging_days','number'],['current','money'],['days_1_30','money'],['days_31_60','money'],['days_61_90','money'],['days_over_90','money']]);
      for(const order of relevantOrders){
        if(!['confirmed'].includes(statusAt(order,to)))continue;
        const lines=(index(data).lines.get(order.id)??[]);if((filters.item_id||filters.category_id)&&!lines.some(line=>matchesItem(index(data).items.get(line.item_id??-1),filters)))continue;
        const fees=activeFees(data,order.id,to),gross=sum(lines,line=>line.line_total)+sum(fees,fee=>fee.amount),paid=orderPaid(orderLedger(data,order.id,to)),balance=gross-paid;
        if(!balance)continue;
        const schedule=(index(data).installments.get(order.id)??[]),fallback=lines.map(line=>line.due_date??line.pickup_date).filter((value):value is string=>Boolean(value)).sort()[0]??utcDay(order.confirmed_at??order.created_at);
        const buckets={current:0,days_1_30:0,days_31_60:0,days_61_90:0,days_over_90:0};
        let paidLeft=Math.max(0,paid),remaining=Math.max(0,balance),earliest:string|null=null;
        const installments=[...schedule];const scheduled=sum(schedule,entry=>entry.amount);if(scheduled<gross)installments.push({order_id:order.id,due_date:fallback,amount:gross-scheduled});installments.sort((a,b)=>a.due_date.localeCompare(b.due_date));
        for(const installment of installments){const coverage=Math.min(paidLeft,installment.amount);paidLeft-=coverage;const amount=Math.min(remaining,installment.amount-coverage);if(amount<=0)continue;remaining-=amount;if(!earliest)earliest=installment.due_date;const days=daysBetween(installment.due_date,to);const key=installment.due_date>=to?'current':days<=30?'days_1_30':days<=60?'days_31_60':days<=90?'days_61_90':'days_over_90';buckets[key]+=amount;}
        if(remaining>0)buckets.current+=remaining;
        const customer=index(data).customers.get(order.customer_id);
        result.rows.push({order_id:order.id,invoice:order.invoice_no??'',customer:customer?.name??'',phone:customer?.phone??'',due_date:earliest??fallback,gross,paid,balance,credit:Math.max(0,-balance),aging_days:earliest?daysBetween(earliest,to):0,...buckets});
      }
      for(const key of ['gross','paid','balance','credit','current','days_1_30','days_31_60','days_61_90','days_over_90'])total(key,sum(result.rows,row=>Number(row[key])));
    } else if(report==='staff'){
      columns([['employee','text'],['month','text'],['status','text'],['base','money'],['bonus','money'],['deduction','money'],['net','money'],['commission','money'],['salary_paid','money'],['commission_paid','money']]);
      for(const employee of data.employees.filter(employee=>!filters.employee_id||employee.id===filters.employee_id)){
        const salaries=data.salaries.filter(salary=>salary.employee_id===employee.id&&salary.month>=from.slice(0,7)&&salary.month<=to.slice(0,7));
        const commissions=sum(data.commissions.filter(entry=>entry.employee_id===employee.id&&within(entry.created_at,from,to)),entry=>entry.amount);
        const salaryPaid=sum(relevantLedger.filter(entry=>entry.employee_id===employee.id&&entry.class==='salary_out'),entry=>entry.amount),commissionPaid=sum(relevantLedger.filter(entry=>entry.employee_id===employee.id&&entry.class==='commission_out'),entry=>entry.amount);
        result.rows.push({employee:employee.name,month:from.slice(0,7)===to.slice(0,7)?from.slice(0,7):`${from.slice(0,7)} – ${to.slice(0,7)}`,status:salaries.length&&salaries.every(salary=>salary.status==='paid')?(language==='ar'?'مدفوع':'Paid'):(language==='ar'?'غير مدفوع / مختلط':'Unpaid / mixed'),base:sum(salaries,salary=>salary.base),bonus:sum(salaries,salary=>salary.bonus),deduction:sum(salaries,salary=>salary.deduction),net:sum(salaries,salary=>salary.net),commission:commissions,salary_paid:salaryPaid,commission_paid:commissionPaid});
      }
      for(const key of ['base','bonus','deduction','net','commission','salary_paid','commission_paid'])total(key,sum(result.rows,row=>Number(row[key])));
    } else {
      const kind=report==='rentals'?'rental':'sale';
      columns([['invoice','text'],['customer','text'],['code','text'],['name','text'],['status','text'],['pickup_date','text'],['due_date','text'],['actual_return_date','text'],['gross','money'],['tax','money'],['net','money'],['collected','money'],['outstanding','money']]);
      for(const line of data.lines.filter(line=>line.kind===kind)){
        const order=relevantOrders.find(order=>order.id===line.order_id),item=index(data).items.get(line.item_id??-1);if(!order||!matchesItem(item,filters)||(line.line_status==='cancelled'&&order.status!=='cancelled'&&order.status!=='voided'))continue;
        const event=line.picked_up_at??order.confirmed_at;if(!event||!within(event,from,to)||statusAt(order,to)==='voided')continue;
        const lines=(index(data).lines.get(order.id)??[]).filter(value=>order.status==='cancelled'||value.line_status!=='cancelled'),fees=activeFees(data,order.id,to),total=sum(lines,other=>other.line_total)+sum(fees,fee=>fee.amount),paid=orderPaid(orderLedger(data,order.id,to));
        const cancelled=statusAt(order,to)==='cancelled',charge=cancelled?sum(fees.filter(fee=>fee.line_id===line.id),fee=>fee.amount):line.line_total;const collected=cancelled?charge:total?roundRatio(paid,line.line_total,total):0;
        result.rows.push({order_id:order.id,invoice:order.invoice_no??'',customer:index(data).customers.get(order.customer_id)?.name??'',code:item?.code??'',name:name(item),status:order.status==='cancelled'?'cancelled':line.line_status,pickup_date:line.pickup_date??(line.picked_up_at?utcDay(line.picked_up_at):''),due_date:line.due_date,actual_return_date:line.actual_return_date,gross:charge,tax:cancelled?0:line.tax,net:charge-(cancelled?0:line.tax),collected,outstanding:cancelled?0:charge-collected});
      }
      for(const key of ['gross','tax','net','collected','outstanding'])total(key,sum(result.rows,row=>Number(row[key])));
    }
    if(language==='ar'){const translations:Record<string,string>={cash:'نقدي',visa:'فيزا',payment_in:'دفعة مستلمة',deposit_in:'تأمين محصل',deposit_out:'تأمين مسترد',deposit_applied:'تأمين مستخدم',refund_out:'دفعة مستردة',expense_out:'مصروف',inventory_purchase_out:'شراء مخزون',salary_out:'راتب',commission_out:'عمولة',reserved:'محجوز',picked_up:'تم التسليم',returned:'تم الإرجاع',cancelled:'ملغى',confirmed:'مؤكد',closed:'مغلق',draft:'مسودة',paid:'مدفوع',rental:'إيجار',sale:'بيع'};for(const row of result.rows)for(const key of ['kind','method','status'])if(typeof row[key]==='string')row[key]=translations[row[key]]??row[key];}
    return result;
  }

  async exportWorkbook(payload:unknown,file:string):Promise<{path:string;rows:number;totals:Record<string,number>}> {
    const result=this.query(payload),workbook=new ExcelJS.Workbook();workbook.creator='Atelier Manager';workbook.created=this.now();
    const rtl=result.language==='ar',summary=workbook.addWorksheet(rtl?'الملخص':'Summary',{views:[{rightToLeft:rtl,state:'frozen',ySplit:1}]}),details=workbook.addWorksheet(rtl?'التفاصيل':'Details',{views:[{rightToLeft:rtl,state:'frozen',ySplit:1}]});
    summary.columns=[{header:rtl?'البند':'Field',key:'field',width:44},{header:rtl?'القيمة':'Value',key:'value',width:38}];
    summary.addRows([{field:rtl?'التقرير':'Report',value:label(result.report,result.language)},{field:rtl?'من':'From',value:result.from},{field:rtl?'إلى':'To',value:result.to},{field:rtl?'اللغة':'Language',value:result.language},{field:rtl?'وقت الإنشاء (UTC)':'Generated at (UTC)',value:result.generated_at},{field:rtl?'العملة':'Currency',value:'EGP'}]);
    for(const[key,value]of Object.entries(result.filters))summary.addRow({field:`${rtl?'تصفية':'Filter'}: ${label(key,result.language)}`,value});
    summary.addRow({});
    for(const[key,value]of Object.entries(result.totals)){
      const isCount=key.includes('count'),row=summary.addRow({field:result.total_labels[key],value:isCount?value:value/100});row.getCell(2).numFmt=isCount?'0':'#,##0.00;[Red](#,##0.00)';
    }
    details.columns=result.columns.map(column=>({header:column.label,key:column.key,width:Math.max(14,Math.min(45,column.label.length+4))}));
    for(const row of result.rows){const values:Record<string,ReportCell>={};for(const column of result.columns){const value=row[column.key]??null;values[column.key]=column.type==='money'&&typeof value==='number'?value/100:column.type==='percent'&&typeof value==='number'?value/100:value;}details.addRow(values);}
    for(const[columnIndex,column]of result.columns.entries()){
      const excelColumn=details.getColumn(columnIndex+1);if(column.type==='money')excelColumn.numFmt='#,##0.00;[Red](#,##0.00)';else if(column.type==='percent')excelColumn.numFmt='0.00%';else if(column.type==='number')excelColumn.numFmt='0';
      const lengths=result.rows.slice(0,2000).map(row=>String(row[column.key]??'').length);excelColumn.width=Math.min(48,Math.max(excelColumn.width??14,...lengths.map(length=>length+2)));
    }
    if(result.columns.length)details.autoFilter={from:{row:1,column:1},to:{row:Math.max(1,details.rowCount),column:result.columns.length}};
    for(const sheet of [summary,details]){sheet.getRow(1).height=26;sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'},name:'Arial'};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF8B6347'}};sheet.eachRow((row,index)=>{row.alignment={vertical:'middle',readingOrder:rtl?'rtl':'ltr'};if(index>1&&index%2===0)row.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF8F3EA'}};});sheet.pageSetup={paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0};}
    await workbook.xlsx.writeFile(file);return{path:file,rows:result.rows.length,totals:result.totals};
  }
}
