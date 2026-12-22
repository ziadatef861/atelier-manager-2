import {_electron as electron} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const evidence=JSON.parse(await fs.readFile('artifacts/inventory-verification.json','utf8'));
const app=await electron.launch({executablePath:path.resolve('release/win-unpacked/Atelier Manager.exe'),env:{...process.env,ATELIER_TEST_DATA:evidence.testDirectory}});
try{
 const page=await app.firstWindow();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.getByRole('heading',{name:'Welcome to your atelier',exact:true}).waitFor();
 await page.getByLabel('Your name').fill('Inventory verification');await page.getByLabel(/^Password/).fill('Isolated-test-only-123');await page.getByLabel(/^Confirm password/).fill('Isolated-test-only-123');await page.getByRole('button',{name:'Create my atelier'}).click();await page.getByRole('button',{name:'I have saved my recovery key'}).click();
 const actual=await page.evaluate(async()=>({categories:await window.atelier.invoke('category.list'),items:await window.atelier.invoke('item.list',{limit:10000}),version:await window.atelier.invoke('system.info')}));
 assert.equal(actual.version.version,'1.0.3');assert.equal(actual.categories.length,4);assert.equal(actual.items.length,350);
 const reference=JSON.parse(await fs.readFile('release/Inventory-2026-10-30/inventory.json','utf8'));
 for(const expected of reference.items){const item=actual.items.find(i=>i.code===expected.code);assert.ok(item);for(const key of ['name_en','name_ar','rental_basis','rental_price','sale_price','cancellation_fee','damage_fee','size','color','condition','shelf_location'])assert.equal(item[key],expected[key]);}
 for(const [code,days]of [['10001',5],['20001',3]]){const item=actual.items.find(i=>i.code===code);const availability=await page.evaluate(id=>window.atelier.invoke('booking.check',{item_id:id,pickup_date:'2026-11-10',due_date:'2026-11-12'}),item.id);assert.equal(availability.prep_days,days);assert.equal(availability.cleaning_days,days);}
 await page.getByRole('navigation').getByRole('button',{name:'Collection',exact:true}).click();
 await page.getByText('Wedding Dress 10001',{exact:true}).waitFor();await page.screenshot({path:'release/Inventory-2026-10-30/inventory-en.png',fullPage:true});
 await page.getByRole('button',{name:'العربية',exact:true}).click();await page.getByText('فستان زفاف 10001',{exact:true}).waitFor();assert.equal(await page.locator('html').getAttribute('dir'),'rtl');await page.screenshot({path:'release/Inventory-2026-10-30/inventory-ar.png',fullPage:true});
 const flow=await page.evaluate(async()=>{const call=(a,p)=>window.atelier.invoke(a,p);const item=await call('item.scan',{code:'10001'});const customer=await call('customer.save',{name:'Isolated order test',phone:'01001234567'});let order=await call('order.create',{customer_id:customer.id,lines:[{item_id:item.id,kind:'rental',pickup_date:'2026-11-10',due_date:'2026-11-12'}]});const total=order.total;order=await call('order.confirm',{id:order.id});await call('order.payment',{order_id:order.id,amount:1000000,method:'cash'});order=await call('order.cancel',{order_id:order.id,refund_amount:750000,deposit_refund:0,method:'cash',reason:'Preset cancellation verification'});return {total,retained:order.paid,fee:order.lines[0].cancellation_fee,damage:order.lines[0].damage_fee};});
 assert.deepEqual(flow,{total:2000000,retained:250000,fee:250000,damage:250000});assert.deepEqual(errors,[]);
 await fs.writeFile('artifacts/inventory-desktop-results.json',JSON.stringify({version:'1.0.3',categories:4,items:350,allFieldsMatched:true,bilingualUI:true,preparationAndCleaning:true,twoNightWeddingChargeEGP:flow.total/100,cancellationRetainedEGP:flow.retained/100,errors},null,2));
 console.log('PASS restored inventory: all 350 records, four categories, EN/AR, 5/3 day buffers, nightly price and cancellation preset. Test transactions remain only in the isolated verification copy.');
}finally{await app.close();}
