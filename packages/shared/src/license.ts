import {createPublicKey,generateKeyPairSync,randomUUID,sign,verify,type KeyObject} from 'node:crypto';
import {z} from 'zod';

export const licenseSchema=z.object({license_id:z.string().uuid(),shop_id:z.string().uuid(),shop_name:z.string().min(1).max(120),max_devices:z.literal(2),issued_at:z.string().datetime(),edition:z.literal('lifetime')}).strict();
export type License=z.infer<typeof licenseSchema>;
export interface Signed<T> {payload:T;signature:string}
export function canonical(value:unknown):string {
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.entries(value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b,'en')).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
}
export function signed<T>(payload:T,key:KeyObject|string):Signed<T>{return {payload,signature:sign(null,Buffer.from(canonical(payload)),key).toString('base64')};}
export function verifySigned<T>(envelope:Signed<T>,publicKey:string):T {
 if(!envelope||typeof envelope.signature!=='string'||!verify(null,Buffer.from(canonical(envelope.payload)),createPublicKey(publicKey),Buffer.from(envelope.signature,'base64')))throw new Error('Invalid signature');
 return envelope.payload;
}
export function verifyLicense(envelope:Signed<License>,publicKey:string,shop?:string):License {
 const value=licenseSchema.parse(verifySigned(envelope,publicKey));if(shop&&value.shop_id!==shop)throw new Error('Wrong shop');return value;
}
export const noticeSchema=z.object({id:z.string().uuid(),shop_id:z.string().uuid(),kind:z.enum(['replace-device','revoke-device','reset-admin']),device_id:z.string().uuid(),replacement_id:z.string().uuid().optional(),reason:z.string().min(1),issued_at:z.string().datetime()}).strict();
export type Notice=z.infer<typeof noticeSchema>;
export interface Device {shop_id:string;id:string;public_key:string;revoked:boolean;slot:1|2}
export class DeviceRegistry {
 readonly devices:Device[]=[];readonly consumed=new Set<string>();
 constructor(readonly shop:string,private issuerPublicKey:string){}
 register(id:string,publicKey:string){
  const existing=this.devices.find(d=>d.id===id);if(existing){if(existing.public_key!==publicKey||existing.revoked)throw new Error('Device denied');return existing;}
  const used=this.devices.filter(d=>!d.revoked);if(used.length>=2)throw new Error('Two-device limit');
  const slot=used.some(d=>d.slot===1)?2:1;const device:Device={shop_id:this.shop,id,public_key:publicKey,revoked:false,slot};this.devices.push(device);return device;
 }
 apply(envelope:Signed<Notice>){
  const n=noticeSchema.parse(verifySigned(envelope,this.issuerPublicKey));if(n.shop_id!==this.shop||this.consumed.has(n.id))throw new Error('Notice denied');
  const old=this.devices.find(d=>d.id===n.device_id);if(!old)throw new Error('Unknown device');
  if(n.kind==='replace-device'&&!n.replacement_id)throw new Error('Missing replacement');
  if(n.kind==='revoke-device'||n.kind==='replace-device')old.revoked=true;
  this.consumed.add(n.id);return n;
 }
}
export function newDevice(){const pair=generateKeyPairSync('ed25519');return {id:randomUUID(),privateKey:pair.privateKey.export({type:'pkcs8',format:'pem'}).toString(),publicKey:pair.publicKey.export({type:'spki',format:'pem'}).toString()};}
