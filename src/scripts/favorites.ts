import {
  FAVORITES_KEY,
  parseFavorites,
  serializeFavorites,
  toggleFavorite,
} from '../presentation/favorites';

/**
 * Favourites in the visitor's browser (BR-78): no account, nothing sent to the server.
 * Save buttons (`button[data-favorite-id]`) and the header link (`#favorites-link`) stay
 * hidden without JavaScript, since they could not work.
 */

const CHANGE = 'favorites-change';

export function readFavorites(): string[] {
  try {
    return parseFavorites(localStorage.getItem(FAVORITES_KEY));
  } catch {
    return []; // storage blocked (privacy settings)
  }
}

export function writeFavorites(ids: readonly string[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, serializeFavorites(ids));
  } catch {
    // Storage blocked or full: the change lasts for this page only.
  }
  dispatchEvent(new CustomEvent(CHANGE));
}

/** Calls back on changes from this page AND from other tabs. */
export function onFavoritesChange(callback: (ids: string[]) => void): void {
  addEventListener(CHANGE, () => callback(readFavorites()));
  addEventListener('storage', (event) => {
    if (event.key === FAVORITES_KEY || event.key === null) callback(readFavorites());
  });
}

function syncButtons(ids: readonly string[]): void {
  const saved = new Set(ids);
  for (const button of document.querySelectorAll<HTMLButtonElement>('button[data-favorite-id]')) {
    button.hidden = false;
    const on = saved.has(button.dataset['favoriteId'] ?? '');
    button.setAttribute('aria-pressed', String(on));
    const label = on ? button.dataset['labelSaved'] : button.dataset['labelSave'];
    const text = button.querySelector('[data-favorite-text]');
    if (text && label) text.textContent = label;
  }
}

function syncLink(ids: readonly string[]): void {
  const link = document.getElementById('favorites-link');
  if (!link) return;
  link.hidden = false;
  const count = link.querySelector<HTMLElement>('[data-favorites-count]');
  if (count) {
    count.textContent = String(ids.length);
    count.hidden = ids.length === 0;
  }
  link.setAttribute(
    'aria-label',
    (link.dataset['label'] ?? '{count}').replace('{count}', String(ids.length)),
  );
}

export function initFavorites(): void {
  const sync = (ids: readonly string[]) => {
    syncButtons(ids);
    syncLink(ids);
  };
  sync(readFavorites());
  onFavoritesChange(sync);

  document.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-favorite-id]');
    const id = button?.dataset['favoriteId'];
    if (!button || !id) return;
    event.preventDefault(); // the card behind is a link
    const next = toggleFavorite(readFavorites(), id);
    writeFavorites(next);
    pop(button, next.includes(id) ? 'add' : 'remove');
  });
}

/** Restarts the heart animation (styles/global.css); a burst only when saving. */
function pop(button: HTMLButtonElement, kind: 'add' | 'remove'): void {
  delete button.dataset['pop'];
  void button.offsetWidth; // restart even on quick repeated clicks
  button.dataset['pop'] = kind;
  window.clearTimeout(Number(button.dataset['popTimer']));
  button.dataset['popTimer'] = String(
    window.setTimeout(() => {
      delete button.dataset['pop'];
      delete button.dataset['popTimer'];
    }, 700),
  );
}
