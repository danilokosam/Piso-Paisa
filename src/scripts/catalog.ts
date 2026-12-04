import type { CatalogItem } from '../domain/search/catalog-item';
import { searchCatalog } from '../domain/search/search';
import { filtersFromQuery, filtersToQuery } from '../domain/search/url-codec';

/**
 * Client-side catalog filtering (ADR 0006, BR-70…BR-76).
 * Reads the dataset embedded at build time, never calls the network, and keeps the
 * active filters in the URL so searches can be shared.
 */

/** Form fields whose values are lists in the URL (`strata=3,4`). */
const LIST_FIELDS = new Set(['strata', 'amenities']);

function formToQuery(form: HTMLFormElement): URLSearchParams {
  const data = new FormData(form);
  const params = new URLSearchParams();
  for (const key of new Set(data.keys())) {
    const values = data
      .getAll(key)
      .map(String)
      .map((v) => v.trim())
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

export function initCatalog(): void {
  const form = document.getElementById('filters');
  const grid = document.getElementById('listing-grid');
  const count = document.getElementById('result-count');
  const empty = document.getElementById('empty-state');
  const clear = document.getElementById('clear-filters');
  if (!(form instanceof HTMLFormElement) || !grid || !count || !empty) return;

  const items = readDataset();
  const cards = new Map<string, HTMLElement>();
  for (const card of Array.from(grid.querySelectorAll<HTMLElement>('[data-id]'))) {
    if (card.dataset['id']) cards.set(card.dataset['id'], card);
  }

  const render = (params: URLSearchParams) => {
    // Untrusted input: the codec validates every parameter (BR-75).
    const filters = filtersFromQuery(params);
    const results = searchCatalog(items, filters);
    const visible = new Set(results.map((r) => r.id));

    for (const [id, card] of cards) card.hidden = !visible.has(id);
    for (const result of results) {
      const card = cards.get(result.id);
      if (card) grid.append(card); // re-order in place
    }

    const template =
      results.length === 1 ? count.dataset['templateOne'] : count.dataset['template'];
    count.textContent = (template ?? '{count}').replace('{count}', String(results.length));
    empty.hidden = results.length > 0;

    const query = filtersToQuery(filters);
    const url = `${location.pathname}${query ? `?${query}` : ''}`;
    if (url !== `${location.pathname}${location.search}`) history.replaceState(null, '', url);
  };

  const initial = new URLSearchParams(location.search);
  queryToForm(form, filtersToQueryParams(initial));
  render(initial);

  form.addEventListener('input', () => render(formToQuery(form)));
  form.addEventListener('change', () => render(formToQuery(form)));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    render(formToQuery(form));
  });
  clear?.addEventListener('click', () => {
    form.reset();
    render(new URLSearchParams());
  });
}

/** Normalizes raw URL params through the codec so the form only shows valid values. */
function filtersToQueryParams(params: URLSearchParams): URLSearchParams {
  return new URLSearchParams(filtersToQuery(filtersFromQuery(params)));
}
