// zod/mini: the search runs in the visitor's browser; the full Zod build would triple the
// catalog script (M8). Same validation rules, function-style API.
import * as z from 'zod/mini';
import { AmenitySchema } from '../apartment/amenities';
import { MunicipalityIdSchema, SubregionIdSchema } from '../location/antioquia';
import { normalizeText } from '../shared/text';
import type { CatalogItem } from './catalog-item';

/**
 * Pure, in-browser search over the build-time dataset (BR-70…BR-76, ADR 0006).
 * No I/O: the same function runs in tests, at build time and in the visitor's browser.
 */

export const OPERATION_FILTERS = ['any', 'sale', 'rent'] as const;
export const SORT_OPTIONS = ['newest', 'price_asc', 'price_desc', 'area_desc'] as const;

export const SearchFiltersSchema = z.object({
  operation: z.enum(OPERATION_FILTERS),
  priceMin: z.optional(z.int().check(z.minimum(0))),
  priceMax: z.optional(z.int().check(z.minimum(0))),
  subregionId: z.optional(SubregionIdSchema),
  municipalityId: z.optional(MunicipalityIdSchema),
  query: z.optional(z.string().check(z.maxLength(80))),
  bedroomsMin: z.optional(z.int().check(z.minimum(0), z.maximum(20))),
  bathroomsMin: z.optional(z.number().check(z.minimum(0), z.maximum(20))),
  strata: z.array(z.int().check(z.minimum(1), z.maximum(6))),
  areaMin: z.optional(z.number().check(z.minimum(0), z.maximum(10_000))),
  areaMax: z.optional(z.number().check(z.minimum(0), z.maximum(10_000))),
  parkingMin: z.optional(z.int().check(z.minimum(0), z.maximum(10))),
  amenities: z.array(AmenitySchema),
  sort: z.enum(SORT_OPTIONS),
  /** Only listings the visitor saved in this browser (BR-78). */
  onlyFavorites: z.optional(z.literal(true)),
});

export type SearchFilters = z.infer<typeof SearchFiltersSchema>;
export type OperationFilter = SearchFilters['operation'];

export const DEFAULT_FILTERS: SearchFilters = Object.freeze({
  operation: 'any',
  strata: [],
  amenities: [],
  sort: 'newest',
}) as SearchFilters;

type Range = readonly [min: number, max: number];

/** Builds an inclusive range; an inverted range is swapped rather than matching nothing. */
function rangeOf(min: number | undefined, max: number | undefined): Range | undefined {
  if (min === undefined && max === undefined) return undefined;
  const low = min ?? Number.NEGATIVE_INFINITY;
  const high = max ?? Number.POSITIVE_INFINITY;
  return low <= high ? [low, high] : [high, low];
}

const inRange = (value: number, [min, max]: Range) => value >= min && value <= max;

/** Prices that the price filter and sort consider for an operation (BR-72, BR-74). */
function pricesFor(item: CatalogItem, operation: OperationFilter): number[] {
  if (operation === 'sale') return item.salePrice === undefined ? [] : [item.salePrice];
  if (operation === 'rent') return item.rentPrice === undefined ? [] : [item.rentPrice];
  return [item.salePrice, item.rentPrice].filter((p): p is number => p !== undefined);
}

/** Ascending sort key: lower comes first (BR-74). */
function sortKey(item: CatalogItem, filters: SearchFilters): number {
  switch (filters.sort) {
    case 'newest':
      return -Date.parse(item.publishedAt);
    case 'area_desc':
      return -item.areaM2;
    case 'price_asc':
      return Math.min(...pricesFor(item, filters.operation));
    case 'price_desc':
      return -Math.min(...pricesFor(item, filters.operation));
  }
}

/** Filters (AND across all criteria) and sorts the catalog. Never mutates its input. */
export function searchCatalog(
  items: readonly CatalogItem[],
  filters: SearchFilters,
  /** Ids saved by the visitor (client-side favourites, BR-78); used with `onlyFavorites`. */
  favorites: ReadonlySet<string> = new Set(),
): CatalogItem[] {
  const tokens = normalizeText(filters.query ?? '')
    .split(' ')
    .filter(Boolean);
  const price = rangeOf(filters.priceMin, filters.priceMax);
  const area = rangeOf(filters.areaMin, filters.areaMax);
  const strata = new Set(filters.strata);

  const matches = (item: CatalogItem): boolean => {
    const prices = pricesFor(item, filters.operation);
    if (prices.length === 0) return false; // operation (BR-71)
    if (price && !prices.some((p) => inRange(p, price))) return false; // BR-72
    if (filters.subregionId && item.subregionId !== filters.subregionId) return false;
    if (filters.municipalityId && item.municipalityId !== filters.municipalityId) return false;
    if (tokens.some((token) => !item.searchText.includes(token))) return false; // BR-73
    if (filters.bedroomsMin !== undefined && item.bedrooms < filters.bedroomsMin) return false;
    if (filters.bathroomsMin !== undefined && item.bathrooms < filters.bathroomsMin) return false;
    if (filters.parkingMin !== undefined && item.parkingSpots < filters.parkingMin) return false;
    if (strata.size > 0 && !strata.has(item.stratum)) return false;
    if (area && !inRange(item.areaM2, area)) return false;
    if (filters.amenities.some((a) => !item.amenities.includes(a))) return false;
    if (filters.onlyFavorites && !favorites.has(item.id)) return false;
    return true;
  };

  // Decorate-sort-undecorate: compute each sort key once (BR-74, BR-76).
  return items
    .filter(matches)
    .map((item) => ({ item, key: sortKey(item, filters) }))
    .sort((a, b) => a.key - b.key || a.item.slug.localeCompare(b.item.slug))
    .map(({ item }) => item);
}
