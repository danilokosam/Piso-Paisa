import { expect, test } from '@playwright/test';

test.describe('SEO', () => {
  test('pages declare canonical and hreflang alternates', async ({ page }) => {
    await page.goto('/apartamentos/');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      /\/apartamentos\/$/,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      /\/en\/apartments\/$/,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Antioquia/);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
  });

  test('the home page has its own canonical, alternates and social image', async ({ page }) => {
    await page.goto('/');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(new URL(canonical ?? '').pathname).toBe('/');
    const english = await page.locator('link[rel="alternate"][hreflang="en"]').getAttribute('href');
    expect(new URL(english ?? '').pathname).toBe('/en/');
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  });

  test('sitemap lists home, catalog and public listings in both languages', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    const xml = await response.text();
    // Home + catalog + 30 public listings, each in 2 languages (pages of results share a URL).
    expect(xml.match(/<url>/g)).toHaveLength(64);
    expect(xml).not.toContain('borrador');
    expect(xml).not.toContain('vendido');
  });

  test('robots.txt hides the admin and points to the sitemap', async ({ request }) => {
    const text = await (await request.get('/robots.txt')).text();
    expect(text).toContain('Disallow: /admin');
    expect(text).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  });

  test('unknown pages return a 404 page', async ({ page }) => {
    const response = await page.goto('/esta-pagina-no-existe/');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Página no encontrada');
  });
});

test.describe('link previews (WhatsApp, Facebook, X)', () => {
  for (const [path, card] of [
    ['/', 'piso-paisa-es.jpg'],
    ['/en/', 'piso-paisa-en.jpg'],
    ['/apartamentos/', 'piso-paisa-es.jpg'],
  ] as const) {
    test(`${path} shares the brand card in its language`, async ({ page, request }) => {
      await page.goto(path);
      const meta = (selector: string) => page.locator(selector).getAttribute('content');
      const image = await meta('meta[property="og:image"]');
      expect(new URL(image ?? '').pathname).toBe(`/og/${card}`);
      expect(await meta('meta[property="og:image:width"]')).toBe('1200');
      expect(await meta('meta[property="og:image:height"]')).toBe('630');
      expect(await meta('meta[property="og:image:alt"]')).toContain('Piso-Paisa');
      expect(await meta('meta[name="twitter:card"]')).toBe('summary_large_image');
      expect(await meta('meta[name="twitter:image"]')).toBe(image);
      expect(await meta('meta[name="twitter:description"]')).toBe(
        await meta('meta[name="description"]'),
      );

      const response = await request.get(new URL(image ?? '').pathname);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toBe('image/jpeg');
      // WhatsApp drops preview images over ~300 KB.
      expect((await response.body()).byteLength).toBeLessThan(300_000);
    });
  }

  test('a listing shares its own cover photo', async ({ page }) => {
    await page.goto('/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/');
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(new URL(image ?? '').pathname).toMatch(/^\/_astro\/.+\.jpe?g$/);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
      'content',
      '1200',
    );
    const response = await page.request.get(new URL(image ?? '').pathname);
    expect(response.headers()['content-type']).toBe('image/jpeg');
    expect((await response.body()).byteLength).toBeLessThan(300_000);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      'content',
      image ?? '',
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Laureles/);
  });
});
