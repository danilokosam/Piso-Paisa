import { formatCop } from '../domain/money/cop';
import type { Locale } from '../domain/shared/locale';
import { t } from '../i18n/translate';

export interface PriceLine {
  kind: 'sale' | 'rent';
  label: string;
  amount: string;
  suffix: string;
}

/** Display lines for a listing's prices: sale first, then monthly rent (BR-01, BR-04, BR-06). */
export function priceSummary(
  prices: { salePrice?: number | undefined; rentPrice?: number | undefined },
  locale: Locale,
): PriceLine[] {
  const dict = t(locale).listing;
  const lines: PriceLine[] = [];
  if (prices.salePrice !== undefined) {
    lines.push({
      kind: 'sale',
      label: dict.salePrice,
      amount: formatCop(prices.salePrice, locale),
      suffix: '',
    });
  }
  if (prices.rentPrice !== undefined) {
    lines.push({
      kind: 'rent',
      label: dict.rentPrice,
      amount: formatCop(prices.rentPrice, locale),
      suffix: dict.perMonth,
    });
  }
  return lines;
}

/** WhatsApp click-to-chat link. `phone` is already validated E.164 (env.ts). */
export function whatsappUrl(phone: string, message: string): string {
  const url = new URL(`https://wa.me/${phone.replace(/^\+/, '')}`);
  url.searchParams.set('text', message);
  return url.toString();
}

/**
 * Short teaser for catalog cards: the first paragraph, cut at a word boundary so the result
 * (ellipsis included) fits in `max` characters.
 */
export function excerpt(text: string, max: number): string {
  const first = (text.split(/\n+/)[0] ?? '').trim();
  if (first.length <= max) return first;
  const cut = first.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  const base = space > 0 ? cut.slice(0, space) : cut;
  return `${base.replace(/[\s,;:.–-]+$/, '')}…`;
}

/** What a listing is offered for: sale, rent or both (`any`, same id as the filter). */
export function operationOf(item: {
  salePrice?: number | undefined;
  rentPrice?: number | undefined;
}): 'sale' | 'rent' | 'any' {
  if (item.salePrice !== undefined && item.rentPrice !== undefined) return 'any';
  return item.salePrice !== undefined ? 'sale' : 'rent';
}
