import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {authorize,type Principal} from './authorization';
import {canonical} from './license';

export const PROTOCOL=1;
export interface HLC {wall:number;logical:number;device:string}
export const compareClock=(a:HLC,b:HLC)=>a.wall-b.wall||a.logical-b.logical||a.device.localeCompare(b.device);
export class Clock {
 private last:HLC;
 constructor(private device:string,private now=Date.now){this.last={wall:0,logical:0,device};}
 tick(remote?:HLC):HLC{const wall=Math.max(this.now(),this.last.wall,remote?.wall??0);const logical=wall===this.last.wall&&wall===remote?.wall?Math.max(this.last.logical,remote.logical)+1:wall===this.last.wall?this.last.logical+1:wall===remote?.wall?remote.logical+1:0;return this.last={wall,logical,device:this.device};}
}
export const changeSchema=z.object({version:z.literal(PROTOCOL),id:z.string().uuid(),shop_id:z.string().uuid(),device_id:z.string().uuid(),author_user_id:z.string().uuid(),sequence:z.number().int().positive(),clock:z.object({wall:z.number().int().nonnegative(),logical:z.number().int().nonnegative(),device:z.string().uuid()}).strict(),entity:z.enum(['item','customer','settings','booking','sale','ledger']),entity_id:z.string().uuid(),op:z.enum(['create','edit','archive']),base:z.record(z.string(),z.string().nullable()),payload:z.record(z.string(),z.unknown())}).strict();
export type Change=z.infer<typeof changeSchema>;
export interface Conflict {id:string;shop_id:string;entity_id:string;kind:string;changes:string[];values:unknown[];resolved:boolean}
interface Field {value:unknown;change:Change;role:'admin'|'worker'}
export interface SyncedRecord {id:string;shop_id:string;entity:Change['entity'];fields:Record<string,Field>;archived:boolean;conflict:boolean}
const commandFor=(c:Change)=>c.entity==='item'?'item.save':c.entity==='settings'?'settings.save':c.entity==='customer'?'customer.save':c.entity==='ledger'?'order.payment':'order.create';
/** Pure deterministic projection; durable transport must commit the log and projection together. */
export class Projection {
 readonly log=new Map<string,{change:Change;role:'admin'|'worker';receipt:number}>();
 readonly records=new Map<string,SyncedRecord>();readonly conflicts:Conflict[]=[];
 constructor(readonly shop:string){}
 push(input:unknown,principal:Principal,receipt:number){
  const c=changeSchema.parse(input);authorize(principal,this.shop,commandFor(c));
  if(c.shop_id!==this.shop||c.author_user_id!==principal.user_id||c.device_id!==principal.device_id||c.clock.device!==c.device_id)throw new Error('Change identity mismatch');
  const previous=this.log.get(c.id);if(previous){if(canonical(previous.change)!==canonical(c))throw new Error('UUID payload mismatch');return;}
  if([...this.log.values()].some(x=>x.change.device_id===c.device_id&&x.change.sequence===c.sequence))throw new Error('Sequence reused');
  if(c.entity==='ledger'&&(c.op!=='create'||!Number.isSafeInteger(c.payload.amount)||c.payload.amount===0))throw new Error('Ledger is append-only integer money');
  if(['booking','sale'].includes(c.entity)&&c.op!=='create')throw new Error('Transaction corrections require resolution');
  if(c.entity==='booking'&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(c.payload.block_start))||!/^\d{4}-\d{2}-\d{2}$/.test(String(c.payload.block_end))||String(c.payload.block_start)>String(c.payload.block_end)))throw new Error('Invalid blocked range');
  this.log.set(c.id,{change:c,role:principal.role,receipt});
  try{this.rebuild();}catch(error){this.log.delete(c.id);this.rebuild();throw error;}
 }
 private flag(record:SyncedRecord,kind:string,changes:string[],values:unknown[]){record.conflict=true;const ids=[...changes].sort();this.conflicts.push({id:kind+':'+ids.join(':'),shop_id:this.shop,entity_id:record.id,kind,changes:ids,values,resolved:false});}
 private rebuild(){
  this.records.clear();this.conflicts.splice(0);
  const entries=[...this.log.values()].sort((a,b)=>compareClock(a.change.clock,b.change.clock)||a.change.id.localeCompare(b.change.id));
  for(const {change:c,role} of entries){let r=this.records.get(c.entity_id);if(!r){r={id:c.entity_id,shop_id:this.shop,entity:c.entity,fields:{},archived:false,conflict:false};this.records.set(r.id,r);}else if(r.entity!==c.entity)throw new Error('Entity identity reused');
   if(c.op==='archive'){r.archived=true;if(Object.values(r.fields).some(f=>c.base[Object.keys(r.fields).find(k=>r!.fields[k]===f)!]!==f.change.id))this.flag(r,'delete-vs-edit',[c.id,...Object.values(r.fields).map(f=>f.change.id)],[]);continue;}
   if(r.archived)this.flag(r,'delete-vs-edit',[c.id],[]);
   for(const [field,value] of Object.entries(c.payload)){
    if(field==='shop_id'||field==='id')throw new Error('Reserved field');
    const previous=r.fields[field];
    if(previous&&c.base[field]!==previous.change.id&&canonical(previous.value)!==canonical(value)){
     this.flag(r,field==='status'?'status':'field',[previous.change.id,c.id],[previous.value,value]);
     if(['item','settings'].includes(c.entity)&&previous.role==='admin'&&role!=='admin')continue;
    }
    r.fields[field]={value,change:c,role};
   }
  }
  const orders=[...this.records.values()].filter(r=>['booking','sale'].includes(r.entity)&&!r.archived);
  for(let i=0;i<orders.length;i++)for(let j=i+1;j<orders.length;j++){
   const a=orders[i],b=orders[j],v=(r:SyncedRecord,k:string)=>r.fields[k]?.value;
   if(v(a,'item_id')!==v(b,'item_id'))continue;
   if(a.entity==='sale'||b.entity==='sale'||String(v(a,'block_start'))<=String(v(b,'block_end'))&&String(v(b,'block_start'))<=String(v(a,'block_end'))){
    const ids=[...Object.values(a.fields),...Object.values(b.fields)].map(f=>f.change.id);this.flag(a,'booking-or-sale',[...new Set(ids)],[a.id,b.id]);b.conflict=true;
   }
  }
 }
 snapshot(){return [...this.records.values()].map(r=>({...r,fields:Object.fromEntries(Object.entries(r.fields).sort(([a],[b])=>a.localeCompare(b)).map(([k,f])=>[k,f.value]))})).sort((a,b)=>a.id.localeCompare(b.id));}
}
export const newChangeId=()=>randomUUID();
export const invoiceNumber=(device:string,sequence:number)=>`${device.replaceAll('-','').toUpperCase()}-${sequence.toString().padStart(8,'0')}`;
