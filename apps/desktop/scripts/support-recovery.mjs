import Database from 'better-sqlite3';
import {randomBytes,scryptSync} from 'node:crypto';
import {statSync} from 'node:fs';
import path from 'node:path';

const hash=secret=>{const salt=randomBytes(16).toString('hex');return `scrypt$${salt}$${scryptSync(secret,salt,64).toString('hex')}`;};

/** Support-only local operation. Call only on a closed shop profile or an offline copy. */
export function recoverAdmin(databasePath,password){
 if(typeof password!=='string'||password.length<8||password.length>128)throw new Error('Use a password between 8 and 128 characters.');
 const file=path.resolve(databasePath);
 if(!statSync(file).isFile())throw new Error('Select an existing atelier.sqlite file.');
 const db=new Database(file,{fileMustExist:true});
 try{
  db.pragma('busy_timeout = 5000');db.pragma('foreign_keys = ON');
  const version=db.prepare('SELECT MAX(version) version FROM schema_migrations').get()?.version;
  if(!Number.isInteger(version)||version<1||version>6)throw new Error('Unsupported database version; use a matching support tool.');
  const admin=db.prepare("SELECT id,password_hash,recovery_hash FROM users WHERE role='admin'").get();
  if(!admin)throw new Error('No administrator exists. Open the app and use first-time setup.');
  const stamp=new Date().toISOString();
  const backup=`${file}.before-support-reset-${stamp.replaceAll(':','-')}-${randomBytes(4).toString('hex')}.sqlite`;
  // A complete consistent snapshot is mandatory; failure aborts the reset.
  db.exec(`VACUUM INTO '${backup.replaceAll("'","''")}'`);
  const recoveryKey=randomBytes(24).toString('hex').toUpperCase().match(/.{1,6}/g).join('-');
  const passwordHash=hash(password),recoveryHash=hash(recoveryKey);
  db.transaction(()=>{
   const current=db.prepare("SELECT password_hash,recovery_hash FROM users WHERE id=?").get(admin.id);
   if(current.password_hash!==admin.password_hash||current.recovery_hash!==admin.recovery_hash)throw new Error('Credentials changed while taking the snapshot. Close the app and retry.');
   db.prepare('UPDATE users SET password_hash=?,recovery_hash=?,failed_attempts=0,locked_until=NULL,updated_at=? WHERE id=?').run(passwordHash,recoveryHash,stamp,admin.id);
   db.prepare('INSERT INTO audit_log(user_id,action,entity,entity_id,reason,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run(admin.id,'auth.recover','users',admin.id,'Offline support reset: password and recovery key lost',stamp,stamp);
  }).immediate();
  return {database:file,backup,recoveryKey};
 }finally{db.close();}
}
