// Smooth discrete wheel notches. Leave touch, fine trackpad deltas, zoom,
// form controls and horizontal scrolling to the browser.
export function initWheelScroll() {
  const enabled = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
  let frame = 0;
  let destination = 0;
  let previousTime = 0;
  let lastPosition = 0;

  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function advance(time: number) {
    // Yield immediately if a scrollbar drag or a navigation changed the position.
    if (scrollY !== lastPosition) {
      cancel();
      return;
    }
    const remaining = destination - scrollY;
    const elapsed = Math.max(1, time - previousTime);
    const delta = remaining * (1 - Math.exp(-elapsed / 82));
    const done = Math.abs(remaining) <= Math.max(1, 1 / devicePixelRatio);
    scrollTo({
      top: done ? destination : scrollY + Math.sign(remaining) * Math.max(1, Math.abs(delta)),
      behavior: 'instant',
    });
    previousTime = time;
    lastPosition = scrollY;
    frame = done ? 0 : requestAnimationFrame(advance);
  }

  function wheel(event: WheelEvent) {
    const { deltaMode, deltaX, deltaY, target } = event;
    if (
      !enabled.matches ||
      !event.cancelable ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      deltaX !== 0 ||
      !deltaY ||
      deltaMode === WheelEvent.DOM_DELTA_PAGE ||
      (deltaMode === WheelEvent.DOM_DELTA_PIXEL && Math.abs(deltaY) < 48) ||
      (target instanceof Element && target.closest('input,select,textarea,[contenteditable]'))
    ) {
      cancel();
      return;
    }
    const pixels = deltaMode === WheelEvent.DOM_DELTA_LINE ? deltaY * 32 : deltaY;
    const limit = document.documentElement.scrollHeight - innerHeight;
    const continuing = frame && lastPosition === scrollY && (destination - scrollY) * pixels > 0;
    destination = Math.max(0, Math.min(limit, (continuing ? destination : scrollY) + pixels));
    if (destination === scrollY) {
      cancel();
      return;
    }
    event.preventDefault();
    if (frame && !continuing) cancel();
    if (!frame) {
      previousTime = performance.now();
      lastPosition = scrollY;
      frame = requestAnimationFrame(advance);
    }
  }
  function configure() {
    cancel();
    window.removeEventListener('wheel', wheel);
    if (enabled.matches) window.addEventListener('wheel', wheel, { passive: false });
  }
  enabled.addEventListener('change', configure);
  for (const type of ['pointerdown', 'keydown', 'touchstart', 'resize', 'pagehide'])
    window.addEventListener(type, cancel, { passive: true });
  configure();
}
