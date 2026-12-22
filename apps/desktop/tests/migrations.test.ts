import { it,expect } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync,readFileSync,readdirSync,copyFileSync,mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { openDatabase,SCHEMA_VERSION } from '../src/main/db';
import { BusinessService } from '../src/main/services/business';
it('upgrades an existing v1 fixture transactionally and preserves a pre-migration snapshot',()=>{const dir=mkdtempSync(join(tmpdir(),'atelier-upgrade-'));const file=join(dir,'old.sqlite');const old=new Database(file);old.exec("CREATE TABLE schema_migrations(id INTEGER PRIMARY KEY,version INTEGER UNIQUE,name TEXT,created_at TEXT,updated_at TEXT); INSERT INTO schema_migrations VALUES(1,1,'001_initial.sql','now','now');");old.exec(readFileSync(resolve('src/main/db/migrations/001_initial.sql'),'utf8'));old.close();const upgraded=openDatabase(file);try{expect(upgraded.prepare('SELECT MAX(version) AS version FROM schema_migrations').get()).toEqual({version:SCHEMA_VERSION});expect(readdirSync(dir).some(name=>name.includes('pre-migration'))).toBe(true);}finally{upgraded.close();}});

it('upgrades v4 nightly stock to flat pricing while preserving all saved orders and money',()=>{
 const dir=mkdtempSync(join(tmpdir(),'atelier-flat-upgrade-')), legacy=join(dir,'migrations'), file=join(dir,'old.sqlite');mkdirSync(legacy);
 for(const name of readdirSync(resolve('src/main/db/migrations')).filter(name=>Number(name.slice(0,3))<=4)) copyFileSync(resolve('src/main/db/migrations',name),join(legacy,name));
 const old=openDatabase(file,legacy);
 old.prepare("INSERT INTO users(id,role,name,password_hash) VALUES(1,'admin','Owner','x')").run();
 const service=new BusinessService(old,()=>({userId:1,role:'admin',name:'Owner'}),()=>new Date('2026-10-10T10:00:00Z'));
 const call=(action:string,p:unknown)=>service.execute(action,p) as Record<string,any>;
 const category=call('category.save',{type:'dress',name_en:'Dresses',name_ar:'فساتين'});
 const item=call('item.save',{category_id:category.id,name_en:'Dress',name_ar:'فستان',rental_price:150000});
 old.prepare("UPDATE items SET rental_basis='night' WHERE id=?").run(item.id);
 const customer=call('customer.save',{name:'Customer',phone:'01000000000'});
 const payload={customer_id:customer.id,lines:[{item_id:item.id,kind:'rental',pickup_date:'2026-10-10',due_date:'2026-10-13',unit_price:450000}]};
 const draft=call('order.create',payload);call('order.confirm',{id:draft.id});call('order.payment',{order_id:draft.id,amount:100000,method:'cash'});
 call('order.create',payload);
 const tables=['orders','order_lines','ledger_entries','bookings','audit_log'];
 const before=tables.map(table=>old.prepare(`SELECT * FROM ${table} ORDER BY id`).all());old.close();
 const upgraded=openDatabase(file);
 try {
  expect(upgraded.prepare('SELECT rental_basis,rental_price FROM items WHERE id=?').get(item.id)).toEqual({rental_basis:'booking',rental_price:150000});
  expect(tables.map(table=>upgraded.prepare(`SELECT * FROM ${table} ORDER BY id`).all())).toEqual(before);
  const snapshot=readdirSync(dir).find(name=>name.includes('pre-migration'))!;expect(snapshot).toBeTruthy();
  const saved=new Database(join(dir,snapshot),{readonly:true});try{expect(saved.prepare('SELECT rental_basis FROM items WHERE id=?').get(item.id)).toEqual({rental_basis:'night'});}finally{saved.close();}
 } finally {upgraded.close();}
});
