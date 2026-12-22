import { openDatabase } from '../src/main/db';
import { BusinessService } from '../src/main/services/business';
import type { Entity, Session } from '../src/shared/domain';
export function fixture(){
 const db=openDatabase(':memory:');let instant=new Date('2026-10-10T10:00:00.000Z');let session:Session|null={userId:1,role:'admin',name:'Owner'};
 db.prepare("INSERT INTO users(id,role,name,password_hash) VALUES (1,'admin','Owner','x'),(2,'worker','Assistant','x')").run();
 const business=new BusinessService(db,()=>session,()=>instant);
 const invoke=(action:string,p:unknown={})=>business.execute(action,p) as Entity;
 const category=invoke('category.save',{type:'dress',name_en:'Dresses',name_ar:'فساتين',default_deposit:50000});
 const item=invoke('item.save',{category_id:category.id,name_en:'Rose',name_ar:'وردة',rental_price:100000,sale_price:400000,purchase_cost:300000,shelf_location:'A-1'});
 const customer=invoke('customer.save',{name:'Client',phone:'01001234567'});
 const order=(pickup='2026-10-10',due='2026-10-12',extra:Record<string,unknown>={})=>{const draft=invoke('order.create',{customer_id:customer.id,lines:[{item_id:item.id,kind:'rental',pickup_date:pickup,due_date:due,...extra}]});return invoke('order.confirm',{id:draft.id});};
 const setting=(key:string,value:unknown)=>db.prepare('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
 return {db,business,invoke,category,item,customer,order,setting,setRole:(role:'admin'|'worker'|null)=>{session=role?{userId:role==='admin'?1:2,role,name:role}:null;},setTime:(value:string)=>{instant=new Date(value);}};
}
