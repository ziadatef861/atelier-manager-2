import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { invoke, itemName, type Row } from './api';
import { useI18n } from './i18n';
import { Button, ErrorNotice, Modal } from './ui';

export function DeleteItemsModal({ items, onClose, onDeleted }: { items: Row[]; onClose: () => void; onDeleted: (ids: number[]) => void }) {
  const { t, language } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const pending = useRef(false);
  async function remove() {
    if (pending.current) return;
    pending.current = true; setBusy(true); setError(null);
    try {
      const result = await invoke<{ ids: number[] }>('item.delete', { ids: items.map(item => item.id), confirmed: true });
      window.dispatchEvent(new CustomEvent('atelier:items-deleted', { detail: result.ids }));
      onDeleted(result.ids);
    } catch (reason) { setError(reason); }
    finally { pending.current = false; setBusy(false); }
  }
  return <Modal title={t(items.length === 1 ? 'catalogue.deleteItem' : 'catalogue.deleteSelected')} onClose={() => { if (!pending.current) onClose(); }}>
    <p className="delete-warning">{t('catalogue.deleteWarning', { count: items.length })}</p>
    <ul className="delete-item-list">{items.map(item => <li key={item.id}><strong dir="ltr">{item.code}</strong><span>{itemName(item, language)}</span></li>)}</ul>
    <p className="modal-hint">{t('catalogue.deleteHistory')}</p>
    {!!error && <ErrorNotice error={error} />}
    {(error as { details?: { code?: string } })?.details?.code && <p className="delete-warning" dir="ltr">{(error as { details: { code: string } }).details.code}</p>}
    <div className="modal-actions"><Button type="button" variant="secondary" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button><Button type="button" variant="danger" icon={<Trash2 size={17} />} disabled={busy || !items.length} onClick={() => void remove()}>{t(busy ? 'common.loading' : 'catalogue.confirmDelete')}</Button></div>
  </Modal>;
}
