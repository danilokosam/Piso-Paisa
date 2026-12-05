import type { Apartment } from '../domain/apartment/schema';
import { type CatalogItem, toCatalogItem } from '../domain/search/catalog-item';
import { createBuildContainer } from './container';
import { type Env, parseEnv } from './env';
import {
  createImageResolver,
  createShareImageResolver,
  type ImageResolver,
} from './responsive-image';

export interface SiteData {
  env: Env;
  /** Public listings only (BR-61), newest first. */
  apartments: Apartment[];
  /** Compact projection embedded in the catalog page for client-side filtering (ADR 0006). */
  catalog: CatalogItem[];
  /** Responsive, self-hosted variants of a listing photo (ADR 0008). */
  image: ImageResolver;
  /** URL of a photo cropped and encoded for link previews (WhatsApp, Facebook, X). */
  shareImage: (image: Apartment['images'][number]) => Promise<string>;
}

let cached: Promise<SiteData> | undefined;

/**
 * Loads all public listings ONCE per build (ADR 0002, BR-70): every page that calls
 * this shares the same promise, so the data source is queried a single time.
 * Any invalid row throws, failing the build instead of publishing broken pages.
 */
export function loadSiteData(): Promise<SiteData> {
  cached ??= (async () => {
    const env = parseEnv({ ...process.env, ...(import.meta.env as Record<string, string>) });
    const { apartments, images } = createBuildContainer(env);
    const publicApartments = await apartments.listPublic();
    return {
      env,
      apartments: publicApartments,
      catalog: publicApartments.map(toCatalogItem),
      image: createImageResolver(env, (path) => images.publicUrl(path)),
      shareImage: createShareImageResolver(env, (path) => images.publicUrl(path)),
    };
  })();
  return cached;
}
