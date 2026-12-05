import { expect, type Page, test } from '@playwright/test';
import { accessibilityViolations } from '../support/axe';

/** Colour palette + dark mode (theme-init.js before paint, toggle in the header). */
const toggle = (page: Page) => page.getByRole('button', { name: 'Modo oscuro' });
const theme = (page: Page) => page.locator('html').getAttribute('data-theme');

test('follows the system preference by default', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  expect(await theme(page)).toBe('dark');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  expect(await theme(page)).toBe('light');
});

test('the theme is applied before the page paints (no flash)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  // Record the theme at the first moment the body exists.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (document.body) {
        (window as unknown as { themeAtBody: string }).themeAtBody =
          document.documentElement.dataset['theme'] ?? 'none';
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/');
  expect(
    await page.evaluate(() => (window as unknown as { themeAtBody: string }).themeAtBody),
  ).toBe('dark');
});

test('the toggle switches the theme and remembers it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await toggle(page).click();
  expect(await theme(page)).toBe('dark');
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(
    before,
  );

  await page.goto('/en/');
  expect(await theme(page)).toBe('dark'); // saved choice wins over the light system setting
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await page.reload();
  expect(await theme(page)).toBe('light');
});

test('without JavaScript the toggle is hidden', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('#theme-toggle')).toBeHidden();
  await context.close();
});

for (const [name, path] of [
  ['catalog with filters', '/?op=sale&strata=4'],
  ['listing', '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/'],
] as const) {
  test(`dark ${name} has no WCAG A/AA violations`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(path);
    expect(await theme(page)).toBe('dark');
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test('card photos sit on the card colour (no light edge when zoomed)', async ({ page }) => {
  await page.goto('/');
  const card = page.getByTestId('listing-card').first();
  const [media, article] = await Promise.all([
    card.locator('.card-media').evaluate((el) => getComputedStyle(el).backgroundColor),
    card.locator('article').evaluate((el) => getComputedStyle(el).backgroundColor),
  ]);
  expect(media).toBe(article);
});
