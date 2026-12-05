import { expect, type Page, test } from '@playwright/test';

/**
 * ADR 0008: listing photos are self-hosted, responsive variants generated at build time.
 * Visitors never download from Supabase, so the CSP can keep `img-src 'self'`.
 */
/**
 * Visible photos only: cards on other catalog pages are hidden and never load (BR-77). Photos
 * in the home page marquees slide in by animation (they cannot be scrolled to), so they are
 * checked for format and variants but not waited for.
 */
const STILL = 'main img:visible:not(.marquee img)';

async function imagesOf(page: Page, selector = STILL) {
  return page.locator(selector).evaluateAll((imgs) =>
    (imgs as HTMLImageElement[]).map((img) => ({
      src: img.src,
      currentSrc: img.currentSrc,
      srcset: img.srcset,
      sizes: img.sizes,
      loaded: img.complete && img.naturalWidth > 0,
      width: img.getAttribute('width'),
      height: img.getAttribute('height'),
    })),
  );
}

for (const path of [
  '/',
  '/apartamentos/',
  '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/',
]) {
  test(`photos on ${path} are same-origin responsive WebP variants`, async ({ page, baseURL }) => {
    await page.goto(path);
    // Load lazy images too.
    for (const img of await page.locator(STILL).all()) {
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    }

    const images = await imagesOf(page);
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      const origin = new URL(baseURL ?? '').origin;
      expect(new URL(image.src).origin).toBe(origin);
      expect(new URL(image.src).pathname).toMatch(/^\/_astro\/.+\.webp$/);
      expect(new URL(image.currentSrc).pathname).toMatch(/^\/_astro\/.+\.webp$/);
      expect(image.srcset).toMatch(/ 400w, .+ 800w/);
      expect(image.sizes).not.toBe('');
      expect(image.width).not.toBeNull(); // reserves space: no layout shift
      expect(image.height).not.toBeNull();
      expect(image.loaded).toBe(true);
    }

    for (const image of await imagesOf(page, '.marquee img')) {
      expect(new URL(image.src).pathname).toMatch(/^\/_astro\/.+\.webp$/);
      expect(image.srcset).toMatch(/ 400w, /);
      expect(image.width).not.toBeNull();
    }
  });
}

test('photos are cached long-term by the CDN', async ({ page, request }) => {
  await page.goto('/apartamentos/');
  const src = await page.locator('main img').first().getAttribute('src');
  const response = await request.get(src ?? '');
  expect(response.headers()['content-type']).toBe('image/webp');
  expect(response.headers()['cache-control']).toContain('immutable');
});
