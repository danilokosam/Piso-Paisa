import { describe, expect, it } from 'vitest';
import { FIXTURE_APARTMENTS } from '../../../src/adapters/in-memory/fixtures';
import { listingJsonLd, safeJson } from '../../../src/seo/structured-data';
import { buildSitemap } from '../../../src/seo/sitemap';

const SITE = 'https://piso-paisa.pages.dev';
const both = FIXTURE_APARTMENTS.find((a) => a.salePrice && a.rentPrice);
const saleOnly = FIXTURE_APARTMENTS.find(
  (a) => a.salePrice && !a.rentPrice && a.status === 'available',
);
if (!both || !saleOnly) throw new Error('fixtures changed');

describe('safeJson (embedding JSON inside <script>)', () => {
  it('escapes characters that could close the script tag or start HTML', () => {
    const json = safeJson({ text: '</script><script>alert(1)</script> & <!--' });
    expect(json).not.toContain('<');
    expect(json).not.toContain('>');
    expect(json).not.toContain('&');
    expect(JSON.parse(json)).toEqual({ text: '</script><script>alert(1)</script> & <!--' });
  });

  it('escapes line and paragraph separators', () => {
    expect(safeJson({ s: '\u2028\u2029' })).not.toMatch(/[\u2028\u2029]/);
  });
});

describe('listingJsonLd (schema.org)', () => {
  const url = `${SITE}/apartamentos/${both.slug}/`;

  it('describes the apartment and one offer per operation', () => {
    const data = listingJsonLd(both, { locale: 'es', url, imageUrls: ['https://x/1.webp'] });
    expect(data['@type']).toBe('RealEstateListing');
    expect(data.url).toBe(url);
    expect(data.offers).toEqual([
      expect.objectContaining({
        price: both.salePrice,
        priceCurrency: 'COP',
        businessFunction: 'http://purl.org/goodrelations/v1#Sell',
      }),
      expect.objectContaining({
        price: both.rentPrice,
        priceCurrency: 'COP',
        businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut',
      }),
    ]);
    expect(data.about).toMatchObject({
      '@type': 'Apartment',
      numberOfBedrooms: both.bedrooms,
      floorSize: { '@type': 'QuantitativeValue', value: both.areaM2, unitCode: 'MTK' },
    });
  });

  it('never exposes a private address or coordinates', () => {
    const privateOne = {
      ...saleOnly,
      showExactLocation: false,
      address: 'Calle Secreta 1',
      latitude: 6.2,
      longitude: -75.5,
    };
    const json = JSON.stringify(listingJsonLd(privateOne, { locale: 'es', url, imageUrls: [] }));
    expect(json).not.toContain('Calle Secreta');
    expect(json).not.toContain('geo');
  });

  it('marks reserved listings as limited availability', () => {
    const reserved = { ...saleOnly, status: 'reserved' as const };
    const data = listingJsonLd(reserved, { locale: 'en', url, imageUrls: [] });
    expect(data.offers[0]?.availability).toBe('https://schema.org/LimitedAvailability');
  });
});

describe('buildSitemap', () => {
  const xml = buildSitemap(SITE, [
    { es: '/', en: '/en/' },
    { es: '/apartamentos/a-b1c2/', en: '/en/apartments/a-b1c2/' },
  ]);

  it('lists every localized URL with hreflang alternates', () => {
    expect(xml).toContain('<loc>https://piso-paisa.pages.dev/</loc>');
    expect(xml).toContain('<loc>https://piso-paisa.pages.dev/en/apartments/a-b1c2/</loc>');
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="en" href="https://piso-paisa.pages.dev/en/"/>',
    );
    expect(xml).toContain(
      '<xhtml:link rel="alternate" hreflang="x-default" href="https://piso-paisa.pages.dev/"/>',
    );
    expect(xml.match(/<url>/g)).toHaveLength(4);
  });

  it('is well-formed XML with the sitemap namespaces', () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });
});
