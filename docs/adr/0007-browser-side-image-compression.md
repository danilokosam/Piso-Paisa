# 0007. Browser-side image compression to WebP

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

Phone photos are 3–12 MB each. Uploading them as-is would exhaust Supabase's 1 GB free
storage quickly and slow down builds. They may also contain EXIF metadata with GPS
coordinates of the owner's home or of the property.

## Decision

Before upload, the admin panel processes each photo **in the browser** through the
`ImageCompressor` port:

1. Decode with `createImageBitmap` (respecting EXIF orientation).
2. Resize to max **1600 px wide**, never upscale.
3. Encode to **WebP at quality 0.8** with `OffscreenCanvas.convertToBlob` / `canvas.toBlob`.
4. If the result is > **200 KB**, lower quality by 0.05 down to 0.6, then reduce width by 15%
   per step until it fits.
5. Re-encoding through canvas drops all metadata (EXIF/GPS).

Some browsers (notably Safari) cannot _encode_ WebP from a canvas and silently return PNG.
The adapter detects this and falls back to a **WASM WebP encoder** (e.g. `@jsquash/webp`),
loaded lazily only when needed.

The bucket enforces `image/webp` and ≤ 300 KB server-side, so a bypassed client cannot
upload large or non-WebP files.

## Alternatives considered

- **Server-side compression (Edge Function / image CDN)**: uses compute quota; the original
  big file must still be uploaded.
- **Supabase image transformations**: paid feature.
- **AVIF**: smaller, but slow to encode in the browser and weaker encoder support.

## Consequences

- ~150–200 KB per photo → thousands of photos fit in the free tier.
- Privacy: location metadata never leaves the admin's device.
- Compression runs on the admin's device; slower phones take a few seconds per photo, so the
  UI shows progress and processes photos sequentially to bound memory use.

## Implementation notes (M5)

- Rules are pure functions in `src/domain/image/image-rules.ts` (input check, ladder, sizes).
- `src/adapters/image/webp-compressor.ts` runs the ladder with an injected decoder/encoder
  (unit-tested in Node); `browser-webp-compressor.ts` wires `createImageBitmap`, canvas and
  the lazily imported `@jsquash/webp` encoder.
- Native support is probed once by encoding a 2×2 canvas (a canvas needs a 2D context before
  it can be exported, otherwise Chromium throws and the probe would wrongly pick WASM).
- WebAssembly needs `'wasm-unsafe-eval'` in `script-src`. It is granted **only** under
  `/admin/*` (`public/_headers`), never on the public site.
- `tests/e2e/image-compressor.spec.ts` runs the real compressor in Chromium and WebKit, with
  both encoders, under the admin CSP, and checks size, orientation and that EXIF/GPS is gone.
