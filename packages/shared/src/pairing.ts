import {createPublicKey,verify} from 'node:crypto';
import {canonical} from './license';
export const pairingMessage=(code:string,device:string,username:string)=>Buffer.from(canonical({protocol:1,purpose:'worker-pairing',code,device_id:device,username:username.toLowerCase()}));
export const loginMessage=(challenge:string,device:string,username:string)=>Buffer.from(canonical({protocol:1,purpose:'device-login',challenge,device_id:device,username:username.toLowerCase()}));
export function verifyLoginProof(publicKey:string,signature:string,challenge:string,device:string,username:string){
 const key=createPublicKey(publicKey);
 if(key.asymmetricKeyType!=='ed25519'||!verify(null,loginMessage(challenge,device,username),key,Buffer.from(signature,'base64')))throw new Error('Device proof rejected');
}
export function verifyPairingProof(publicKey:string,signature:string,code:string,device:string,username:string){
 const key=createPublicKey(publicKey);
 if(key.asymmetricKeyType!=='ed25519'||!verify(null,pairingMessage(code,device,username),key,Buffer.from(signature,'base64')))throw new Error('Device proof rejected');
}
