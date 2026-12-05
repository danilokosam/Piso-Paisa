/**
 * Admin tooltips (styles/admin.css). Links each hint to its control with aria-describedby,
 * so screen readers announce it, and lets Escape hide the visible hint without moving focus
 * or the pointer (WCAG 1.4.13); hints come back on the next pointer move or focus change.
 */
let counter = 0;

/** Links every `.tip` inside `root` (rows are cloned from a template, so ids are made here). */
export function linkTooltips(root: ParentNode): void {
  for (const host of root.querySelectorAll<HTMLElement>('.tip')) {
    const text = host.querySelector<HTMLElement>(':scope > .tip-text');
    const control = host.querySelector<HTMLElement>(':scope > :is(a, button, select)');
    if (!text || !control) continue;
    text.id ||= `tip-${++counter}`;
    control.setAttribute('aria-describedby', text.id);
  }
}

let listening = false;

export function initTooltips(): void {
  linkTooltips(document);
  if (listening) return;
  listening = true;
  const root = document.documentElement;
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') root.dataset['tipsDismissed'] = '';
  });
  const restore = () => delete root.dataset['tipsDismissed'];
  document.addEventListener('pointermove', restore, { passive: true });
  document.addEventListener('focusin', restore);
}
