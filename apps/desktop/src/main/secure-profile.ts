import Database from 'better-sqlite3';
import {safeStorage} from 'electron';
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createShopKey,type KeyEnvelope,recoverShopKey} from '../../../../packages/shared/src/crypto';
import {Vault,atomicWrite} from '../../../../packages/shared/src/vault';
import {migrate,SCHEMA_VERSION} from './db';
import {bindTenant,assertTenant} from '../../../../packages/shared/src/tenant-db';

interface StoredKeys extends KeyEnvelope {pending_recovery?:string}
export class SecureProfile {
 suppressSave=false;
 readonly vault:Vault;readonly db:Database.Database;private keys:StoredKeys;
 constructor(readonly directory:string,readonly shop:string,migrations:string,recoveryKey?:string){
  if(!safeStorage.isEncryptionAvailable())throw new Error('Windows protected storage is unavailable');
  mkdirSync(directory,{recursive:true});const keyPath=join(directory,'keys.json');
  let dataKey:Buffer;
  if(existsSync(keyPath)){
   this.keys=JSON.parse(readFileSync(keyPath,'utf8')) as StoredKeys;
   if(this.keys.shop_id!==shop)throw new Error('Shop key mismatch');
   dataKey=recoveryKey?recoverShopKey(this.keys,recoveryKey):Buffer.from(safeStorage.decryptString(Buffer.from(this.keys.os_wrapped,'base64')),'base64');
   if(recoveryKey){this.keys.os_wrapped=safeStorage.encryptString(dataKey.toString('base64')).toString('base64');atomicWrite(keyPath,Buffer.from(JSON.stringify(this.keys)));}
  }else{
   const created=createShopKey(shop,{protect:b=>safeStorage.encryptString(b.toString('base64')),unprotect:b=>Buffer.from(safeStorage.decryptString(b),'base64')});
   dataKey=created.dataKey;this.keys={...created.envelope,pending_recovery:safeStorage.encryptString(created.recoveryKey).toString('base64')};atomicWrite(keyPath,Buffer.from(JSON.stringify(this.keys)));
  }
  this.vault=new Vault(join(directory,'vault'),shop,dataKey);
  this.db=this.vault.has('database.enc')?new Database(this.vault.read('database.enc')):new Database(':memory:');
  this.db.pragma('foreign_keys=ON');this.db.pragma('temp_store=MEMORY');
  const table=this.db.prepare("SELECT name FROM sqlite_master WHERE name='schema_migrations'").get();
  const current=table?(this.db.prepare('SELECT MAX(version) version FROM schema_migrations').get() as {version:number}).version:0;
  if(current>SCHEMA_VERSION){this.db.close();throw new Error('Database requires a newer application');}
  if(current>0&&current<SCHEMA_VERSION){mkdirSync(join(directory,'backups'),{recursive:true});this.vault.backup(join(directory,'backups',`pre-migration-${Date.now()}.at2backup`),current);}
  try{
   migrate(this.db,migrations);bindTenant(this.db,shop);assertTenant(this.db,shop);
   if(this.db.pragma('integrity_check',{simple:true})!=='ok')throw new Error('Database health check failed');
   this.save();
  }catch(error){
   // All migrations run in memory. The previous encrypted snapshot stays authoritative
   // until health validation succeeds and atomicWrite promotes the new snapshot.
   this.suppressSave=true;this.db.close();
   throw new Error('Startup migration failed; the previous encrypted records were preserved. Reinstall the previous installer before reopening.',{cause:error});
  }
 }
 recoveryForSetup=()=>{if(!this.keys.pending_recovery)throw new Error('Recovery key was already acknowledged');return safeStorage.decryptString(Buffer.from(this.keys.pending_recovery,'base64'));};
 acknowledgeRecovery(){delete this.keys.pending_recovery;atomicWrite(join(this.directory,'keys.json'),Buffer.from(JSON.stringify(this.keys)));}
 save(){if(!this.suppressSave)this.vault.write('database.enc',this.db.serialize());}
 close(){this.save();this.db.close();}
}
