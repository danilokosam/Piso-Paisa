/**
 * Generates the social preview cards (Open Graph / X) into public/og/: one 1200×630 image per
 * language, shown when a link to the site is shared on WhatsApp, Facebook, X, LinkedIn…
 * Run with: bunx playwright test --config scripts/og-images.config.ts
 * (Playwright's runner, not `bun script.ts`: launching Chromium from Bun hangs on Windows).
 *
 * The card is pure brand (logo, headline, highlights, an illustrated skyline): no listing
 * photos, so it stays valid when the demo photos are removed. Output is committed; run again
 * after changing the texts (src/i18n: home.heading, site.shareHighlights). JPEG: WhatsApp
 * ignores preview images over ~300 KB.
 */
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from '@playwright/test';
import type { Locale } from '../src/domain/shared/locale';
import { t } from '../src/i18n/translate';

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const OUT = join(import.meta.dirname, '..', 'public', 'og');
const require = createRequire(import.meta.url);
const FONT =
  require.resolve('@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2');

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Building from the site logo (Lucide "building"). */
const LOGO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M12 6h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M16 6h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/><path d="M8 6h.01"/><path d="M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/><rect x="4" y="2" width="16" height="20" rx="2"/></svg>`;

/** Mountains of the Aburrá valley and a small skyline with lit windows. */
function skyline(): string {
  const towers = [
    { x: 40, w: 70, h: 210 },
    { x: 122, w: 92, h: 330 },
    { x: 226, w: 66, h: 250 },
    { x: 304, w: 88, h: 390 },
    { x: 404, w: 62, h: 280 },
  ];
  const windows = towers
    .flatMap(({ x, w, h }, i) => {
      const cells: string[] = [];
      for (let row = 0; row * 34 + 30 < h - 40; row++) {
        for (let col = 0; col * 22 + 14 < w - 14; col++) {
          const lit = (row * 7 + col * 3 + i) % 5 === 0;
          cells.push(
            `<rect x="${x + 14 + col * 22}" y="${500 - h + 30 + row * 34}" width="10" height="16" rx="2" fill="${lit ? '#ffd27a' : 'rgba(255,255,255,0.16)'}"/>`,
          );
        }
      }
      return cells;
    })
    .join('');
  const bodies = towers
    .map(
      ({ x, w, h }, i) =>
        `<rect x="${x}" y="${500 - h}" width="${w}" height="${h}" rx="10" fill="${i % 2 ? 'oklch(0.47 0.19 282)' : 'oklch(0.39 0.16 282)'}"/>`,
    )
    .join('');
  return `<svg viewBox="0 0 500 520" width="500" height="520" xmlns="http://www.w3.org/2000/svg">
    <path d="M0 330 L90 250 L170 300 L270 190 L360 270 L430 220 L500 260 L500 520 L0 520Z" fill="oklch(0.3 0.09 282)"/>
    <path d="M0 400 L120 330 L230 380 L340 310 L500 370 L500 520 L0 520Z" fill="oklch(0.34 0.11 282)"/>
    ${bodies}${windows}
    <rect x="0" y="498" width="500" height="22" fill="oklch(0.27 0.08 282)"/>
    <g transform="translate(330 70)">
      <circle r="46" fill="#ff7171"/>
      <path transform="translate(-20 -18) scale(1.7)" fill="#fff" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
    </g>
  </svg>`;
}

function card(locale: Locale, fontUrl: string): string {
  const dict = t(locale);
  const chips = dict.site.shareHighlights.map((text) => `<li>${escape(text)}</li>`).join('');
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><style>
    @font-face { font-family: Jakarta; src: url(${fontUrl}) format('woff2'); font-weight: 200 800; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: ${OG_WIDTH}px; height: ${OG_HEIGHT}px; overflow: hidden; font-family: Jakarta, sans-serif;
      color: #fff; background:
        radial-gradient(circle at 85% 10%, oklch(0.6 0.2 282 / 0.55), transparent 45%),
        radial-gradient(circle at 10% 110%, rgba(255,113,113,0.35), transparent 40%),
        oklch(0.235 0.075 282); }
    main { position: relative; height: 100%; padding: 64px 72px; display: flex; flex-direction: column; }
    .brand { display: flex; align-items: center; gap: 14px; font-size: 34px; font-weight: 800; letter-spacing: -0.01em; }
    .brand span { display: inline-flex; width: 60px; height: 60px; padding: 12px; border-radius: 18px; background: #fff; color: oklch(0.545 0.195 282); }
    h1 { margin-top: 64px; max-width: 640px; font-size: 68px; line-height: 1.04; font-weight: 800; letter-spacing: -0.03em; }
    ul { margin-top: auto; display: flex; flex-wrap: wrap; gap: 12px; list-style: none; max-width: 700px; }
    li { padding: 11px 20px; border-radius: 999px; font-size: 21px; font-weight: 600;
      background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.22); }
    li:first-child { background: #fff; color: oklch(0.3 0.12 282); }
    .art { position: absolute; right: 0; bottom: 0; }
  </style></head><body><main>
    <div class="brand"><span>${LOGO}</span>${escape(dict.site.name)}</div>
    <h1>${escape(dict.home.heading)}</h1>
    <ul>${chips}</ul>
    <div class="art">${skyline()}</div>
  </main></body></html>`;
}

test('generate the social preview cards', async ({ page }) => {
  await mkdir(OUT, { recursive: true });
  await page.setViewportSize({ width: OG_WIDTH, height: OG_HEIGHT });
  const fontUrl = `data:font/woff2;base64,${(await readFile(FONT)).toString('base64')}`;
  for (const locale of ['es', 'en'] as const) {
    await page.setContent(card(locale, fontUrl));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: join(OUT, `piso-paisa-${locale}.jpg`),
      type: 'jpeg',
      quality: 88,
    });
  }
});
