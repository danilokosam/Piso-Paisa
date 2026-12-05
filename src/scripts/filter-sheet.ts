/**
 * Filters on phones and tablets: the "Filtros" button opens a full-screen sheet (a modal
 * `<dialog>`: focus stays inside, Escape closes it, the page behind is inert). The one filter
 * form is moved into the sheet while it is open and back to the sidebar when it closes, so
 * there is a single source of truth and its state is kept. Wide screens never use the sheet.
 */
export interface FilterSheet {
  /** Live result count on the "Ver N apartamentos" button and the active-filter badge. */
  update(results: number, activeFilters: number): void;
}

const WIDE = '(min-width: 64rem)'; // Tailwind `lg`: the sidebar is shown from here

export function initFilterSheet(form: HTMLFormElement, reset: () => void): FilterSheet | undefined {
  const dialog = document.getElementById('filter-sheet');
  const opener = document.getElementById('open-filters');
  const home = form.parentElement;
  if (!(dialog instanceof HTMLDialogElement) || !opener || !home) return undefined;
  const body = dialog.querySelector<HTMLElement>('[data-sheet-body]');
  const done = dialog.querySelector<HTMLButtonElement>('[data-sheet-done]');
  const doneLabel = done?.querySelector<HTMLElement>('[data-label]');
  const badge = opener.querySelector<HTMLElement>('[data-filter-count]');
  const badgeText = opener.querySelector<HTMLElement>('[data-filter-count-text]');
  if (!body) return undefined;

  opener.addEventListener('click', () => {
    body.append(form);
    dialog.showModal();
  });
  // Back to the sidebar whichever way it closed (button, Escape, backdrop, resize).
  dialog.addEventListener('close', () => {
    home.append(form);
  });
  dialog.querySelector('[data-sheet-close]')?.addEventListener('click', () => dialog.close());
  done?.addEventListener('click', () => {
    dialog.close();
    document.getElementById('result-count')?.scrollIntoView({ block: 'start' });
  });
  dialog.querySelector('[data-sheet-reset]')?.addEventListener('click', reset);
  // A click on the dimmed backdrop (the dialog box itself, outside its content) closes it.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  matchMedia(WIDE).addEventListener('change', (event) => {
    if (event.matches && dialog.open) dialog.close();
  });

  return {
    update(results, activeFilters) {
      if (done && doneLabel) {
        const template =
          (results === 1 ? done.dataset['templateOne'] : done.dataset['template']) ?? '{count}';
        doneLabel.textContent = template.replace('{count}', String(results));
      }
      if (badge) {
        badge.hidden = activeFilters === 0;
        badge.textContent = String(activeFilters);
      }
      // The bare number is unclear for screen readers: they get "3 filtros activos".
      if (badgeText) {
        badgeText.textContent =
          activeFilters === 0
            ? ''
            : (badgeText.dataset['label'] ?? '{count}').replace('{count}', String(activeFilters));
      }
    },
  };
}
