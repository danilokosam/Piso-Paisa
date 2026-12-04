import { describe, expect, it } from 'vitest';
import { normalizeText, slugify } from '../../../src/domain/shared/text';

describe('normalizeText (BR-73: case- and accent-insensitive)', () => {
  it.each([
    ['Medellín', 'medellin'],
    ['ITAGÜÍ', 'itagui'],
    ['  El   Peñol ', 'el penol'],
    ['Santa Fe de Antioquia', 'santa fe de antioquia'],
  ])('normalizes %j to %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });
});

describe('slugify', () => {
  it.each([
    ['Apartamento en Laureles', 'apartamento-en-laureles'],
    ['Penthouse  con vista — Medellín!', 'penthouse-con-vista-medellin'],
    ['Año 2024: ¿Nuevo?', 'ano-2024-nuevo'],
    ['---hola---', 'hola'],
  ])('slugifies %j to %j', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('truncates long text at a word boundary', () => {
    const slug = slugify('palabra '.repeat(20), 30);
    expect(slug.length).toBeLessThanOrEqual(30);
    expect(slug.endsWith('-')).toBe(false);
    expect(slug).toMatch(/^palabra(-palabra)*$/);
  });

  it('returns an empty string when nothing is left', () => {
    expect(slugify('¡¿!?')).toBe('');
  });
});

describe('slugify edge cases', () => {
  it('hard-cuts a single long word that has no boundary', () => {
    expect(slugify('a'.repeat(50), 10)).toBe('a'.repeat(10));
  });
});
