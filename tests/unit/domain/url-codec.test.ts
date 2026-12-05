import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, type SearchFilters } from '../../../src/domain/search/search';
import { filtersFromQuery, filtersToQuery } from '../../../src/domain/search/url-codec';

const parse = (query: string) => filtersFromQuery(new URLSearchParams(query));

describe('search URL codec (BR-75)', () => {
  it('encodes default filters as an empty query', () => {
    expect(filtersToQuery(DEFAULT_FILTERS)).toBe('');
  });

  it('round-trips every filter', () => {
    const filters: SearchFilters = {
      operation: 'rent',
      priceMin: 1_000_000,
      priceMax: 3_500_000,
      subregionId: 'valle-de-aburra',
      municipalityId: 'envigado',
      query: 'cerca al metro',
      bedroomsMin: 2,
      bathroomsMin: 1.5,
      strata: [3, 4],
      areaMin: 50,
      areaMax: 120.5,
      parkingMin: 1,
      amenities: ['elevator', 'gym'],
      sort: 'price_asc',
    };
    const query = filtersToQuery(filters);
    expect(parse(query)).toEqual(filters);
  });

  it('uses short, readable, stable parameter names', () => {
    expect(
      filtersToQuery({
        ...DEFAULT_FILTERS,
        operation: 'sale',
        municipalityId: 'medellin',
        strata: [4, 5],
      }),
    ).toBe('op=sale&city=medellin&strata=4%2C5');
  });

  it('parses an empty query to the defaults', () => {
    expect(parse('')).toEqual(DEFAULT_FILTERS);
  });

  describe('never trusts the URL: invalid values are ignored, valid ones kept', () => {
    it.each([
      ['op=buy', {}],
      ['sort=random', {}],
      ['pmin=abc', {}],
      ['pmin=-5', {}],
      ['pmin=1e9', {}],
      ['pmin=0x10', {}],
      ['pmin=%2012', {}],
      ['beds=99', {}],
      ['baths=1.5', { bathroomsMin: 1.5 }],
      ['city=bogota', {}],
      ['region=caribe', {}],
      [`q=${'x'.repeat(81)}`, {}],
      ['strata=3,9,x,3', { strata: [3] }],
      ['amenities=pool,hack,pool', { amenities: ['pool'] }],
      ['op=rent&pmin=nope', { operation: 'rent' }],
    ])('%s', (query, expected) => {
      expect(parse(query)).toEqual({ ...DEFAULT_FILTERS, ...expected });
    });

    it('ignores unknown parameters', () => {
      expect(parse('utm_source=fb&admin=1')).toEqual(DEFAULT_FILTERS);
    });

    it('takes the first value when a parameter is repeated', () => {
      expect(parse('op=sale&op=rent').operation).toBe('sale');
    });

    it('trims the text query and drops it when blank', () => {
      expect(parse('q=%20%20laureles%20').query).toBe('laureles');
      expect(parse('q=%20%20')).toEqual(DEFAULT_FILTERS);
    });
  });
});

describe('favourites parameter', () => {
  it('round-trips as fav=1', () => {
    expect(parse('fav=1').onlyFavorites).toBe(true);
    expect(filtersToQuery({ ...DEFAULT_FILTERS, onlyFavorites: true })).toBe('fav=1');
  });

  it('ignores any other value', () => {
    expect(parse('fav=yes').onlyFavorites).toBeUndefined();
    expect(parse('').onlyFavorites).toBeUndefined();
  });
});
