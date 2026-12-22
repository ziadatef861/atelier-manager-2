import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, ChartNoAxesCombined, ChevronRight, CircleHelp, ClipboardList, Flower2, House, LockKeyhole, PackageOpen, ReceiptText, ScanLine, Settings2, ShieldCheck, Users, Wallet } from 'lucide-react';
import { invoke, type AuthState, type Session } from './api';
import { useI18n } from './i18n';
import { AuthScreen } from './Auth';
import { ErrorNotice, Loading, ToastProvider } from './ui';
import { Dashboard } from './pages/Dashboard';
import { Catalogue, ScanModal } from './pages/Catalogue';
import { Customers } from './pages/Customers';
import { Orders } from './pages/Orders';
import { Calendar } from './pages/Calendar';
import { Tasks, Expenses } from './pages/Operations';
import { Reports, SettingsHub } from './pages/Administration';
import { WedgeScanner } from './scanner';

const navigation = [
  { key: 'dashboard', icon: House }, { key: 'catalogue', icon: PackageOpen }, { key: 'calendar', icon: CalendarDays }, { key: 'customers', icon: Users }, { key: 'orders', icon: ReceiptText }, { key: 'tasks', icon: ClipboardList },
  { key: 'expenses', icon: Wallet }, { key: 'reports', icon: ChartNoAxesCombined }, { key: 'settings', icon: Settings2 },
];

export function App() { return <ToastProvider><Workspace /></ToastProvider>; }
function Workspace() {
  const { t, language, toggle } = useI18n();
  const recoveryVisible=useRef(false);
  const [maintenance,setMaintenance]=useState(false);const [resetting,setResetting]=useState(false);
  useEffect(()=>{const update=(event:Event)=>{const active=!!(event as CustomEvent).detail;setMaintenance(active);setResetting((event as CustomEvent).detail==='reset');if(!active)setAuth(previous=>previous?{...previous,maintenance:false}:previous);};window.addEventListener('atelier:maintenance',update);return()=>window.removeEventListener('atelier:maintenance',update);},[]);
  const [auth, setAuth] = useState<AuthState | null>(null); const [authError, setAuthError] = useState<unknown>(null);
  const [session, setSession] = useState<Session | null>(null); const [page, setPage] = useState('dashboard');
  const [scan, setScan] = useState<string | null>(null); const [revision, setRevision] = useState(0);
  const refreshAuth = useCallback(async () => {
    if(recoveryVisible.current)return;
    try { const value = await invoke<AuthState>('auth.status');if(recoveryVisible.current)return; setAuth(value); setAuthError(null); if (value.session) setSession(value.session); }
    catch (error) { setAuthError(error); }
  }, []);
  useEffect(() => { void refreshAuth(); }, [refreshAuth]);
  useEffect(() => { if (!session) return; const timer=setInterval(() => { void refreshAuth(); },10000);return ()=>clearInterval(timer); }, [refreshAuth,session?.userId]);
  useEffect(() => {
    if (!session || auth?.locked || maintenance || auth?.maintenance) return;
    let lastActivity = 0;
    const scanner = new WedgeScanner();
    let lastKey=0;
    let snapshot:{element:HTMLInputElement|HTMLTextAreaElement;value:string;start:number|null;end:number|null}|null=null;
    const activity = () => { if (Date.now() - lastActivity > 12000) { lastActivity = Date.now(); void invoke('auth.activity').catch(() => undefined); } };
    const keyboard = (event: KeyboardEvent) => {
      activity();
      const time=performance.now();const target=event.target;
      if (target instanceof HTMLElement && (target.getAttribute('role') === 'combobox' || target.getAttribute('type') === 'search') && !(event.ctrlKey || event.metaKey)) { scanner.feed('Escape', time); snapshot=null; return; }
      if(event.key.length===1&&(time-lastKey>65||!snapshot))snapshot=target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement?{element:target,value:target.value,start:target.selectionStart,end:target.selectionEnd}:null;
      lastKey=time;
      const result = scanner.feed(event.key, performance.now(), event.altKey || event.ctrlKey || event.metaKey);
      if (result) { event.preventDefault(); event.stopPropagation();
        if(snapshot&&snapshot.element===target){const {element,value,start,end}=snapshot;const prototype=element instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(prototype,'value')!.set!.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}));if(start!==null&&end!==null)element.setSelectionRange(start,end);}
        snapshot=null;setScan(result); }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setScan(''); }
    };
    document.addEventListener('keydown', keyboard, true); document.addEventListener('pointerdown', activity); document.addEventListener('pointermove', activity);
    return () => { document.removeEventListener('keydown', keyboard, true); document.removeEventListener('pointerdown', activity); document.removeEventListener('pointermove', activity); };
  }, [session, auth?.locked,maintenance,auth?.maintenance]);
  const [appVersion,setAppVersion]=useState('');const [readOnly,setReadOnly]=useState(false);
  useEffect(()=>{void invoke<{version:string;read_only:boolean}>('system.info').then(v=>{setAppVersion(v.version);setReadOnly(v.read_only);}).catch(()=>undefined);},[]);
  const visibleNav = navigation;
  const changed = useCallback(() => setRevision(previous => previous + 1), []);
  const closeScan = useCallback(() => setScan(null), []);
  const authenticated = useCallback(() => { recoveryVisible.current=false; void refreshAuth(); }, [refreshAuth]);
  if (!auth) return authError ? <div className="fatal"><ErrorNotice error={authError} retry={() => void refreshAuth()} /></div> : <Loading />;

  if (!auth.initialized || (!session && !auth.session)) return <AuthScreen state={auth} onAuthenticated={authenticated} onKeyShown={()=>{recoveryVisible.current=true;}} />;
  const currentSession = session!;
  const props = { session: currentSession, revision, onChanged: changed };
  return <>
    <div className="app-layout" aria-hidden={auth.locked || maintenance || auth.maintenance || undefined} inert={auth.locked || maintenance || auth.maintenance || undefined}>
      <aside className="sidebar">
        <div className="brand"><div className="brand-symbol"><Flower2 size={27} strokeWidth={1.3} /></div><div><strong>Atelier</strong><span>MANAGER</span></div></div>
        <div className="sidebar-label">{t('app.workspace')}</div>
        <nav aria-label={t('app.workspace')}>{visibleNav.map(({ key, icon: Icon }) => <button key={key} className={`nav-item ${page === key ? 'active' : ''}`} aria-current={page === key ? 'page' : undefined} onClick={() => setPage(key)}><Icon size={19} strokeWidth={1.7} /><span>{t(`nav.${key}`)}</span>{page === key && <span className="nav-dot" />}</button>)}</nav>
        <div className="sidebar-footer"><div className="offline"><span className="online-dot" />{t('app.offline')}</div><div className="account"><span className="avatar">{currentSession.name.slice(0, 1).toUpperCase()}</span><div><strong>{currentSession.name}</strong><span>{t(currentSession.role === 'admin' ? 'auth.admin' : 'auth.worker')}</span></div><button className="icon-button" onClick={() => { void invoke('auth.lock').then(refreshAuth); }} aria-label={t('auth.lock')} title={t('auth.lock')}><LockKeyhole size={18} /></button></div></div>
      </aside>
      <div className="main-area"><header className="topbar"><div className="breadcrumb"><span>{t('app.name')}</span><ChevronRight size={13} className="directional" /><strong>{t(`nav.${page}`)}</strong></div><div className="topbar-actions"><button className="scan-shortcut" onClick={() => setScan('')}><ScanLine size={18} />{t('dashboard.scan')}<kbd>Ctrl K</kbd></button><span className="topbar-divider" /><button className="language-switch" onClick={toggle}>{language === 'ar' ? 'English' : 'العربية'}</button><button className="icon-button" onClick={() => setPage('tasks')} aria-label={t('tasks.notifications')}><Bell size={20} /></button></div></header>
        <main className="page-content" key={currentSession.role}><p role="status" className="panel">{t('sync.notConnected')}</p>{readOnly&&<p role="alert" className="inline-error">{t('errors.readOnly')}</p>}
          {page === 'dashboard' && <Dashboard {...props} navigate={setPage} scan={() => setScan('')} />}
          {page === 'catalogue' && <Catalogue {...props} />}
          {page === 'customers' && <Customers {...props} />}
          {page === 'orders' && <Orders {...props} />}
          {page === 'calendar' && <Calendar {...props} />}
          {page === 'tasks' && <Tasks {...props} />}
          {page === 'expenses' && <Expenses {...props} />}
          {page === 'reports' && <Reports {...props} />}
          {['settings','backups','audit'].includes(page) && <SettingsHub {...props} />}
        </main>
        <footer className="app-footer"><ShieldCheck size={13} />{t('common.safe')}<CircleHelp size={13} /><span>Atelier Manager · {appVersion}</span></footer>
      </div>
      {scan !== null && <ScanModal code={scan} onClose={closeScan} {...props} />}
    </div>
    {(maintenance||auth.maintenance)&&<div className="lock-overlay" role="status"><div className="auth-panel">{t(resetting?'settings.resetting':'errors.maintenance')}</div></div>}{auth.locked && <AuthScreen state={auth} onAuthenticated={authenticated} onKeyShown={()=>{recoveryVisible.current=true;}} overlay />}
  </>;
}

export type PageProps = { session: Session; revision: number; onChanged: () => void };

