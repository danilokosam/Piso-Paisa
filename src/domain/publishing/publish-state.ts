/** One request to rebuild the public site, as recorded in `site_rebuilds` (ADR 0010). */
export interface RebuildRecord {
  outcome: 'pending' | 'triggered' | 'throttled' | 'failed';
  requestedAt: Date;
}

/** What the admin panel tells the owner about the public site (BR-85). */
export type PublishState =
  | { kind: 'idle' }
  | { kind: 'publishing'; since: Date }
  | { kind: 'published'; at: Date }
  | { kind: 'unpublished'; since: Date }
  | { kind: 'unknown' };

/** Cloudflare builds usually take 1–3 minutes. */
export const PUBLISH_WINDOW_MS = 3 * 60_000;

export function publishStateOf(record: RebuildRecord | null, now: Date): PublishState {
  if (!record) return { kind: 'idle' };
  const { outcome, requestedAt } = record;
  const recent = now.getTime() - requestedAt.getTime() <= PUBLISH_WINDOW_MS;
  switch (outcome) {
    case 'triggered':
      return recent
        ? { kind: 'publishing', since: requestedAt }
        : { kind: 'published', at: requestedAt };
    case 'pending':
      // A pending slot that never finished means the function died mid-request.
      return recent
        ? { kind: 'publishing', since: requestedAt }
        : { kind: 'unpublished', since: requestedAt };
    case 'failed':
    case 'throttled':
      return { kind: 'unpublished', since: requestedAt };
  }
}
