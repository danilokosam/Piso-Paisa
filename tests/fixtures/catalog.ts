import type { CatalogItem } from '../../src/domain/search/catalog-item';

let counter = 0;

/** Builds a public catalog item with sensible defaults; override what the test cares about. */
export function catalogItem(overrides: Partial<CatalogItem> = {}): CatalogItem {
  counter += 1;
  const n = String(counter).padStart(4, '0');
  return {
    id: `00000000-0000-4000-8000-00000000${n}`,
    slug: `apartamento-${n}`,
    title: { es: `Apartamento ${n}` },
    salePrice: 400_000_000,
    municipalityId: 'medellin',
    subregionId: 'valle-de-aburra',
    neighborhood: 'Laureles',
    stratum: 4,
    areaM2: 80,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpots: 1,
    amenities: [],
    status: 'available',
    publishedAt: '2026-11-01T00:00:00.000Z',
    searchText: `apartamento ${n} laureles medellin`,
    ...overrides,
  };
}
