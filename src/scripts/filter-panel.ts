import type { Locale } from '../domain/shared/locale';
import type { CatalogItem } from '../domain/search/catalog-item';
import type { OperationFilter, SearchFilters } from '../domain/search/search';
import {
  activeFilterChips,
  sectionSummaries,
  type SummaryText,
  formatCompactCop,
  groupDigits,
  linearScale,
  logScale,
  priceBounds,
  SLIDER_STEPS,
  type SliderScale,
} from '../presentation/filter-ui';

/**
 * Catalog filter panel enhancements: price/area range sliders synced with the typed boxes,
 * and the "active filters" chips. The form stays the source of truth: sliders write into
 * the boxes, chips clear form fields, and the catalog re-renders from the form.
 */

interface FilterText extends Omit<SummaryText, 'subregion' | 'municipality' | 'amenity'> {
  subregions: Record<string, string>;
  municipalities: Record<string, string>;
  amenities: Record<string, string>;
}

function readText(): SummaryText | undefined {
  const raw = document.getElementById('filter-text')?.textContent;
  if (!raw) return undefined;
  const text = JSON.parse(raw) as FilterText;
  return {
    ...text,
    subregion: (id) => text.subregions[id] ?? id,
    municipality: (id) => text.municipalities[id] ?? id,
    amenity: (id) => text.amenities[id] ?? id,
  };
}

interface RangeControl {
  kind: 'price' | 'area';
  minInput: HTMLInputElement;
  maxInput: HTMLInputElement;
  minThumb: HTMLInputElement;
  maxThumb: HTMLInputElement;
  fill: HTMLElement;
  scale: SliderScale;
}

export interface FilterPanel {
  /** Reflects the filters just rendered: sliders, chips, section summaries. Returns the
   *  number of active filters. */
  update(filters: SearchFilters): number;
}

export function initFilterPanel(
  form: HTMLFormElement,
  items: readonly CatalogItem[],
  rerender: () => void,
): FilterPanel {
  const text = readText();
  const locale: Locale = text?.locale ?? 'es';
  const areas = items.map((i) => i.areaM2);
  const areaScale = linearScale(Math.min(...areas, 0), Math.max(...areas, 1), 5);
  const priceScale = (operation: OperationFilter) => {
    const { min, max } = priceBounds(items, operation);
    return logScale(min, max);
  };

  const ranges: RangeControl[] = [];
  for (const fieldset of Array.from(form.querySelectorAll<HTMLElement>('[data-range-filter]'))) {
    const q = <T extends Element>(selector: string) => fieldset.querySelector<T>(selector);
    const minInput = q<HTMLInputElement>('[data-range-input="min"]');
    const maxInput = q<HTMLInputElement>('[data-range-input="max"]');
    const minThumb = q<HTMLInputElement>('[data-range-thumb="min"]');
    const maxThumb = q<HTMLInputElement>('[data-range-thumb="max"]');
    const fill = q<HTMLElement>('[data-range-fill]');
    const slider = q<HTMLElement>('[data-range-slider]');
    if (!minInput || !maxInput || !minThumb || !maxThumb || !fill || !slider) continue;
    const kind = fieldset.dataset['rangeFilter'] === 'area' ? 'area' : 'price';
    const range: RangeControl = {
      kind,
      minInput,
      maxInput,
      minThumb,
      maxThumb,
      fill,
      scale: kind === 'area' ? areaScale : priceScale('any'),
    };
    ranges.push(range);
    slider.hidden = false;

    // Thumb moved: write the value into its box. The event then bubbles to the form, which
    // re-renders the catalog from the boxes. Thumbs never cross.
    const onThumb = (moved: 'min' | 'max') => () => {
      let low = Number(minThumb.value);
      let high = Number(maxThumb.value);
      if (low > high) {
        if (moved === 'min') low = high;
        else high = low;
        minThumb.value = String(low);
        maxThumb.value = String(high);
      }
      minInput.value = low === 0 ? '' : show(range, range.scale.toValue(low));
      maxInput.value = high === SLIDER_STEPS ? '' : show(range, range.scale.toValue(high));
      paint(range);
    };
    minThumb.addEventListener('input', onThumb('min'));
    maxThumb.addEventListener('input', onThumb('max'));
  }

  /** Box text for a value: grouped pesos for price, plain number for area. */
  function show(range: RangeControl, value: number): string {
    return range.kind === 'price' ? groupDigits(value, locale) : String(value);
  }

  const describe = (range: RangeControl, position: number) => {
    const value = range.scale.toValue(position);
    return range.kind === 'price' ? formatCompactCop(value, locale) : `${value} m²`;
  };

  function paint(range: RangeControl) {
    const low = Number(range.minThumb.value);
    const high = Number(range.maxThumb.value);
    // CSSOM writes are allowed by the CSP (style attributes in HTML are not).
    range.fill.style.left = `${(low / SLIDER_STEPS) * 100}%`;
    range.fill.style.right = `${100 - (high / SLIDER_STEPS) * 100}%`;
    range.minThumb.setAttribute('aria-valuetext', describe(range, low));
    range.maxThumb.setAttribute('aria-valuetext', describe(range, high));
  }

  function syncRange(range: RangeControl, min: number | undefined, max: number | undefined) {
    // Don't move a thumb under the user's finger: it already shows what they chose.
    const dragging = document.activeElement;
    if (dragging !== range.minThumb)
      range.minThumb.value = String(min === undefined ? 0 : range.scale.toPosition(min));
    if (dragging !== range.maxThumb)
      range.maxThumb.value = String(max === undefined ? SLIDER_STEPS : range.scale.toPosition(max));
    paint(range);
    // Boxes show the validated values (grouped for price), except the one being typed in.
    for (const [input, value] of [
      [range.minInput, min],
      [range.maxInput, max],
    ] as const) {
      if (document.activeElement !== input)
        input.value = value === undefined ? '' : show(range, value);
    }
  }

  // Active filters
  const section = document.getElementById('active-filters');
  const list = section?.querySelector<HTMLElement>('[data-chip-list]');
  const clearAll = document.getElementById('clear-all');
  const searchBox = form.elements.namedItem('q');

  const clearField = (name: string, value?: string) => {
    for (const element of Array.from(form.elements)) {
      if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement)) continue;
      if (element.name !== name) continue;
      if (element instanceof HTMLInputElement && element.type === 'checkbox') {
        if (value === undefined || element.value === value) element.checked = false;
      } else if (element instanceof HTMLInputElement && element.type === 'radio') {
        element.checked = element.defaultChecked; // back to "Todas" / "Todos"
      } else if (element instanceof HTMLSelectElement) {
        element.selectedIndex = 0;
      } else {
        element.value = '';
      }
    }
  };

  const focusAfterRemoval = (index: number) => {
    const chips = list?.querySelectorAll<HTMLButtonElement>('button') ?? [];
    const next = chips[Math.min(index, chips.length - 1)];
    if (next) next.focus();
    else focusStart();
  };

  /** Where focus goes after clearing: the search box, or the filters button when the panel
   *  is folded away (phones). */
  const focusStart = () => {
    if (searchBox instanceof HTMLInputElement && searchBox.getClientRects().length > 0)
      searchBox.focus();
    else document.getElementById('open-filters')?.focus();
  };

  list?.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-clear]');
    if (!button) return;
    const index = Array.from(list.querySelectorAll('button')).indexOf(button);
    for (const entry of JSON.parse(button.dataset['clear'] ?? '[]') as {
      name: string;
      value?: string;
    }[])
      clearField(entry.name, entry.value);
    rerender();
    focusAfterRemoval(index);
  });

  clearAll?.addEventListener('click', () => {
    form.reset();
    rerender();
    focusStart();
  });

  const summaries = Array.from(form.querySelectorAll<HTMLElement>('details[data-section]'));
  function renderSummaries(filters: SearchFilters) {
    if (!text) return;
    const values = sectionSummaries(filters, text);
    for (const section of summaries) {
      const target = section.querySelector<HTMLElement>('[data-summary]');
      if (!target) continue;
      const value = values[section.dataset['section'] as keyof typeof values];
      target.textContent = value ?? target.dataset['any'] ?? '';
      target.toggleAttribute('data-active', value !== undefined);
    }
  }

  function renderChips(filters: SearchFilters): number {
    if (!section || !list || !text) return 0;
    const chips = activeFilterChips(filters, text);
    section.hidden = chips.length === 0;
    const template = list.dataset['removeLabel'] ?? '{label}';
    list.replaceChildren(
      ...chips.map((chip) => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset['clear'] = JSON.stringify(chip.clear);
        button.dataset['chip'] = chip.id;
        button.setAttribute('aria-label', template.replace('{label}', chip.label));
        button.className =
          'inline-flex max-w-full min-h-8 items-center gap-1.5 rounded-full bg-mint-200 py-1 pr-2 pl-3 text-sm text-mint-900 hover:bg-mint-300 dark:bg-subtle-strong dark:text-ink dark:hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500';
        const label = document.createElement('span');
        label.className = 'truncate';
        label.textContent = chip.label;
        const x = document.createElement('span');
        x.setAttribute('aria-hidden', 'true');
        x.className = 'text-base leading-none opacity-70';
        x.textContent = '×';
        button.append(label, x);
        li.append(button);
        li.className = 'max-w-full';
        return li;
      }),
    );
    return chips.length;
  }

  return {
    update(filters) {
      for (const range of ranges) {
        if (range.kind === 'price') {
          range.scale = priceScale(filters.operation);
          syncRange(range, filters.priceMin, filters.priceMax);
        } else {
          syncRange(range, filters.areaMin, filters.areaMax);
        }
      }
      renderSummaries(filters);
      return renderChips(filters);
    },
  };
}
