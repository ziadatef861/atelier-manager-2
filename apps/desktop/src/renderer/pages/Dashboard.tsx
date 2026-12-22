import { useState } from 'react';
import { OrderDetail } from './Orders';
import { ArrowUpRight, CalendarDays, Check, Flower2, PackageCheck, ScanLine, Shirt, Sparkles } from 'lucide-react';
import type { PageProps } from '../App';
import { asRows, dateText, itemName, today } from '../api';
import { useI18n } from '../i18n';
import { Button, Empty, ErrorNotice, Loading, PageHeader, Status, useData } from '../ui';

export function Dashboard({ session, revision, navigate, scan, onChanged }: PageProps & { navigate: (page: string) => void; scan: () => void }) {
  const { t, language } = useI18n(); const [orderId, setOrderId] = useState<number | null>(null);
  const result = useData('dashboard.get', {}, revision);
  const tasks = useData('task.list', { status: 'pending' }, revision);
  const inventoryCount = result.data?.counts?.total??0;
  const counts = [
    { label: 'dashboard.available', value: result.data?.counts?.available??0, icon: PackageCheck, color: 'sage' },
    { label: 'dashboard.rented', value: result.data?.counts?.rented_out??0, icon: Shirt, color: 'pink' },
    { label: 'dashboard.laundry', value: result.data?.counts?.at_laundry??0, icon: Sparkles, color: 'latte' },
    { label: 'dashboard.due', value: asRows(result.data?.returns).length, icon: CalendarDays, color: 'blue' },
  ];
  const upcoming: import("../api").Row[] = [...asRows(result.data?.pickups).map(row => ({ ...row, type: 'rental' })), ...asRows(result.data?.appointments).map(row => ({ ...row, type: 'fitting' }))];
  return <>
    <PageHeader title={t('app.welcome', { name: session.name.split(' ')[0] })} subtitle={t('app.subtitle')}><Button icon={<ScanLine size={17} />} onClick={scan}>{t('dashboard.scan')}</Button></PageHeader>
    {session.role === 'admin' && <BackupNotice revision={revision} />}
    <div className="date-eyebrow">{new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' }).format(new Date())}</div>
    {!!result.error && <ErrorNotice error={result.error} retry={result.reload} />}
    <div className="stat-grid">{counts.map(({ label, value, icon: Icon, color }) => <div className="stat-card" key={label}><div className={`stat-icon ${color}`}><Icon size={22} strokeWidth={1.6} /></div><span>{t(label)}</span><strong>{result.loading ? '—' : value}</strong><div className="stat-line" /></div>)}</div>
    <div className="dashboard-grid"><section className="panel upcoming-panel"><div className="panel-heading"><div><p className="eyebrow">{t('app.today')}</p><h2>{t('dashboard.upcoming')}</h2></div><button className="circle-button" onClick={() => navigate('calendar')} aria-label={t('nav.calendar')}><ArrowUpRight size={20} className="directional" /></button></div>{result.loading ? <Loading /> : upcoming.length ? <div className="agenda-list">{upcoming.slice(0, 7).map((row, index) => <div className="agenda-row" key={`${row.type}-${row.id ?? index}`}><div className="agenda-date"><strong>{dateText(row.pickup_date ?? row.start_at ?? today()).slice(0, 2)}</strong><span>{t(`calendar.${row.type}`)}</span></div><div><strong>{row.customer_name ?? itemName(row, language) ?? row.invoice_no}</strong><span>{row.code ?? row.invoice_no ?? row.start_at?.slice(11)}</span></div><Status value={row.line_status ?? row.status ?? 'scheduled'} /></div>)}</div> : <Empty title={t('calendar.noEvents')} hint={t('dashboard.guideHint')}><Button variant="secondary" onClick={() => navigate('orders')}>{t('dashboard.newOrder')}</Button></Empty>}</section>
      <section className="panel task-panel"><div className="panel-heading"><h2>{t('dashboard.tasks')}</h2><span className="count-pill">{asRows(tasks.data).length}</span></div>{asRows(tasks.data).length ? <div className="task-preview">{asRows(tasks.data).slice(0, 6).map(row => <button key={row.id} onClick={() => navigate('tasks')}><span className="task-check"><Check size={13} /></span><span><strong>{row.title || t(`enum.${row.type}`)}</strong><small>{dateText(row.due_date)}</small></span>{row.due_date < today() && <span className="overdue-dot" />}</button>)}</div> : <div className="tasks-clear"><Flower2 size={42} strokeWidth={1.1} /><p>{t('common.empty')}</p><small>{t('dashboard.guideHint')}</small></div>}<Button variant="quiet" onClick={() => navigate('tasks')}>{t('nav.tasks')}<ArrowUpRight size={16} className="directional" /></Button></section>
    </div>
    {asRows(result.data?.sales).length > 0 && <section className="panel sold-panel"><div className="panel-heading"><div><h2>{t('dashboard.sales')}</h2><p>{t('dashboard.salesHint')}</p></div><span className="count-pill">{asRows(result.data?.sales).length}</span></div><div className="sold-sales-list">{asRows(result.data?.sales).map(row => <button type="button" className="sold-sale-row" key={row.id} onClick={() => setOrderId(row.order_id)}><span><strong>{row.code} · {itemName(row, language)}</strong><small>{row.customer_name} · {row.invoice_no}</small></span><Status value={row.line_status === 'reserved' ? 'sold_pending' : 'sold'} /></button>)}</div></section>}
    {orderId && <OrderDetail session={session} revision={revision} onChanged={onChanged} id={orderId} onClose={() => setOrderId(null)} />}
    <section className="collection-banner"><div className="banner-flower"><Flower2 size={78} strokeWidth={0.85} /></div><div><p className="eyebrow">{t('dashboard.guide')}</p><h2>{t(inventoryCount ? 'catalogue.subtitle' : 'dashboard.empty')}</h2><p>{t(inventoryCount ? 'dashboard.guideHint' : 'dashboard.emptyHint')}</p></div><Button variant="secondary" onClick={() => navigate('catalogue')}>{t('dashboard.collection')}<ArrowUpRight size={17} className="directional" /></Button></section>
  </>;
}

function BackupNotice({revision}: {revision:number}) {
 const {t}=useI18n();const backup=useData('backup.status',{},revision);
 return backup.data?.stale ? <div className="inline-error">{t('backup.stale',{days:backup.data.stale_days})}</div> : null;
}
