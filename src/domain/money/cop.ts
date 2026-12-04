import { z } from 'zod';
import type { Locale } from '../shared/locale';

/** Highest accepted amount: one trillion pesos, far above any real listing. */
const MAX_COP = 1_000_000_000_000;

/** Whole Colombian pesos, strictly positive (BR-03). */
export const CopAmountSchema = z
  .int({ error: 'money.mustBeWholePesos' })
  .positive({ error: 'money.mustBePositive' })
  .max(MAX_COP, { error: 'money.tooLarge' });

export type CopAmount = z.infer<typeof CopAmountSchema>;

const NUMBER_FORMATS: Record<Locale, Intl.NumberFormat> = {
  es: new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0, useGrouping: 'always' }),
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: 'always' }),
};

/**
 * Formats pesos for display, always showing the currency code (BR-06):
 * `es` → `$ 450.000.000 COP`, `en` → `$450,000,000 COP`.
 */
export function formatCop(amount: number, locale: Locale): string {
  const number = NUMBER_FORMATS[locale].format(Math.round(amount));
  return locale === 'es' ? `$ ${number} COP` : `$${number} COP`;
}
