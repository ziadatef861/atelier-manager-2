import {mkdir,writeFile,mkdtemp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {openDatabase} from '../src/main/db';
import {Repository} from '../src/main/db/repository';
import {schemas} from '../src/shared/contracts';
import {BackupService,applyPendingRestore} from '../src/main/services/backups';
import {categories,items} from './inventory-data';
import assert from 'node:assert/strict';

async function main(){
 const out=resolve('release/Inventory-2026-10-30');await mkdir(out,{recursive:false});
 const directory=await mkdtemp(resolve('.test-data/inventory-source-'));
 const db=openDatabase(join(directory,'atelier.sqlite')),stamp=new Date().toISOString();
 const session=()=>({userId:0,role:'admin' as const,name:'Inventory preparation'});
 const insert=(table:string,values:Record<string,unknown>)=>new Repository(db,table).insert({...values,created_at:stamp,updated_at:stamp});
 db.transaction(()=>{
  const ids=categories.map(c=>{const p=schemas['category.save'].parse(c);return insert('categories',{...p,inherit_prep:Number(p.inherit_prep),inherit_cleaning:Number(p.inherit_cleaning)});});
  for(const {category_index,...item} of items){const {record_purchase:_record,method:_method,...p}=schemas['item.save'].parse({...item,category_id:ids[category_index]});insert('items',p);}
  insert('audit_log',{action:'inventory.prepared',entity:'items',after_json:JSON.stringify({count:350,categories:4}),reason:'User requested initial stock, 30 October 2026'});
 })();
 const backup=new BackupService(db,directory,resolve('src/main/db/migrations'),session,{appVersion:'1.0.3'});
 const file=join(out,'Atelier-350-items.atelier');await backup.create(file);await backup.inspect(file);
 await writeFile(join(out,'inventory.json'),JSON.stringify({format:'atelier-inventory-reference',version:1,currency:'EGP',money_unit:'piasters',categories,items},null,2));
 db.close();
 // Exercise the real restore implementation, then use its restored database for desktop verification.
 const testDir=await mkdtemp(resolve('.test-data/inventory-restored-'));
 const target=openDatabase(join(testDir,'atelier.sqlite'));
 const restore=new BackupService(target,testDir,resolve('src/main/db/migrations'),session,{appVersion:'1.0.3'});
 await restore.restore(file);target.close();assert.equal(await applyPendingRestore(testDir,join(testDir,'atelier.sqlite')),true);
 const verified=openDatabase(join(testDir,'atelier.sqlite'));
 assert.equal((verified.prepare('SELECT COUNT(*) n FROM items').get() as {n:number}).n,350);
 assert.equal((verified.prepare('SELECT COUNT(*) n FROM users').get() as {n:number}).n,0);
 assert.equal((verified.prepare('SELECT COUNT(*) n FROM orders').get() as {n:number}).n,0);
 assert.deepEqual(verified.pragma('foreign_key_check'),[]);verified.close();
 await writeFile(resolve('artifacts/inventory-verification.json'),JSON.stringify({backup:file,testDirectory:testDir,items:350,categories:4,restorePassed:true},null,2));
 console.log('Created and restore-verified '+file);
}void main().catch(error=>{console.error(error);process.exitCode=1;});
