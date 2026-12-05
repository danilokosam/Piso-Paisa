import { expect, test } from '@playwright/test';

test.describe('smoke', () => {
  test('home page renders in Spanish without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const response = await page.goto('/apartamentos/');

    expect(response?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page).toHaveTitle(/Piso-Paisa/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(errors, 'no console errors (including CSP violations)').toEqual([]);
  });

  test('security headers from public/_headers are served', async ({ request }) => {
    const response = await request.get('/');
    const headers = response.headers();

    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
  });
});
