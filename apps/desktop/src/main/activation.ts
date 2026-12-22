import {app,dialog,safeStorage} from 'electron';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createPublicKey} from 'node:crypto';
import {atomicWrite} from '../../../../packages/shared/src/vault';
import {newDevice,verifyLicense,type Signed,type License} from '../../../../packages/shared/src/license';
export interface Activation {shop_id:string;shop_name:string;device_id:string;device_public_key:string;device_private_key:string;license:Signed<License>;read_only?:boolean}
export async function replaceLicense(root:string,current:Activation){
 const chosen=await dialog.showOpenDialog({title:'Replace shop license / استبدال ترخيص الأتيليه',properties:['openFile'],filters:[{name:'Signed license',extensions:['json','at2license']}]});
 if(chosen.canceled||!chosen.filePaths[0])return {cancelled:true};
 const envelope=JSON.parse(readFileSync(chosen.filePaths[0],'utf8')) as Signed<License>;
 const license=verifyLicense(envelope,readFileSync(join(app.getAppPath(),'build/issuer-public.pem'),'utf8'),current.shop_id);
 const next={...current,shop_name:license.shop_name,license:envelope,read_only:false};
 atomicWrite(join(root,'activation.json'),Buffer.from(JSON.stringify(next)));Object.assign(current,next);
 return {reactivated:true};
}
export async function activation(root:string):Promise<Activation>{
 const file=join(root,'activation.json');
 if(!safeStorage.isEncryptionAvailable())throw new Error('Windows key protection unavailable');
 const publicKey=readFileSync(join(app.getAppPath(),'build/issuer-public.pem'),'utf8');
 if(existsSync(file)){
  const saved=JSON.parse(readFileSync(file,'utf8')) as Activation;
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(saved.shop_id)||!/^[a-f0-9-]{36}$/i.test(saved.device_id))throw new Error('Activation identity mismatch');
  try{const license=verifyLicense(saved.license,publicKey,saved.shop_id);saved.shop_name=license.shop_name;saved.read_only=false;}
  catch{saved.read_only=true;}
  const privateKey=safeStorage.decryptString(Buffer.from(saved.device_private_key,'base64'));
  if(createPublicKey(privateKey).export({type:'spki',format:'pem'}).toString()!==saved.device_public_key)throw new Error('Device key mismatch');
  return saved;
 }
 const chosen=!app.isPackaged&&process.env.ATELIER_TEST_LICENSE_FILE?{canceled:false,filePaths:[process.env.ATELIER_TEST_LICENSE_FILE]}:await dialog.showOpenDialog({title:'Activate Atelier Manager 2 — select signed license / اختر الترخيص',properties:['openFile'],filters:[{name:'Signed license',extensions:['json','at2license']}]});
 if(chosen.canceled||!chosen.filePaths[0])throw new Error('Activation cancelled; no shop data was changed');
 const envelope=JSON.parse(readFileSync(chosen.filePaths[0],'utf8')) as Signed<License>;
 const license=verifyLicense(envelope,publicKey);
 const device=newDevice(),value:Activation={shop_id:license.shop_id,shop_name:license.shop_name,device_id:device.id,device_public_key:device.publicKey,device_private_key:safeStorage.encryptString(device.privateKey).toString('base64'),license:envelope};
 atomicWrite(file,Buffer.from(JSON.stringify(value)));return value;
}
