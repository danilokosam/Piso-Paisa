import type { Locale } from '../domain/shared/locale';
import type { OperationFilter, SearchFilters } from '../domain/search/search';

/**
 * Pure helpers for the catalog filter panel: compact money, range-slider scales, slider bounds
 * from the dataset and the "active filters" chips. No DOM: the catalog script wires them.
 */

const COMPACT: Record<Locale, Intl.NumberFormat> = {
  es: new Intl.NumberFormat('es-CO', {
    notation: 'compact',
    maximumFractionDigits: 1,
    useGrouping: 'always',
  }),
  en: new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }),
};

/** `$ 300 M` (es) / `$300M` (en): short enough for chips and slider labels. */
export function formatCompactCop(amount: number, locale: Locale): string {
  const number = COMPACT[locale].format(amount).replace(/\u00a0/g, ' ');
  return locale === 'es' ? `$ ${number}` : `$${number}`;
}

/** Two significant digits: slider values read as round numbers (1.200.000, not 1.234.567). */
export function roundNice(value: number): number {
  if (value <= 0) return 0;
  const magnitude = 10 ** (Math.floor(Math.log10(value)) - 1);
  return Math.round(value / magnitude) * magnitude;
}

/** Slider positions run 0…SLIDER_STEPS; a scale maps them to filter values and back. */
export const SLIDER_STEPS = 100;

export interface SliderScale {
  min: number;
  max: number;
  toValue(position: number): number;
  toPosition(value: number): number;
}

const clampPosition = (p: number) => Math.min(SLIDER_STEPS, Math.max(0, Math.round(p)));

/**
 * Logarithmic: equal slider distance = equal ratio, so one slider serves rents (millions)
 * and sales (hundreds of millions) alike. Ends are exact, inner values are rounded.
 */
export function logScale(min: number, max: number): SliderScale {
  const low = Math.log(Math.max(1, min));
  const high = Math.log(Math.max(min + 1, max));
  return {
    min,
    max,
    toValue(position) {
      const p = clampPosition(position);
      if (p === 0) return min;
      if (p === SLIDER_STEPS) return max;
      return roundNice(Math.exp(low + ((high - low) * p) / SLIDER_STEPS));
    },
    toPosition(value) {
      if (value <= min) return 0;
      if (value >= max) return SLIDER_STEPS;
      return clampPosition(((Math.log(value) - low) / (high - low)) * SLIDER_STEPS);
    },
  };
}

/** Linear between `min` and `max`, snapped outward to multiples of `step` (e.g. 5 m²). */
export function linearScale(min: number, max: number, step: number): SliderScale {
  const low = Math.floor(min / step) * step;
  const high = Math.max(low + step, Math.ceil(max / step) * step);
  return {
    min: low,
    max: high,
    toValue(position) {
      const raw = low + ((high - low) * clampPosition(position)) / SLIDER_STEPS;
      return Math.min(high, Math.max(low, Math.round(raw / step) * step));
    },
    toPosition(value) {
      return clampPosition(((value - low) / (high - low)) * SLIDER_STEPS);
    },
  };
}

interface Priced {
  salePrice?: number | undefined;
  rentPrice?: number | undefined;
}

/** Lowest and highest price the slider must cover for the chosen operation. */
export function priceBounds(
  items: readonly Priced[],
  operation: OperationFilter,
): { min: number; max: number } {
  const prices = items.flatMap((item) => [
    ...(operation !== 'rent' && item.salePrice !== undefined ? [item.salePrice] : []),
    ...(operation !== 'sale' && item.rentPrice !== undefined ? [item.rentPrice] : []),
  ]);
  if (prices.length === 0) return { min: 0, max: 1 };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** A removable chip of the "active filters" bar and the form fields it resets. */
export interface FilterChip {
  id: string;
  label: string;
  /** Fields to clear: a whole field, or one checked `value` of a checkbox group. */
  clear: { name: string; value?: string }[];
}

export interface ChipText {
  locale: Locale;
  operations: Record<'sale' | 'rent', string>;
  price: string;
  area: string;
  /** Lower-case words for open ranges: "desde" / "hasta". */
  from: string;
  to: string;
  bedrooms: string;
  bathrooms: string;
  parking: string;
  stratum: string;
  favorites: string;
  subregion(id: string): string;
  municipality(id: string): string;
  amenity(id: string): string;
}

function rangeLabel(
  min: number | undefined,
  max: number | undefined,
  show: (v: number) => string,
  text: ChipText,
  unit = '',
): string {
  if (min !== undefined && max !== undefined) return `${show(min)} – ${show(max)}${unit}`;
  if (min !== undefined) return `${text.from} ${show(min)}${unit}`;
  return `${text.to} ${show(max ?? 0)}${unit}`;
}

export function activeFilterChips(filters: SearchFilters, text: ChipText): FilterChip[] {
  const chips: FilterChip[] = [];
  const add = (id: string, label: string, ...clear: FilterChip['clear']) =>
    chips.push({ id, label, clear });
  const decimal = new Intl.NumberFormat(text.locale === 'es' ? 'es-CO' : 'en-US', {
    maximumFractionDigits: 2,
  });

  if (filters.onlyFavorites) add('fav', text.favorites, { name: 'fav' });
  if (filters.operation !== 'any') add('op', text.operations[filters.operation], { name: 'op' });
  if (filters.query) add('q', `“${filters.query}”`, { name: 'q' });
  if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
    const money = (v: number) => formatCompactCop(v, text.locale);
    add(
      'price',
      `${text.price}: ${rangeLabel(filters.priceMin, filters.priceMax, money, text)}`,
      { name: 'pmin' },
      { name: 'pmax' },
    );
  }
  if (filters.subregionId) add('region', text.subregion(filters.subregionId), { name: 'region' });
  if (filters.municipalityId)
    add('city', text.municipality(filters.municipalityId), { name: 'city' });
  if (filters.bedroomsMin !== undefined)
    add('beds', `${text.bedrooms}: ${filters.bedroomsMin}+`, { name: 'beds' });
  if (filters.bathroomsMin !== undefined)
    add('baths', `${text.bathrooms}: ${filters.bathroomsMin}+`, { name: 'baths' });
  if (filters.parkingMin !== undefined)
    add('parking', `${text.parking}: ${filters.parkingMin}+`, { name: 'parking' });
  if (filters.areaMin !== undefined || filters.areaMax !== undefined) {
    const label = rangeLabel(
      filters.areaMin,
      filters.areaMax,
      (v) => decimal.format(v),
      text,
      ' m²',
    );
    add('area', `${text.area}: ${label}`, { name: 'amin' }, { name: 'amax' });
  }
  for (const s of filters.strata)
    add(`strata-${s}`, `${text.stratum} ${s}`, { name: 'strata', value: String(s) });
  for (const a of filters.amenities)
    add(`amenity-${a}`, text.amenity(a), { name: 'amenities', value: a });
  return chips;
}

/** The collapsible sections of the filter panel (the operation sits above them). */
export type FilterSection = 'where' | 'price' | 'space' | 'strata' | 'amenities';

export interface SummaryText extends ChipText {
  /** "{count} seleccionadas": amenities when there are too many to name. */
  selected: string;
}

/**
 * What each closed section shows next to its title, like "Medellín" or "2+ habitaciones".
 * A section without an active filter is left out: the page shows its own "any" text.
 */
export function sectionSummaries(
  filters: SearchFilters,
  text: SummaryText,
): Partial<Record<FilterSection, string>> {
  const out: Partial<Record<FilterSection, string>> = {};
  const decimal = new Intl.NumberFormat(text.locale === 'es' ? 'es-CO' : 'en-US', {
    maximumFractionDigits: 2,
  });

  const place = filters.municipalityId
    ? text.municipality(filters.municipalityId)
    : filters.subregionId && text.subregion(filters.subregionId);
  const where = [filters.query && `“${filters.query}”`, place].filter(Boolean);
  if (where.length > 0) out.where = where.join(' · ');

  if (filters.priceMin !== undefined || filters.priceMax !== undefined) {
    out.price = rangeLabel(
      filters.priceMin,
      filters.priceMax,
      (v) => formatCompactCop(v, text.locale),
      text,
    );
  }

  const lower = (word: string) => word.toLocaleLowerCase(text.locale);
  const space = [
    filters.bedroomsMin !== undefined && `${filters.bedroomsMin}+ ${lower(text.bedrooms)}`,
    filters.bathroomsMin !== undefined && `${filters.bathroomsMin}+ ${lower(text.bathrooms)}`,
    filters.parkingMin !== undefined && `${filters.parkingMin}+ ${lower(text.parking)}`,
    (filters.areaMin !== undefined || filters.areaMax !== undefined) &&
      rangeLabel(filters.areaMin, filters.areaMax, (v) => decimal.format(v), text, ' m²'),
  ].filter(Boolean);
  if (space.length > 0) out.space = space.join(' · ');

  if (filters.strata.length > 0) out.strata = filters.strata.join(', ');
  if (filters.amenities.length > 0) {
    out.amenities =
      filters.amenities.length <= 2
        ? filters.amenities.map((a) => text.amenity(a)).join(', ')
        : text.selected.replace('{count}', String(filters.amenities.length));
  }
  return out;
}

const GROUPED: Record<Locale, Intl.NumberFormat> = {
  es: new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0, useGrouping: 'always' }),
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: 'always' }),
};

/** Price boxes show `300.000.000` (es) / `300,000,000` (en) instead of a bare digit run. */
export function groupDigits(value: number, locale: Locale): string {
  return GROUPED[locale].format(value);
}

/** Whole pesos typed with any separators (`300.000.000`, `$ 2,900,000`) → plain digits. */
export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '');
}
