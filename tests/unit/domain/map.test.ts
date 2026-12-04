import { describe, expect, it } from 'vitest';
import { buildMapEmbedUrl, type MapLocation } from '../../../src/domain/location/map';

const base: MapLocation = {
  municipalityId: 'medellin',
  neighborhood: 'Laureles',
  showExactLocation: false,
};

const queryOf = (url: string) => new URL(url).searchParams.get('q');

describe('buildMapEmbedUrl (BR-14, ADR 0015)', () => {
  it('uses the keyless Google Maps embed endpoint', () => {
    const url = new URL(buildMapEmbedUrl(base));
    expect(url.origin).toBe('https://www.google.com');
    expect(url.pathname).toBe('/maps');
    expect(url.searchParams.get('output')).toBe('embed');
  });

  it('shows only the approximate area by default', () => {
    expect(queryOf(buildMapEmbedUrl(base))).toBe('Laureles, Medellín, Antioquia, Colombia');
  });

  it('never leaks the address or coordinates when the location is private', () => {
    const url = buildMapEmbedUrl({
      ...base,
      address: 'Cra 70 # 44-10',
      latitude: 6.2442,
      longitude: -75.5812,
    });
    expect(url).not.toContain('70');
    expect(url).not.toContain('6.24');
  });

  it('prefers coordinates when the exact location is public', () => {
    const url = buildMapEmbedUrl({
      ...base,
      showExactLocation: true,
      address: 'Cra 70 # 44-10',
      latitude: 6.2442,
      longitude: -75.5812,
    });
    expect(queryOf(url)).toBe('6.2442,-75.5812');
  });

  it('falls back to the full address when there are no coordinates', () => {
    const url = buildMapEmbedUrl({ ...base, showExactLocation: true, address: 'Cra 70 # 44-10' });
    expect(queryOf(url)).toBe('Cra 70 # 44-10, Laureles, Medellín, Antioquia, Colombia');
  });

  it('URL-encodes the query (no injection into the iframe src)', () => {
    const url = buildMapEmbedUrl({ ...base, neighborhood: 'A&output=x"><script>' });
    expect(url).not.toContain('<script>');
    expect(url).not.toContain('"');
    expect(new URL(url).searchParams.getAll('output')).toEqual(['embed']);
  });

  it('throws for an unknown municipality', () => {
    expect(() => buildMapEmbedUrl({ ...base, municipalityId: 'bogota' })).toThrow();
  });
});

describe('buildMapEmbedUrl with exact location but nothing exact stored', () => {
  it('falls back to the approximate area', () => {
    const url = buildMapEmbedUrl({ ...base, showExactLocation: true });
    expect(queryOf(url)).toBe('Laureles, Medellín, Antioquia, Colombia');
  });
});
