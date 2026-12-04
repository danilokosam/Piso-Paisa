import type { Locale } from '../domain/shared/locale';

const HREFLANG: Record<Locale, string> = { es: 'es', en: 'en' };

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Builds `sitemap.xml` with `hreflang` alternates for every localized page (ADR 0012).
 * Each entry is the same page in every language; Spanish is the `x-default`.
 */
export function buildSitemap(site: string, pages: ReadonlyArray<Record<Locale, string>>): string {
  const abs = (path: string) => escapeXml(new URL(path, site).toString());

  const urls = pages.flatMap((alternates) => {
    const links = [
      ...(Object.entries(alternates) as [Locale, string][]).map(
        ([locale, path]) =>
          `    <xhtml:link rel="alternate" hreflang="${HREFLANG[locale]}" href="${abs(path)}"/>`,
      ),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${abs(alternates.es)}"/>`,
    ].join('\n');

    return Object.values(alternates).map(
      (path) => `  <url>\n    <loc>${abs(path)}</loc>\n${links}\n  </url>`,
    );
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
