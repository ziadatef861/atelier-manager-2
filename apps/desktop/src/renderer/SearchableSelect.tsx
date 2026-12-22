import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { normalizeSearch } from '../shared/normalization';
import { useI18n } from './i18n';

export type SelectOption = { value: string | number; label: string; searchText?: string };

/** Input text is only a filter. Only choosing an option changes the stored ID. */
export function SearchableSelect({ id, value, options, onChange, required, readOnly }: { id: string; value: string | number; options: SelectOption[]; onChange: (value: string) => void; required?: boolean; readOnly?: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selected = options.find(option => String(option.value) === String(value));
  const matches = options.filter(option => normalizeSearch(`${option.label} ${option.searchText ?? ''}`).includes(normalizeSearch(query)));
  const shown = matches.slice(0, 80);
  const entries = !required && !query ? [{ value: '', label: t('common.select') }, ...shown] : shown;
  function close() { setOpen(false); setQuery(''); setActive(0); }
  function choose(option: SelectOption) { onChange(String(option.value)); close(); input.current?.focus(); }
  useEffect(() => { if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active, id, open]);
  useEffect(() => { input.current?.setCustomValidity(required && !selected ? t('common.chooseResult') : ''); }, [required, selected, t]);
  return <div ref={root} className="search-select" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) close(); }}>
    <div className="search-select-control">
      <input ref={input} id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-options`} aria-activedescendant={open && entries[active] ? `${id}-option-${active}` : undefined} autoComplete="off" required={required} readOnly={readOnly} value={open ? query : selected?.label ?? ''} placeholder={t('common.searchSelect')} onFocus={() => { if (!readOnly) { setOpen(true); setQuery(''); } }} onClick={() => { if (!readOnly) setOpen(true); }} onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true); }} onKeyDown={event => {
        if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); close(); }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(true); setActive(previous => Math.max(0, Math.min(entries.length - 1, previous + (event.key === 'ArrowDown' ? 1 : -1)))); }
        if (event.key === 'Enter' && open) { event.preventDefault(); if (entries[active]) choose(entries[active]); }
        if (event.key === 'Tab') close();
      }} />
      <ChevronDown size={16} aria-hidden="true" />
    </div>
    {open && <div className="search-select-popup"><div id={`${id}-options`} role="listbox" aria-labelledby={id}>{entries.map((option, index) => <button type="button" tabIndex={-1} role="option" aria-selected={String(option.value) === String(value)} id={`${id}-option-${index}`} className={index === active ? 'active' : ''} key={option.value} onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>{option.label}</button>)}</div>{!matches.length && <p role="status">{t('common.noMatches')}</p>}{matches.length > shown.length && <p role="status">{t('common.refineSearch', { count: matches.length })}</p>}</div>}
  </div>;
}
