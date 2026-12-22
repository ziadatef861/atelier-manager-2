import { afterEach, expect, it } from 'vitest';
import { fixture } from './business-fixture';
const opened:ReturnType<typeof fixture>[]=[];
afterEach(()=>opened.splice(0).forEach(f=>f.db.close()));
it('limits worker employee lookups and rejects every Team & Payroll service action without changing data',()=>{
 const f=fixture();opened.push(f);
 const employee=f.invoke('employee.save',{name:'Salesperson',phone:'01011111111',user_id:2,base_salary:100000,commission_rate_bps:1000});
 const salary=f.invoke('salary.save',{employee_id:employee.id,month:'2026-10'});
 const actions:[string,unknown][]=[['employee.list',{}],['employee.save',{id:employee.id,name:'Changed'}],['employee.save',{name:'New'}],['attendance.list',{}],['attendance.save',{employee_id:employee.id,date:'2026-10-10',status:'present'}],['salary.list',{}],['salary.save',{employee_id:employee.id,month:'2026-10',base:1}],['salary.pay',{id:salary.id,method:'cash'}]];
 const before=['employees','attendance','salary_records','ledger_entries','audit_log'].map(table=>f.db.prepare(`SELECT * FROM ${table}`).all());
 f.setRole('worker');
 for(const [action,payload] of actions)expect(()=>f.invoke(action,payload),action).toThrow('errors.forbidden');
 expect(f.invoke('employee.options')).toEqual([{id:employee.id,name:'Salesperson',active:1}]);
 expect(f.invoke('dashboard.get')).not.toHaveProperty('last_backup');
 expect(f.invoke('dashboard.get')).not.toHaveProperty('backup_stale');
 expect(['employees','attendance','salary_records','ledger_entries','audit_log'].map(table=>f.db.prepare(`SELECT * FROM ${table}`).all())).toEqual(before);
 f.setRole(null);expect(()=>f.invoke('employee.options')).toThrow('errors.locked');
 f.setRole('admin');expect(f.invoke('employee.list')).toEqual(expect.arrayContaining([expect.objectContaining({id:employee.id,base_salary:100000,commission_rate_bps:1000})]));
});
