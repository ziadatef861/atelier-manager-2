export type Row = { id: number; [key: string]: any };
export type Session = { userId: number; role: 'admin' | 'worker'; name: string };
export type AuthState = { initialized: boolean; session: Session | null; locked: boolean; maintenance?:boolean };

declare global {
  interface Window {
    atelier: { invoke<T = any>(action: string, payload?: unknown): Promise<T> };
  }
}

export async function invoke<T = any>(action: string, payload: unknown = {}): Promise<T> {
  if (!window.atelier) throw new Error('errors.desktopOnly');
  const restoring=action==='backup.restore'||action==='system.resetAllData';
  if(restoring)window.dispatchEvent(new CustomEvent('atelier:maintenance',{detail:action==='system.resetAllData'?'reset':true}));
  try{return await window.atelier.invoke<T>(action, payload);}
  catch(error){if(restoring)window.dispatchEvent(new CustomEvent('atelier:maintenance',{detail:false}));throw error;}
}

export function asRows(value: any): Row[] {
  if (Array.isArray(value)) return value;
  return value?.rows ?? value?.items ?? value?.data ?? [];
}

export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function dateText(value: unknown): string {
  if (typeof value !== 'string' || !value) return '—';
  const part = /Z$/.test(value) ? new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(new Date(value)) : value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) return value;
  return `${part.slice(8, 10)}/${part.slice(5, 7)}/${part.slice(0, 4)}`;
}

export function cash(value: unknown): string {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format((Number(value) || 0) / 100);
}

export function piasters(value: string | number): number {
  const raw = String(value).trim();
  if (!/^\d+(?:\.\d{0,2})?$/.test(raw)) throw new Error('errors.money');
  const [whole, fraction = ''] = raw.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(amount)) throw new Error('errors.money');
  return amount;
}

export function itemName(row: any, language: string): string {
  if (!row) return '—';
  return language === 'ar' ? row.name_ar || row.name_en || row.name || row.code : row.name_en || row.name || row.name_ar || row.code;
}
