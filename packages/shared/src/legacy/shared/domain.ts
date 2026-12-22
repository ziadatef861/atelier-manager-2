export type Role = 'admin' | 'worker';
export interface Session { userId: number; role: Role; name: string }
export type Money = number;
// SQLite rows remain extensible for joined display columns. Service inputs are Zod-validated.
export interface Entity { id: number; [key: string]: any }
export interface Item extends Entity { code:string;category_id:number;name_en:string;name_ar:string;size:string;color:string;purchase_cost:number;rental_price:number;sale_price:number;condition:string;shelf_location:string;status:'available'|'rented_out'|'at_laundry'|'in_repair'|'sold';status_until:string|null;prep_days_override:number|null;cleaning_days_override:number|null;deposit_override:number|null;archived_at:string|null }
export interface Booking extends Entity { item_id:number;order_line_id:number;prep_days:number;cleaning_days:number;block_start:string;block_end:string;active:number }
export interface OrderLine extends Entity {order_id:number;item_id:number;kind:'rental'|'sale';unit_price:number;discount:number;tax:number;line_total:number;pickup_date:string|null;due_date:string|null;actual_return_date:string|null;deposit_amount:number;deposit_status:string;line_status:string;}
export class DomainError extends Error { constructor(public key:string, public details:Record<string,unknown>={}) { super(key); this.name='DomainError'; } }
export function requireSession(session:Session|null):Session { if(!session) throw new DomainError('errors.locked'); return session; }
export function requireAdmin(session:Session|null):Session { const value=requireSession(session); if(value.role!=='admin')throw new DomainError('errors.forbidden'); return value; }

/** Both login roles can manage shop operations; configuration, audit, backups and staff have separate admin checks. */
export function canManageShop(session: Session | null | undefined): boolean { return session?.role === 'admin' || session?.role === 'worker'; }
