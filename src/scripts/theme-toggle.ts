/**
 * Light/dark switch in the header. /theme-init.js already applied the theme before paint;
 * this wires the button, remembers an explicit choice and otherwise follows the system.
 */

type Theme = 'light' | 'dark';
const KEY = 'theme';

function saved(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

function apply(theme: Theme, button: HTMLButtonElement): void {
  document.documentElement.dataset['theme'] = theme;
  button.setAttribute('aria-pressed', String(theme === 'dark'));
}

export function initThemeToggle(): void {
  const button = document.getElementById('theme-toggle');
  if (!(button instanceof HTMLButtonElement)) return;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const current = (): Theme =>
    document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light';

  apply(saved() ?? (system.matches ? 'dark' : 'light'), button);
  button.hidden = false; // without JavaScript there is nothing to toggle

  button.addEventListener('click', () => {
    const next: Theme = current() === 'dark' ? 'light' : 'dark';
    apply(next, button);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
  });

  system.addEventListener('change', (event) => {
    if (!saved()) apply(event.matches ? 'dark' : 'light', button);
  });
}

initThemeToggle();
