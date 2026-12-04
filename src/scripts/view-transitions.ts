import { listingKeyOf, PHOTO_TRANSITION_NAME } from '../presentation/view-transitions';

/**
 * Names the photo that should morph during a cross-document view transition.
 * The listing page names its main photo statically in CSS (`.listing-hero`); the catalog has
 * many cards, so the clicked card's photo is named only for the navigation in progress.
 */

interface TransitionEvent extends Event {
  viewTransition: { finished: Promise<void> } | null;
  activation?: { entry?: { url?: string } | null; from?: { url?: string } | null } | null;
}

function cardPhoto(key: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `[data-transition-key="${CSS.escape(key)}"]:not(.listing-hero)`,
  );
}

function nameFor(element: HTMLElement, transition: { finished: Promise<void> }): void {
  element.style.viewTransitionName = PHOTO_TRANSITION_NAME; // CSSOM: allowed by the CSP
  void transition.finished.finally(() => {
    element.style.viewTransitionName = '';
  });
}

// Leaving the catalog for a listing: name the clicked card's photo.
addEventListener('pageswap', (event) => {
  const { viewTransition, activation } = event as TransitionEvent;
  const target = activation?.entry?.url;
  if (!viewTransition || !target) return;
  const key = listingKeyOf(target);
  const photo = key ? cardPhoto(key) : null;
  if (photo) nameFor(photo, viewTransition);
});

// Coming back to the catalog from a listing: name the matching card's photo.
addEventListener('pagereveal', (event) => {
  const { viewTransition } = event as TransitionEvent;
  const navigation = (window as { navigation?: { activation?: TransitionEvent['activation'] } })
    .navigation;
  const from = navigation?.activation?.from?.url;
  if (!viewTransition || !from) return;
  const key = listingKeyOf(from);
  const photo = key ? cardPhoto(key) : null;
  if (photo) nameFor(photo, viewTransition);
});
