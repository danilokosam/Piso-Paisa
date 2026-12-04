import type { RebuildRecord } from '../domain/publishing/publish-state';

/**
 * Asks the hosting platform to rebuild the static site (ADR 0010, BR-84, BR-85).
 * Implemented by an adapter calling the `trigger-rebuild` Edge Function.
 */

export type { RebuildRecord };

export type RebuildRequestResult =
  | { outcome: 'triggered' }
  /** Another rebuild started moments ago; ask again after `retryAfter` seconds. */
  | { outcome: 'throttled'; retryAfter: number };

export interface SiteRebuildTrigger {
  /** Throws when the rebuild could not be requested (ForbiddenError for non-admins). */
  request(): Promise<RebuildRequestResult>;
  /** The most recent rebuild request, or null when there has been none. */
  latest(): Promise<RebuildRecord | null>;
}
