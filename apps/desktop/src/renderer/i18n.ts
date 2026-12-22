import i18next from 'i18next';
import { useSyncExternalStore } from 'react';
import en from './locales/en.json';
import ar from './locales/ar.json';

void i18next.init({ resources: { en: { translation: en }, ar: { translation: ar } }, lng: localStorage.getItem('atelier-language') || 'en', fallbackLng: 'en', keySeparator: false, interpolation: { escapeValue: false }, returnNull: false });

function applyLanguage(): void {
  const language = i18next.language === 'ar' ? 'ar' : 'en';
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  localStorage.setItem('atelier-language', language);
}
i18next.on('languageChanged', applyLanguage);
applyLanguage();

export function useI18n() {
  const language = useSyncExternalStore((callback) => { i18next.on('languageChanged', callback); return () => { i18next.off('languageChanged', callback); }; }, () => i18next.language);
  return { t: (key: string, params?: Record<string, unknown>) => i18next.t(key, params as any) as string, language, toggle: () => { void i18next.changeLanguage(language === 'ar' ? 'en' : 'ar'); } };
}
export default i18next;
