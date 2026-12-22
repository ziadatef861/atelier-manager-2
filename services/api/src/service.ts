import Database from 'better-sqlite3';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';
import {digest,hashPassword,checkPassword} from '../../../packages/shared/src/crypto';
import {verifyLicense,type Signed,type License} from '../../../packages/shared/src/license';
import {bindTenant} from '../../../packages/shared/src/tenant-db';
import {openDatabase} from '../../../packages/shared/src/legacy/main/db';
import {BusinessService} from '../../../packages/shared/src/legacy/main/services/business';
import {ReportService} from '../../../packages/shared/src/legacy/main/services/reports';
import {SettingsService} from '../../../packages/shared/src/legacy/main/services/settings';
import {type Session,requireAdmin} from '../../../packages/shared/src/legacy/shared/domain';
import {verifyPairingProof,verifyLoginProof} from '../../../packages/shared/src/pairing';

interface Authenticated {shop_id:string;user_id:number;device_id:string;role:'admin'|'worker';name:string}
export class ApiService {
 private registry:Database.Database;private shops=new Map<string,Database.Database>();
 constructor(private directory:string,private issuerPublicKey:string,private migrations:string,private now:()=>number=Date.now){
  mkdirSync(directory,{recursive:true});this.registry=new Database(join(directory,'registry.sqlite'));this.registry.pragma('foreign_keys=ON');
  this.registry.exec(`CREATE TABLE IF NOT EXISTS shops(shop_id TEXT PRIMARY KEY,name TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS login_challenges(shop_id TEXT NOT NULL,device_id TEXT NOT NULL,challenge_hash TEXT PRIMARY KEY,expires_at INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS devices(shop_id TEXT NOT NULL REFERENCES shops(shop_id),device_id TEXT PRIMARY KEY,public_key TEXT NOT NULL,disabled INTEGER NOT NULL DEFAULT 0);
   CREATE TRIGGER IF NOT EXISTS device_limit BEFORE INSERT ON devices WHEN NEW.disabled=0 BEGIN SELECT RAISE(ABORT,'device_limit') WHERE (SELECT COUNT(*) FROM devices WHERE shop_id=NEW.shop_id AND disabled=0)>=2; END;
   CREATE TRIGGER IF NOT EXISTS device_limit_update BEFORE UPDATE OF disabled,shop_id ON devices WHEN NEW.disabled=0 BEGIN SELECT RAISE(ABORT,'device_limit') WHERE (SELECT COUNT(*) FROM devices WHERE shop_id=NEW.shop_id AND disabled=0 AND device_id<>OLD.device_id)>=2; END;
   CREATE TABLE IF NOT EXISTS accounts(shop_id TEXT NOT NULL REFERENCES shops(shop_id),user_id INTEGER NOT NULL,username TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','worker')),disabled INTEGER NOT NULL DEFAULT 0,credential_version INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(shop_id,user_id),UNIQUE(shop_id,username));
   CREATE UNIQUE INDEX IF NOT EXISTS one_admin ON accounts(shop_id) WHERE role='admin';
   CREATE TABLE IF NOT EXISTS sessions(shop_id TEXT NOT NULL,user_id INTEGER NOT NULL,device_id TEXT NOT NULL,token_hash TEXT PRIMARY KEY,credential_version INTEGER NOT NULL,expires_at INTEGER NOT NULL,FOREIGN KEY(shop_id,user_id) REFERENCES accounts(shop_id,user_id));
   CREATE TABLE IF NOT EXISTS invites(shop_id TEXT NOT NULL,code_hash TEXT PRIMARY KEY,expires_at INTEGER NOT NULL,used INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE IF NOT EXISTS audit(shop_id TEXT NOT NULL,id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,action TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS requests(shop_id TEXT NOT NULL,id TEXT NOT NULL,author_user_id INTEGER NOT NULL,device_id TEXT NOT NULL,request TEXT NOT NULL,result TEXT NOT NULL,receipt INTEGER PRIMARY KEY AUTOINCREMENT,UNIQUE(shop_id,id));`);
 }
 private database(shop:string){z.string().uuid().parse(shop);let db=this.shops.get(shop);if(!db){db=openDatabase(join(this.directory,shop+'.sqlite'),this.migrations);db.exec('CREATE TABLE IF NOT EXISTS api_requests(id TEXT PRIMARY KEY,author_user_id INTEGER NOT NULL,device_id TEXT NOT NULL,request TEXT NOT NULL,result TEXT NOT NULL,receipt INTEGER NOT NULL)');bindTenant(db,shop);this.shops.set(shop,db);}return db;}
 private audit(a:Authenticated,action:string,payload:unknown){this.registry.prepare('INSERT INTO audit VALUES(?,?,?,?,?,?)').run(a.shop_id,randomUUID(),a.user_id,action,JSON.stringify(payload),new Date().toISOString());}
 bootstrap(input:unknown){
  const p=z.object({license:z.unknown(),device_id:z.string().uuid(),device_public_key:z.string().min(40),username:z.string().regex(/^[A-Za-z0-9_.-]{3,64}$/).transform(s=>s.toLowerCase()),password:z.string().min(10).max(128)}).strict().parse(input);
  const license=verifyLicense(p.license as Signed<License>,this.issuerPublicKey);
  if(this.registry.prepare('SELECT 1 FROM shops WHERE shop_id=?').get(license.shop_id))throw new Error('Shop already initialized; use an invite');
  this.registry.transaction(()=>{this.registry.prepare('INSERT INTO shops VALUES(?,?)').run(license.shop_id,license.shop_name);this.registry.prepare('INSERT INTO devices(shop_id,device_id,public_key) VALUES(?,?,?)').run(license.shop_id,p.device_id,p.device_public_key);this.registry.prepare("INSERT INTO accounts(shop_id,user_id,username,password_hash,role) VALUES(?,1,?,?,'admin')").run(license.shop_id,p.username,hashPassword(p.password));}).immediate();
  const db=this.database(license.shop_id);db.prepare("INSERT INTO users(id,role,name,password_hash) VALUES(1,'admin',?,'')").run(p.username);
  return this.passwordLogin({device_id:p.device_id,username:p.username,password:p.password});
 }
 challenge(input:unknown){
  const p=z.object({device_id:z.string().uuid()}).strict().parse(input);
  const device=this.registry.prepare('SELECT shop_id FROM devices WHERE device_id=? AND disabled=0').get(p.device_id) as {shop_id:string}|undefined;if(!device)throw new Error('Device denied');
  const challenge=randomBytes(32).toString('base64url'),expires_at=this.now()+120000;
  this.registry.transaction(()=>{this.registry.prepare('DELETE FROM login_challenges WHERE expires_at<=? OR device_id=?').run(this.now(),p.device_id);this.registry.prepare('INSERT INTO login_challenges VALUES(?,?,?,?)').run(device.shop_id,p.device_id,digest(challenge),expires_at);}).immediate();return {challenge,expires_at};
 }
 login(input:unknown){
  const p=z.object({device_id:z.string().uuid(),username:z.string().min(1).max(100),password:z.string().max(128),challenge:z.string().max(100),proof:z.string().max(200)}).strict().parse(input);
  this.registry.transaction(()=>{
   const device=this.registry.prepare('SELECT d.public_key FROM devices d JOIN login_challenges c ON c.shop_id=d.shop_id AND c.device_id=d.device_id WHERE d.device_id=? AND d.disabled=0 AND c.challenge_hash=? AND c.expires_at>?').get(p.device_id,digest(p.challenge),this.now()) as {public_key:string}|undefined;
   if(!device)throw new Error('Login challenge expired or already used');
   verifyLoginProof(device.public_key,p.proof,p.challenge,p.device_id,p.username);
   this.registry.prepare('DELETE FROM login_challenges WHERE challenge_hash=?').run(digest(p.challenge));
  }).immediate();
  return this.passwordLogin({device_id:p.device_id,username:p.username,password:p.password});
 }
 private passwordLogin(input:unknown){
  const p=z.object({device_id:z.string().uuid(),username:z.string().min(1).max(100),password:z.string().max(128)}).strict().parse(input);
  const account=this.registry.prepare('SELECT a.*,d.device_id FROM devices d JOIN accounts a ON a.shop_id=d.shop_id WHERE d.device_id=? AND d.disabled=0 AND a.username=? COLLATE NOCASE AND a.disabled=0').get(p.device_id,p.username) as (Authenticated&{username:string;password_hash:string;credential_version:number})|undefined;
  if(!account||!checkPassword(p.password,account.password_hash))throw new Error('Invalid credentials');
  const token=randomBytes(32).toString('base64url');this.registry.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?)').run(account.shop_id,account.user_id,p.device_id,digest(token),account.credential_version,this.now()+12*3600000);
  return {token,shop_id:account.shop_id,user_id:account.user_id,role:account.role,expires_at:this.now()+12*3600000};
 }
 authenticate(token:string):Authenticated {
  const a=this.registry.prepare('SELECT s.shop_id,s.user_id,s.device_id,a.role,a.username name FROM sessions s JOIN accounts a ON a.shop_id=s.shop_id AND a.user_id=s.user_id JOIN devices d ON d.device_id=s.device_id AND d.shop_id=s.shop_id WHERE token_hash=? AND s.expires_at>? AND a.disabled=0 AND d.disabled=0 AND s.credential_version=a.credential_version').get(digest(token),this.now()) as Authenticated|undefined;
  if(!a)throw new Error('Unauthorized');return a;
 }
 command(token:string,input:unknown){
  const a=this.authenticate(token),p=z.object({id:z.string().uuid(),action:z.string().max(80),payload:z.record(z.string(),z.unknown()).default({})}).strict().parse(input);
  if('shop_id' in p.payload)throw new Error('Shop cannot be chosen by request');
  const db=this.database(a.shop_id);return db.transaction(()=>{
  db.prepare('INSERT INTO users(id,role,name) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name').run(a.user_id,a.role,a.name);
  const previous=db.prepare('SELECT request,result,author_user_id FROM api_requests WHERE shop_id=? AND id=?').get(a.shop_id,p.id) as {request:string;result:string;author_user_id:number}|undefined;
  const request=JSON.stringify(p);if(previous){if(previous.request!==request||previous.author_user_id!==a.user_id)throw new Error('Idempotency mismatch');return JSON.parse(previous.result);}
  const session:Session={userId:a.user_id,role:a.role,name:a.name},getSession=()=>session;
  let result:unknown;
  if(p.action==='report.query')result=new ReportService(db,getSession).query(p.payload);
  else if(p.action==='settings.get')result=new SettingsService(db,getSession).get();
  else if(p.action==='settings.save')result=new SettingsService(db,getSession).save(p.payload);
  else result=new BusinessService(db,getSession).execute(p.action,p.payload);
  db.prepare('INSERT INTO api_requests(shop_id,id,author_user_id,device_id,request,result,receipt) VALUES(?,?,?,?,?,?,?)').run(a.shop_id,p.id,a.user_id,a.device_id,request,JSON.stringify(result),Number((db.prepare('SELECT COUNT(*) n FROM api_requests').get() as {n:number}).n)+1);return result;
  }).immediate();
 }
 join(input:unknown){
  const p=z.object({code:z.string().min(20).max(100),device_id:z.string().uuid(),device_public_key:z.string().min(40).max(500),proof:z.string().max(200),username:z.string().regex(/^[A-Za-z0-9_.-]{3,64}$/).transform(s=>s.toLowerCase()),password:z.string().min(10).max(128)}).strict().parse(input);
  verifyPairingProof(p.device_public_key,p.proof,p.code,p.device_id,p.username);
  this.registry.transaction(()=>{
   const invite=this.registry.prepare('SELECT shop_id FROM invites WHERE code_hash=? AND used=0 AND expires_at>?').get(digest(p.code),this.now()) as {shop_id:string}|undefined;
   if(!invite)throw new Error('Invite expired or already used');
   const device=this.registry.prepare('SELECT shop_id,public_key,disabled FROM devices WHERE device_id=?').get(p.device_id) as {shop_id:string;public_key:string;disabled:number}|undefined;
   if(device&&(device.shop_id!==invite.shop_id||device.public_key!==p.device_public_key||device.disabled))throw new Error('Device denied');
   if(!device)this.registry.prepare('INSERT INTO devices(shop_id,device_id,public_key) VALUES(?,?,?)').run(invite.shop_id,p.device_id,p.device_public_key);
   const id=(this.registry.prepare('SELECT COALESCE(MAX(user_id),0)+1 id FROM accounts WHERE shop_id=?').get(invite.shop_id) as {id:number}).id;
   this.registry.prepare("INSERT INTO accounts(shop_id,user_id,username,password_hash,role) VALUES(?,?,?,?,'worker')").run(invite.shop_id,id,p.username,hashPassword(p.password));
   this.registry.prepare('UPDATE invites SET used=1 WHERE code_hash=?').run(digest(p.code));
   this.audit({shop_id:invite.shop_id,user_id:id,device_id:p.device_id,role:'worker',name:p.username},'worker.join',{device_id:p.device_id});
  }).immediate();
  return this.passwordLogin({device_id:p.device_id,username:p.username,password:p.password});
 }
 invite(token:string){const a=this.authenticate(token);requireAdmin({userId:a.user_id,role:a.role,name:a.name});const code=randomBytes(24).toString('base64url'),expires_at=this.now()+86400000;this.registry.prepare('INSERT INTO invites(shop_id,code_hash,expires_at) VALUES(?,?,?)').run(a.shop_id,digest(code),expires_at);this.audit(a,'worker.invite', {expires_at});return {code,expires_at};}
 setWorkerState(token:string,input:unknown){
  const a=this.authenticate(token);requireAdmin({userId:a.user_id,role:a.role,name:a.name});const p=z.object({user_id:z.number().int().positive(),disabled:z.boolean().optional(),password:z.string().min(10).max(128).optional()}).strict().parse(input);
  const user=this.registry.prepare("SELECT * FROM accounts WHERE shop_id=? AND user_id=? AND role='worker'").get(a.shop_id,p.user_id);if(!user)throw new Error('Worker not found');
  this.registry.transaction(()=>{if(p.disabled!==undefined)this.registry.prepare('UPDATE accounts SET disabled=?,credential_version=credential_version+1 WHERE shop_id=? AND user_id=?').run(Number(p.disabled),a.shop_id,p.user_id);if(p.password)this.registry.prepare('UPDATE accounts SET password_hash=?,credential_version=credential_version+1 WHERE shop_id=? AND user_id=?').run(hashPassword(p.password),a.shop_id,p.user_id);this.audit(a,'worker.state',{user_id:p.user_id,disabled:p.disabled,password_reset:!!p.password,pending_until_sync:true});}).immediate();return {pending_until_sync:true};
 }
 close(){for(const db of this.shops.values())db.close();this.registry.close();}
}
