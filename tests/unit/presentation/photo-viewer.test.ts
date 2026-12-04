import { describe, expect, it } from 'vitest';
import {
  slideFromData,
  viewerTextFromData,
  zoomLevels,
} from '../../../src/presentation/photo-viewer';

const photo = {
  index: '1',
  src: '/_astro/a_1200.webp',
  srcset: '/_astro/a_400.webp 400w, /_astro/a_1600.webp 1600w',
  width: '1600',
  height: '1067',
  alt: 'Sala — foto 2',
};

describe('slideFromData (one photo of the viewer, from data-* attributes)', () => {
  it('reads a complete photo', () => {
    expect(slideFromData(photo)).toEqual({
      index: 1,
      src: photo.src,
      srcset: photo.srcset,
      width: 1600,
      height: 1067,
      alt: 'Sala — foto 2',
    });
  });

  it.each([
    ['missing src', { ...photo, src: undefined }],
    ['zero width', { ...photo, width: '0' }],
    ['non-numeric height', { ...photo, height: 'tall' }],
    ['negative index', { ...photo, index: '-1' }],
  ])('rejects a photo with %s', (_, data) => {
    expect(slideFromData(data)).toBeNull();
  });

  it('allows an empty alt and a missing srcset', () => {
    expect(slideFromData({ ...photo, alt: undefined, srcset: undefined })).toMatchObject({
      alt: '',
      srcset: undefined,
    });
  });
});

describe('viewerTextFromData', () => {
  it('reads every label, falling back to empty strings', () => {
    expect(viewerTextFromData({ textClose: 'Cerrar', textZoom: 'Acercar o alejar' })).toEqual({
      open: '',
      show: '',
      all: '',
      close: 'Cerrar',
      zoom: 'Acercar o alejar',
      previous: '',
      next: '',
      error: '',
    });
  });
});

describe('zoomLevels', () => {
  it('lets the user zoom well past "fit to screen", even on small photos', () => {
    expect(zoomLevels.secondary(0.5)).toBe(1.25);
    expect(zoomLevels.max(0.5)).toBe(2);
    expect(zoomLevels.secondary(2)).toBe(5);
  });
});
