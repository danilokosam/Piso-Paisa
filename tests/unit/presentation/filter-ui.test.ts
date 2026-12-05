import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, type SearchFilters } from '../../../src/domain/search/search';
import {
  activeFilterChips,
  digitsOnly,
  groupDigits,
  type ChipText,
  formatCompactCop,
  linearScale,
  logScale,
  priceBounds,
  roundNice,
  SLIDER_STEPS,
} from '../../../src/presentation/filter-ui';

describe('formatCompactCop', () => {
  it('abbreviates millions per locale', () => {
    expect(formatCompactCop(300_000_000, 'es')).toBe('$ 300 M');
    expect(formatCompactCop(2_900_000, 'es')).toBe('$ 2,9 M');
    expect(formatCompactCop(1_850_000_000, 'es')).toBe('$ 1.850 M');
    expect(formatCompactCop(2_900_000, 'en')).toBe('$2.9M');
  });
});

describe('roundNice', () => {
  it('keeps two significant digits', () => {
    expect(roundNice(1_234_567)).toBe(1_200_000);
    expect(roundNice(487_000_000)).toBe(490_000_000);
    expect(roundNice(87)).toBe(87);
    expect(roundNice(0)).toBe(0);
  });
});

describe('slider scales', () => {
  it('log scale spans rents and sales and round-trips positions', () => {
    const scale = logScale(1_000_000, 2_000_000_000);
    expect(scale.toValue(0)).toBe(1_000_000);
    expect(scale.toValue(SLIDER_STEPS)).toBe(2_000_000_000);
    const middle = scale.toValue(SLIDER_STEPS / 2);
    expect(middle).toBeGreaterThan(30_000_000);
    expect(middle).toBeLessThan(60_000_000);
    expect(scale.toPosition(middle)).toBe(SLIDER_STEPS / 2);
    expect(scale.toPosition(1)).toBe(0); // below the range
    expect(scale.toPosition(9e12)).toBe(SLIDER_STEPS);
  });

  it('linear scale snaps to its step', () => {
    const scale = linearScale(38, 240, 5);
    expect(scale.toValue(0)).toBe(35);
    expect(scale.toValue(SLIDER_STEPS)).toBe(240);
    expect(scale.toValue(SLIDER_STEPS / 2) % 5).toBe(0);
    expect(scale.toPosition(scale.toValue(37))).toBe(37);
  });
});

describe('priceBounds', () => {
  const items = [
    { salePrice: 300_000_000, rentPrice: 2_000_000 },
    { salePrice: 900_000_000 },
    { rentPrice: 1_200_000 },
  ];
  it('uses the prices of the chosen operation', () => {
    expect(priceBounds(items, 'sale')).toEqual({ min: 300_000_000, max: 900_000_000 });
    expect(priceBounds(items, 'rent')).toEqual({ min: 1_200_000, max: 2_000_000 });
    expect(priceBounds(items, 'any')).toEqual({ min: 1_200_000, max: 900_000_000 });
  });
  it('has a sensible default without prices', () => {
    expect(priceBounds([], 'rent')).toEqual({ min: 0, max: 1 });
  });
});

describe('activeFilterChips', () => {
  const text: ChipText = {
    locale: 'es',
    operations: { sale: 'Venta', rent: 'Arriendo' },
    price: 'Precio',
    area: 'Área',
    from: 'desde',
    to: 'hasta',
    bedrooms: 'Habitaciones',
    bathrooms: 'Baños',
    parking: 'Parqueaderos',
    stratum: 'Estrato',
    favorites: 'Favoritos',
    subregion: (id) => `Sub ${id}`,
    municipality: (id) => `Mun ${id}`,
    amenity: (id) => `Am ${id}`,
  };
  const chips = (f: Partial<SearchFilters>) =>
    activeFilterChips({ ...DEFAULT_FILTERS, ...f }, text).map((c) => c.label);

  it('has no chips for the default search (sort is not a filter)', () => {
    expect(chips({ sort: 'price_asc' })).toEqual([]);
  });

  it('describes every active filter', () => {
    expect(
      chips({
        operation: 'rent',
        query: 'laureles',
        subregionId: 'oriente',
        municipalityId: 'rionegro',
        bedroomsMin: 3,
        bathroomsMin: 2,
        parkingMin: 1,
        strata: [3, 4],
        amenities: ['pool'],
      }),
    ).toEqual([
      'Arriendo',
      '“laureles”',
      'Sub oriente',
      'Mun rionegro',
      'Habitaciones: 3+',
      'Baños: 2+',
      'Parqueaderos: 1+',
      'Estrato 3',
      'Estrato 4',
      'Am pool',
    ]);
  });

  it('shows the favourites view first', () => {
    expect(chips({ onlyFavorites: true, operation: 'sale' })).toEqual(['Favoritos', 'Venta']);
  });

  it('joins min and max into one range chip', () => {
    expect(chips({ priceMin: 300_000_000, priceMax: 500_000_000 })).toEqual([
      'Precio: $ 300 M – $ 500 M',
    ]);
    expect(chips({ priceMin: 1_500_000 })).toEqual(['Precio: desde $ 1,5 M']);
    expect(chips({ areaMax: 80 })).toEqual(['Área: hasta 80 m²']);
    expect(chips({ areaMin: 50, areaMax: 90.5 })).toEqual(['Área: 50 – 90,5 m²']);
  });

  it('says which form fields each chip clears', () => {
    const [price, stratum] = activeFilterChips(
      { ...DEFAULT_FILTERS, priceMin: 1, priceMax: 2, strata: [5] },
      text,
    );
    expect(price?.clear).toEqual([{ name: 'pmin' }, { name: 'pmax' }]);
    expect(stratum?.clear).toEqual([{ name: 'strata', value: '5' }]);
    expect(new Set([price?.id, stratum?.id]).size).toBe(2);
  });
});

describe('grouped money boxes', () => {
  it('shows thousands separators per locale', () => {
    expect(groupDigits(300_000_000, 'es')).toBe('300.000.000');
    expect(groupDigits(2_900_000, 'en')).toBe('2,900,000');
  });

  it('reads what people type, with or without separators', () => {
    expect(digitsOnly('300.000.000')).toBe('300000000');
    expect(digitsOnly('$ 2,900,000')).toBe('2900000');
    expect(digitsOnly('  ')).toBe('');
  });
});
