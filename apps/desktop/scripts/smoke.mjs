import { _electron as electron } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const directory=await fs.mkdtemp(path.resolve('.test-data/smoke-'));
const packaged=process.argv.includes('--packaged');
const application=await electron.launch({executablePath:packaged?path.resolve('release/win-unpacked/Atelier Manager.exe'):path.resolve('node_modules/electron/dist/electron.exe'),args:packaged?[]:['.'],env:{...process.env,ATELIER_TEST_DATA:directory},timeout:30000});
try {
 const page=await application.firstWindow();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.getByRole('heading',{name:'Welcome to your atelier',exact:true}).waitFor();
 await page.getByLabel('Your name').fill('Test owner');await page.getByLabel(/^Password/).fill('Test-password-123');await page.getByLabel(/^Confirm password/).fill('Test-password-123');await page.getByRole('button',{name:'Create my atelier'}).click();
 await page.getByRole('heading',{name:'Keep this recovery key safe'}).waitFor();
 await page.getByRole('button',{name:'I have saved my recovery key'}).click();
 await page.getByRole('heading',{name:'Welcome back, Test'}).waitFor();
 await fs.mkdir('artifacts',{recursive:true});await page.screenshot({path:'artifacts/desktop-en.png',fullPage:true});
 await application.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1280,720));
 for(const name of ['Collection','Calendar','Customers','Orders & payments','Tasks & reminders','Expenses','Team & payroll','Reports','Backups','Settings','Audit history']){await page.getByRole('navigation').getByRole('button',{name,exact:true}).click();await page.waitForTimeout(150);assert.equal(await page.getByRole('alert').count(),0,`${name} displayed an error`);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),`${name} overflows minimum window width`);}
 const item=await page.evaluate(async()=>{const category=await window.atelier.invoke('category.save',{type:'dress',name_en:'Bridal',name_ar:'زفاف'});return window.atelier.invoke('item.save',{category_id:category.id,name_en:'Rose dress',name_ar:'فستان وردي',rental_price:100000,sale_price:500000,purchase_cost:300000,shelf_location:'A-1'});});
 await page.keyboard.type(item.code,{delay:5});await page.keyboard.press('Enter');await page.getByRole('dialog').getByText('A-1',{exact:true}).waitFor();await page.keyboard.press('Escape');
 const order=await page.evaluate(async(itemId)=>{const call=(a,p)=>window.atelier.invoke(a,p);const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(new Date());const customer=await call('customer.save',{name:'Test customer',phone:'01012345678'});const item=await call('item.get',{id:itemId});await call('item.save',{id:item.id,category_id:item.category_id,name_en:item.name_en,name_ar:item.name_ar,rental_price:100000,sale_price:500000,purchase_cost:300000,deposit_override:50000});let o=await call('order.create',{customer_id:customer.id,lines:[{item_id:itemId,kind:'rental',pickup_date:day,due_date:day}]});o=await call('order.confirm',{id:o.id});for(const [amount,method]of [[30000,'cash'],[20000,'visa']])await call('order.payment',{order_id:o.id,amount,method});await call('order.payment',{order_id:o.id,line_id:o.lines[0].id,kind:'deposit',amount:50000,method:'cash'});await call('order.pickup',{line_id:o.lines[0].id});await call('order.payment',{order_id:o.id,amount:50000,method:'cash'});await call('order.return',{line_id:o.lines[0].id});await call('order.fee',{order_id:o.id,line_id:o.lines[0].id,type:'damage',amount:15000,reason:'Test damage'});return call('order.settleDeposit',{line_id:o.lines[0].id,apply_amount:15000,refund_amount:35000,method:'cash',reason:'Test settlement'});},item.id);
 assert.equal(order.balance,0);assert.equal(order.deposit_held,0);
 const pdfPath=path.join(directory,'invoice.pdf');await application.evaluate(({dialog},target)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:target});},pdfPath);
 await page.evaluate(id=>window.atelier.invoke('system.invoice',{orderId:id}),order.id);assert.ok((await fs.stat(pdfPath)).size>1000);
 const labelsPath=path.join(directory,'labels.pdf');await application.evaluate(({dialog},target)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:target});},labelsPath);await page.evaluate(id=>window.atelier.invoke('system.labels',{itemIds:[id]}),item.id);assert.ok((await fs.stat(labelsPath)).size>1000);
 await application.evaluate(({dialog},target)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[target]});},path.resolve('artifacts/desktop-en.png'));const photoResult=await page.evaluate(id=>window.atelier.invoke('item.photosImport',{itemId:id}),item.id);assert.equal(photoResult.photos.length,1);const imageStatus=await page.evaluate(url=>new Promise(resolve=>{const image=new Image();image.onload=()=>resolve({ok:true,width:image.naturalWidth,height:image.naturalHeight});image.onerror=()=>resolve({ok:false});image.src=url;}),photoResult.photos[0].path);assert.equal(imageStatus.ok,true);assert.ok(Math.max(imageStatus.width,imageStatus.height)<=1600);
 await page.getByRole('button',{name:'العربية',exact:true}).click();assert.equal(await page.locator('html').getAttribute('dir'),'rtl');await page.getByRole('navigation').getByRole('button',{name:'نظرة عامة',exact:true}).click();await page.screenshot({path:'artifacts/desktop-ar.png',fullPage:true});
 const security=await page.evaluate(async()=>({node:typeof window.require,process:typeof window.process}));assert.deepEqual(security,{node:'undefined',process:'undefined'});
 const prefs=await application.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences());assert.equal(prefs.sandbox,true);assert.equal(prefs.contextIsolation,true);assert.equal(prefs.nodeIntegration,false);
 assert.deepEqual(errors,[]);console.log('PASS desktop setup, navigation, scanner, rental/deposit settlement, invoice/label PDF, photo import, Arabic RTL, renderer isolation'+(packaged?' (packaged)':''));
}finally{await application.close();}

