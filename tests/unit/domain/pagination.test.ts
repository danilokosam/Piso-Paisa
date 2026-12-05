import { describe, expect, it } from 'vitest';
import {
  PAGE_SIZE,
  pageFromQuery,
  pageLinks,
  paginate,
} from '../../../src/domain/search/pagination';

describe('paginate (BR-77)', () => {
  it('splits results into pages of PAGE_SIZE', () => {
    expect(PAGE_SIZE).toBe(12);
    expect(paginate(30, 1)).toEqual({ page: 1, pageCount: 3, start: 0, end: 12 });
    expect(paginate(30, 3)).toEqual({ page: 3, pageCount: 3, start: 24, end: 30 });
  });

  it('clamps out-of-range pages', () => {
    expect(paginate(30, 9).page).toBe(3);
    expect(paginate(30, 0).page).toBe(1);
  });

  it('always has one page, even with no results', () => {
    expect(paginate(0, 4)).toEqual({ page: 1, pageCount: 1, start: 0, end: 0 });
    expect(paginate(12, 1).pageCount).toBe(1);
    expect(paginate(13, 1).pageCount).toBe(2);
  });
});

describe('pageLinks', () => {
  it('lists every page when there are few', () => {
    expect(pageLinks(1, 1)).toEqual([1]);
    expect(pageLinks(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps first, last and neighbours, with gaps for the rest', () => {
    expect(pageLinks(1, 10)).toEqual([1, 2, 'gap', 10]);
    expect(pageLinks(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10]);
    expect(pageLinks(10, 10)).toEqual([1, 'gap', 9, 10]);
  });

  it('never hides a single page behind a gap', () => {
    expect(pageLinks(3, 10)).toEqual([1, 2, 3, 4, 'gap', 10]);
    expect(pageLinks(4, 10)).toEqual([1, 2, 3, 4, 5, 'gap', 10]);
  });
});

describe('pageFromQuery (untrusted URL)', () => {
  const page = (q: string) => pageFromQuery(new URLSearchParams(q));
  it('reads a positive integer', () => {
    expect(page('page=3')).toBe(3);
  });
  it('falls back to 1 for anything else', () => {
    for (const q of [
      '',
      'page=0',
      'page=-2',
      'page=1.5',
      'page=abc',
      'page=1e3',
      'page=99999999',
    ]) {
      expect(page(q), q).toBe(1);
    }
  });
});
