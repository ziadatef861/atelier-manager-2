import {expect,it} from 'vitest';
import Database from 'better-sqlite3';
import {mkdtempSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDatabase} from '../src/main/db';
import {AuthService,verifySecret} from '../src/main/services/auth';
import {recoverAdmin} from '../scripts/support-recovery.mjs';

it('resets lost admin credentials with a safety snapshot, preserves shop tables and worker, clears lockout',()=>{
 const file=join(mkdtempSync(join(tmpdir(),'atelier-support-')),'atelier.sqlite');
 const db=openDatabase(file);const auth=new AuthService(db);
 const initial=auth.setup({name:'Owner',password:'old-password'});
 auth.worker({name:'Worker',password:'worker-password'});
 const stamp=new Date().toISOString();
 db.prepare('INSERT INTO customers(name,phone,created_at,updated_at) VALUES(?,?,?,?)').run('Existing customer','01012345678',stamp,stamp);
 db.prepare('INSERT INTO orders(customer_id,created_by,total,created_at,updated_at) VALUES(1,1,150000,?,?)').run(stamp,stamp);
 db.prepare("INSERT INTO ledger_entries(occurred_at,direction,class,method,amount,order_id,created_at,updated_at) VALUES(?,'in','payment_in','cash',20000,1,?,?)").run(stamp,stamp,stamp);
 db.prepare("UPDATE users SET failed_attempts=9,locked_until='2099-01-01T00:00:00Z' WHERE role='admin'").run();
 const worker=db.prepare("SELECT * FROM users WHERE role='worker'").get();
 const tables=(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('users','audit_log')").all() as {name:string}[]).map(({name})=>({name,rows:db.prepare(`SELECT * FROM "${name}"`).all()}));
 db.close();
 const result=recoverAdmin(file,'new-password');expect(existsSync(result.backup)).toBe(true);
 const restored=new Database(file);
 try{
  expect(restored.prepare("SELECT * FROM users WHERE role='worker'").get()).toEqual(worker);
  for(const {name,rows} of tables)expect(restored.prepare(`SELECT * FROM "${name}"`).all()).toEqual(rows);
  expect(restored.prepare("SELECT failed_attempts,locked_until FROM users WHERE role='admin'").get()).toEqual({failed_attempts:0,locked_until:null});
  const next=new AuthService(restored);
  expect(()=>next.login({role:'admin',password:'old-password'})).toThrow();
  expect(next.login({role:'admin',password:'new-password'}).session.role).toBe('admin');
  expect(()=>next.recover({recoveryKey:initial.recoveryKey,password:'third-password'})).toThrow();
  const audit=JSON.stringify(restored.prepare("SELECT * FROM audit_log WHERE reason LIKE 'Offline support%'").all());
  expect(audit).toContain('auth.recover');expect(audit).not.toContain('new-password');expect(audit).not.toContain(result.recoveryKey);
  expect(next.recover({recoveryKey:result.recoveryKey,password:'third-password'}).session.role).toBe('admin');
 }finally{restored.close();}
 const snapshot=new Database(result.backup);
 try{const old=snapshot.prepare("SELECT password_hash,recovery_hash FROM users WHERE role='admin'").get() as {password_hash:string;recovery_hash:string};expect(verifySecret('old-password',old.password_hash)).toBe(true);expect(verifySecret(initial.recoveryKey,old.recovery_hash)).toBe(true);}finally{snapshot.close();}
});

it('refuses weak passwords, missing databases, uninitialized shops and newer schemas',()=>{
 const file=join(mkdtempSync(join(tmpdir(),'atelier-support-')),'atelier.sqlite');
 expect(()=>recoverAdmin(file,'short')).toThrow();expect(()=>recoverAdmin(file,'valid-password')).toThrow();expect(existsSync(file)).toBe(false);
 const db=openDatabase(file);db.close();expect(()=>recoverAdmin(file,'valid-password')).toThrow('No administrator');
 const newer=new Database(file);newer.prepare("INSERT INTO schema_migrations(version,name) VALUES(999,'future')").run();newer.close();
 expect(()=>recoverAdmin(file,'valid-password')).toThrow('Unsupported database');
});

