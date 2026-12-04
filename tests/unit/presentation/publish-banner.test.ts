import { describe, expect, it } from 'vitest';
import { publishBanner } from '../../../src/presentation/publish-banner';

const at = new Date('2026-12-05T15:30:00Z');

describe('publishBanner (admin feedback about the public site, BR-85)', () => {
  it('shows nothing when there is nothing to report', () => {
    expect(publishBanner({ kind: 'idle' })).toBeNull();
    expect(publishBanner({ kind: 'unknown' })).toBeNull();
  });

  it('says the site is being updated and how long it takes', () => {
    expect(publishBanner({ kind: 'publishing', since: at })).toEqual({
      tone: 'info',
      text: 'Publicando los cambios… el sitio público se actualiza en 1–3 minutos.',
      canPublish: false,
    });
  });

  it('offers to publish when changes are not online', () => {
    expect(publishBanner({ kind: 'unpublished', since: at })).toEqual({
      tone: 'warning',
      text: 'Hay cambios que todavía no están en el sitio público.',
      canPublish: true,
    });
  });

  it('tells when the site was last published, in Colombian time', () => {
    const banner = publishBanner({ kind: 'published', at });
    expect(banner?.tone).toBe('success');
    expect(banner?.canPublish).toBe(false);
    expect(banner?.text).toMatch(/^Sitio publicado: .*10:30/);
  });
});
