import type Database from 'better-sqlite3';
import {z} from 'zod';

/** Each database holds one tenant. CHECK constraints enforce that tenant independently of services. */
export function bindTenant(db:Database.Database,shop:string){
 z.string().uuid().parse(shop);
 const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as {name:string}[];
 db.transaction(()=>{
  for(const {name} of tables){
   const table='"'+name.replaceAll('"','""')+'"';
   const columns=db.prepare(`PRAGMA table_info(${table})`).all() as {name:string}[];
   if(!columns.some(c=>c.name==='shop_id'))db.exec(`ALTER TABLE ${table} ADD COLUMN shop_id TEXT NOT NULL DEFAULT '${shop}' CHECK(shop_id='${shop}')`);
   if(db.prepare(`SELECT 1 FROM ${table} WHERE shop_id<>? LIMIT 1`).get(shop))throw new Error('Tenant database mismatch');
  }
 }).immediate();
}
export function assertTenant(db:Database.Database,shop:string){
 const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as {name:string}[];
 for(const {name} of tables){const table='"'+name.replaceAll('"','""')+'"';if(db.prepare(`SELECT 1 FROM ${table} WHERE shop_id<>? LIMIT 1`).get(shop))throw new Error('Tenant mismatch');}
}
