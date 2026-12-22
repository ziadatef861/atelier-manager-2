export type Role='admin'|'worker';
export interface Principal {shop_id:string;user_id:string;role:Role;device_id:string;disabled:boolean;credential_version:number}
const adminActions=new Set(['category.save','item.save','item.archive','item.delete','item.photosImport','settings.save','employee.list','employee.save','attendance.list','attendance.save','salary.list','salary.save','salary.pay','audit.list','order.removePayment','expense.remove','order.reopen','order.waiveFee','backup.restore','backup.inspect','worker.invite','worker.disable','worker.reset','conflict.resolve']);
export function authorize(principal:Principal|null,shop:string,action:string,payload:Record<string,unknown>={}) {
 if(!principal||principal.disabled||principal.shop_id!==shop)throw new Error('Unauthorized shop');
 if(principal.role!=='admin'&&(adminActions.has(action)||action.startsWith('settings.')&&action!=='settings.get'||payload.report==='staff'||payload.waive_fees===true))throw new Error('Admin required');
}
export function assertListPrices(principal:Principal,lines:Array<{item_id:number;kind:string;unit_price?:number;discount?:number}>,items:Array<{id:number;rental_price:number;sale_price:number}>){
 if(principal.role==='admin')return;
 for(const line of lines){const item=items.find(i=>i.id===line.item_id);if(!item||line.discount||line.unit_price!==undefined&&line.unit_price!==(line.kind==='rental'?item.rental_price:item.sale_price))throw new Error('Workers must use list price');}
}
