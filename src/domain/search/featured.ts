import type { CatalogItem } from './catalog-item';

/**
 * Listings shown on the home page (BR-79): with a photo before without (it is a visual page),
 * available before reserved, then newest first (ties by slug, so builds are deterministic). Never mutates.
 */
export function featuredListings(items: readonly CatalogItem[], count: number): CatalogItem[] {
  const rank = (item: CatalogItem) =>
    (item.coverImage ? 0 : 2) + (item.status === 'available' ? 0 : 1);
  return [...items]
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        b.publishedAt.localeCompare(a.publishedAt) ||
        a.slug.localeCompare(b.slug),
    )
    .slice(0, count);
}
