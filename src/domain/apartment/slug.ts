import { slugify } from '../shared/text';

/** Public URL slug: lowercase words separated by single hyphens, max 80 chars. */
export const LISTING_SLUG_PATTERN = /^(?=.{1,80}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_SUFFIX_PATTERN = /^[a-z0-9]{4}$/;

const MAX_SLUG_LENGTH = 80;

/**
 * Builds the permanent slug of a listing (BR-43), e.g. `apartamento-laureles-medellin-7k2f`.
 * It is generated once at creation and never changes, even if the title does.
 *
 * @param suffix 4 random base36 chars, injected so this function stays pure and testable.
 */
export function createListingSlug(
  titleEs: string,
  municipalityName: string,
  suffix: string,
): string {
  if (!SLUG_SUFFIX_PATTERN.test(suffix)) {
    throw new Error('Slug suffix must be 4 lowercase base36 characters');
  }

  const municipality = slugify(municipalityName);
  const budget = MAX_SLUG_LENGTH - suffix.length - 1;
  const fullTitle = slugify(titleEs);
  const mentionsMunicipality = `-${fullTitle}-`.includes(`-${municipality}-`);

  const base = mentionsMunicipality
    ? slugify(titleEs, budget)
    : [slugify(titleEs, budget - municipality.length - 1), municipality].filter(Boolean).join('-');

  return `${base || 'apartamento'}-${suffix}`;
}
