import {createCipheriv,createDecipheriv,createHash,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';

export const digest=(value:Buffer|string)=>createHash('sha256').update(value).digest('hex');
export function seal(clear:Buffer,key:Buffer,context:string):Buffer {
 if(key.length!==32)throw new Error('Invalid key');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from(context));
 const encrypted=Buffer.concat([cipher.update(clear),cipher.final()]);
 return Buffer.concat([Buffer.from('AT2E01'),iv,cipher.getAuthTag(),encrypted]);
}
export function unseal(value:Buffer,key:Buffer,context:string):Buffer {
 if(value.length<34||value.subarray(0,6).toString()!=='AT2E01')throw new Error('Invalid encrypted file');
 const cipher=createDecipheriv('aes-256-gcm',key,value.subarray(6,18));
 cipher.setAAD(Buffer.from(context));cipher.setAuthTag(value.subarray(18,34));
 return Buffer.concat([cipher.update(value.subarray(34)),cipher.final()]);
}
const derive=(secret:string,salt:Buffer)=>scryptSync(secret,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024});
export function hashPassword(secret:string):string {
 if(secret.length<10||secret.length>128)throw new Error('Password must contain 10–128 characters');
 const salt=randomBytes(16);return `scrypt2$${salt.toString('hex')}$${derive(secret,salt).toString('hex')}`;
}
export function checkPassword(secret:string,hash:string):boolean {
 const [kind,salt,expected]=hash.split('$');
 if(kind!=='scrypt2'||!salt||!/^[a-f0-9]{32}$/.test(salt)||!expected||!/^[a-f0-9]{64}$/.test(expected)||secret.length>128)return false;
 return timingSafeEqual(derive(secret,Buffer.from(salt,'hex')),Buffer.from(expected,'hex'));
}
export interface OSProtection {protect(clear:Buffer):Buffer;unprotect(wrapped:Buffer):Buffer}
export interface KeyEnvelope {version:1;shop_id:string;salt:string;recovery_wrapped:string;os_wrapped:string}
export function createShopKey(shop:string,os:OSProtection){
 const dataKey=randomBytes(32),recoveryKey=randomBytes(32).toString('hex').toUpperCase(),salt=randomBytes(16);
 const envelope:KeyEnvelope={version:1,shop_id:shop,salt:salt.toString('hex'),recovery_wrapped:seal(dataKey,derive(recoveryKey,salt),`recovery:${shop}`).toString('base64'),os_wrapped:os.protect(dataKey).toString('base64')};
 return {dataKey,recoveryKey,envelope};
}
export function recoverShopKey(envelope:KeyEnvelope,recoveryKey:string):Buffer {
 return unseal(Buffer.from(envelope.recovery_wrapped,'base64'),derive(recoveryKey.trim().toUpperCase(),Buffer.from(envelope.salt,'hex')),`recovery:${envelope.shop_id}`);
}
