import { _electron as electron } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
const directory = await fs.mkdtemp(path.resolve('.test-data/worker-access-'));
const packaged = process.argv.includes('--packaged');
const app = await electron.launch({ executablePath: path.resolve(packaged ? 'release/win-unpacked/Atelier Manager.exe' : 'node_modules/electron/dist/electron.exe'), args: packaged ? [] : ['.'], env: { ...process.env, ATELIER_TEST_DATA: directory } });
try {
 const page = await app.firstWindow(), errors = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.waitForFunction(() => !!window.atelier);
 const call = (action, payload = {}) => page.evaluate(([a, p]) => window.atelier.invoke(a, p), [action, payload]);
 await call('auth.setup', { name: 'Owner', password: 'Owner-test-123' });
 await call('auth.worker', { name: 'Worker', password: 'Worker-test-123' });
 const employee = await call('employee.save', {name:'Seller',phone:'01099999999',base_salary:100000,commission_rate_bps:1000});
 await call('salary.save', {employee_id:employee.id,month:'2026-11'});
 await call('auth.logout'); await call('auth.login', { role: 'worker', password: 'Worker-test-123' });
 const category = await call('category.save', { type: 'dress', name_en: 'Wedding', name_ar: 'زفاف' });
 const item = await call('item.save', { category_id: category.id, code: 'W-1', name_en: 'Wedding dress', name_ar: 'فستان زفاف', rental_price: 150000, purchase_cost: 300000 });
 const customer = await call('customer.save', { name: 'Test customer', phone: '01012345678' });
 await call('customer.save', { id: customer.id, name: 'Updated customer', phone: '01012345678' });
 await page.reload();
 const nav = async name => page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
 for(const name of ['Settings','Audit history','Backups','Team & payroll']) assert.equal(await page.getByRole('navigation').getByRole('button', { name, exact: true }).count(), 0);
 assert.deepEqual(await call('employee.options'), [{id:employee.id,name:'Seller',active:1}]);
 for (const name of ['Expenses', 'Reports']) {
  await nav(name); await page.locator('main h1').waitFor();
 }
 await nav('Collection'); await page.getByRole('button', { name: 'Add item', exact: true }).waitFor();
 await page.locator('.category-card').click(); await page.locator('.card-open').click();
 await page.getByRole('dialog').getByText('3,000.00', { exact: true }).waitFor();
 assert.equal(await page.getByRole('button', { name: 'Delete item', exact: true }).count(), 1);
 await page.keyboard.press('Escape');
 // Complete the actual discounted order UI and automatic payment flow as worker.
 await nav('Orders & payments'); await page.getByRole('button', { name: 'New order', exact: true }).click();
 const modal = page.getByRole('dialog');
 for (const [label, search] of [['Customer', '010123'], ['Sold by', 'Seller'], ['Item', 'W-1']]) {
  await modal.getByRole('combobox', { name: label, exact: true }).fill(search); await modal.getByRole('option').first().click();
 }
 assert.equal(await modal.getByLabel(/^Unit price/).getAttribute('readonly'), null);
 await modal.getByLabel(/^Discount/).fill('100');
 const today = await modal.getByLabel('Pickup date', { exact: false }).inputValue();
 await modal.getByRole('button', { name: 'Create', exact: true }).click();
 await modal.getByRole('button', { name: 'Confirm order', exact: true }).click();
 await modal.getByRole('heading', { name: 'Record payment', exact: true }).waitFor();
 assert.equal(await modal.getByLabel('Amount (EGP)', { exact: false }).inputValue(), '1400.00');
 await modal.getByRole('button', { name: 'Save', exact: true }).click();
 await modal.getByRole('button', { name: 'Hand over', exact: true }).click();
 await modal.getByRole('button', { name: 'Save', exact: true }).click();
 await modal.getByRole('button', { name: 'Record return', exact: true }).waitFor();
 await page.keyboard.press('Escape');
 await nav('Expenses'); await page.getByRole('button', { name: 'Add', exact: true }).click();
 await modal.getByLabel('Expense category', { exact: false }).fill('Laundry');
 await modal.getByLabel('Amount (EGP)', { exact: false }).fill('80');
 await modal.getByLabel('Payment method', { exact: false }).selectOption('cash');
 await modal.getByLabel('Date', { exact: false }).fill(today);
 await modal.getByRole('button', { name: 'Save', exact: true }).click();
 await page.getByRole('cell', { name: 'Laundry', exact: true }).waitFor();
 await nav('Reports'); assert.equal(await page.locator('main select').first().locator('option[value=staff]').count(), 0); await page.locator('main select').first().selectOption('profit');
 await page.locator('.stat-card').getByText('1,320.00', { exact: true }).waitFor();
 const profit = await call('report.query', { report: 'profit', from: today.slice(0, 7) + '-01', to: today, language: 'en' });
 assert.equal(profit.totals.net_profit, 132000);
 const workbookFile = path.join(directory, 'worker-profit.xlsx');
 await app.evaluate(({ dialog }, file) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: file }); }, workbookFile);
 await page.getByRole('button', { name: 'Export to Excel', exact: true }).click();
 await page.waitForFunction(async () => !(await window.atelier.invoke('auth.status')).maintenance);
 // Export is async; wait for the file to become readable before checking its values.
 let workbook;
 for (let attempt = 0; attempt < 100; attempt++) {
  try { workbook = new ExcelJS.Workbook(); await workbook.xlsx.readFile(workbookFile); break; } catch (error) { if (attempt === 99) throw error; await new Promise(resolve => setTimeout(resolve, 100)); }
 }
 let exportedProfit;
 workbook.worksheets[0].eachRow(row => { if (row.getCell(1).value === profit.total_labels.net_profit) exportedProfit = row.getCell(2).value; });
 assert.equal(exportedProfit, 1320);
 await fs.mkdir('artifacts', { recursive: true }); await page.screenshot({ path: 'artifacts/worker-profit-en.png' });
 const photo = path.join(directory, 'import.png');
 await page.screenshot({ path: photo });
 await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, photo);
 await call('item.photosImport', { itemId: item.id });
 assert.equal((await call('item.get', { id: item.id })).photos.length, 1);
 await nav('Calendar'); assert.equal(await page.getByRole('button', { name: 'New fitting', exact: true }).isEnabled(), true);
 const blocked = await page.evaluate(async () => {
  const results = [];
  const day = new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(new Date());
  for (const [action, payload] of [['audit.list', {}], ['backup.status', {}], ['backup.create', {from:day,to:day}], ['backup.inspect', {}], ['backup.restore', {token:'cf331cce-9df0-4ff8-8f54-a8c5c8806549'}], ['employee.list', {}], ['employee.save', {name:'Denied'}], ['attendance.list', {}], ['attendance.save', {employee_id:1,date:day,status:'present'}], ['salary.list', {}], ['salary.save', {employee_id:1,month:'2026-11'}], ['salary.pay', {id:1,method:'cash'}], ['report.query', {report:'staff',from:day,to:day,language:'en'}], ['report.export', {report:'staff',from:day,to:day,language:'en'}], ['settings.save', { tax_enabled: true }], ['auth.worker', { name: 'Changed', password: 'Changed-pass-123' }], ['system.logoImport', {}], ['system.resetAllData', { password: 'Owner-test-123', confirmed: true }]]) {
   try { await window.atelier.invoke(action, payload); results.push(false); } catch (error) { results.push(error.message.includes('errors.forbidden')); }
  }
  return results;
 });
 assert.equal(blocked.length,18); assert.ok(blocked.every(Boolean));
 assert.equal((await call('auth.status')).maintenance, false);
 await page.getByRole('button', { name: 'العربية', exact: true }).click();
 assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
 for(const name of ['الإعدادات','سجل المراجعة','النسخ الاحتياطية','الفريق والرواتب']) assert.equal(await page.getByRole('navigation').getByRole('button', { name, exact: true }).count(), 0);
 await nav('التقارير'); await page.locator('main select').first().selectOption('profit');
 await page.locator('.stat-card').getByText('1,320.00', { exact: true }).waitFor();
 await page.screenshot({ path: 'artifacts/worker-profit-ar.png' });
 await call('auth.logout'); await call('auth.login', { role: 'admin', password: 'Owner-test-123' }); await page.reload();
 await page.getByRole('button', { name: 'English', exact: true }).click(); await nav('Settings');
 const backupFile = path.join(directory, 'admin.atelier');
 await app.evaluate(({ dialog }, file) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: file }); }, backupFile);
 await call('backup.create', { from: today, to: today }); await fs.access(backupFile);
 await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, backupFile);
 assert.equal((await call('backup.inspect')).photo_count, 2);
 const audit = await call('audit.list'); assert.ok(audit.some(entry => entry.action === 'order.priceOverride' && entry.user_id === 2));
 await nav('Audit history'); await page.locator('main h1').waitFor(); await nav('Backups'); await page.getByRole('button',{name:'Create backup',exact:true}).waitFor();
 await nav('Team & payroll'); await page.getByRole('heading', { name: 'Payroll', exact: true }).waitFor();

 await call('settings.save', { shop_name: 'Owner updated shop' });
 assert.equal((await call('settings.get')).shop_name, 'Owner updated shop');
 assert.deepEqual(errors, []);
 const result = { packaged, workerDiscount: true, expenseAndProfit: true, numericExcelExport: true, photoImport: true, adminBackupCreateAndInspect: true, auditAttribution: true, restrictedSectionsHidden: true, restrictedIpcBlocked: true, adminSectionsAllowed: true, arabic: true, rendererErrors: errors };
 await fs.writeFile(`artifacts/worker-access-${packaged ? 'packaged' : 'source'}.json`, JSON.stringify(result, null, 2)); console.log(JSON.stringify(result));
} finally { await app.close(); }
