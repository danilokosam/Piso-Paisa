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
