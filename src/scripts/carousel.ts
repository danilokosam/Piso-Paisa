/**
 * Home page carousels. Both are progressive: without JavaScript the rows still scroll
 * (touch, trackpad, keyboard) and the arrow buttons stay hidden.
 */

const behavior = (): ScrollBehavior =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/** Photo strip: the arrows scroll by one photo and are disabled at either end. */
export function initCarousel(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>('[data-carousel-track]');
  const prev = root.querySelector<HTMLButtonElement>('[data-carousel-prev]');
  const next = root.querySelector<HTMLButtonElement>('[data-carousel-next]');
  if (!track || !prev || !next) return;

  const step = () => {
    const first = track.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return (first?.offsetWidth ?? track.clientWidth) + gap;
  };
  const sync = () => {
    const max = track.scrollWidth - track.clientWidth;
    const scrollable = max > 1;
    prev.hidden = !scrollable;
    next.hidden = !scrollable;
    prev.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= max - 1;
  };

  prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: behavior() }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: behavior() }));
  track.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(track);
  sync();
}

/**
 * Featured gallery: one item is "active" (wide, with its details, on large screens). Hover,
 * keyboard focus and the arrows move it; on phones the row scrolls to the active card.
 */
export function initGallery(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>('[data-gallery-track]');
  const items = [...root.querySelectorAll<HTMLElement>('[data-gallery-item]')];
  const prev = root.querySelector<HTMLButtonElement>('[data-gallery-prev]');
  const next = root.querySelector<HTMLButtonElement>('[data-gallery-next]');
  if (!track || items.length === 0) return;

  let active = Math.max(
    0,
    items.findIndex((item) => item.dataset['active'] === 'true'),
  );

  const activate = (index: number, scroll: boolean) => {
    active = (index + items.length) % items.length;
    items.forEach((item, i) => {
      if (i === active) item.dataset['active'] = 'true';
      else delete item.dataset['active'];
    });
    const item = items[active];
    // Phones: the row scrolls; bring the active card to the centre without moving the page.
    if (scroll && item && track.scrollWidth > track.clientWidth + 1) {
      track.scrollTo({
        left: item.offsetLeft - (track.clientWidth - item.offsetWidth) / 2,
        behavior: behavior(),
      });
    }
  };

  items.forEach((item, i) => {
    item.addEventListener('mouseenter', () => activate(i, false));
    item.addEventListener('focusin', () => activate(i, false));
  });
  for (const [button, delta] of [
    [prev, -1],
    [next, 1],
  ] as const) {
    if (!button) continue;
    button.hidden = false;
    button.addEventListener('click', () => activate(active + delta, true));
  }
}
