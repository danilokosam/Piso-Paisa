import { LISTING_SLUG_PATTERN } from '../domain/apartment/slug';
import { LISTING_SEGMENTS } from '../i18n/routes';

/**
 * Cross-document view transitions: the photo of a listing card morphs into the main photo
 * of its listing page (and back). Both elements carry `data-transition-key=<slug>`; the
 * shared `view-transition-name` is assigned only for the navigation in progress, so names
 * stay unique on the page.
 */
export const PHOTO_TRANSITION_NAME = 'listing-photo';

const SEGMENTS = new Set(Object.values(LISTING_SEGMENTS));

/** The listing slug of a URL or path, or null when it is not a listing page. */
export function listingKeyOf(url: string): string | null {
  let pathname: string;
  try {
    pathname = new URL(url, 'https://x.invalid').pathname;
  } catch {
    return null;
  }
  const parts = pathname.split('/').filter(Boolean);
  const slug = parts.at(-1);
  const segment = parts.at(-2);
  if (!slug || !segment || !SEGMENTS.has(segment)) return null;
  return LISTING_SLUG_PATTERN.test(slug) ? slug : null;
}
