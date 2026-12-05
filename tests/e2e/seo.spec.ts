import { expect, test } from '@playwright/test';

test.describe('SEO', () => {
  test('pages declare canonical and hreflang alternates', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/$/);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      'href',
      /\/en\/$/,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Antioquia/);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
  });

  test('sitemap lists catalog and public listings in both languages', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    const xml = await response.text();
    // 1 catalog + 30 public listings, each in 2 languages (every page of results is one URL).
    expect(xml.match(/<url>/g)).toHaveLength(62);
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
