import { z } from 'zod';
import { validDate } from './dates';
export { DomainError } from './domain';
export type { Entity, Session, Role, Item, Booking, OrderLine } from './domain';
const id=z.number().int().positive();
const money=z.number().int().min(0).max(1000000000000);
const date=z.string().refine(validDate,'Invalid calendar date');
const text=z.string().trim().max(4000);
const short=z.string().trim().max(200);
const method=z.enum(['cash','visa']);
const noArgs=z.object({}).strict();
const byId=z.object({id}).strict();
const days=z.number().int().min(0).max(365);
const dateRange={from:date.optional(),to:date.optional()};
const list=z.object({search:short.optional(),status:short.optional(),category_id:id.optional(),item_id:id.optional(),customer_id:id.optional(),employee_id:id.optional(),...dateRange,limit:z.number().int().min(1).max(10000).optional(),offset:z.number().int().nonnegative().optional()}).strict();
const orderLine=z.object({item_id:id,kind:z.enum(['rental','sale']),unit_price:money.optional(),discount:money.default(0),pickup_date:date.optional(),due_date:date.optional(),prep_days:days.optional(),cleaning_days:days.optional()}).strict();
export const schemas = {
 'category.list':noArgs,
 'category.save':z.object({id:id.optional(),type:z.enum(['dress','accessory','flower']),name_en:short.min(1),name_ar:short.min(1),default_prep_days:days.default(1),default_cleaning_days:days.default(1),inherit_prep:z.boolean().default(false),inherit_cleaning:z.boolean().default(false),default_deposit:money.default(0)}).strict(),
 'item.list':list,
 'item.get':byId,
 'item.scan':z.object({code:short.min(1)}).strict(),
 'item.save':z.object({id:id.optional(),category_id:id,code:short.optional(),name_en:short.min(1),name_ar:short.min(1),size:short.default(''),color:short.default(''),purchase_cost:money.default(0),rental_price:money.default(0),rental_basis:z.enum(['booking','night']).default('booking').transform(()=>'booking' as const),cancellation_fee:money.nullable().default(null),damage_fee:money.nullable().default(null),sale_price:money.default(0),condition:short.default('good'),shelf_location:short.default(''),prep_days_override:days.nullable().default(null),cleaning_days_override:days.nullable().default(null),deposit_override:money.nullable().default(null),record_purchase:z.boolean().default(false),method:method.default('cash')}).strict(),
 'item.archive':z.object({id,reason:short.min(1)}).strict(),
 'item.delete':z.object({ids:z.array(id).min(1).max(10000),confirmed:z.literal(true)}).strict(),
 'item.status':z.object({id,status:z.enum(['available','at_laundry','in_repair']),status_until:date.nullable().optional(),reason:short.default('')}).strict(),
 'customer.list':list,
 'customer.save':z.object({id:id.optional(),name:short.min(1),phone:short.min(3),event_date:date.nullable().optional(),measurements:z.record(z.string(),z.union([z.string(),z.number()])).default({}),notes:text.default('')}).strict(),
 'customer.archive':z.object({id,reason:short.min(1)}).strict(),
 'booking.list':list,
 'booking.check':z.object({item_id:id,pickup_date:date,due_date:date,prep_days:days.optional(),cleaning_days:days.optional()}).strict(),
 'appointment.list':list,
 'appointment.save':z.object({id:id.optional(),customer_id:id,start_at:z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/).refine(v=>validDate(v.slice(0,10))),end_at:z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/).refine(v=>validDate(v.slice(0,10))),item_ids:z.array(id).default([]),status:z.enum(['scheduled','completed','cancelled']).default('scheduled'),assigned_to:id.nullable().optional()}).strict(),
 'order.list':list,
 'order.get':byId,
 'order.create':z.object({customer_id:id,sold_by_employee_id:id.nullable().optional(),lines:z.array(orderLine).min(1).max(100)}).strict(),
 'order.edit':z.object({id,customer_id:id,lines:z.array(orderLine.extend({id:id.optional()})).min(1).max(100),reason:short.min(1)}).strict(),
 'order.reopen':z.object({id,reason:short.min(1)}).strict(),
 'order.confirm':byId,
 'order.payment':z.object({order_id:id,amount:money.refine(x=>x>0),method,kind:z.enum(['payment','advance','deposit']).default('payment'),line_id:id.optional(),reference:short.default('')}).strict(),
 'order.pickup':z.object({line_id:id}).strict(),
 'order.return':z.object({line_id:id,actual_return_date:date.optional()}).strict(),
 'order.fee':z.object({order_id:id,line_id:id.nullable().optional(),type:z.enum(['late','damage','alteration','other']),amount:money.refine(x=>x>0),reason:short.min(1)}).strict(),
 'order.waiveFee':z.object({id,reason:short.min(1)}).strict(),
 'order.settleDeposit':z.object({line_id:id,apply_amount:money.default(0),refund_amount:money.default(0),forfeit_amount:money.default(0),method,reason:short.min(1)}).strict(),
 'order.removePayment':z.object({entry_id:id,reason:short.min(1)}).strict(),
 'order.refund':z.object({order_id:id,amount:money.refine(x=>x>0),method,reason:short.min(1)}).strict(),
 'order.cancel':z.object({order_id:id,waive_fees:z.boolean().default(false),refund_amount:money.default(0),deposit_refund:money.default(0),method,reason:short.min(1)}).strict(),
 'order.void':z.object({order_id:id,reason:short.min(1),items_recovered:z.boolean().default(false)}).strict(),
 'order.installments':z.object({order_id:id,installments:z.array(z.object({due_date:date,amount:money.refine(x=>x>0)}).strict()).max(100)}).strict(),
 'expense.list':list,
 'expense.remove':z.object({id,reason:short.min(1)}).strict(),
 'expense.create':z.object({category:short.min(1),amount:money.refine(x=>x>0),method,date,item_id:id.nullable().optional(),cost_type:z.enum(['cleaning','repair','alteration','other']).nullable().optional(),note:short.default('')}).strict(),
 'employee.options':noArgs,
 'employee.list':noArgs,
 'employee.save':z.object({id:id.optional(),name:short.min(1),phone:short.default(''),base_salary:money.default(0),commission_rate_bps:z.number().int().min(0).max(10000).default(0),user_id:id.nullable().optional(),active:z.boolean().default(true)}).strict(),
 'attendance.list':list,
 'attendance.save':z.object({employee_id:id,date,status:z.enum(['present','absent','late','leave']),time_in:short.optional(),time_out:short.optional(),notes:short.default('')}).strict(),
 'salary.list':list,
 'salary.save':z.object({employee_id:id,month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),base:money.optional(),bonus:money.default(0),deduction:money.default(0)}).strict(),
 'salary.pay':z.object({id,method}).strict(),
 'task.list':list,
 'task.save':z.object({id:id.optional(),type:z.enum(['prepare','clean','return','other']),due_date:date,item_id:id.nullable().optional(),assigned_to:id.nullable().optional(),title:short.default(''),status:z.enum(['pending','completed']).default('pending')}).strict(),
 'task.complete':byId,
 'reminder.list':noArgs,
 'dashboard.get':noArgs,
} satisfies Record<string,z.ZodType>;
export type BusinessAction=keyof typeof schemas;
export function validatePayload(action:string,payload:unknown):unknown { const schema=(schemas as Record<string,z.ZodType>)[action];if(!schema)throw new Error('errors.unknownAction');return schema.parse(payload??{}); }
