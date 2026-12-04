import { describe, expect, it } from 'vitest';
import { AMENITIES } from '../../../src/domain/apartment/amenities';
import { MUNICIPALITIES } from '../../../src/domain/location/antioquia';
import { DEFAULT_FILTERS, searchCatalog } from '../../../src/domain/search/search';
import { catalogItem } from '../../fixtures/catalog';

/** Deterministic pseudo-random generator so the benchmark is reproducible. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
}

describe('search performance (BR-76)', () => {
  it('filters and sorts 500 listings in under 50 ms', () => {
    const random = rng(42);
    const items = Array.from({ length: 500 }, (_, i) => {
      const municipality = MUNICIPALITIES[i % MUNICIPALITIES.length] ?? MUNICIPALITIES[0];
      if (!municipality) throw new Error('no municipalities');
      return catalogItem({
        municipalityId: municipality.id,
        subregionId: municipality.subregionId,
        salePrice: random() > 0.3 ? Math.round(random() * 2e9) + 1 : undefined,
        rentPrice: random() > 0.5 ? Math.round(random() * 1e7) + 1 : 1_000_000,
        bedrooms: Math.floor(random() * 6),
        areaM2: Math.round(random() * 300) + 20,
        amenities: AMENITIES.filter(() => random() > 0.6),
        searchText: `apartamento numero ${i} ${municipality.id} barrio ${i % 37}`,
      });
    });

    const run = () =>
      searchCatalog(items, {
        ...DEFAULT_FILTERS,
        priceMin: 1_000_000,
        priceMax: 1_500_000_000,
        bedroomsMin: 2,
        query: 'apartamento barrio',
        amenities: ['elevator'],
        sort: 'price_asc',
      });

    run(); // warm-up (JIT)
    const timings = Array.from({ length: 15 }, () => {
      const start = performance.now();
      run();
      return performance.now() - start;
    }).sort((a, b) => a - b);

    const median = timings[Math.floor(timings.length / 2)] ?? Number.POSITIVE_INFINITY;
    expect(median).toBeLessThan(50);
  });
});
