import type { PublishState } from '../domain/publishing/publish-state';
import { adminText } from '../i18n/admin';
import { format } from '../i18n/translate';

export interface PublishBanner {
  tone: 'info' | 'success' | 'warning';
  text: string;
  /** Show the "Publish now" button. */
  canPublish: boolean;
}

const when = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});

/** The admin dashboard notice about the public site (BR-85), or null when there is none. */
export function publishBanner(state: PublishState): PublishBanner | null {
  const p = adminText.publish;
  switch (state.kind) {
    case 'publishing':
      return { tone: 'info', text: p.publishing, canPublish: false };
    case 'published':
      return {
        tone: 'success',
        text: format(p.published, { when: when.format(state.at) }),
        canPublish: false,
      };
    case 'unpublished':
      return { tone: 'warning', text: p.unpublished, canPublish: true };
    case 'idle':
    case 'unknown':
      return null;
  }
}
