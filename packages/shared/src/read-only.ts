/** License state never grants authorization. These actions still pass account/role checks. */
const actions=new Set([
 'system.info','system.licenseReplace','auth.status','auth.login','auth.recover','auth.lock','auth.activity','auth.logout',
 'settings.get','audit.list','report.query','report.export','backup.status','backup.create','backup.inspect',
 'system.invoice','system.labels','system.printRecovery','category.list','item.list','item.get','item.scan',
 'customer.list','booking.list','booking.check','appointment.list','order.list','order.get','expense.list',
 'employee.options','employee.list','attendance.list','salary.list','task.list','reminder.list','dashboard.get',
]);
export const allowedInReadOnly=(action:string)=>actions.has(action);
