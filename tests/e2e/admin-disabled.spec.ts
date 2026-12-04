import { expect, test } from '@playwright/test';

/** Fixture builds have no database: the admin panel must say so and expose nothing. */
test('the admin panel is disabled on builds without a database', async ({ page, request }) => {
  await page.goto('/admin/');
  await expect(page.getByText('El panel no está disponible')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeHidden();
  const response = await request.get('/admin/');
  expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
  expect(response.headers()['content-security-policy']).toContain("connect-src 'self';");
});
