/**
 * Pure helpers for the listing photo viewer (src/scripts/photo-gallery.ts). The page renders
 * each photo's data as data-* attributes at build time; these read them back safely.
 */

export interface Slide {
  index: number;
  src: string;
  srcset: string | undefined;
  width: number;
  height: number;
  alt: string;
}

export interface ViewerText {
  open: string;
  show: string;
  all: string;
  close: string;
  zoom: string;
  previous: string;
  next: string;
  error: string;
}

type Data = Partial<Record<string, string | undefined>>;

const positiveInt = (value: string | undefined): number | null => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export function slideFromData(data: Data): Slide | null {
  const index = Number(data['index']);
  const width = positiveInt(data['width']);
  const height = positiveInt(data['height']);
  const src = data['src'];
  if (!Number.isInteger(index) || index < 0 || !width || !height || !src) return null;
  return { index, src, srcset: data['srcset'] || undefined, width, height, alt: data['alt'] ?? '' };
}

const TEXT_KEYS = ['open', 'show', 'all', 'close', 'zoom', 'previous', 'next', 'error'] as const;

export function viewerTextFromData(data: Data): ViewerText {
  const entries = TEXT_KEYS.map((key) => {
    const attribute = `text${key[0]?.toUpperCase() ?? ''}${key.slice(1)}`;
    return [key, data[attribute] ?? ''] as const;
  });
  return Object.fromEntries(entries) as unknown as ViewerText;
}

/**
 * Zoom steps relative to "fit to screen": the zoom button and double tap go to 2.5×, pinch and
 * wheel up to 4×, so details stay reachable even when the photo already fills the screen.
 */
export const zoomLevels = {
  secondary: (fit: number): number => fit * 2.5,
  max: (fit: number): number => fit * 4,
};
