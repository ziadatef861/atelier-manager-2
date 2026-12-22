import type Database from 'better-sqlite3';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DomainError, requireAdmin, type Session, type Role } from '../../shared/domain';
import { desktopSchemas } from '../../shared/desktop-contracts';
interface User {username:string|null;disabled:number;credential_version:number;id:number;role:Role;name:string;password_hash:string;recovery_hash:string|null;failed_attempts:number;locked_until:string|null}
export function hashSecret(secret:string):string {const salt=randomBytes(16).toString('hex');return `scrypt$${salt}$${scryptSync(secret,salt,64).toString('hex')}`;}
export function verifySecret(secret:string,hash:string|null):boolean {if(!hash)return false;const [kind,salt,digest]=hash.split('$');if(kind!=='scrypt'||!salt||!digest)return false;const expected=Buffer.from(digest,'hex');const got=scryptSync(secret,salt,64);return expected.length===got.length&&timingSafeEqual(expected,got);}
export class AuthService {
 private session:Session|null=null;
 private locked=false;
 private lastActivity=0;
 private sessionVersion=0;
 constructor(private db:Database.Database,private now:()=>Date=()=>new Date(),private shopRecoveryKey?:()=>string){}
 private audit(action:string,id:number,target=id){const now=this.now().toISOString();this.db.prepare('INSERT INTO audit_log(user_id,action,entity,entity_id,created_at,updated_at) VALUES (?,?,?,?,?,?)').run(id,action,'users',target,now,now);}
 private idleMs(){const row=this.db.prepare("SELECT value FROM settings WHERE key='idle_minutes'").get() as {value:string}|undefined;return Math.max(1,Number(row?JSON.parse(row.value):5))*60000;}
 getSession=():Session|null=>{
  if(this.session){const user=this.db.prepare('SELECT disabled,credential_version FROM users WHERE id=?').get(this.session.userId) as User|undefined;if(!user||user.disabled||user.credential_version!==this.sessionVersion){this.session=null;this.locked=false;return null;}if(this.now().getTime()-this.lastActivity>=this.idleMs())this.locked=true;}
  return this.locked?null:this.session;
 };
 private pendingImportedAdmin(){
  if(!this.shopRecoveryKey||!this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='migration_runs'").get())return undefined;
  return this.db.prepare("SELECT * FROM users WHERE role='admin' AND password_hash='' AND recovery_hash IS NULL").get() as User|undefined;
 }
 status(){this.getSession();return {initialized:!!this.db.prepare("SELECT id FROM users WHERE role='admin'").get()&&!this.pendingImportedAdmin(),session:this.session,locked:this.locked};}
 private establish(user:User){this.sessionVersion=user.credential_version;this.session={userId:user.id,role:user.role,name:user.name};this.locked=false;this.lastActivity=this.now().getTime();return this.session;}
 private key(){if(this.shopRecoveryKey)return this.shopRecoveryKey();return randomBytes(24).toString('hex').toUpperCase().match(/.{1,6}/g)!.join('-');}
 private checkBackoff(user:User){if(user.locked_until&&Date.parse(user.locked_until)>this.now().getTime())throw new DomainError('errors.loginBackoff',{until:user.locked_until});}
 verifyAdminPassword(password:string):void {
  const session=requireAdmin(this.getSession());
  const user=this.db.prepare("SELECT * FROM users WHERE id=? AND role='admin'").get(session.userId) as User|undefined;
  if(!user)throw new DomainError('errors.forbidden');
  this.checkBackoff(user);
  if(!verifySecret(password,user.password_hash))this.failed(user);
  this.db.prepare('UPDATE users SET failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(this.now().toISOString(),user.id);
 }
 private failed(user:User):never {const attempts=user.failed_attempts+1;const delay=attempts>=5?Math.min(900000,30000*2**Math.min(attempts-5,5)):0;this.db.prepare('UPDATE users SET failed_attempts=?,locked_until=?,updated_at=? WHERE id=?').run(attempts,delay?new Date(this.now().getTime()+delay).toISOString():null,this.now().toISOString(),user.id);throw new DomainError('errors.invalidCredentials');}
 setup(input:unknown){const p=desktopSchemas['auth.setup'].parse(input);if(this.status().initialized)throw new DomainError('errors.alreadyInitialized');const recoveryKey=this.key();const now=this.now().toISOString();const user=this.db.transaction(()=>{const imported=this.pendingImportedAdmin();if(imported){this.db.prepare('UPDATE users SET username=?,name=?,password_hash=?,recovery_hash=?,failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(p.username??'admin',p.name,hashSecret(p.password),hashSecret(recoveryKey),now,imported.id);this.audit('auth.importSetup',imported.id);return this.db.prepare('SELECT * FROM users WHERE id=?').get(imported.id) as User;}if(this.db.prepare("SELECT id FROM users WHERE role='admin'").get())throw new DomainError('errors.alreadyInitialized');const result=this.db.prepare('INSERT INTO users(role,username,name,password_hash,recovery_hash,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run('admin',p.username??'admin',p.name,hashSecret(p.password),hashSecret(recoveryKey),now,now);this.db.prepare('INSERT INTO users(role,username,name,password_hash,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('worker','worker','Worker','',now,now);this.audit('auth.setup',Number(result.lastInsertRowid));return this.db.prepare('SELECT * FROM users WHERE id=?').get(result.lastInsertRowid) as User;}).immediate();return {session:this.establish(user),recoveryKey};}
 login(input:unknown){const p=desktopSchemas['auth.login'].parse(input);const user=(p.username?this.db.prepare('SELECT * FROM users WHERE username=? COLLATE NOCASE').get(p.username):this.db.prepare('SELECT * FROM users WHERE role=? AND (username=? OR username IS NULL)').get(p.role,p.role)) as User|undefined;if(!user||user.disabled)throw new DomainError('errors.invalidCredentials');this.checkBackoff(user);if(!verifySecret(p.password,user.password_hash))return this.failed(user);this.db.prepare('UPDATE users SET failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(this.now().toISOString(),user.id);this.audit('auth.login',user.id);return {session:this.establish(user)};}
 recover(input:unknown){const p=desktopSchemas['auth.recover'].parse(input);const user=this.db.prepare("SELECT * FROM users WHERE role='admin'").get() as User|undefined;if(!user)throw new DomainError('errors.invalidCredentials');this.checkBackoff(user);if(!verifySecret(p.recoveryKey.trim().toUpperCase(),user.recovery_hash))return this.failed(user);const recoveryKey=this.shopRecoveryKey?p.recoveryKey.trim().toUpperCase():this.key();this.db.transaction(()=>{this.db.prepare('UPDATE users SET password_hash=?,recovery_hash=?,failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(hashSecret(p.password),hashSecret(recoveryKey),this.now().toISOString(),user.id);this.audit('auth.recover',user.id);}).immediate();return {session:this.establish(user),recoveryKey};}
 users(){requireAdmin(this.getSession());return this.db.prepare('SELECT id,username,name,role,disabled,credential_version FROM users ORDER BY role,id').all();}
 worker(input:unknown){const admin=requireAdmin(this.getSession());const p=desktopSchemas['auth.worker'].parse(input),username=p.username??'worker';
  return this.db.transaction(()=>{const existing=this.db.prepare('SELECT * FROM users WHERE username=? COLLATE NOCASE').get(username) as User|undefined;if(existing&&existing.role!=='worker')throw new DomainError('errors.forbidden');
   let id=existing?.id;
   if(id)this.db.prepare('UPDATE users SET name=?,password_hash=?,credential_version=credential_version+1,failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(p.name,hashSecret(p.password),this.now().toISOString(),id);
   else id=Number(this.db.prepare("INSERT INTO users(role,username,name,password_hash) VALUES('worker',?,?,?)").run(username,p.name,hashSecret(p.password)).lastInsertRowid);
   this.audit('auth.workerReset',admin.userId,id);return {success:true,id,username};
  }).immediate();
 }
 workerState(input:unknown){const admin=requireAdmin(this.getSession()),p=desktopSchemas['auth.workerState'].parse(input);return this.db.transaction(()=>{const changed=this.db.prepare("UPDATE users SET disabled=?,credential_version=credential_version+1,updated_at=? WHERE id=? AND role='worker'").run(Number(p.disabled),this.now().toISOString(),p.id);if(!changed.changes)throw new DomainError('errors.notFound');this.audit(p.disabled?'auth.workerDisabled':'auth.workerEnabled',admin.userId,p.id);return {success:true,id:p.id,disabled:p.disabled};}).immediate();}
 lock(){if(this.session)this.locked=true;return this.status();}
 activity(){if(this.getSession())this.lastActivity=this.now().getTime();return this.status();}
 logout(){this.session=null;this.locked=false;return this.status();}
}
