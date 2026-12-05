/**
 * Catalog pagination (BR-77). Pure: the page lives in the URL (`?page=2`) next to the filters,
 * and every filter change goes back to page 1.
 */

export const PAGE_SIZE = 12;
export const PAGE_PARAM = 'page';

export interface PageSlice {
  /** 1-based page, clamped to the existing pages. */
  page: number;
  pageCount: number;
  /** Index range of the results on this page: `results.slice(start, end)`. */
  start: number;
  end: number;
}

export function paginate(total: number, requested: number, size = PAGE_SIZE): PageSlice {
  const pageCount = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, Math.trunc(requested)), pageCount);
  const start = (page - 1) * size;
  return { page, pageCount, start, end: Math.min(start + size, total) };
}

/** Untrusted input: only small positive integers; anything else means page 1. */
export function pageFromQuery(params: URLSearchParams): number {
  const raw = params.get(PAGE_PARAM) ?? '';
  return /^[1-9]\d{0,3}$/.test(raw) ? Number(raw) : 1;
}

export type PageLink = number | 'gap';

/**
 * Page buttons to show: first, last, the current page and its neighbours. A gap that would
 * hide a single page shows that page instead, so the list never reads "1 … 3".
 */
export function pageLinks(current: number, pageCount: number): PageLink[] {
  const wanted = new Set([1, pageCount, current - 1, current, current + 1]);
  const pages = [...wanted].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const links: PageLink[] = [];
  for (const [i, page] of pages.entries()) {
    const previous = pages[i - 1];
    if (previous !== undefined && page - previous === 2) links.push(previous + 1);
    else if (previous !== undefined && page - previous > 2) links.push('gap');
    links.push(page);
  }
  return links;
}
