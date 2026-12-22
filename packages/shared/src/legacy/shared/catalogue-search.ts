import { normalizeSearch } from './normalization';

/** Search prices in EGP, while stored amounts remain integer piasters. */
export function searchPrice(value: string): number | null {
  const plain = value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0)).replace(/[,٬\s]/g, '').replace('٫', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(plain)) return null;
  const [whole, fraction = ''] = plain.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) ? amount : null;
}

export function matchesCatalogueSearch(item: { [key: string]: unknown; code?: string; name_en?: string; name_ar?: string; size?: string; color?: string; shelf_location?: string; category_name_en?: string; category_name_ar?: string; rental_price?: number; sale_price?: number }, search: string): boolean {
  const text = [item.code, item.name_en, item.name_ar, item.size, item.color, item.shelf_location, item.category_name_en, item.category_name_ar].filter(Boolean).join(' ');
  const price = searchPrice(search);
  return normalizeSearch(text).includes(normalizeSearch(search)) || (price !== null && (item.rental_price === price || item.sale_price === price));
}
