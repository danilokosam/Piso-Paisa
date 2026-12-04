import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import { build } from 'vite';
import { readFileSync } from 'node:fs';
import { renderHeaders } from '../../src/infrastructure/headers';
import { parseHeadersFile } from '../support/headers-file';
import type { HarnessResult } from '../browser/compressor-harness/main';

/**
 * Runs the REAL browser compressor (ADR 0007, BR-51…BR-53) in Chromium and WebKit, on real
 * encoded photos, under the same CSP the admin area will use.
 */
const ORIGIN = 'https://harness.test';
// The admin CSP as a fixture build renders it (no Supabase origin).
const ADMIN_CSP =
  parseHeadersFile(renderHeaders(readFileSync('public/_headers', 'utf8'), undefined))
    .get('/admin/*')
    ?.set.get('content-security-policy') ?? '';
const SECRET = 'SECRET-OWNER-NAME';

let dist: string;
const samples = new Map<string, Buffer>();

/** A photo-like image: smooth gradient plus fine grain, so WebP has real work to do. */
async function photo(width: number, height: number) {
  const gradient = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="#2a6f97"/>
      <stop offset=".5" stop-color="#f4a261"/><stop offset="1" stop-color="#264653"/></linearGradient></defs>
      <rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
  const grain = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: '#808080',
      noise: { type: 'gaussian', mean: 128, sigma: 40 },
    },
  })
    .png()
    .toBuffer();
  return sharp(gradient).composite([{ input: grain, blend: 'overlay' }]);
}

test.beforeAll(async () => {
  dist = await mkdtemp(join(tmpdir(), 'compressor-harness-'));
  await build({
    root: resolve('tests/browser/compressor-harness'),
    base: '/',
    logLevel: 'error',
    configFile: false,
    build: { outDir: dist, emptyOutDir: true, assetsInlineLimit: 0 },
  });

  // 4000×3000 JPEG taken "rotated" (EXIF orientation 6) with personal metadata and GPS.
  samples.set(
    'rotated-with-gps.jpg',
    await (
      await photo(4000, 3000)
    )
      .jpeg({ quality: 92 })
      .withMetadata({ orientation: 6 })
      .withExifMerge({
        IFD0: { Copyright: SECRET, Artist: SECRET },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '6/1 15/1 0/1',
          GPSLongitudeRef: 'W',
          GPSLongitude: '75/1 34/1 0/1',
        },
      })
      .toBuffer(),
  );
  samples.set('small.png', await (await photo(800, 600)).png().toBuffer());
  samples.set('not-an-image.jpg', Buffer.from('definitely not a jpeg'));
});

test.afterAll(async () => {
  if (dist) await rm(dist, { recursive: true, force: true });
});

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
};

async function openHarness(page: Page) {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/samples/')) {
      const body = samples.get(path.slice('/samples/'.length));
      return body ? route.fulfill({ body }) : route.fulfill({ status: 404 });
    }
    const file = join(dist, path === '/' ? 'index.html' : path);
    try {
      const body = await readFile(file);
      return route.fulfill({
        body,
        headers: {
          'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
          'Content-Security-Policy': ADMIN_CSP,
        },
      });
    } catch {
      return route.fulfill({ status: 404 });
    }
  });
  const violations: string[] = [];
  page.on('console', (m) => m.type() === 'error' && violations.push(m.text()));
  await page.goto(`${ORIGIN}/`);
  await expect(page.locator('#status')).toHaveText('ready');
  return violations;
}

const compress = (page: Page, name: string, type: string, forceWasm = false) =>
  page.evaluate(
    ([n, t, w]) =>
      (
        window as unknown as { compressSample: (...a: unknown[]) => Promise<HarnessResult> }
      ).compressSample(n, t, w),
    [name, type, forceWasm] as const,
  );

/** WebP is RIFF: list the chunk ids to prove no EXIF/XMP block survived. */
function riffChunks(bytes: Buffer): string[] {
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('RIFF');
  expect(bytes.subarray(8, 12).toString('latin1')).toBe('WEBP');
  const chunks: string[] = [];
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const size = bytes.readUInt32LE(offset + 4);
    chunks.push(bytes.subarray(offset, offset + 4).toString('latin1'));
    offset += 8 + size + (size % 2);
  }
  return chunks;
}

for (const forceWasm of [false, true]) {
  test.describe(`photo compressor (${forceWasm ? 'WASM fallback' : 'auto-detected encoder'})`, () => {
    test('a big rotated JPEG becomes an upright ≤200 KB WebP without metadata', async ({
      page,
    }) => {
      const violations = await openHarness(page);
      const result = await compress(page, 'rotated-with-gps.jpg', 'image/jpeg', forceWasm);

      expect(result.ok).toBe(true);
      expect(result.type).toBe('image/webp');
      // Orientation 6 = portrait: 3000×4000 upright, scaled to ≤1600 px wide (BR-51).
      expect(result.width).toBeLessThanOrEqual(1200);
      expect(result.height).toBeGreaterThan(result.width ?? 0);
      expect(result.size).toBeLessThanOrEqual(200 * 1024);

      const bytes = Buffer.from(result.base64 ?? '', 'base64');
      expect(bytes.length).toBe(result.size);
      const chunks = riffChunks(bytes);
      expect(chunks).not.toContain('EXIF');
      expect(chunks).not.toContain('XMP ');
      expect(bytes.includes(SECRET)).toBe(false);

      const meta = await sharp(bytes).metadata();
      expect(meta.format).toBe('webp');
      expect([meta.width, meta.height]).toEqual([result.width, result.height]);
      expect(meta.exif).toBeUndefined();
      expect(violations).toEqual([]);
    });

    test('a small PNG is converted but never upscaled', async ({ page }) => {
      await openHarness(page);
      const result = await compress(page, 'small.png', 'image/png', forceWasm);
      expect(result).toMatchObject({ ok: true, width: 800, height: 600, type: 'image/webp' });
    });
  });
}

test('reports files the browser cannot decode', async ({ page }) => {
  await openHarness(page);
  expect(await compress(page, 'not-an-image.jpg', 'image/jpeg')).toEqual({
    ok: false,
    reason: 'image.decodeFailed',
  });
});

test('Chromium encodes natively; other browsers fall back to WASM when needed', async ({
  page,
  browserName,
}) => {
  await openHarness(page);
  const result = await compress(page, 'small.png', 'image/png');
  if (browserName === 'chromium') expect(result.encoder).toBe('native');
  else expect(['native', 'wasm']).toContain(result.encoder);
});
