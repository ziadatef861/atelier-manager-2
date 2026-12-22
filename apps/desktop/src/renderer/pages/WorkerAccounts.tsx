import {useState} from 'react';
import {invoke,type Row} from '../api';
import {useI18n} from '../i18n';
import {Button,ErrorNotice,FormModal,useData} from '../ui';

export function WorkerAccounts(){
 const {t}=useI18n(),data=useData('auth.users');
 const [editing,setEditing]=useState<Row|null|undefined>(),[error,setError]=useState<unknown>();
 const [busy,setBusy]=useState(false);
 async function state(user:Row){setBusy(true);setError(undefined);try{await invoke('auth.workerState',{id:user.id,disabled:!user.disabled});data.reload();}catch(e){setError(e);}finally{setBusy(false);}}
 return <section className="panel"><h2>{t('auth.workers')}</h2><p>{t('auth.workerSyncHint')}</p>
  <Button onClick={()=>setEditing(null)}>{t('auth.addWorker')}</Button>
  {!!(error||data.error)&&<ErrorNotice error={error||data.error}/>}
  <table><thead><tr><th>{t('common.name')}</th><th>{t('auth.username')}</th><th>{t('common.status')}</th><th>{t('common.actions')}</th></tr></thead>
   <tbody>{(data.data??[]).filter((u:Row)=>u.role==='worker').map((u:Row)=><tr key={u.id}><td>{u.name}</td><td dir="ltr">{u.username}</td><td>{t(u.disabled?'auth.disabled':'auth.enabled')}</td><td><Button variant="secondary" onClick={()=>setEditing(u)}>{t('auth.resetWorker')}</Button> <Button variant="secondary" disabled={busy} onClick={()=>void state(u)}>{t(u.disabled?'auth.enable':'auth.disable')}</Button></td></tr>)}</tbody>
  </table>
  {editing!==undefined&&<FormModal title={t(editing?'auth.resetWorker':'auth.addWorker')} initial={editing??{}} fields={[...(!editing?[{key:'username',label:'auth.username',required:true,hint:'auth.usernameHint'}]:[]),{key:'name',label:'common.name',required:true},{key:'password',label:'auth.newPassword',type:'password',required:true,hint:'auth.passwordHint'}]} onClose={()=>setEditing(undefined)} onSubmit={async values=>{await invoke('auth.worker',{name:values.name,username:editing?.username??values.username,password:values.password});data.reload();}}/>}
 </section>;
}
