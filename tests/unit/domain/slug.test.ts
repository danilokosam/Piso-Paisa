import { describe, expect, it } from 'vitest';
import { createListingSlug, LISTING_SLUG_PATTERN } from '../../../src/domain/apartment/slug';

describe('createListingSlug (BR-43)', () => {
  it('combines title, municipality and random suffix', () => {
    expect(createListingSlug('Apartamento en Laureles', 'Medellín', '7k2f')).toBe(
      'apartamento-en-laureles-medellin-7k2f',
    );
  });

  it('does not repeat the municipality when the title already mentions it', () => {
    expect(createListingSlug('Apartamento en Envigado centro', 'Envigado', 'a1b2')).toBe(
      'apartamento-en-envigado-centro-a1b2',
    );
  });

  it('keeps the slug short enough for URLs', () => {
    const slug = createListingSlug(
      'Hermoso apartamento '.repeat(10),
      'San Pedro de los Milagros',
      'zz99',
    );
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug).toMatch(LISTING_SLUG_PATTERN);
    expect(slug.endsWith('-zz99')).toBe(true);
  });

  it('rejects an invalid suffix (must be 4 lowercase base36 chars)', () => {
    expect(() => createListingSlug('Apartamento', 'Bello', 'XX')).toThrow();
    expect(() => createListingSlug('Apartamento', 'Bello', 'ab/c')).toThrow();
  });

  it('produces slugs that match the public pattern', () => {
    expect(createListingSlug('Casa ¡linda!', 'Itagüí', '0000')).toMatch(LISTING_SLUG_PATTERN);
  });
});
