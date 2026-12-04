# 0008. Build-time image mirroring and optimization

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

If visitors loaded photos directly from Supabase Storage, every page view would consume
Supabase's limited free egress (5 GB/month) and add a second origin. A 1600 px photo is also
too large for a catalog card on a phone.

## Decision

During `astro build`, listing photos are fetched from Supabase Storage and processed with
Astro's image pipeline (`astro:assets` with remote image support) into **responsive
variants** (e.g. 400/800/1200/1600 px WebP with `srcset`/`sizes`). The output is part of the
static deployment and served by Cloudflare's CDN.

## Alternatives considered

- **Hot-link Supabase public URLs**: simplest, but burns egress and serves oversized images.
- **Cloudflare Images / Image Resizing**: paid.

## Consequences

- Supabase egress is used only at build time; visitor traffic costs nothing.
- Correct image sizes per device improve Core Web Vitals (LCP).
- Builds take longer as photo count grows; Astro caches processed images between builds
  where the host allows it.
- Watch Cloudflare's 20 000 files/deployment limit: with 4 variants per photo that is roughly
  4 000+ photos — far beyond expected volume. Reduce variants if it ever becomes a problem.

## Implementation notes (M5)

- `src/infrastructure/responsive-image.ts` calls `getImage()` once per photo and size hint,
  producing 400/800/1200/1600 px WebP variants (never upscaled) with `srcset`/`sizes`.
- `astro.config.ts` lets the image pipeline download **only** from
  `/storage/v1/object/public/apartment-images/**` on the configured Supabase host.
- Fixture photos live in `src/assets/fixtures/images` so the sample site uses the very same
  pipeline. Verified against a local Supabase build: no Supabase URL reaches the HTML.
