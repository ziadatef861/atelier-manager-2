import { SearchableSelect, type SelectOption } from './SearchableSelect';
import React, { Component, createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, LoaderCircle, Plus, Search, X } from 'lucide-react';
import { invoke, piasters, type Row } from './api';
import i18next, { useI18n } from './i18n';

export function errorText(error: unknown): string {
  const value = error as { key?: string; message?: string; details?: unknown };
  const key = value?.key ?? (value?.message && i18next.exists(value.message) ? value.message : 'errors.generic');
  return i18next.exists(key) ? String(i18next.t(key)) : String(i18next.t('errors.generic'));
}

export class ErrorBoundary extends Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="fatal"><AlertCircle size={40} /><h1>{i18next.t('errors.title')}</h1><p>{i18next.t('errors.fatal')}</p><button onClick={() => window.location.reload()}>{i18next.t('errors.reload')}</button></main>;
    return this.props.children;
  }
}

const ToastContext = createContext<(text: string, error?: boolean) => void>(() => undefined);
export function ToastProvider({ children }: React.PropsWithChildren) {
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((text: string, error = false) => { if (timer.current) clearTimeout(timer.current); setNotice({ text, error }); timer.current = setTimeout(() => setNotice(null), error ? 12000 : 4500); }, []);
  return <ToastContext.Provider value={notify}>{children}{notice && <div className={`toast ${notice.error ? 'error' : ''}`} role={notice.error ? 'alert' : 'status'}>{notice.error ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}<span>{notice.text}</span><button className="icon-button" aria-label={String(i18next.t('common.close'))} onClick={() => setNotice(null)}><X size={16} /></button></div>}</ToastContext.Provider>;
}
export const useToast = () => useContext(ToastContext);

export function useData<T = any>(action: string, payload: unknown = {}, revision = 0) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const serialized = JSON.stringify(payload);
  useEffect(()=>{const refresh=()=>setRetry(v=>v+1);window.addEventListener('atelier:changed',refresh);return ()=>window.removeEventListener('atelier:changed',refresh);},[]);
  useEffect(() => {
    let live = true;
    setLoading(true); setError(null);
    const timer=setTimeout(()=>{invoke<T>(action, JSON.parse(serialized)).then((value) => { if (live) setData(value); }).catch((reason) => { if (live) setError(reason); }).finally(() => { if (live) setLoading(false); });},JSON.parse(serialized)?.search?120:0);
    return () => { live = false;clearTimeout(timer); };
  }, [action, serialized, revision, retry]);
  return { data, loading, error, reload: () => setRetry((value) => value + 1), setData };
}

export function PageHeader({ title, subtitle, children }: React.PropsWithChildren<{ title: string; subtitle?: string }>) {
  return <header className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div><div className="heading-actions">{children}</div></header>;
}
export function Button({ children, variant = 'primary', icon, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; icon?: React.ReactNode }) {
  return <button {...props} className={`button ${variant} ${props.className ?? ''}`}>{icon}{children}</button>;
}
export function AddButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) { return <Button {...props} icon={<Plus size={17} />}>{children}</Button>; }
export function Empty({ title, hint, children }: React.PropsWithChildren<{ title?: string; hint?: string }>) {
  const { t } = useI18n();
  return <div className="empty-state"><div className="empty-flower">✳</div><h3>{title ?? t('common.empty')}</h3><p>{hint ?? t('common.emptyHint')}</p>{children}</div>;
}
export function Loading() { const { t } = useI18n(); return <div className="loading" role="status"><LoaderCircle className="spin" size={22} />{t('common.loading')}</div>; }
export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) { const { t } = useI18n(); return <div className="inline-error" role="alert"><AlertCircle size={20} /><span>{errorText(error)}</span>{retry && <Button variant="secondary" onClick={retry}>{t('common.retry')}</Button>}</div>; }
export function Status({ value }: { value: string }) { const { t } = useI18n(); return <span className={`status status-${value}`}>{i18next.exists(`status.${value}`) ? t(`status.${value}`) : value}</span>; }
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder?: string }) { const { t } = useI18n(); return <label className="search-box"><Search size={18} /><input type="search" value={value} placeholder={placeholder ?? t('common.search')} onChange={(event) => onChange(event.target.value)} aria-label={placeholder ?? t('common.search')} /></label>; }

const modalStack:string[]=[];
export function Modal({ title, children, onClose, wide = false }: React.PropsWithChildren<{ title: string; onClose: () => void; wide?: boolean }>) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const id = useId();
  useEffect(() => {
    modalStack.push(id);
    const previous = document.activeElement as HTMLElement | null;
    const current = ref.current;
    const first = current?.querySelector<HTMLElement>('input,select,textarea,button,[tabindex="0"]');
    first?.focus();
    function trap(event: KeyboardEvent) {
      if(modalStack.at(-1)!==id||event.defaultPrevented||current?.closest('[inert]'))return;
      if (event.key === 'Escape' && (event.target as HTMLElement)?.getAttribute('aria-expanded') === 'true') return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); closeRef.current(); }
      if (event.key !== 'Tab' || !current) return;
      const controls = Array.from(current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')).filter(el => el.offsetParent !== null);
      const firstControl = controls[0]; const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === firstControl) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); firstControl?.focus(); }
    }
    document.addEventListener('keydown', trap, true);
    return () => { document.removeEventListener('keydown', trap, true);const index=modalStack.indexOf(id);if(index>=0)modalStack.splice(index,1);previous?.focus(); };
  }, [id]);
  return <div className="modal-backdrop"><div ref={ref} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id}><div className="modal-heading"><h2 id={id}>{title}</h2><button className="icon-button" onClick={onClose} aria-label={String(i18next.t('common.close'))}><X size={21} /></button></div>{children}</div></div>;
}

export type FieldDef = { key: string; label: string; type?: 'text' | 'password' | 'money' | 'number' | 'date' | 'datetime-local' | 'time' | 'month' | 'textarea' | 'select' | 'checkbox' | 'json' | 'percent'; required?: boolean; options?: SelectOption[]; searchable?: boolean; hint?: string; min?: number; max?: number; nullable?: boolean; wide?: boolean; readOnly?: boolean };
export function Field({ field, value, onChange }: { field: FieldDef; value: any; onChange: (value: any) => void }) {
  const { t } = useI18n(); const id = useId();
  if (field.type === 'checkbox') return <label className="field checkbox-field"><input type="checkbox" checked={Boolean(value)} onChange={event => onChange(event.target.checked)} />{t(field.label)}</label>;
  const common = { id, required: field.required, value: value ?? '', readOnly: field.readOnly, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(event.target.value) };
  return <div className={`field ${field.wide ? 'span-two' : ''}`}><label htmlFor={id}>{t(field.label)}{field.required && <span aria-hidden="true"> *</span>}</label>{field.type === 'select' && field.searchable ? <SearchableSelect id={id} value={value ?? ''} options={field.options ?? []} onChange={onChange} required={field.required} readOnly={field.readOnly} /> : field.type === 'select' ? <select {...common}><option value="">{t('common.select')}</option>{field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : field.type === 'textarea' || field.type === 'json' ? <textarea {...common} rows={3} /> : <input {...common} type={field.type === 'money' || field.type === 'percent' ? 'text' : field.type || 'text'} inputMode={field.type === 'money' || field.type === 'percent' ? 'decimal' : field.type === 'number' ? 'numeric' : undefined} min={field.min} max={field.max} autoComplete={field.type === 'password' ? 'new-password' : 'off'} dir={['money', 'number', 'date', 'datetime-local', 'time', 'month', 'percent'].includes(field.type ?? '') ? 'ltr' : undefined} />}{field.hint && <small>{t(field.hint)}</small>}</div>;
}

export function FormModal({ title, fields, initial = {}, onSubmit, onClose, hint, submitLabel }: { title: string; fields: FieldDef[]; initial?: Record<string, any>; onSubmit: (values: Record<string, any>) => Promise<void>; onClose: () => void; hint?: string; submitLabel?: string }) {
  const { t } = useI18n();
  const [values, setValues] = useState<Record<string, any>>(() => Object.fromEntries(fields.map(field => [field.key, field.type === 'money' && initial[field.key] !== undefined && initial[field.key] !== null ? (initial[field.key] / 100).toFixed(2) : field.type === 'percent' && initial[field.key] !== undefined ? String(initial[field.key] / 100) : field.type === 'json' ? JSON.stringify(initial[field.key] ?? {}) : initial[field.key] ?? (field.type === 'checkbox' ? false : '')])));
  const [busy, setBusy] = useState(false); const [error, setError] = useState<unknown>(null);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      const result: Record<string, any> = {};
      for (const field of fields) {
        const value = values[field.key];
        if ((value === '' || value === undefined) && !field.required) { if (field.nullable) result[field.key] = null; continue; }
        if (field.type === 'money' || field.type === 'percent') { result[field.key] = piasters(value); }
        else if (field.type === 'number' || (field.type === 'select' && field.options?.some(option => typeof option.value === 'number'))) result[field.key] = Number(value);
        else if (field.type === 'json') result[field.key] = JSON.parse(value);
        else result[field.key] = value;
      }
      await onSubmit(result); window.dispatchEvent(new Event('atelier:changed')); onClose();
    } catch (reason) { setError(reason); } finally { setBusy(false); }
  }
  return <Modal title={title} onClose={onClose}><form onSubmit={event => void submit(event)}>{hint && <p className="modal-hint">{hint}</p>}<div className="form-grid">{fields.map(field => <Field key={field.key} field={field} value={values[field.key]} onChange={value => setValues(previous => ({ ...previous, [field.key]: value }))} />)}</div>{!!error && <ErrorNotice error={error} />}<div className="modal-actions"><Button type="button" variant="secondary" onClick={onClose} disabled={busy}>{t('common.cancel')}</Button><Button type="submit" disabled={busy}>{busy ? t('common.loading') : submitLabel ?? t('common.save')}</Button></div></form></Modal>;
}

export function DataTable({ columns, rows, onRow, emptyHint }: { columns: { key: string; label: string; render?: (row: Row) => React.ReactNode }[]; rows: Row[]; onRow?: (row: Row) => void; emptyHint?: string }) {
  if (!rows.length) return <Empty hint={emptyHint} />;
  return <div className="table-scroll"><table><thead><tr>{columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id ?? index}>{columns.map((column, columnIndex) => <td key={column.key}>{columnIndex === 0 && onRow ? <button className="table-link" onClick={() => onRow(row)}>{column.render?.(row) ?? String(row[column.key] ?? '—')}</button> : column.render?.(row) ?? String(row[column.key] ?? '—')}</td>)}</tr>)}</tbody></table></div>;
}

export function cleanPayload(value: Record<string, unknown>) { return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== '' && item !== undefined)); }

