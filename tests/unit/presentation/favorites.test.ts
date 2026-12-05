import { describe, expect, it } from 'vitest';
import {
  MAX_FAVORITES,
  parseFavorites,
  serializeFavorites,
  toggleFavorite,
} from '../../../src/presentation/favorites';

const ID1 = 'f0000000-0000-4000-8000-000000000001';
const ID2 = 'f0000000-0000-4000-8000-000000000002';

describe('parseFavorites (untrusted localStorage)', () => {
  it('reads a stored list', () => {
    expect(parseFavorites(JSON.stringify([ID1, ID2]))).toEqual([ID1, ID2]);
  });

  it('treats anything broken as an empty list', () => {
    for (const raw of [null, '', 'not json', '{}', '"x"', '42', JSON.stringify({ ids: [ID1] })]) {
      expect(parseFavorites(raw), String(raw)).toEqual([]);
    }
  });

  it('drops entries that are not listing ids, and duplicates', () => {
    expect(parseFavorites(JSON.stringify([ID1, 7, '<script>', ID1, null, ID2]))).toEqual([
      ID1,
      ID2,
    ]);
  });

  it('never grows beyond the limit', () => {
    const many = Array.from(
      { length: MAX_FAVORITES + 10 },
      (_, i) => `f0000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    );
    expect(parseFavorites(JSON.stringify(many))).toHaveLength(MAX_FAVORITES);
  });
});

describe('toggleFavorite', () => {
  it('adds a new listing first and removes a saved one', () => {
    expect(toggleFavorite([ID1], ID2)).toEqual([ID2, ID1]);
    expect(toggleFavorite([ID2, ID1], ID2)).toEqual([ID1]);
  });

  it('round-trips through storage', () => {
    expect(parseFavorites(serializeFavorites([ID1, ID2]))).toEqual([ID1, ID2]);
  });
});
