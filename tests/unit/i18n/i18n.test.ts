import { describe, expect, it } from 'vitest';
import { AMENITIES } from '../../../src/domain/apartment/amenities';
import { APARTMENT_STATUSES } from '../../../src/domain/apartment/status';
import { SUBREGIONS } from '../../../src/domain/location/antioquia';
import { SORT_OPTIONS } from '../../../src/domain/search/search';
import { en } from '../../../src/i18n/en';
import { es } from '../../../src/i18n/es';
import { format, localizedText, t } from '../../../src/i18n/translate';

/** Flattens a nested dictionary into dotted keys. */
function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
    keysOf(v, prefix ? `${prefix}.${k}` : k),
  );
}

function valuesOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return Object.values(value as Record<string, unknown>).flatMap(valuesOf);
}

describe('UI dictionaries (ADR 0012)', () => {
  it('Spanish and English have exactly the same keys', () => {
    expect(keysOf(en).sort()).toEqual(keysOf(es).sort());
  });

  it('has no empty translations', () => {
    for (const value of [...valuesOf(es), ...valuesOf(en)]) expect(value.trim()).not.toBe('');
  });

  it('translates every amenity, status, sort option and subregion', () => {
    for (const dict of [es, en]) {
      for (const a of AMENITIES) expect(dict.amenities[a]).toBeTruthy();
      for (const s of APARTMENT_STATUSES) expect(dict.status[s]).toBeTruthy();
      for (const s of SORT_OPTIONS) expect(dict.sort[s]).toBeTruthy();
      for (const s of SUBREGIONS) expect(dict.subregions[s.id]).toBeTruthy();
    }
  });
});

describe('t()', () => {
  it('returns the dictionary for a locale', () => {
    expect(t('es').status.available).toBe('Disponible');
    expect(t('en').status.available).toBe('Available');
  });
});

describe('format()', () => {
  it('replaces {placeholders}', () => {
    expect(format('{count} apartamentos', { count: 3 })).toBe('3 apartamentos');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(format('Hola {name}', {})).toBe('Hola {name}');
  });
});

describe('localizedText() (BR-41: English falls back to Spanish)', () => {
  it('returns the requested language when present', () => {
    expect(localizedText({ es: 'Hola', en: 'Hello' }, 'en')).toBe('Hello');
  });

  it('falls back to Spanish', () => {
    expect(localizedText({ es: 'Hola' }, 'en')).toBe('Hola');
    expect(localizedText({ es: 'Hola', en: 'Hello' }, 'es')).toBe('Hola');
  });
});
