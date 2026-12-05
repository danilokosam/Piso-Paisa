import { describe, expect, it } from 'vitest';
import { ApartmentSchema } from '../../../src/domain/apartment/schema';
import { toCatalogItem } from '../../../src/domain/search/catalog-item';
import {
  DEFAULT_FILTERS,
  type SearchFilters,
  searchCatalog,
} from '../../../src/domain/search/search';
import { catalogItem } from '../../fixtures/catalog';
import { imagePath, LISTING_ID, validInput } from '../../fixtures/apartment-input';

const filters = (overrides: Partial<SearchFilters> = {}): SearchFilters => ({
  ...DEFAULT_FILTERS,
  ...overrides,
});
const slugs = (items: { slug: string }[]) => items.map((i) => i.slug);

describe('toCatalogItem', () => {
  const apartment = ApartmentSchema.parse({
    ...validInput({
      title: { es: 'Apartamento en Laureles', en: 'Apartment in Laureles' },
      rentPrice: 2_800_000,
      images: [
        { path: imagePath(1), width: 1600, height: 1067 },
        { path: imagePath(2), width: 1600, height: 1067 },
      ],
    }),
    id: LISTING_ID,
    slug: 'apartamento-en-laureles-medellin-7k2f',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    publishedAt: '2026-12-01T10:05:00.000Z',
  });

  it('keeps only what the catalog needs, with the cover photo first (BR-54)', () => {
    const item = toCatalogItem(apartment);
    expect(item).toMatchObject({
      id: LISTING_ID,
      slug: 'apartamento-en-laureles-medellin-7k2f',
      salePrice: 450_000_000,
      rentPrice: 2_800_000,
      municipalityId: 'medellin',
      subregionId: 'valle-de-aburra',
      coverImage: { path: imagePath(1), width: 1600, height: 1067 },
    });
    expect(item).not.toHaveProperty('description');
    expect(item).not.toHaveProperty('address');
  });

  it('pre-computes an accent-free search text from both titles, neighborhood and municipality', () => {
    expect(toCatalogItem(apartment).searchText).toBe(
      'apartamento en laureles apartment in laureles laureles medellin',
    );
  });

  it('BR-61: refuses non-public listings', () => {
    expect(() => toCatalogItem({ ...apartment, status: 'sold' })).toThrow();
    expect(() => toCatalogItem({ ...apartment, status: 'draft' })).toThrow();
  });
});

describe('searchCatalog', () => {
  describe('operation (BR-71)', () => {
    const sale = catalogItem({ slug: 'sale', salePrice: 300_000_000 });
    const rent = catalogItem({ slug: 'rent', salePrice: undefined, rentPrice: 2_000_000 });
    const both = catalogItem({ slug: 'both', salePrice: 500_000_000, rentPrice: 3_000_000 });
    const all = [sale, rent, both];

    it('"any" returns everything', () => {
      expect(slugs(searchCatalog(all, filters()))).toHaveLength(3);
    });

    it('"sale" returns listings with a sale price', () => {
      expect(slugs(searchCatalog(all, filters({ operation: 'sale' })))).toEqual(
        expect.arrayContaining(['sale', 'both']),
      );
      expect(searchCatalog(all, filters({ operation: 'sale' }))).toHaveLength(2);
    });

    it('"rent" returns listings with a rent price', () => {
      expect(searchCatalog(all, filters({ operation: 'rent' }))).toHaveLength(2);
    });

    describe('price range (BR-72)', () => {
      it('applies to the sale price when operation is "sale"', () => {
        const result = searchCatalog(all, filters({ operation: 'sale', priceMin: 400_000_000 }));
        expect(slugs(result)).toEqual(['both']);
      });

      it('applies to the rent price when operation is "rent"', () => {
        const result = searchCatalog(all, filters({ operation: 'rent', priceMax: 2_500_000 }));
        expect(slugs(result)).toEqual(['rent']);
      });

      it('with "any", matches if either price is in range', () => {
        const result = searchCatalog(all, filters({ priceMin: 2_500_000, priceMax: 3_500_000 }));
        expect(slugs(result)).toEqual(['both']);
      });

      it('is inclusive at both ends', () => {
        const result = searchCatalog(
          all,
          filters({ operation: 'sale', priceMin: 300_000_000, priceMax: 300_000_000 }),
        );
        expect(slugs(result)).toEqual(['sale']);
      });

      it('swaps an inverted range instead of returning nothing', () => {
        const result = searchCatalog(
          all,
          filters({ operation: 'sale', priceMin: 350_000_000, priceMax: 250_000_000 }),
        );
        expect(slugs(result)).toEqual(['sale']);
      });
    });
  });

  describe('location', () => {
    const items = [
      catalogItem({ slug: 'med', municipalityId: 'medellin', subregionId: 'valle-de-aburra' }),
      catalogItem({ slug: 'env', municipalityId: 'envigado', subregionId: 'valle-de-aburra' }),
      catalogItem({ slug: 'rio', municipalityId: 'rionegro', subregionId: 'oriente' }),
    ];

    it('filters by subregion', () => {
      expect(slugs(searchCatalog(items, filters({ subregionId: 'oriente' })))).toEqual(['rio']);
    });

    it('filters by municipality', () => {
      expect(slugs(searchCatalog(items, filters({ municipalityId: 'envigado' })))).toEqual(['env']);
    });
  });

  describe('text search (BR-73)', () => {
    const items = [
      catalogItem({ slug: 'a', searchText: 'apartamento en laureles medellin' }),
      catalogItem({ slug: 'b', searchText: 'penthouse el poblado medellin' }),
      catalogItem({ slug: 'c', searchText: 'casa campestre llanogrande rionegro' }),
    ];

    it('is case- and accent-insensitive', () => {
      expect(slugs(searchCatalog(items, filters({ query: 'MEDELLÍN' })))).toEqual(['a', 'b']);
    });

    it('requires every word to match somewhere', () => {
      expect(slugs(searchCatalog(items, filters({ query: 'poblado medellin' })))).toEqual(['b']);
      expect(searchCatalog(items, filters({ query: 'poblado rionegro' }))).toEqual([]);
    });

    it('matches partial words', () => {
      expect(slugs(searchCatalog(items, filters({ query: 'llano' })))).toEqual(['c']);
    });

    it('ignores a blank query', () => {
      expect(searchCatalog(items, filters({ query: '   ' }))).toHaveLength(3);
    });
  });

  describe('characteristics (BR-71)', () => {
    const small = catalogItem({
      slug: 'small',
      bedrooms: 1,
      bathrooms: 1,
      areaM2: 45,
      parkingSpots: 0,
      stratum: 3,
      amenities: ['elevator'],
    });
    const big = catalogItem({
      slug: 'big',
      bedrooms: 4,
      bathrooms: 3.5,
      areaM2: 180,
      parkingSpots: 2,
      stratum: 6,
      amenities: ['elevator', 'pool', 'gym'],
    });
    const items = [small, big];

    it.each<[string, Partial<SearchFilters>, string[]]>([
      ['min bedrooms', { bedroomsMin: 3 }, ['big']],
      ['min bathrooms', { bathroomsMin: 1 }, ['small', 'big']],
      ['min bathrooms (half)', { bathroomsMin: 3.5 }, ['big']],
      ['min parking', { parkingMin: 1 }, ['big']],
      ['strata (multi-select)', { strata: [3, 4] }, ['small']],
      ['area range', { areaMin: 40, areaMax: 100 }, ['small']],
      ['amenities (must have all)', { amenities: ['elevator', 'pool'] }, ['big']],
      ['amenities (single)', { amenities: ['elevator'] }, ['small', 'big']],
    ])('%s', (_name, overrides, expected) => {
      expect(slugs(searchCatalog(items, filters(overrides))).sort()).toEqual(expected.sort());
    });

    it('combines all filters with AND', () => {
      expect(
        slugs(searchCatalog(items, filters({ bedroomsMin: 1, amenities: ['pool'], strata: [3] }))),
      ).toEqual([]);
    });
  });

  describe('sorting (BR-74)', () => {
    const older = catalogItem({
      slug: 'older',
      salePrice: 200_000_000,
      rentPrice: 1_500_000,
      areaM2: 60,
      publishedAt: '2026-01-01T00:00:00.000Z',
    });
    const newer = catalogItem({
      slug: 'newer',
      salePrice: 900_000_000,
      areaM2: 200,
      publishedAt: '2026-06-01T00:00:00.000Z',
    });
    const middle = catalogItem({
      slug: 'middle',
      salePrice: undefined,
      rentPrice: 4_000_000,
      areaM2: 90,
      publishedAt: '2026-03-01T00:00:00.000Z',
    });
    const items = [older, newer, middle];

    it('defaults to newest first', () => {
      expect(slugs(searchCatalog(items, filters()))).toEqual(['newer', 'middle', 'older']);
    });

    it('sorts by area descending', () => {
      expect(slugs(searchCatalog(items, filters({ sort: 'area_desc' })))).toEqual([
        'newer',
        'middle',
        'older',
      ]);
    });

    it('sorts by sale price when operation is "sale"', () => {
      expect(
        slugs(searchCatalog(items, filters({ operation: 'sale', sort: 'price_desc' }))),
      ).toEqual(['newer', 'older']);
    });

    it('sorts by rent price when operation is "rent"', () => {
      expect(
        slugs(searchCatalog(items, filters({ operation: 'rent', sort: 'price_asc' }))),
      ).toEqual(['older', 'middle']);
    });

    it('with "any", uses the lowest available price', () => {
      // older: min(200M, 1.5M) = 1.5M; middle: 4M; newer: 900M
      expect(slugs(searchCatalog(items, filters({ sort: 'price_asc' })))).toEqual([
        'older',
        'middle',
        'newer',
      ]);
    });

    it('does not mutate the input array', () => {
      const copy = [...items];
      searchCatalog(items, filters({ sort: 'price_asc' }));
      expect(items).toEqual(copy);
    });

    it('is deterministic for ties', () => {
      const a = catalogItem({ slug: 'tie-a', publishedAt: '2026-01-01T00:00:00.000Z' });
      const b = catalogItem({ slug: 'tie-b', publishedAt: '2026-01-01T00:00:00.000Z' });
      expect(slugs(searchCatalog([b, a], filters()))).toEqual(['tie-a', 'tie-b']);
    });
  });
});

describe('favourites filter', () => {
  const a = catalogItem({ id: 'a0000000-0000-4000-8000-000000000001', slug: 'a' });
  const b = catalogItem({ id: 'a0000000-0000-4000-8000-000000000002', slug: 'b' });

  it('is ignored unless requested', () => {
    expect(slugs(searchCatalog([a, b], filters(), new Set([a.id])))).toHaveLength(2);
  });

  it('keeps only the saved listings', () => {
    expect(slugs(searchCatalog([a, b], filters({ onlyFavorites: true }), new Set([b.id])))).toEqual(
      ['b'],
    );
  });

  it('shows nothing when nothing is saved', () => {
    expect(searchCatalog([a, b], filters({ onlyFavorites: true }))).toEqual([]);
  });
});
