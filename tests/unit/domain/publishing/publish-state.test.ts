import { describe, expect, it } from 'vitest';
import { PUBLISH_WINDOW_MS, publishStateOf } from '../../../../src/domain/publishing/publish-state';

const now = new Date('2026-12-05T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('publishStateOf (what the admin is told about the public site, BR-85)', () => {
  it('is idle when nothing was ever published from the panel', () => {
    expect(publishStateOf(null, now)).toEqual({ kind: 'idle' });
  });

  it.each(['pending', 'triggered'] as const)(
    'is publishing for a while after a %s rebuild',
    (outcome) => {
      const at = ago(60_000);
      expect(publishStateOf({ outcome, requestedAt: at }, now)).toEqual({
        kind: 'publishing',
        since: at,
      });
    },
  );

  it('is published once the usual build time has passed', () => {
    const at = ago(PUBLISH_WINDOW_MS + 1);
    expect(publishStateOf({ outcome: 'triggered', requestedAt: at }, now)).toEqual({
      kind: 'published',
      at,
    });
  });

  it.each(['failed', 'throttled'] as const)(
    'has unpublished changes when the latest request was %s',
    (outcome) => {
      const at = ago(5_000);
      expect(publishStateOf({ outcome, requestedAt: at }, now)).toEqual({
        kind: 'unpublished',
        since: at,
      });
    },
  );

  it('treats a stale pending request (function crashed) as unpublished', () => {
    const at = ago(PUBLISH_WINDOW_MS + 1);
    expect(publishStateOf({ outcome: 'pending', requestedAt: at }, now)).toEqual({
      kind: 'unpublished',
      since: at,
    });
  });

  it('builds take about 1–3 minutes: the window is 3 minutes', () => {
    expect(PUBLISH_WINDOW_MS).toBe(3 * 60_000);
  });
});
