import { describe, expect, it } from 'vitest';
import { alternatePaths, catalogPath, listingPath, type PageRef } from '../../../src/i18n/routes';

describe('localized routes (ADR 0012)', () => {
  it('Spanish is the default locale without prefix', () => {
    expect(catalogPath('es')).toBe('/');
    expect(listingPath('es', 'apto-laureles-a1b2')).toBe('/apartamentos/apto-laureles-a1b2/');
  });

  it('English lives under /en/ with translated segments', () => {
    expect(catalogPath('en')).toBe('/en/');
    expect(listingPath('en', 'apto-laureles-a1b2')).toBe('/en/apartments/apto-laureles-a1b2/');
  });

  it('gives the equivalent page in every language (language switcher, hreflang)', () => {
    const page: PageRef = { kind: 'listing', slug: 'apto-a1b2' };
    expect(alternatePaths(page)).toEqual({
      es: '/apartamentos/apto-a1b2/',
      en: '/en/apartments/apto-a1b2/',
    });
    expect(alternatePaths({ kind: 'catalog' })).toEqual({ es: '/', en: '/en/' });
  });

  it('refuses unsafe slugs', () => {
    expect(() => listingPath('es', '../admin')).toThrow();
    expect(() => listingPath('es', 'Bad Slug')).toThrow();
  });
});
