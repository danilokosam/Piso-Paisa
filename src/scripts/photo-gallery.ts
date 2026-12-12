import type PhotoSwipe from 'photoswipe';
import type { SlideData } from 'photoswipe';
import { format } from '../i18n/translate';
import {
  slideFromData,
  viewerTextFromData,
  zoomLevels,
  type Slide,
  type ViewerText,
} from '../presentation/photo-viewer';
import 'photoswipe/style.css';
import '../styles/photo-viewer.css';

/**
 * Listing photos: thumbnails swap the main photo; the main photo opens a zoomable viewer
 * (PhotoSwipe: pinch, wheel, double tap, zoom button, swipe, keyboard) with the thumbnails at
 * the bottom. PhotoSwipe itself is loaded only when the viewer opens.
 */

const THUMB_STRIP_HEIGHT = 88; // px kept free below the photo for the thumbnail strip

interface Gallery {
  root: HTMLElement;
  main: HTMLAnchorElement;
  mainImage: HTMLImageElement;
  counter: HTMLElement | null;
  label: HTMLElement | null;
  thumbs: HTMLAnchorElement[];
  slides: Slide[];
  text: ViewerText;
  current: number;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function select(gallery: Gallery, index: number): void {
  const slide = gallery.slides[index];
  if (!slide) return;
  gallery.current = index;
  const { main, mainImage, text, slides } = gallery;
  mainImage.srcset = slide.srcset ?? '';
  mainImage.src = slide.src;
  mainImage.alt = slide.alt;
  mainImage.width = slide.width;
  mainImage.height = slide.height;
  main.href = slide.src;
  if (gallery.label) {
    gallery.label.textContent = format(text.open, { n: index + 1, total: slides.length });
  }
  if (gallery.counter) gallery.counter.textContent = `${index + 1} / ${slides.length}`;
  gallery.thumbs.forEach((thumb, i) => {
    if (i === index) thumb.setAttribute('aria-current', 'true');
    else thumb.removeAttribute('aria-current');
  });
}

function thumbStrip(gallery: Gallery, pswp: PhotoSwipe, element: HTMLElement): void {
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', gallery.text.all);
  const buttons = gallery.slides.map((slide, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pswp__thumb';
    button.setAttribute('aria-label', format(gallery.text.show, { n: index + 1 }));
    const img = document.createElement('img');
    img.alt = '';
    img.src = gallery.thumbs[index]?.querySelector('img')?.currentSrc || slide.src;
    button.append(img);
    button.addEventListener('click', () => pswp.goTo(index));
    return button;
  });
  element.append(...buttons);

  const update = () =>
    buttons.forEach((button, index) => {
      if (index === pswp.currIndex) {
        button.setAttribute('aria-current', 'true');
        button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        button.removeAttribute('aria-current');
      }
    });
  pswp.on('change', update);
  update();
}

async function openViewer(gallery: Gallery): Promise<void> {
  const { default: PhotoSwipeClass } = await import('photoswipe');
  const { text, slides } = gallery;
  const dataSource: SlideData[] = slides.map((slide, index) => ({
    src: slide.src,
    srcset: slide.srcset,
    width: slide.width,
    height: slide.height,
    alt: slide.alt,
    // The open/close animation grows from the main photo when it shows this slide.
    element: index === gallery.current ? gallery.main : undefined,
    msrc: index === gallery.current ? gallery.mainImage.currentSrc : undefined,
  }));
  const hasThumbs = slides.length > 1;

  const pswp = new PhotoSwipeClass({
    dataSource,
    index: gallery.current,
    bgOpacity: 0.96,
    showHideAnimationType: reducedMotion() ? 'none' : 'zoom',
    initialZoomLevel: 'fit',
    secondaryZoomLevel: (zoom) => zoomLevels.secondary(zoom.fit),
    maxZoomLevel: (zoom) => zoomLevels.max(zoom.fit),
    imageClickAction: 'zoom',
    tapAction: 'toggle-controls',
    doubleTapAction: 'zoom',
    wheelToZoom: true,
    paddingFn: () => ({ top: 0, left: 0, right: 0, bottom: hasThumbs ? THUMB_STRIP_HEIGHT : 0 }),
    closeTitle: text.close,
    zoomTitle: text.zoom,
    arrowPrevTitle: text.previous,
    arrowNextTitle: text.next,
    errorMsg: text.error,
    indexIndicatorSep: ' / ',
  });

  if (hasThumbs) {
    pswp.on('uiRegister', () => {
      pswp.ui?.registerElement({
        name: 'thumbs',
        className: 'pswp__thumbs',
        appendTo: 'root',
        order: 9,
        onInit: (element) => thumbStrip(gallery, pswp, element),
      });
    });
  }
  // Leave the page on the photo the user was looking at, with focus back on it.
  pswp.on('change', () => select(gallery, pswp.currIndex));
  pswp.on('destroy', () => gallery.main.focus({ preventScroll: true }));
  pswp.init();
}

/** Opens in the viewer unless the user asked for a new tab/window. */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

function initGallery(root: HTMLElement): void {
  const main = root.querySelector<HTMLAnchorElement>('[data-gallery-main]');
  const mainImage = main?.querySelector('img');
  if (!main || !mainImage) return;
  const thumbs = [...root.querySelectorAll<HTMLAnchorElement>('[data-gallery-thumb]')];
  const slides = (thumbs.length > 0 ? thumbs : [main])
    .map((element) => slideFromData({ ...element.dataset }))
    .filter((slide): slide is Slide => slide !== null);
  if (slides.length === 0) return;

  const gallery: Gallery = {
    root,
    main,
    mainImage,
    counter: root.querySelector('[data-gallery-counter]'),
    label: root.querySelector('[data-gallery-label]'),
    thumbs,
    slides,
    text: viewerTextFromData({ ...root.dataset }),
    current: 0,
  };

  for (const button of root.querySelectorAll<HTMLButtonElement>(
    '[data-photo-prev], [data-photo-next]',
  )) {
    button.hidden = false;
    button.addEventListener('click', () => {
      const step = button.hasAttribute('data-photo-next') ? 1 : -1;
      select(gallery, (gallery.current + step + slides.length) % slides.length);
      const thumb = thumbs[gallery.current];
      const strip = thumb?.closest('ul');
      if (thumb && strip) {
        const offset = thumb.getBoundingClientRect().left - strip.getBoundingClientRect().left;
        strip.scrollBy({
          left: offset + (thumb.offsetWidth - strip.clientWidth) / 2,
          behavior: reducedMotion() ? 'instant' : 'smooth',
        });
      }
    });
  }

  thumbs.forEach((thumb, index) =>
    thumb.addEventListener('click', (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      select(gallery, index);
    }),
  );
  main.addEventListener('click', (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    void openViewer(gallery);
  });
}

export function initPhotoGalleries(): void {
  document.querySelectorAll<HTMLElement>('[data-photo-gallery]').forEach(initGallery);
}
