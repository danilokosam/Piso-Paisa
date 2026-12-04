import type { Locale } from '../domain/shared/locale';
import { en } from './en';
import { type Dictionary, es } from './es';

const DICTIONARIES: Record<Locale, Dictionary> = { es, en };

/** UI strings for a locale. Never hard-code UI text in components (CONTRIBUTING §7). */
export function t(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}

/** Replaces `{name}` placeholders. Unknown placeholders are left as-is. */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** Listing text in the requested language, falling back to Spanish (BR-41). */
export function localizedText(
  text: { es: string; en?: string | undefined },
  locale: Locale,
): string {
  return locale === 'en' ? (text.en ?? text.es) : text.es;
}
