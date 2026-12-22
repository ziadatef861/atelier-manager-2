import {_electron as electron} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const directory=await fs.mkdtemp(path.resolve('.test-data/settings-hub-'));
const app=await electron.launch({executablePath:path.resolve('node_modules/electron/dist/electron.exe'),args:['.'],env:{...process.env,ATELIER_TEST_DATA:directory}});
try{
 const page=await app.firstWindow();await page.waitForFunction(()=>!!window.atelier);
 const call=(action,payload={})=>page.evaluate(([a,p])=>window.atelier.invoke(a,p),[action,payload]);
 await call('auth.setup',{name:'Owner',password:'Owner-test-123'});await call('auth.worker',{name:'Worker',password:'Worker-test-123'});await page.reload();
 await page.getByRole('navigation').getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'Audit history',exact:true}).click();await page.getByRole('heading',{name:'A clear history',exact:true}).first().waitFor();
 assert.equal(await page.getByRole('navigation').getByRole('button',{name:'Team & payroll',exact:true}).count(),0);
 await call('auth.logout');await call('auth.login',{role:'worker',password:'Worker-test-123'});await page.reload();
 await page.getByRole('navigation').getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('heading',{name:'Protect your atelier',exact:true}).waitFor();
 assert.equal(await page.locator('input[type=password]').count(),0);
 assert.equal(await page.getByRole('button',{name:'Audit history',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Reset All Data',exact:true}).count(),0);
 await page.locator('.language-switch').click();assert.equal(await page.locator('html').getAttribute('dir'),'rtl');assert.equal(await page.locator('input[type=password]').count(),0);
 console.log('Settings hub admin/worker desktop checks passed');
}finally{await app.close();}
