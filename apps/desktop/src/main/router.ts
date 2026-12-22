import type Database from 'better-sqlite3';
import { ZodError } from 'zod';
import { allSchemas, requestSchema, type IPCResponse } from '../shared/desktop-contracts';
import { DomainError, requireAdmin, requireSession } from '../shared/domain';
import { AuthService } from './services/auth';
import { SettingsService } from './services/settings';
import { BusinessService } from './services/business';
import { ReportService } from './services/reports';
import { BackupService } from './services/backups';
export type PlatformHandler=(action:string,payload:any)=>Promise<unknown>;
export class CommandRouter {
 private maintenance=false;
 private activePlatform=0;
 get restoring(){return this.maintenance;}
 constructor(private db:Database.Database,readonly auth:AuthService,readonly settings:SettingsService,readonly business:BusinessService,readonly reports:ReportService,readonly backups:Pick<BackupService,'isBusy'|'status'>,private platform:PlatformHandler,private log:(event:string,code?:string)=>void=()=>{}){}
 async invoke(request:unknown):Promise<IPCResponse>{
  let action='unknown';
  try{
   const envelope=requestSchema.parse(request);action=envelope.action;if(this.maintenance&&action!=='auth.status')throw new DomainError('errors.maintenance');const schema=allSchemas[action];if(!schema)throw new DomainError('errors.unknownAction');const p:any=schema.parse(envelope.payload??{});
   let data:unknown;
   switch(action){
    case 'system.resetAllData':{
     requireAdmin(this.auth.getSession());
     if(this.activePlatform>0||this.backups.isBusy)throw new DomainError('errors.resetBusy');
     this.auth.verifyAdminPassword(p.password);
     this.maintenance=true;
     try{data=await this.platform(action,{});}catch(error){this.maintenance=false;throw error;}
     break;
    }
    case 'system.info':data=await this.platform(action,p);break;
    case 'auth.status':data={...this.auth.status(),maintenance:this.maintenance};break;
    case 'auth.setup':data=this.auth.setup(p);break;
    case 'auth.login':data=this.auth.login(p);break;
    case 'auth.recover':data=this.auth.recover(p);break;
    case 'auth.lock':data=this.auth.lock();break;
    case 'auth.activity':data=this.auth.activity();break;
    case 'auth.logout':data=this.auth.logout();break;
    case 'auth.worker':data=this.auth.worker(p);break;
    case 'auth.users':data=this.auth.users();break;
    case 'auth.workerState':data=this.auth.workerState(p);break;
    case 'settings.get':data=this.settings.get();break;
    case 'settings.save':data=this.settings.save(p);break;
    case 'audit.list':requireAdmin(this.auth.getSession());data=this.db.prepare('SELECT a.*,u.name AS user_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id WHERE (? IS NULL OR substr(a.created_at,1,10)>=?) AND (? IS NULL OR substr(a.created_at,1,10)<=?) ORDER BY a.id DESC LIMIT ?').all(p.from??null,p.from??null,p.to??null,p.to??null,p.limit);break;
    case 'report.query':data=this.reports.query(p);break;
    case 'backup.status':requireSession(this.auth.getSession());data=this.backups.status();break;
    case 'reminder.read':requireSession(this.auth.getSession());this.db.prepare('UPDATE reminder_log SET read_at=?,updated_at=? WHERE id=?').run(new Date().toISOString(),new Date().toISOString(),p.id);data={success:true};break;
    default:
     if(['report.export','backup.create','backup.inspect','backup.restore','item.photosImport','system.logoImport','system.printRecovery'].includes(action)){if(['item.photosImport','system.logoImport','system.printRecovery','backup.inspect','backup.restore'].includes(action)||(action==='report.export'&&p.report==='staff'))requireAdmin(this.auth.getSession());else requireSession(this.auth.getSession());if(action==='backup.create'&&p.password)requireAdmin(this.auth.getSession());if(action==='backup.restore'){if(this.activePlatform>0)throw new DomainError('errors.backupBusy');this.maintenance=true;}this.activePlatform++;try{data=await this.platform(action,p);}catch(error){if(action==='backup.restore')this.maintenance=false;throw error;}finally{this.activePlatform--;}}
     else if(action.startsWith('system.')){requireSession(this.auth.getSession());this.activePlatform++;try{data=await this.platform(action,p);}finally{this.activePlatform--;}}
     else data=this.business.execute(action,p);
   }
   return {ok:true,data};
  }catch(error){
   if(error instanceof ZodError)return {ok:false,error:{key:'errors.validation',details:{fields:error.issues.map(x=>x.path.join('.'))}}};
   if(error instanceof DomainError)return {ok:false,error:{key:error.key,details:error.details}};
   this.log('request.failed',action);return {ok:false,error:{key:'errors.internal',details:{}}};
  }
 }
}
