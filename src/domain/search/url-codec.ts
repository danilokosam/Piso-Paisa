import type * as z from 'zod/mini';
import { DEFAULT_FILTERS, type SearchFilters, SearchFiltersSchema } from './search';

/**
 * Two-way mapping between search filters and the URL query string (BR-75),
 * so filtered searches can be shared and survive reloads.
 *
 * The URL is untrusted input: every parameter is validated on its own with the
 * matching Zod schema, and anything invalid is silently ignored.
 */

type ScalarKey = Exclude<keyof SearchFilters, 'strata' | 'amenities'>;
type ListKey = 'strata' | 'amenities';

/** Parameter name per filter, in output order. Never rename: shared links depend on them. */
const SCALAR_PARAMS: ReadonlyArray<readonly [ScalarKey, string, 'text' | 'number']> = [
  ['operation', 'op', 'text'],
  ['priceMin', 'pmin', 'number'],
  ['priceMax', 'pmax', 'number'],
  ['subregionId', 'region', 'text'],
  ['municipalityId', 'city', 'text'],
  ['query', 'q', 'text'],
  ['bedroomsMin', 'beds', 'number'],
  ['bathroomsMin', 'baths', 'number'],
  ['areaMin', 'amin', 'number'],
  ['areaMax', 'amax', 'number'],
  ['parkingMin', 'parking', 'number'],
];
const LIST_PARAMS: ReadonlyArray<readonly [ListKey, string, 'text' | 'number']> = [
  ['strata', 'strata', 'number'],
  ['amenities', 'amenities', 'text'],
];
const SORT_PARAM = 'sort';
/** Favourites view (`fav=1`); the ids themselves stay in the visitor's browser. */
const FAVORITES_PARAM = 'fav';

/** Plain decimal numbers only: rejects `1e9`, `0x10`, `-5`, leading spaces, etc. */
const DECIMAL = /^\d{1,15}(\.\d{1,2})?$/;

function decode(raw: string, kind: 'text' | 'number'): unknown {
  if (kind === 'text') return raw.trim() === '' ? undefined : raw.trim();
  return DECIMAL.test(raw) ? Number(raw) : undefined;
}

function validate(schema: z.ZodMiniType, value: unknown): unknown {
  if (value === undefined) return undefined;
  const result = schema.safeParse(value);
  return result.success ? result.data : undefined;
}

export function filtersFromQuery(params: URLSearchParams): SearchFilters {
  const filters: Record<string, unknown> = { ...DEFAULT_FILTERS };
  const shape = SearchFiltersSchema.shape;

  for (const [key, param, kind] of SCALAR_PARAMS) {
    const raw = params.get(param);
    const value = raw === null ? undefined : validate(shape[key], decode(raw, kind));
    if (value !== undefined) filters[key] = value;
  }

  for (const [key, param, kind] of LIST_PARAMS) {
    const raw = params.get(param);
    if (raw === null) continue;
    const element = shape[key].def.element as z.ZodMiniType;
    const values = raw
      .split(',')
      .map((part) => validate(element, decode(part, kind)))
      .filter((v) => v !== undefined);
    filters[key] = [...new Set(values)];
  }

  const sort = params.get(SORT_PARAM);
  if (sort !== null) filters['sort'] = validate(shape.sort, sort) ?? DEFAULT_FILTERS.sort;
  if (params.get(FAVORITES_PARAM) === '1') filters['onlyFavorites'] = true;

  return filters as SearchFilters;
}

export function filtersToQuery(filters: SearchFilters): string {
  const params = new URLSearchParams();

  for (const [key, param] of SCALAR_PARAMS) {
    const value = filters[key];
    if (value === undefined || value === DEFAULT_FILTERS[key]) continue;
    params.set(param, String(value));
  }
  for (const [key, param] of LIST_PARAMS) {
    if (filters[key].length > 0) params.set(param, filters[key].join(','));
  }
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set(SORT_PARAM, filters.sort);
  if (filters.onlyFavorites) params.set(FAVORITES_PARAM, '1');

  return params.toString();
}
