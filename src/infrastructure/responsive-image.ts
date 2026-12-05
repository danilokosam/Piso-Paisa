import type { ImageMetadata } from 'astro';
import { getImage } from 'astro:assets';
import { FIXTURE_PHOTO_ALIASES } from '../adapters/in-memory/fixtures';
import type { ApartmentImage } from '../domain/apartment/schema';
import { responsiveWidths } from '../domain/image/image-rules';
import type { Env } from './env';

/**
 * Build-time image mirroring (ADR 0008): every listing photo is downloaded once during the
 * build, resized into responsive WebP variants and emitted under `/_astro/`. Visitors are
 * served by Cloudflare's CDN, never by Supabase (no egress, CSP `img-src 'self'`).
 */
export interface ResponsiveImage {
  src: string;
  srcset: string;
  sizes: string;
  width: number;
  height: number;
}

/** Photos of the fixture dataset, bundled from `src/assets` so they get the same pipeline. */
const FIXTURE_PHOTOS = import.meta.glob<ImageMetadata>('../assets/fixtures/images/**/*.webp', {
  eager: true,
  import: 'default',
});

/** Default `src` width for browsers without `srcset` support and for social previews. */
const FALLBACK_WIDTH = 1200;

function photoSource(env: Env, publicUrl: (path: string) => string) {
  return (image: ApartmentImage): ImageMetadata | string => {
    if (env.dataSource === 'fixtures') {
      const file = FIXTURE_PHOTO_ALIASES.get(image.path) ?? image.path;
      const local = FIXTURE_PHOTOS[`../assets/fixtures/images/${file}`];
      if (!local) throw new Error(`Missing fixture photo: ${image.path}`);
      return local;
    }
    return publicUrl(image.path);
  };
}

/** Size of link previews (Open Graph / X): what WhatsApp, Facebook and X show large. */
export const SHARE_IMAGE = Object.freeze({ width: 1200, height: 630 });

/**
 * A listing photo as a link preview: cropped to 1200×630 and saved as JPEG, the format every
 * app shows (some WhatsApp versions skip WebP previews), well under WhatsApp's ~300 KB limit.
 */
export function createShareImageResolver(env: Env, publicUrl: (path: string) => string) {
  const sourceOf = photoSource(env, publicUrl);
  return async (image: ApartmentImage): Promise<string> =>
    (
      await getImage({
        src: sourceOf(image),
        ...SHARE_IMAGE,
        fit: 'cover',
        position: 'center',
        format: 'jpeg',
        quality: 80,
      })
    ).src;
}

export function createImageResolver(env: Env, publicUrl: (path: string) => string) {
  const sourceOf = photoSource(env, publicUrl);

  const cache = new Map<string, Promise<ResponsiveImage>>();

  /** Same photo + sizes → same promise, so each variant is generated once per build. */
  return (image: ApartmentImage, sizes: string): Promise<ResponsiveImage> => {
    const key = `${image.path}|${sizes}`;
    let pending = cache.get(key);
    if (!pending) {
      pending = (async () => {
        const result = await getImage({
          src: sourceOf(image),
          width: Math.min(image.width, FALLBACK_WIDTH),
          height: Math.round((Math.min(image.width, FALLBACK_WIDTH) * image.height) / image.width),
          widths: responsiveWidths(image.width),
          sizes,
          format: 'webp',
          quality: 75,
        });
        return {
          src: result.src,
          srcset: result.srcSet.attribute,
          sizes,
          width: image.width,
          height: image.height,
        };
      })();
      cache.set(key, pending);
    }
    return pending;
  };
}

export type ImageResolver = ReturnType<typeof createImageResolver>;

/** Responsive `sizes` hints matching the page layouts. */
export const IMAGE_SIZES = Object.freeze({
  /** Catalog grid: columns of at least 20rem filling the window (≤ ~45vw beside the filters). */
  card: '(min-width: 1024px) 45vw, (min-width: 704px) 50vw, 100vw',
  hero: '(min-width: 1152px) 1120px, 100vw',
  /** Home page: full-bleed background, half-width photo strip, featured gallery. */
  homeHero: '100vw',
  homeStrip: '(min-width: 1024px) 30vw, 85vw',
  homeFeatured: '(min-width: 1024px) 45vw, 85vw',
  homeWhy: '(min-width: 1152px) 560px, (min-width: 768px) 50vw, 100vw',
  homeStep: '(min-width: 640px) 352px, 100vw',
  homeMarquee: '(min-width: 640px) 256px, 224px',
  /** Thumbnails under the main photo (w-24 / sm:w-32). */
  thumb: '(min-width: 640px) 128px, 96px',
});
