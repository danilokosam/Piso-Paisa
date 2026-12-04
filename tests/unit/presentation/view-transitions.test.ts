import { describe, expect, it } from 'vitest';
import { listingKeyOf, PHOTO_TRANSITION_NAME } from '../../../src/presentation/view-transitions';

describe('listingKeyOf (shared photo transition between catalog and listing)', () => {
  it.each([
    ['/apartamentos/apto-laureles-a1b2/', 'apto-laureles-a1b2'],
    ['/en/apartments/apto-laureles-a1b2/', 'apto-laureles-a1b2'],
    ['https://piso-paisa.pages.dev/apartamentos/apto-a1b2/?x=1#y', 'apto-a1b2'],
  ])('%s → %s', (url, key) => {
    expect(listingKeyOf(url)).toBe(key);
  });

  it.each(['/', '/en/', '/admin/', '/apartamentos/', '/apartamentos/Bad Slug/', 'not a url :/'])(
    'is null for %j',
    (url) => {
      expect(listingKeyOf(url)).toBeNull();
    },
  );

  it('uses a single, valid CSS identifier', () => {
    expect(PHOTO_TRANSITION_NAME).toMatch(/^[a-z][a-z-]*$/);
  });
});
