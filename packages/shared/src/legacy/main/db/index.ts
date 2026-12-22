import { todayCairo } from '../../shared/dates';
import Database from 'better-sqlite3';
import { existsSync, readdirSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
export const SCHEMA_VERSION=6;
export function migrate(db:Database.Database,migrationsDir=resolve(process.cwd(),'src/main/db/migrations')):void {
 db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY, version INTEGER NOT NULL UNIQUE, name TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')))");
 const current=(db.prepare('SELECT COALESCE(MAX(version),0) AS version FROM schema_migrations').get() as {version:number}).version;
 if(current>SCHEMA_VERSION)throw new Error('Database schema is newer than this application');
 const files=readdirSync(migrationsDir).filter(x=>/^\d+_.*\.sql$/.test(x)).sort();
 if(files.some(f=>Number(f.split('_')[0])>current)&&current>0&&db.name!==':memory:') {
   // VACUUM INTO makes a consistent pre-migration snapshot before the DDL transaction.
   const snapshot=`${db.name}.pre-migration-${Date.now()}.sqlite`;
   db.exec(`VACUUM INTO '${snapshot.replace(/'/g,"''")}'`);
 }
 const foreignKeys=Number(db.pragma('foreign_keys',{simple:true}));
 if(db.inTransaction)throw new Error('Migrations require an independent transaction');
 // SQLite's documented table-rebuild procedure disables FK enforcement outside the
 // transaction, then checks every reference before committing the replacement table.
 db.pragma('foreign_keys=OFF');
 try{db.transaction(()=>{for(const file of files){const version=Number(file.split('_')[0]);if(version<=current)continue;db.exec(readFileSync(join(migrationsDir,file),'utf8'));db.prepare('INSERT INTO schema_migrations(version,name) VALUES (?,?)').run(version,file);}if((db.pragma('foreign_key_check') as unknown[]).length)throw new Error('Migration foreign-key check failed');}).immediate();}
 finally{db.pragma(`foreign_keys=${foreignKeys}`);}
}
export function openDatabase(path:string,migrationsDir?:string):Database.Database {
 if(path!==':memory:'&&!existsSync(dirname(path)))mkdirSync(dirname(path),{recursive:true});
 const db=new Database(path);db.function('cairo_today',()=>todayCairo());db.pragma('journal_mode = WAL');db.pragma('foreign_keys = ON');db.pragma('busy_timeout = 5000');
 try {migrate(db,migrationsDir);return db;}catch(error){db.close();throw error;}
}
