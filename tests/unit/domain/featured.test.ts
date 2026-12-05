import { describe, expect, it } from 'vitest';
import { featuredListings } from '../../../src/domain/search/featured';
import { catalogItem } from '../../fixtures/catalog';

const cover = { path: 'x/1.webp', width: 1600, height: 1067 };
const slugs = (items: { slug: string }[]) => items.map((i) => i.slug);

describe('featured listings on the home page (BR-79)', () => {
  it('shows the newest listings first, up to the requested count', () => {
    const items = [
      catalogItem({ slug: 'old', publishedAt: '2026-01-01T00:00:00.000Z', coverImage: cover }),
      catalogItem({ slug: 'new', publishedAt: '2026-03-01T00:00:00.000Z', coverImage: cover }),
      catalogItem({ slug: 'mid', publishedAt: '2026-02-01T00:00:00.000Z', coverImage: cover }),
    ];
    expect(slugs(featuredListings(items, 2))).toEqual(['new', 'mid']);
  });

  it('prefers available listings with a photo over reserved ones or ones without photos', () => {
    const items = [
      catalogItem({
        slug: 'reserved',
        status: 'reserved',
        coverImage: cover,
        publishedAt: '2026-05-01T00:00:00.000Z',
      }),
      catalogItem({ slug: 'no-photo', publishedAt: '2026-04-01T00:00:00.000Z' }),
      catalogItem({ slug: 'ok', coverImage: cover, publishedAt: '2026-01-01T00:00:00.000Z' }),
    ];
    expect(slugs(featuredListings(items, 3))).toEqual(['ok', 'reserved', 'no-photo']);
  });

  it('breaks ties by slug and never mutates its input', () => {
    const items = [catalogItem({ slug: 'b' }), catalogItem({ slug: 'a' })];
    const before = slugs(items);
    expect(slugs(featuredListings(items, 2))).toEqual(['a', 'b']);
    expect(slugs(items)).toEqual(before);
  });

  it('returns fewer when the catalog is small, and nothing for an empty catalog', () => {
    expect(featuredListings([catalogItem()], 4)).toHaveLength(1);
    expect(featuredListings([], 4)).toEqual([]);
  });
});
