import { z } from 'zod';
import { schemas } from './contracts';
import { validDate } from './dates';
export const settingsSchema=z.object({
 photo_limit:z.number().int().min(1).max(20),
 shop_name:z.string().trim().min(1).max(120), shop_contact:z.string().max(300), language:z.enum(['en','ar']),
 idle_minutes:z.number().int().min(1).max(120),global_prep_days:z.number().int().min(0).max(365),global_cleaning_days:z.number().int().min(0).max(365),
 require_deposit_before_pickup:z.boolean(),tax_enabled:z.boolean(),tax_rate:z.number().int().min(0).max(10000),tax_inclusive:z.boolean(),
 invoice_prefix:z.string().regex(/^[A-Za-z0-9-]{1,20}$/),commission_enabled:z.boolean(),business_open:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),business_close:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),business_days_off:z.array(z.number().int().min(0).max(6)).max(7),appointment_slot_minutes:z.number().int().min(5).max(120),reminder_offsets:z.array(z.number().int().min(0).max(30)).max(10),stale_backup_days:z.number().int().min(1).max(30),minimize_to_tray:z.boolean()
}).strict();
export type Settings=z.infer<typeof settingsSchema>;
const noArgs=z.object({}).strict();
const date=z.string().refine(validDate);
const password=z.string().min(8).max(128);
const username=z.string().trim().min(3).max(64).regex(/^[A-Za-z0-9_.-]+$/).transform(s=>s.toLowerCase());
const id=z.number().int().positive();
export const reportSchema=z.object({report:z.enum(['sales','rentals','cash','expenses','profit','outstanding','dress','staff']),from:date,to:date,language:z.enum(['en','ar']).default('en'),filters:z.object({item_id:id.optional(),customer_id:id.optional(),employee_id:id.optional(),category_id:id.optional(),method:z.enum(['cash','visa']).optional(),status:z.string().max(50).optional()}).strict().optional()}).strict().refine(v=>v.from<=v.to);
export const desktopSchemas={
 'system.info':noArgs,
 'system.licenseReplace':noArgs,
 'system.resetAllData':z.object({password:z.string().min(1).max(128),confirmed:z.literal(true)}).strict(),
 'auth.status':noArgs,'auth.setup':z.object({name:z.string().trim().min(1).max(100),username:username.optional(),password}).strict(),
 'auth.login':z.object({role:z.enum(['admin','worker']).optional(),username:username.optional(),password:z.string().max(128)}).strict().refine(p=>!!p.username||!!p.role),
 'auth.recover':z.object({recoveryKey:z.string().min(1).max(200),password}).strict(),
 'auth.lock':noArgs,'auth.activity':noArgs,'auth.logout':noArgs,
 'auth.worker':z.object({name:z.string().trim().min(1).max(100),username:username.optional(),password}).strict(),
 'auth.users':noArgs,
 'auth.workerState':z.object({id:z.number().int().positive(),disabled:z.boolean()}).strict(),
 'settings.get':noArgs,'settings.save':settingsSchema.partial(),
 'audit.list':z.object({limit:z.number().int().min(1).max(2000).default(250),from:date.optional(),to:date.optional()}).strict(),
 'report.query':reportSchema,'report.export':reportSchema,
 'backup.status':noArgs,'backup.create':z.object({from:date,to:date,password:password.optional()}).strict().refine(v=>v.from<=v.to),
 'backup.inspect':z.object({password:z.string().max(128).optional()}).strict(),
 'backup.restore':z.object({token:z.string().uuid(),password:z.string().max(128).optional()}).strict(),
 'item.photosImport':z.object({itemId:id}).strict(),
 'system.logoImport':noArgs,
 'system.invoice':z.object({orderId:id,receiptId:id.optional(),print:z.boolean().optional()}).strict(),
 'system.labels':z.object({itemIds:z.array(id).min(1).max(200),print:z.boolean().optional()}).strict(),
 'system.printRecovery':z.object({recoveryKey:z.string().min(1).max(200)}).strict(),
 'reminder.read':z.object({id}).strict(),
};
export const allSchemas:Record<string,z.ZodType>={...schemas,...desktopSchemas};
export const requestSchema=z.object({action:z.string().max(60),payload:z.unknown().optional()}).strict();
export interface IPCError { key:string; details:Record<string,unknown> }
export type IPCResponse={ok:true;data:unknown}|{ok:false;error:IPCError};
