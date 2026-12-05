import type { CatalogItem } from '../domain/search/catalog-item';
import { PAGE_PARAM, pageFromQuery, pageLinks, paginate } from '../domain/search/pagination';
import { searchCatalog } from '../domain/search/search';
import { filtersFromQuery, filtersToQuery } from '../domain/search/url-codec';
import { digitsOnly } from '../presentation/filter-ui';
import { onFavoritesChange, readFavorites, writeFavorites } from './favorites';
import { initFilterPanel } from './filter-panel';
import { initFilterSheet } from './filter-sheet';

/**
 * Client-side catalog filtering (ADR 0006, BR-70…BR-76).
 * Reads the dataset embedded at build time, never calls the network, and keeps the
 * active filters in the URL so searches can be shared.
 */

/** Form fields whose values are lists in the URL (`strata=3,4`). */
const LIST_FIELDS = new Set(['strata', 'amenities']);
/** Price boxes may show separators (`300.000.000`); the URL keeps plain digits. */
const DIGIT_FIELDS = new Set(['pmin', 'pmax']);

function formToQuery(form: HTMLFormElement): URLSearchParams {
  const data = new FormData(form);
  const params = new URLSearchParams();
  for (const key of new Set(data.keys())) {
    const values = data
      .getAll(key)
      .map(String)
      .map((v) => (DIGIT_FIELDS.has(key) ? digitsOnly(v) : v.trim()))
      .filter(Boolean);
    if (values.length > 0)
      params.set(key, LIST_FIELDS.has(key) ? values.join(',') : (values[0] ?? ''));
  }
  return params;
}

function queryToForm(form: HTMLFormElement, params: URLSearchParams): void {
  for (const element of Array.from(form.elements)) {
    if (element instanceof HTMLInputElement && element.type === 'checkbox') {
      const values = (params.get(element.name) ?? '').split(',');
      element.checked = values.includes(element.value);
    } else if (element instanceof HTMLInputElement && element.type === 'radio') {
      // Pills (operation, rooms): the one matching the URL, else the default ("Todas").
      const value = params.get(element.name);
      element.checked = value === null ? element.defaultChecked : element.value === value;
    } else if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement) {
      const value = params.get(element.name);
      if (element instanceof HTMLSelectElement) {
        element.value = value ?? element.options[0]?.value ?? '';
      } else {
        element.value = value ?? '';
      }
    }
  }
}

function readDataset(): CatalogItem[] {
  const node = document.getElementById('catalog-data');
  return node?.textContent ? (JSON.parse(node.textContent) as CatalogItem[]) : [];
}

interface Pager {
  nav: HTMLElement;
  prev: HTMLAnchorElement;
  next: HTMLAnchorElement;
  list: HTMLElement;
  status: HTMLElement;
}

function findPager(): Pager | undefined {
  const nav = document.getElementById('pagination');
  const prev = nav?.querySelector<HTMLAnchorElement>('[data-page-prev]');
  const next = nav?.querySelector<HTMLAnchorElement>('[data-page-next]');
  const list = nav?.querySelector<HTMLElement>('[data-page-list]');
  const status = nav?.querySelector<HTMLElement>('[data-page-status]');
  return nav && prev && next && list && status ? { nav, prev, next, list, status } : undefined;
}

const fill = (template: string | undefined, values: Record<string, number>) =>
  Object.entries(values).reduce(
    (text, [k, v]) => text.replace(`{${k}}`, String(v)),
    template ?? '',
  );

/** Points a pager link at a page, or disables it (`aria-disabled`, no href) when out of range. */
function setLink(link: HTMLAnchorElement, page: number | undefined, hrefOf: (p: number) => string) {
  if (page === undefined) {
    link.removeAttribute('href');
    link.setAttribute('aria-disabled', 'true');
    delete link.dataset['page'];
  } else {
    link.href = hrefOf(page);
    link.removeAttribute('aria-disabled');
    link.dataset['page'] = String(page);
  }
}

function renderPager(pager: Pager, page: number, pageCount: number, hrefOf: (p: number) => string) {
  pager.nav.hidden = pageCount <= 1;
  setLink(pager.prev, page > 1 ? page - 1 : undefined, hrefOf);
  setLink(pager.next, page < pageCount ? page + 1 : undefined, hrefOf);
  pager.status.textContent = fill(pager.nav.dataset['status'], { page, count: pageCount });

  const items = pageLinks(page, pageCount).map((link) => {
    const li = document.createElement('li');
    if (link === 'gap') {
      li.textContent = '…';
      li.className = 'px-1 text-muted';
      li.setAttribute('aria-hidden', 'true');
      return li;
    }
    const a = document.createElement('a');
    a.href = hrefOf(link);
    a.dataset['page'] = String(link);
    a.textContent = String(link);
    a.setAttribute('aria-label', fill(pager.nav.dataset['pageLabel'], { page: link }));
    a.className =
      'inline-flex size-11 items-center justify-center rounded-full text-sm font-medium tabular-nums ' +
      (link === page ? 'bg-brand-600 text-white' : 'text-ink-soft hover:bg-subtle');
    if (link === page) a.setAttribute('aria-current', 'page');
    li.append(a);
    return li;
  });
  pager.list.replaceChildren(...items);
}

export function initCatalog(): void {
  const form = document.getElementById('filters');
  const grid = document.getElementById('listing-grid');
  const count = document.getElementById('result-count');
  const empty = document.getElementById('empty-state');
  const clear = document.getElementById('clear-filters');
  const pager = findPager();
  if (!(form instanceof HTMLFormElement) || !grid || !count || !empty) return;

  const items = readDataset();
  const cards = new Map<string, HTMLElement>();
  for (const card of Array.from(grid.querySelectorAll<HTMLElement>('[data-id]'))) {
    if (card.dataset['id']) cards.set(card.dataset['id'], card);
  }

  // Favourites (BR-78): forget ids of listings that are no longer public.
  const known = new Set(items.map((i) => i.id));
  const stored = readFavorites();
  let favorites = new Set(stored.filter((id) => known.has(id)));
  if (favorites.size !== stored.length) writeFavorites([...favorites]);
  for (const toggle of form.querySelectorAll<HTMLElement>('[data-favorites-filter]')) {
    toggle.hidden = false;
  }
  const emptyText = empty.querySelector<HTMLElement>('[data-empty-text]');
  const defaultEmpty = emptyText?.textContent ?? '';

  // Chips and "clear all" re-render from the form, back on page 1.
  const panel = initFilterPanel(form, items, () => render(formToQuery(form), 1));
  const sheet = initFilterSheet(form, () => {
    form.reset();
    render(new URLSearchParams(), 1);
  });

  const urlFor = (query: string, page: number) => {
    const params = new URLSearchParams(query);
    if (page > 1) params.set(PAGE_PARAM, String(page));
    const search = params.toString();
    return `${location.pathname}${search ? `?${search}` : ''}`;
  };

  /** Shows the requested page of results; `push` adds a history entry (page changes only). */
  const render = (params: URLSearchParams, requestedPage: number, push = false) => {
    // Untrusted input: the codec validates every parameter (BR-75).
    const filters = filtersFromQuery(params);
    const results = searchCatalog(items, filters, favorites);
    const { page, pageCount, start, end } = paginate(results.length, requestedPage);
    const onPage = new Set(results.slice(start, end).map((r) => r.id));

    for (const [id, card] of cards) card.hidden = !onPage.has(id);
    for (const result of results) {
      const card = cards.get(result.id);
      if (card) grid.append(card); // re-order in place
    }

    const template =
      results.length === 1 ? count.dataset['templateOne'] : count.dataset['template'];
    count.textContent = (template ?? '{count}').replace('{count}', String(results.length));
    empty.hidden = results.length > 0;
    if (emptyText) {
      emptyText.textContent = filters.onlyFavorites
        ? (emptyText.dataset['favoritesEmpty'] ?? defaultEmpty)
        : defaultEmpty;
    }

    const active = panel.update(filters);
    sheet?.update(results.length, active);
    const query = filtersToQuery(filters);
    if (pager) renderPager(pager, page, pageCount, (p) => urlFor(query, p));

    const url = urlFor(query, page);
    if (url !== `${location.pathname}${location.search}`) {
      if (push) history.pushState(null, '', url);
      else history.replaceState(null, '', url);
    }
  };

  const initial = new URLSearchParams(location.search);
  queryToForm(form, filtersToQueryParams(initial));
  render(initial, pageFromQuery(initial));

  // Any filter change starts again from page 1.
  form.addEventListener('input', () => render(formToQuery(form), 1));
  form.addEventListener('change', () => render(formToQuery(form), 1));
  // Fields outside the form element (the sort, next to the results) via the form attribute.
  for (const element of Array.from(form.elements)) {
    if (!form.contains(element))
      element.addEventListener('change', () => render(formToQuery(form), 1));
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    render(formToQuery(form), 1);
  });
  clear?.addEventListener('click', () => {
    form.reset();
    render(new URLSearchParams(), 1);
  });

  pager?.nav.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-page]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    render(formToQuery(form), Number(link.dataset['page']), true);
    // Back to the top of the results, and keyboard/screen-reader focus with it.
    count.focus({ preventScroll: true });
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    count.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  });

  // Saving/removing a favourite (here or in another tab) refreshes the favourites view.
  onFavoritesChange((ids) => {
    favorites = new Set(ids.filter((id) => known.has(id)));
    const params = new URLSearchParams(location.search);
    if (params.get('fav') === '1') render(params, pageFromQuery(params));
  });

  // Back/forward between pages restores filters and page from the URL.
  addEventListener('popstate', () => {
    const params = new URLSearchParams(location.search);
    queryToForm(form, filtersToQueryParams(params));
    render(params, pageFromQuery(params));
  });
}

/** Normalizes raw URL params through the codec so the form only shows valid values. */
function filtersToQueryParams(params: URLSearchParams): URLSearchParams {
  return new URLSearchParams(filtersToQuery(filtersFromQuery(params)));
}
