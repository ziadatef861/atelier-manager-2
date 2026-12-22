import {_electron as electron} from 'playwright';
import electronPath from 'electron';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('.'),profile=await mkdtemp(join(root,'.test-data/accounts-'));
const packaged=process.argv.includes('--packaged');
if(packaged){const previous=JSON.parse(await readFile(join(root,'artifacts/desktop-smoke.json'),'utf8'));for(const name of ['activation.json','Local State'])await writeFile(join(profile,name),await readFile(join(previous.profile,name)));}
const env={...process.env,ATELIER_TEST_DATA:profile,ATELIER_TEST_LICENSE_FILE:join(root,'.test-data/desktop-smoke.at2license')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:packaged?join(root,'apps/desktop/release/win-unpacked/Atelier Manager 2.exe'):electronPath,args:packaged?[]:[join(root,'apps/desktop')],cwd:join(root,'apps/desktop'),env});
try{
 const page=await app.firstWindow();await page.waitForLoadState('domcontentloaded');
 await page.getByLabel(/^Your name/).fill('Account test owner');
 await page.getByLabel(/^Username/).fill('owner');
 await page.getByLabel(/^Password/).fill('owner-password');
 await page.getByLabel(/^Confirm password/).fill('owner-password');
 await page.getByRole('button',{name:'Create my atelier',exact:true}).click();
 await page.getByRole('button',{name:'I have saved my recovery key',exact:true}).click();
 await page.locator('nav').getByRole('button',{name:'Settings',exact:true}).click();
 for(const [username,name] of [['amina','Amina'],['sara','Sara']]){
  await page.getByRole('button',{name:'Add worker',exact:true}).click();const modal=page.getByRole('dialog');
  await modal.getByLabel(/^Username/).fill(username);await modal.getByLabel(/^Name/).fill(name);await modal.getByLabel(/^New password/).fill(username+'-password');
  await modal.getByRole('button',{name:'Save',exact:true}).click();await modal.waitFor({state:'hidden'});
 }
 const row=page.getByRole('row').filter({hasText:'Amina'});await row.getByRole('button',{name:'Disable',exact:true}).click();await row.getByRole('cell',{name:'Disabled',exact:true}).waitFor();
 const invoke=(action,payload={})=>page.evaluate(({action,payload})=>window.atelier.invoke(action,payload),{action,payload});
 const users=await invoke('auth.users');assert.equal(users.filter(u=>u.role==='worker').length,3);assert.ok(users.find(u=>u.username==='amina').disabled);
 await mkdir(join(root,'artifacts'),{recursive:true});await page.getByRole('heading',{name:'Worker accounts',exact:true}).locator('..').screenshot({path:join(root,'artifacts/accounts-en.png')});
 await page.getByRole('button',{name:'العربية',exact:true}).click();assert.equal(await page.locator('html').getAttribute('dir'),'rtl');await page.getByRole('heading',{name:'حسابات العاملين',exact:true}).locator('..').screenshot({path:join(root,'artifacts/accounts-ar.png')});await page.getByRole('button',{name:'English',exact:true}).click();
 await invoke('auth.logout');await page.reload();await page.getByLabel(/^Username/).fill('sara');await page.getByLabel(/^Password/).fill('sara-password');await page.getByRole('button',{name:'Unlock',exact:true}).click();
 await page.locator('.account').getByText('Sara',{exact:true}).waitFor();assert.equal((await invoke('auth.status')).session.role,'worker');await assert.rejects(()=>invoke('auth.users'));
 await page.locator('nav').getByRole('button',{name:'Settings',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Add worker',exact:true}).count(),0);
 await mkdir(join(root,'artifacts'),{recursive:true});await writeFile(join(root,packaged?'artifacts/accounts-packaged-smoke.json':'artifacts/accounts-smoke.json'),JSON.stringify({passed:true,profile,admin_username_setup:true,multiple_worker_form:true,disable_worker:true,worker_username_login:true,worker_management_denied:true},null,2));console.log('Account UI smoke passed.');
}finally{await app.close();}
