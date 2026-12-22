import {existsSync,mkdirSync,readFileSync,renameSync,openSync,writeSync,fsyncSync,closeSync,copyFileSync,readdirSync,statSync,unlinkSync} from 'node:fs';
import {dirname,join,resolve,sep} from 'node:path';
import {randomUUID} from 'node:crypto';
import {seal,unseal,digest} from './crypto';

export function atomicWrite(path:string,value:Buffer){
 mkdirSync(dirname(path),{recursive:true});const temporary=path+'.'+randomUUID()+'.tmp';const fd=openSync(temporary,'wx');
 try{let offset=0;while(offset<value.length)offset+=writeSync(fd,value,offset,value.length-offset);fsyncSync(fd);}finally{closeSync(fd);}
 renameSync(temporary,path);
}
export class Vault {
 constructor(readonly directory:string,readonly shop:string,private key:Buffer){mkdirSync(directory,{recursive:true});}
 atDirectory(directory:string){return new Vault(directory,this.shop,this.key);}
 private path(name:string){if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.split('/').includes('..'))throw new Error('Invalid vault path');const p=resolve(this.directory,name);if(!p.startsWith(resolve(this.directory)+sep))throw new Error('Invalid vault path');return p;}
 write(name:string,value:Buffer){atomicWrite(this.path(name),seal(value,this.key,`${this.shop}:${name}`));}
 read(name:string){return unseal(readFileSync(this.path(name)),this.key,`${this.shop}:${name}`);}
 has(name:string){return existsSync(this.path(name));}
 remove(name:string){const path=this.path(name);if(existsSync(path))unlinkSync(path);}
 usage(){let bytes=0;const walk=(p:string)=>{for(const n of readdirSync(p)){const f=join(p,n),s=statSync(f);if(s.isDirectory())walk(f);else bytes+=s.size;}};walk(this.directory);return bytes;}
 backup(destination:string,schema:number){
  const files:Record<string,{sha256:string;data:string}>={};
  const walk=(directory:string,prefix='')=>{for(const name of readdirSync(directory)){const relative=prefix+name,path=join(directory,name);if(statSync(path).isDirectory())walk(path,relative+'/');else if(!name.endsWith('.tmp')){const value=readFileSync(path);files[relative]={sha256:digest(value),data:value.toString('base64')};}}};walk(this.directory);
  const manifest={version:1,shop_id:this.shop,schema,created_at:new Date().toISOString(),files};
  atomicWrite(destination,seal(Buffer.from(JSON.stringify(manifest)),this.key,`backup:${this.shop}`));
  this.inspectBackup(destination,schema);return {checksum:digest(readFileSync(destination)),files:Object.keys(files).length};
 }
 inspectBackup(path:string,maxSchema:number){
  const m=JSON.parse(unseal(readFileSync(path),this.key,`backup:${this.shop}`).toString()) as {version:number;shop_id:string;schema:number;files:Record<string,{sha256:string;data:string}>};
  if(m.version!==1||m.shop_id!==this.shop||m.schema>maxSchema)throw new Error('Backup format/shop/schema rejected');
  for(const [name,f] of Object.entries(m.files)){this.path(name);if(digest(Buffer.from(f.data,'base64'))!==f.sha256)throw new Error('Backup checksum mismatch');}
  return m;
 }
 restore(path:string,maxSchema:number,validate:(directory:string)=>void){
  const m=this.inspectBackup(path,maxSchema),stage=this.directory+'.restore-'+randomUUID(),rollback=this.directory+'.rollback-'+randomUUID();mkdirSync(stage);
  for(const [name,f] of Object.entries(m.files)){const p=join(stage,name);mkdirSync(dirname(p),{recursive:true});atomicWrite(p,Buffer.from(f.data,'base64'));}
  validate(stage);renameSync(this.directory,rollback);
  try{renameSync(stage,this.directory);}catch(error){renameSync(rollback,this.directory);throw error;}
  return {rollback};
 }
}
export function retainDailyBackups(directory:string,keep=90){
 const files=readdirSync(directory).filter(n=>/^daily-\d{4}-\d{2}-\d{2}\.at2backup$/.test(n)).sort().reverse();
 for(const name of files.slice(keep))unlinkSync(join(directory,name));
}
export function copyVerified(source:string,destination:string){copyFileSync(source,destination);if(digest(readFileSync(source))!==digest(readFileSync(destination)))throw new Error('Copy verification failed');}
