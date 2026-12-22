import Database from 'better-sqlite3';
import {existsSync,mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {SecureProfile} from './secure-profile';
import {type BackupSummary} from './services/backups';
import {type Session,requireAdmin,requireSession} from '../shared/domain';
import {todayCairo} from '../shared/dates';
import {retainDailyBackups} from '../../../../packages/shared/src/vault';
import {SCHEMA_VERSION} from './db';
import {assertTenant} from '../../../../packages/shared/src/tenant-db';

export class SecureBackups {
 private active=false;get isBusy(){return this.active;}
 constructor(private profile:SecureProfile,private session:()=>Session|null,private version:string){}
 private summary(file:string):BackupSummary{
  const m=this.profile.vault.inspectBackup(file,SCHEMA_VERSION);
  return {encrypted:true,photo_count:Object.keys(m.files).filter(n=>n.startsWith('photos/')&&!n.includes('-thumb')).length,bytes:statSync(file).size,manifest:{format:'atelier-manager-backup',format_version:1,app_version:this.version,schema_version:m.schema,created_at:new Date(statSync(file).mtimeMs).toISOString(),files:Object.fromEntries(Object.entries(m.files).map(([n,f])=>[n,{sha256:f.sha256,bytes:Buffer.from(f.data,'base64').length}]))}};
 }
 private createInternal(file:string){this.profile.save();this.profile.vault.backup(file,SCHEMA_VERSION);return this.summary(file);}
 async create(file:string,_options:{password?:string}={}):Promise<BackupSummary>{requireSession(this.session());return this.createInternal(file);}
 async inspect(file:string,_password?:string){requireAdmin(this.session());return this.summary(file);}
 async restore(file:string,_password?:string):Promise<{snapshot:string;restartRequired:true}>{
  requireAdmin(this.session());if(this.active)throw new Error('Backup busy');this.active=true;
  try{
   this.summary(file);const snapshot=join(this.profile.directory,'backups',`before-restore-${Date.now()}.at2backup`);this.createInternal(snapshot);
   const m=this.profile.vault.inspectBackup(file,SCHEMA_VERSION);const database=m.files['database.enc'];if(!database)throw new Error('Backup database missing');
   // Validation uses a memory database; the encrypted stage never exposes plaintext on disk.
   this.profile.vault.restore(file,SCHEMA_VERSION,stage=>{
    const db=new Database(this.profile.vault.atDirectory(stage).read('database.enc'));
    try{if(db.pragma('integrity_check',{simple:true})!=='ok')throw new Error('Invalid database');assertTenant(db,this.profile.shop);}finally{db.close();}
   });
   // Restore is applied on restart. Prevent the current memory database overwriting it on quit.
   this.profile.suppressSave=true;return {snapshot,restartRequired:true};
  }finally{this.active=false;}
 }
 status(){const row=this.profile.db.prepare("SELECT MAX(created_at) last_success FROM backup_log WHERE status='success'").get() as {last_success:string|null};return {...row,stale:!row.last_success||Date.now()-Date.parse(row.last_success)>2*86400000,stale_days:2};}
 async runDaily(){
  const directory=join(this.profile.directory,'backups');mkdirSync(directory,{recursive:true});const file=join(directory,`daily-${todayCairo()}.at2backup`);if(existsSync(file)||this.active)return null;
  this.active=true;try{const summary=this.createInternal(file);this.profile.db.prepare("INSERT INTO backup_log(path,kind,status) VALUES (?,'automatic','success')").run(file);this.profile.save();retainDailyBackups(directory);return summary;}finally{this.active=false;}
 }
}
