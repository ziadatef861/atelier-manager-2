import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import AdmZip from 'adm-zip';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { openDatabase } from '../src/main/db';
import { BackupService, applyPendingRestore, type BackupManifest } from '../src/main/services/backups';
import type { Session } from '../src/shared/domain';

describe('Full backup and guided restore',()=>{
  let directory:string,db:Database.Database,backup:BackupService,clock:Date,session:Session|null;
  const migrations=resolve('src/main/db/migrations');
  const bind=()=>{backup=new BackupService(db,directory,migrations,()=>session,{appVersion:'1.0.0',now:()=>clock});};
  beforeEach(async()=>{
    directory=await fs.mkdtemp(join(tmpdir(),'atelier-backup-'));db=openDatabase(join(directory,'atelier.sqlite'));
    db.prepare("INSERT INTO users(role,name) VALUES('admin','Owner')").run();session={userId:1,role:'admin',name:'Owner'};clock=new Date('2026-10-10T09:00:00Z');bind();
    await fs.mkdir(join(directory,'photos','1'),{recursive:true});await fs.writeFile(join(directory,'photos','1','gown.jpg'),Buffer.from([1,2,3,4,5]));
    db.prepare("INSERT INTO customers(name,phone,created_at,updated_at) VALUES('Mona','01001234567',?,?)").run(clock.toISOString(),clock.toISOString());
  });
  afterEach(async()=>{if(db.open)db.close();await fs.rm(directory,{recursive:true,force:true});});

  it.each([undefined,'my strong offline password'])('round trips SQLite and photos with password %s',async(password)=>{
    const file=join(directory,'manual.atelier'),summary=await backup.create(file,{password});expect(summary.photo_count).toBe(1);expect(summary.encrypted).toBe(Boolean(password));expect(summary.manifest.schema_version).toBeGreaterThanOrEqual(1);
    const checked=await backup.inspect(file,password);expect(checked.manifest.files['photos/1/gown.jpg'].sha256).toBe(createHash('sha256').update(Buffer.from([1,2,3,4,5])).digest('hex'));
    db.prepare("UPDATE customers SET name='Changed' WHERE id=1").run();await fs.writeFile(join(directory,'photos','1','gown.jpg'),'changed');
    const restore=await backup.restore(file,password);expect(restore.restartRequired).toBe(true);expect((await fs.stat(restore.snapshot)).isFile()).toBe(true);
    expect(db.prepare('SELECT name FROM customers WHERE id=1').get()).toEqual({name:'Changed'});
    db.close();expect(await applyPendingRestore(directory,join(directory,'atelier.sqlite'))).toBe(true);db=openDatabase(join(directory,'atelier.sqlite'));
    expect(db.prepare('SELECT name FROM customers WHERE id=1').get()).toEqual({name:'Mona'});expect(await fs.readFile(join(directory,'photos','1','gown.jpg'))).toEqual(Buffer.from([1,2,3,4,5]));
    expect(await applyPendingRestore(directory,join(directory,'atelier.sqlite'))).toBe(false);
  });

  it('rejects missing/wrong encryption password and authenticates ciphertext',async()=>{
    const file=join(directory,'secret.atelier');await backup.create(file,{password:'eight characters'});
    await expect(backup.inspect(file)).rejects.toThrow('errors.backupPasswordRequired');await expect(backup.inspect(file,'wrong password')).rejects.toThrow('errors.backupWrongPassword');
    const bytes=await fs.readFile(file);const marker=Buffer.from('ATELIER-ENCRYPTED-1\n');const payload=JSON.parse(bytes.subarray(marker.length).toString());payload.tag=Buffer.alloc(16).toString('base64');await fs.writeFile(file,Buffer.concat([marker,Buffer.from(JSON.stringify(payload))]));
    await expect(backup.inspect(file,'eight characters')).rejects.toThrow('errors.backupWrongPassword');
  });

  it('rejects altered checksum and newer-schema packages before staging restore',async()=>{
    const file=join(directory,'manual.atelier');await backup.create(file);const archive=new AdmZip(file);
    archive.updateFile('photos/1/gown.jpg',Buffer.from([5,4,3,2,1]));archive.writeZip(file);await expect(backup.inspect(file)).rejects.toThrow('errors.backupChecksum');
    await backup.create(file);const newer=new AdmZip(file),manifest=JSON.parse(newer.readAsText('manifest.json')) as BackupManifest;manifest.schema_version+=1;newer.updateFile('manifest.json',Buffer.from(JSON.stringify(manifest)));newer.writeZip(file);
    await expect(backup.restore(file)).rejects.toThrow('errors.backupNewerSchema');await expect(fs.stat(join(directory,'pending-restore.json'))).rejects.toThrow();
  });

  it('daily backups are deduplicated, retained at 90 and stale warning is configurable',async()=>{
    expect(backup.status().stale).toBe(true);await backup.runDaily();expect(backup.status().stale).toBe(false);expect(await backup.runDaily()).toBeNull();
    clock=new Date('2026-10-13T09:00:00Z');expect(backup.status().stale).toBe(true);db.prepare("INSERT INTO settings(key,value) VALUES('stale_backup_days','5')").run();expect(backup.status().stale).toBe(false);
    const folder=join(directory,'backups');for(let index=1;index<=95;index++){const date=new Date(Date.UTC(2025,0,index)).toISOString().slice(0,10);await fs.writeFile(join(folder,`automatic-${date}.atelier`),'old');}
    await backup.runDaily();expect((await fs.readdir(folder)).filter(name=>name.startsWith('automatic-'))).toHaveLength(90);
  });

  it('manual backup controls remain admin-only',async()=>{
    const file=join(directory,'manual.atelier');await backup.create(file);session={userId:1,role:'worker',name:'Worker'};
    await expect(backup.create(file,{password:'secret-password'})).rejects.toThrow('errors.forbidden');await expect(backup.create(join(directory,'worker.atelier'))).resolves.toMatchObject({encrypted:false});await expect(backup.inspect(file)).rejects.toThrow('errors.forbidden');await expect(backup.restore(file)).rejects.toThrow('errors.forbidden');expect(()=>backup.status()).not.toThrow();
    session=null;await expect(backup.create(file)).rejects.toThrow('errors.locked');await expect(backup.inspect(file)).rejects.toThrow('errors.locked');await expect(backup.restore(file)).rejects.toThrow('errors.locked');
  });
});
