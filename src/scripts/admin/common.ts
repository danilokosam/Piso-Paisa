import { errorMessage } from '../../i18n/admin';
import { format } from '../../i18n/translate';
import {
  type AdminContainer,
  getAdminContainer,
} from '../../infrastructure/browser/admin-container';

/**
 * Shared admin panel helpers. All text is set with `textContent` (never innerHTML), so
 * data from the database can never inject markup.
 */

const FLASH_KEY = 'piso-paisa-admin-flash';

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
}

export function showError(codeOrText: string | null, { raw = false } = {}): void {
  const box = byId('error');
  box.textContent = codeOrText ? (raw ? codeOrText : errorMessage(codeOrText)) : '';
  box.hidden = !codeOrText;
  if (codeOrText) box.scrollIntoView({ block: 'nearest' });
}

export function showFlash(text: string | null): void {
  const box = byId('flash');
  box.textContent = text ?? '';
  box.hidden = !text;
}

/** A message for the next admin page (e.g. "saved" after redirecting to the list). */
export function queueFlash(text: string): void {
  sessionStorage.setItem(FLASH_KEY, text);
}

export function showQueuedFlash(): void {
  const text = sessionStorage.getItem(FLASH_KEY);
  sessionStorage.removeItem(FLASH_KEY);
  if (text) showFlash(text);
}

export function warningsText(warnings: readonly string[]): string {
  return warnings.map(errorMessage).join(' ');
}

/** Swaps a button's text while busy; only the [data-label] part changes, so icons stay. */
export function setBusy(button: HTMLButtonElement, busy: boolean): void {
  const label = button.querySelector<HTMLElement>('[data-label]') ?? button;
  button.dataset['idleText'] ??= label.textContent ?? '';
  button.disabled = busy;
  label.textContent = busy
    ? (button.dataset['busyText'] ?? '…')
    : (button.dataset['idleText'] ?? '');
  button.setAttribute('aria-busy', String(busy));
}

export { format };

/**
 * Returns the container if a signed-in ADMIN is present, otherwise null.
 * Being signed in is not enough: the admins allowlist decides (BR-81).
 */
export async function adminSession(container: AdminContainer): Promise<{ email: string } | null> {
  const user = await container.auth.currentUser();
  if (!user) return null;
  if (!(await container.auth.isAdmin())) {
    await container.auth.signOut();
    return null;
  }
  return { email: user.email };
}

export function showSession(container: AdminContainer, email: string | null): void {
  const session = byId('session');
  session.hidden = !email;
  byId('session-email').textContent = email ?? '';
  const button = byId<HTMLButtonElement>('sign-out');
  button.onclick = async () => {
    await container.auth.signOut();
    location.assign('/admin/');
  };
}

export { getAdminContainer };

/** Narrows a DOM lookup that the page markup guarantees. */
export function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`Missing element: ${what}`);
  return value;
}
