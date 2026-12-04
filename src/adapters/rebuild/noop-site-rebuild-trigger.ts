import type { SiteRebuildTrigger } from '../../ports/site-rebuild-trigger';

/**
 * Placeholder until M7 wires the `trigger-rebuild` Edge Function (ADR 0010).
 * Changes are saved, but the public site only updates on the next deployment.
 */
export class NoopSiteRebuildTrigger implements SiteRebuildTrigger {
  async request(): Promise<void> {}
}
