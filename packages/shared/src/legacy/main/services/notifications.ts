import type Database from 'better-sqlite3';
import {todayCairo} from '../../shared/dates';

/** Persist a delivery claim independently of the user's read state. */
export function claimNotification(db:Database.Database,id:number,now=new Date()):boolean {
 return db.prepare('UPDATE reminder_log SET notified_at=?,updated_at=? WHERE id=? AND notified_at IS NULL AND read_at IS NULL AND due_date=?').run(now.toISOString(),now.toISOString(),id,todayCairo(now)).changes===1;
}
