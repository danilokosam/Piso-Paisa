import { LISTING_SLUG_PATTERN } from '../domain/apartment/slug';
import { LOCALES, type Locale } from '../domain/shared/locale';

/**
 * Localized URLs (ADR 0012): Spanish at `/`, English under `/en/`, with translated
 * path segments. The home page is the root; the catalog and the listings share a segment. All paths end with `/` to match the static output (astro.config.ts).
 */

const LISTING_SEGMENT: Record<Locale, string> = { es: 'apartamentos', en: 'apartments' };
const PREFIX: Record<Locale, string> = { es: '', en: '/en' };

export type PageRef = { kind: 'home' } | { kind: 'catalog' } | { kind: 'listing'; slug: string };

export function homePath(locale: Locale): string {
  return `${PREFIX[locale]}/`;
}

export function catalogPath(locale: Locale): string {
  return `${PREFIX[locale]}/${LISTING_SEGMENT[locale]}/`;
}

export function listingPath(locale: Locale, slug: string): string {
  if (!LISTING_SLUG_PATTERN.test(slug)) throw new Error(`Unsafe listing slug: ${slug}`);
  return `${PREFIX[locale]}/${LISTING_SEGMENT[locale]}/${slug}/`;
}

export function pathFor(page: PageRef, locale: Locale): string {
  switch (page.kind) {
    case 'home':
      return homePath(locale);
    case 'catalog':
      return catalogPath(locale);
    case 'listing':
      return listingPath(locale, page.slug);
  }
}

/** The same page in every language: used by the language switcher, hreflang and sitemap. */
export function alternatePaths(page: PageRef): Record<Locale, string> {
  return Object.fromEntries(LOCALES.map((l) => [l, pathFor(page, l)])) as Record<Locale, string>;
}

export const LISTING_SEGMENTS = LISTING_SEGMENT;
