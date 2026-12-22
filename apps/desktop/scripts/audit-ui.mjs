import { _electron as electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const directory=await fs.mkdtemp(path.resolve('.test-data/ui-audit-'));
const app=await electron.launch({executablePath:path.resolve('release/win-unpacked/Atelier Manager.exe'),env:{...process.env,ATELIER_TEST_DATA:directory}});
try{
 const page=await app.firstWindow();await page.waitForFunction(()=>!!window.atelier);
 const setup=await page.evaluate(()=>window.atelier.invoke('auth.setup',{name:'Audit owner',password:'Audit-password-123'}));
 await page.reload();await page.getByRole('heading',{name:'Welcome back, Audit'}).waitFor();
 const item=await page.evaluate(async()=>{const c=await window.atelier.invoke('category.save',{type:'dress',name_en:'Audit',name_ar:'فحص'});return window.atelier.invoke('item.save',{category_id:c.id,name_en:'Audit dress',name_ar:'فستان'});});
 await page.getByRole('navigation').getByRole('button',{name:'Customers',exact:true}).click();await page.getByRole('button',{name:'Add customer',exact:true}).click();const input=page.getByLabel(/^Name/);await input.fill('Unsaved customer ');await input.focus();await page.keyboard.type(item.code,{delay:5});await page.keyboard.press('Enter');await page.waitForTimeout(200);
 const contaminated=await input.inputValue();await page.keyboard.press('Escape');await page.waitForTimeout(200);const formRemains=await input.count();
 await page.evaluate(()=>window.atelier.invoke('auth.lock'));await page.getByRole('heading',{name:'Your workspace is locked'}).waitFor({timeout:15000});await page.getByRole('button',{name:'Use recovery key',exact:true}).click();await page.getByLabel(/^Offline recovery key/).fill(setup.recoveryKey);await page.getByLabel(/^New password/).fill('New-audit-password-123');await page.getByLabel(/^Confirm password/).fill('New-audit-password-123');await page.getByRole('button',{name:'Reset password',exact:true}).click();await page.getByRole('heading',{name:'Keep this recovery key safe'}).waitFor();await page.waitForTimeout(11000);
 const result={scanner_appended_to_unsaved_name:contaminated!== 'Unsaved customer ',customer_form_survives_escape:formRemains>0,recovery_key_still_visible_after_poll:await page.getByRole('heading',{name:'Keep this recovery key safe'}).count()>0};
 assert.deepEqual(result,{scanner_appended_to_unsaved_name:false,customer_form_survives_escape:true,recovery_key_still_visible_after_poll:true});
 await page.getByRole('button',{name:'I have saved my recovery key',exact:true}).click();
 await page.getByLabel(/^Phone/).fill('01001112233');await page.getByRole('button',{name:'Save',exact:true}).click();
 await page.waitForFunction(async()=>{const rows=await window.atelier.invoke('customer.list');return rows.some(row=>row.name==='Unsaved customer');});
 result.saved_customer_name_preserved=true;
 await fs.writeFile('artifacts/ui-audit.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await app.close();}
