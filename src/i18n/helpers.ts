import { moment } from 'obsidian';
import en from './locales/en';
import zh from './locales/zh';

const localeMap: { [key: string]: any } = {
  en,
  zh,
  'zh-cn': zh,
};

const locale = moment.locale().toLowerCase();
const translations = localeMap[locale] || en;

/**
 * Translate key to current locale
 * @param key Translation key
 * @param vars Optional variables for replacement
 */
export function t(key: keyof typeof en, vars?: { [key: string]: string | number }): string {
  let text = translations[key] || en[key] || key;

  if (vars) {
    Object.keys(vars).forEach((v) => {
      text = text.replace(`{{${v}}}`, String(vars[v]));
    });
  }

  return text;
}
