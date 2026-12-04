/**
 * Asks the hosting platform to rebuild the static site (ADR 0010, BR-84).
 * Implemented in M7 by an adapter calling the `trigger-rebuild` Edge Function.
 */
export interface SiteRebuildTrigger {
  request(): Promise<void>;
}
