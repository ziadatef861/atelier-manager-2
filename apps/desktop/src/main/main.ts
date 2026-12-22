import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, Notification, protocol, session, Tray } from 'electron';
import { promises as fs } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { SecureProfile } from './secure-profile';
import { SecureBackups } from './secure-backups';
import { activation,replaceLicense } from './activation';
import { allowedInReadOnly } from '../../../../packages/shared/src/read-only';
import { AuthService } from './services/auth';
import { BusinessService } from './services/business';
import { SettingsService } from './services/settings';
import { ReportService } from './services/reports';

import { PrintService } from './printing';
import { CommandRouter } from './router';
import { DomainError, requireAdmin, requireSession, type Entity } from '../shared/domain';
import { createLogger } from './logger';
import {claimNotification} from './services/notifications';
import { todayCairo } from '../shared/dates';


app.setName('Atelier Manager 2');
app.setAppUserModelId('com.atelier.manager2');
// No background networking or remote resources in the installed application.
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-domain-reliability');
app.commandLine.appendSwitch('disable-sync');
protocol.registerSchemesAsPrivileged([{scheme:'atelier2-media',privileges:{standard:true,secure:true,supportFetchAPI:false}}]);
app.setName('Atelier Manager 2');
app.setPath('userData',join(app.getPath('appData'),'Atelier Manager 2'));
if(process.env.ATELIER_TEST_DATA)app.setPath('userData',resolve(process.env.ATELIER_TEST_DATA));
const hasLock=app.requestSingleInstanceLock();
let window:BrowserWindow|null=null;
let tray:Tray|null=null;
let exiting=false;
function showMainWindow(){
 if(!window||window.isDestroyed())return;
 if(window.isMinimized())window.restore();
 window.setSkipTaskbar(false);
 window.show();window.focus();
}
if(!hasLock)app.quit();
else {
 app.on('second-instance',showMainWindow);
 app.on('activate',showMainWindow);
 app.on('before-quit',()=>{exiting=true;});
 void app.whenReady().then(async()=>{
  let log:(event:string,code?:string)=>void=()=>{};
  try{
   const activated=await activation(app.getPath('userData'));
   const userData=join(app.getPath('userData'),'shops',activated.shop_id);log=createLogger(userData);
   const migrations=app.isPackaged?join(process.resourcesPath,'migrations'):join(__dirname,'migrations');
   const profile=new SecureProfile(userData,activated.shop_id,migrations);const db=profile.db;
   const auth=new AuthService(db,()=>new Date(),profile.recoveryForSetup);const settings=new SettingsService(db,auth.getSession);const business=new BusinessService(db,auth.getSession);
   const reports=new ReportService(db,auth.getSession);const backups=new SecureBackups(profile,auth.getSession,app.getVersion());
   const fontPath=app.isPackaged?join(app.getAppPath(),'dist','fonts','noto-sans-arabic-arabic-400-normal.woff2'):join(__dirname,'..','dist','fonts','noto-sans-arabic-arabic-400-normal.woff2');
   const printing=new PrintService(userData,()=>window,fontPath);
   const restoreCandidates=new Map<string,{path:string,expires:number}>();
   protocol.handle('atelier2-media',async request=>{
    const url=new URL(request.url);const file=decodeURIComponent(url.pathname.slice(1));
    if(url.hostname!=='photos'||!/^[a-f0-9-]+(?:-thumb)?\.jpg$/.test(file)||basename(file)!==file)return new Response('',{status:403});
    try{return new Response(new Uint8Array(profile.vault.read('photos/'+file)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private,max-age=3600'}});}catch{return new Response('',{status:404});}
   });
   session.defaultSession.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!['file:','data:','blob:','atelier2-media:','devtools:'].includes(new URL(details.url).protocol)}));
   session.defaultSession.setPermissionRequestHandler((_webContents,_permission,callback)=>callback(false));
   session.defaultSession.setPermissionCheckHandler(()=>false);
   session.defaultSession.on('will-download',(event)=>event.preventDefault());
   const platform=async(action:string,p:any):Promise<unknown>=>{
    switch(action){
     case 'system.licenseReplace':requireAdmin(auth.getSession());return replaceLicense(app.getPath('userData'),activated);
     case 'system.info':return {read_only:!!activated.read_only,version:app.getVersion(),shop_id:activated.shop_id,shop_name:activated.shop_name,device_id:activated.device_id,local_bytes:profile.vault.usage(),cloud_bytes:null};
     case 'system.resetAllData':throw new DomainError('errors.forbidden');
     case 'report.export':{const chosen=await dialog.showSaveDialog(window!,{title:'Export to Excel / تصدير Excel',defaultPath:`${p.report}_${p.from}_${p.to}.xlsx`,filters:[{name:'Excel',extensions:['xlsx']}]});if(chosen.canceled||!chosen.filePath)return {cancelled:true};requireSession(auth.getSession());await reports.exportWorkbook(p,chosen.filePath);return {path:chosen.filePath};}
     case 'backup.create':{const chosen=await dialog.showSaveDialog(window!,{title:'Save full backup / حفظ نسخة احتياطية كاملة',defaultPath:`Atelier2_${todayCairo()}.at2backup`,filters:[{name:'Atelier backup',extensions:['at2backup']}]});if(chosen.canceled||!chosen.filePath)return {cancelled:true};const summary=await backups.create(chosen.filePath,{password:p.password});return {...summary,path:chosen.filePath};}
     case 'backup.inspect':{const chosen=await dialog.showOpenDialog(window!,{title:'Inspect backup / فحص نسخة احتياطية',properties:['openFile'],filters:[{name:'Atelier backup',extensions:['at2backup']}]});if(chosen.canceled||!chosen.filePaths[0])return {cancelled:true};const summary=await backups.inspect(chosen.filePaths[0],p.password);const token=randomUUID();restoreCandidates.clear();restoreCandidates.set(token,{path:chosen.filePaths[0],expires:Date.now()+600000});return {...summary,token};}
     case 'backup.restore':{const choice=restoreCandidates.get(p.token);if(!choice||choice.expires<Date.now())throw new DomainError('errors.backupSelectionExpired');const result=await backups.restore(choice.path,p.password);restoreCandidates.clear();setTimeout(()=>{exiting=true;app.relaunch();app.quit();},500);return result;}
     case 'item.photosImport':{
      business.execute('item.get',{id:p.itemId});const chosen=await dialog.showOpenDialog(window!,{title:'Import photos / استيراد صور',properties:['openFile','multiSelections'],filters:[{name:'Images',extensions:['jpg','jpeg','png','webp']}]});if(chosen.canceled)return {cancelled:true};requireSession(auth.getSession());
      const paths:{path:string;thumb_path:string}[]=[];try{for(const file of chosen.filePaths.slice(0,Math.max(0,settings.internal().photo_limit-Number((db.prepare('SELECT COUNT(*) n FROM item_photos WHERE item_id=?').get(p.itemId) as {n:number}).n)))){const stat=await fs.stat(file);if(stat.size>25*1024*1024)throw new DomainError('errors.imageTooLarge');const original=nativeImage.createFromPath(file);if(original.isEmpty())throw new DomainError('errors.invalidImage');const size=original.getSize();const resize=(max:number)=>Math.max(size.width,size.height)>max?original.resize(size.width>=size.height?{width:max}:{height:max}):original;const id=randomUUID();const path=`${id}.jpg`;const thumb_path=`${id}-thumb.jpg`;profile.vault.write('photos/'+path,resize(1600).toJPEG(78));profile.vault.write('photos/'+thumb_path,resize(320).toJPEG(75));paths.push({path,thumb_path});}const now=new Date().toISOString();db.transaction(()=>{for(const file of paths)db.prepare('INSERT INTO item_photos(item_id,path,thumb_path,created_at,updated_at) VALUES (?,?,?,?,?)').run(p.itemId,file.path,file.thumb_path,now,now);db.prepare('INSERT INTO audit_log(user_id,action,entity,entity_id,created_at,updated_at) VALUES (?,?,?,?,?,?)').run(auth.getSession()!.userId,'item.photosImport','items',p.itemId,now,now);}).immediate();}catch(error){for(const file of paths){profile.vault.remove('photos/'+file.path);profile.vault.remove('photos/'+file.thumb_path);}throw error;}return business.execute('item.get',{id:p.itemId});
     }
     case 'system.logoImport':{const chosen=await dialog.showOpenDialog(window!,{properties:['openFile'],filters:[{name:'Images',extensions:['jpg','jpeg','png']}]});if(chosen.canceled||!chosen.filePaths[0])return {cancelled:true};const logo=nativeImage.createFromPath(chosen.filePaths[0]);if(logo.isEmpty())throw new DomainError('errors.invalidImage');return settings.logo(logo.resize({width:320}).toDataURL());}
     case 'system.invoice':{const order=business.execute('order.get',{id:p.orderId}) as Entity;const receipt=p.receiptId?(order.ledger as Entity[]).find(x=>x.id===p.receiptId):undefined;if(p.receiptId&&!receipt)throw new DomainError('errors.notFound');return printing.invoice(order,settings.internal(),receipt,p.print);}
     case 'system.labels':return printing.labels(p.itemIds.map((id:number)=>business.execute('item.get',{id}) as Entity),p.print);
     case 'system.printRecovery':return printing.recovery(p.recoveryKey);
     default:throw new DomainError('errors.unknownAction');
    }
   };
   const router=new CommandRouter(db,auth,settings,business,reports,backups,platform,log);
   const mediaResult=(value:unknown):unknown=>{if(Array.isArray(value))return value.map(mediaResult);if(value&&typeof value==='object'){const object={...value} as Record<string,unknown>;if(typeof object.path==='string'&&typeof object.thumb_path==='string'){object.path=`atelier2-media://photos/${basename(object.path)}`;object.thumb_path=`atelier2-media://photos/${basename(object.thumb_path)}`;object.url=object.path;object.thumb_url=object.thumb_path;}for(const key of Object.keys(object))if(typeof object[key]==='object')object[key]=mediaResult(object[key]);return object;}return value;};
   ipcMain.handle('atelier:request',async(event,request)=>{if(event.sender!==window?.webContents||event.senderFrame!==window.webContents.mainFrame)return {ok:false,error:{key:'errors.forbidden',details:{}}};if(activated.read_only&&!allowedInReadOnly(String(request?.action)))return {ok:false,error:{key:'errors.readOnly',details:{}}};const result=await router.invoke(request);profile.save();if(result.ok&&request?.action==='auth.setup')profile.acknowledgeRecovery();return mediaResult(result);});
   const icon=nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAALUlEQVQ4T2N8vfLSfwY8gImBQjBqAH0NIKKG8TAAzBg1gNgGDBhAA0YNoP8BAKCdDKPXdNtVAAAAAElFTkSuQmCC');
   window=new BrowserWindow({width:1440,height:900,minWidth:1280,minHeight:720,title:'Atelier Manager 2',backgroundColor:'#F8F3EA',show:false,skipTaskbar:false,icon,webPreferences:{preload:join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,spellcheck:false}});
   Menu.setApplicationMenu(null);
   window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   window.webContents.on('will-navigate',event=>event.preventDefault());
   window.webContents.on('will-attach-webview',event=>event.preventDefault());
   window.webContents.on('render-process-gone',()=>log('renderer.exited'));
   window.on('close',event=>{if(!exiting&&settings.internal().minimize_to_tray&&tray){event.preventDefault();window?.hide();}});
   // Minimize uses the native Windows taskbar. Only Close may opt into tray mode.
   window.on('closed',()=>{window=null;if(!exiting)app.quit();});
   window.once('ready-to-show',showMainWindow);
   tray=new Tray(icon);tray.setToolTip('Atelier Manager 2');tray.setContextMenu(Menu.buildFromTemplate([{label:'Open / فتح',click:showMainWindow},{label:'Lock / قفل',click:()=>{auth.lock();showMainWindow();}},{type:'separator'},{label:'Exit / خروج',click:()=>app.quit()}]));tray.on('double-click',showMainWindow);
   await window.loadFile(join(__dirname,'..','dist','index.html'));
   
   const tick=()=>{if(router.restoring||activated.read_only)return;try{auth.getSession();const b=business as BusinessService&{remindersTick?:()=>Entity[]};const due=b.remindersTick?.()??[];for(const reminder of due){if(reminder.notified_at||reminder.read_at||reminder.due_date!==todayCairo())continue;if(Notification.isSupported()&&claimNotification(db,reminder.id)){new Notification({title:'Atelier Manager 2',body:settings.internal().language==='ar'?'يوجد تذكير جديد. افتحي مركز الإشعارات.':'A reminder is ready. Open the notification center.'}).show();}}}catch{log('reminder.failed');}void backups.runDaily().catch(()=>log('backup.automaticFailed'));};
   tick();const timer=setInterval(tick,60000);
   app.on('will-quit',()=>{clearInterval(timer);profile.close();tray?.destroy();});
   log('application.ready');
  }catch(error){log('startup.failed',error instanceof DomainError?error.key:'migrationOrStartup');dialog.showErrorBox('Atelier Manager / أتيليه',`Unable to open the local database. Existing files have been preserved.\nتعذر فتح قاعدة البيانات المحلية. تم الاحتفاظ بالملفات.\n${error instanceof Error?error.message:'Startup error'}`);app.quit();}
 });
}
