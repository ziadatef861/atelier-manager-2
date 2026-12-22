import { useState } from 'react';
import { ArrowRight, KeyRound, LockKeyhole, Printer, ShieldCheck } from 'lucide-react';
import { invoke, type AuthState } from './api';
import { Button, ErrorNotice, Field } from './ui';
import { useI18n } from './i18n';

export function AuthScreen({ state, onAuthenticated, onKeyShown, overlay = false }: { state: AuthState; onAuthenticated: () => void; onKeyShown?:()=>void; overlay?: boolean }) {
  const { t, language, toggle } = useI18n();
  const [recovery, setRecovery] = useState(false);
  const [values, setValues] = useState({ name: '', username: '', password: '', confirm: '', role: state.session?.role ?? 'admin', recoveryKey: '' });
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null); const [busy, setBusy] = useState(false);
  const setup = !state.initialized;
  const update = (field: keyof typeof values) => (value: string) => setValues(previous => ({ ...previous, [field]: value }));
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(null); setBusy(true);
    try {
      if ((setup || recovery) && values.password !== values.confirm) throw new Error('auth.mismatch');
      const result = await invoke(setup ? 'auth.setup' : recovery ? 'auth.recover' : 'auth.login', setup ? { name: values.name, username:values.username, password: values.password } : recovery ? { recoveryKey: values.recoveryKey, password: values.password } : { username:values.username, password: values.password });
      if (result.recoveryKey) {onKeyShown?.();setKey(result.recoveryKey);} else onAuthenticated();
      setValues(previous => ({ ...previous, password: '', confirm: '', recoveryKey: '' }));
    } catch (reason) { setError(reason); } finally { setBusy(false); }
  }
  return <div className={overlay ? 'lock-overlay' : 'auth-shell'} role={overlay ? 'dialog' : undefined} aria-modal={overlay || undefined}>
    {!overlay && <div className="auth-story"><div className="brand-mark">A<span>✳</span></div><p className="eyebrow">ATELIER MANAGER</p><h1>{t('app.tagline')}</h1><div className="auth-illustration"><div className="arch arch-one" /><div className="arch arch-two" /><span className="flower large">✳</span><span className="flower small">✳</span></div><p className="offline-caption"><ShieldCheck size={17} />{t('app.offline')}</p></div>}
    <div className="auth-panel"><button className="language-switch" onClick={toggle}>{language === 'ar' ? 'English' : 'العربية'}</button><div className="auth-card">
      <div className="auth-icon">{key ? <KeyRound size={27} /> : <LockKeyhole size={27} />}</div>
      {key ? <><h1>{t('auth.keepKey')}</h1><p>{t('auth.keyHint')}</p><div className="recovery-key" dir="ltr">{key}</div><Button variant="secondary" icon={<Printer size={18} />} onClick={() => { void invoke('system.printRecovery', { recoveryKey: key }).catch(setError); }}>{t('auth.printKey')}</Button><Button onClick={onAuthenticated}>{t('auth.savedKey')}</Button></> : <><h1>{t(setup ? 'auth.setup' : recovery ? 'auth.recoveryTitle' : overlay ? 'auth.locked' : 'auth.login')}</h1><p>{t(setup ? 'auth.setupHint' : overlay ? 'auth.unsaved' : 'auth.loginHint')}</p><form onSubmit={event => void submit(event)}>
        {setup && <Field field={{ key: 'name', label: 'auth.name', required: true }} value={values.name} onChange={update('name')} />}
        {!recovery && <Field field={{key:'username',label:'auth.username',required:true,hint:'auth.usernameHint'}} value={values.username} onChange={update('username')}/>}
        {recovery && <Field field={{ key: 'recoveryKey', label: 'auth.recoveryKey', required: true }} value={values.recoveryKey} onChange={update('recoveryKey')} />}
        <Field field={{ key: 'password', label: recovery ? 'auth.newPassword' : 'auth.password', type: 'password', required: true, hint: setup || recovery ? 'auth.passwordHint' : undefined }} value={values.password} onChange={update('password')} />
        {(setup || recovery) && <Field field={{ key: 'confirm', label: 'auth.confirmPassword', type: 'password', required: true }} value={values.confirm} onChange={update('confirm')} />}
        <Button type="submit" disabled={busy} icon={<ArrowRight size={18} className="directional" />}>{busy ? t('common.loading') : t(setup ? 'auth.create' : recovery ? 'auth.reset' : 'auth.unlock')}</Button>
      </form>{!setup && <button className="text-button" onClick={() => { setRecovery(previous => !previous); setError(null); }}>{t(recovery ? 'common.back' : 'auth.recovery')}</button>}</>}
      {!!error && <ErrorNotice error={error} />}
    </div></div>
  </div>;
}
