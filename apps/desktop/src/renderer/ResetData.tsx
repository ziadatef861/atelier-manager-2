import {useState} from 'react';
import {Trash2} from 'lucide-react';
import {invoke} from './api';
import {useI18n} from './i18n';
import {Button,ErrorNotice,Field,Modal} from './ui';

export function ResetData(){
 const {t}=useI18n();const [open,setOpen]=useState(false);
 return <section className="panel reset-section"><h2>{t('settings.resetTitle')}</h2><p>{t('settings.resetSummary')}</p><Button variant="secondary" className="reset-data-button" icon={<Trash2 size={18}/>} onClick={()=>setOpen(true)}>{t('settings.resetAll')}</Button>{open&&<ResetDialog onClose={()=>setOpen(false)}/>}</section>;
}
function ResetDialog({onClose}:{onClose:()=>void}){
 const {t}=useI18n();const [password,setPassword]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<unknown>();
 async function submit(event:React.FormEvent){event.preventDefault();if(busy||!confirmed||!password)return;setBusy(true);setError(undefined);try{await invoke('system.resetAllData',{password,confirmed:true});setPassword('');}catch(reason){setPassword('');setError(reason);setBusy(false);}}
 return <Modal title={t('settings.resetAll')} onClose={()=>{if(!busy)onClose();}}><form onSubmit={event=>void submit(event)}><p className="reset-warning">{t('settings.resetWarning')}</p><p>{t('settings.resetExternal')}</p><Field field={{key:'resetPassword',label:'settings.adminPassword',type:'password',required:true}} value={password} onChange={setPassword}/><Field field={{key:'confirmed',label:'settings.resetConfirm',type:'checkbox'}} value={confirmed} onChange={setConfirmed}/>{!!error&&<ErrorNotice error={error}/>}<div className="modal-actions"><Button type="button" variant="secondary" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button><Button type="submit" variant="secondary" className="reset-data-button" disabled={busy||!password||!confirmed}>{t(busy?'settings.resetting':'settings.resetAll')}</Button></div></form></Modal>;
}
