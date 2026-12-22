import { contextBridge, ipcRenderer } from 'electron';
import { allSchemas, type IPCResponse } from '../shared/desktop-contracts';
contextBridge.exposeInMainWorld('atelier',Object.freeze({
 async invoke(action:string,payload:unknown={}){
  const schema=allSchemas[action];
  if(!schema)throw Object.assign(new Error('errors.unknownAction'),{key:'errors.unknownAction',details:{}});
  const parsed=schema.safeParse(payload);
  if(!parsed.success)throw Object.assign(new Error('errors.validation'),{key:'errors.validation',details:{fields:parsed.error.issues.map(x=>x.path.join('.'))}});
  const response=await ipcRenderer.invoke('atelier:request',{action,payload:parsed.data}) as IPCResponse;
  if(!response.ok)throw Object.assign(new Error(response.error.key),response.error);
  return response.data;
 }
}));
