import type Database from 'better-sqlite3';
import type { Entity } from '../../shared/domain';
// Identifiers are exclusively static service constants, never renderer-supplied.
export class Repository<T extends Entity> {
 constructor(private db:Database.Database,private table:string){}
 find(id:number):T|undefined{return this.db.prepare(`SELECT * FROM ${this.table} WHERE id=?`).get(id) as T|undefined;}
 all(where='1=1',values:unknown[]=[]):T[]{return this.db.prepare(`SELECT * FROM ${this.table} WHERE ${where}`).all(...values) as T[];}
 insert(fields:Record<string,unknown>):number {const keys=Object.keys(fields);return Number(this.db.prepare(`INSERT INTO ${this.table}(${keys.join(',')}) VALUES (${keys.map(()=>'?').join(',')})`).run(...keys.map(k=>fields[k])).lastInsertRowid);}
 update(id:number,fields:Record<string,unknown>):void {const keys=Object.keys(fields);if(!keys.length)return;this.db.prepare(`UPDATE ${this.table} SET ${keys.map(k=>`${k}=?`).join(',')} WHERE id=?`).run(...keys.map(k=>fields[k]),id);}
}
