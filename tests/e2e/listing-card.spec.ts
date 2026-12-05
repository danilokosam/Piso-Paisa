import { expect, type Page, test } from '@playwright/test';

/** Catalog card design: tall photo card, one link per card, teaser, chips and CTA. */
const card = (page: Page, text: string) =>
  page.getByTestId('listing-card').filter({ hasText: text }).first();

test('a card shows operation, prices, teaser, features and a call to action', async ({ page }) => {
  await page.goto('/?q=laureles');
  const laureles = card(page, 'Apartamento con balcón en Laureles');
  await expect(laureles.getByText('Venta y arriendo')).toBeVisible();
  await expect(laureles.getByText('$ 480.000.000 COP')).toBeVisible();
  await expect(laureles.getByText(/Apartamento iluminado a dos cuadras/)).toBeVisible();
  for (const feature of ['92 m²', '3 hab.', '2 baños', 'Estrato 5']) {
    await expect(laureles.getByText(feature, { exact: true })).toBeVisible();
  }
  await expect(laureles.getByText('Ver detalles')).toBeVisible();
});

test('each card is a single link named by its title', async ({ page }) => {
  await page.goto('/');
  const first = page.getByTestId('listing-card').first();
  await expect(first.getByRole('link')).toHaveCount(1);
  const title = await first.getByRole('heading').innerText();
  await expect(first.getByRole('link')).toHaveAccessibleName(title);
});

test('clicking anywhere on the card, e.g. "Ver detalles", opens the listing', async ({ page }) => {
  await page.goto('/?q=zuniga');
  // The stretched title link covers the card, so a real click on the button area hits it.
  const cta = card(page, 'Zúñiga').getByText('Ver detalles');
  await cta.scrollIntoViewIfNeeded();
  const box = await cta.boundingBox();
  await page.mouse.click(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  );
  await expect(page).toHaveURL(/\/apartamentos\/apartaestudio-amoblado-en-zuniga-envigado-e5f6\/$/);
});

test('singular bathroom and studio labels', async ({ page }) => {
  await page.goto('/?q=zuniga');
  const studio = card(page, 'Zúñiga');
  await expect(studio.getByText('1 baño', { exact: true })).toBeVisible();
  await expect(studio.getByText('Apartaestudio', { exact: true })).toBeVisible();
});

test('the keyboard focus ring outlines the whole card', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not Tab to links by default');
  await page.goto('/?q=laureles');
  const link = card(page, 'Laureles').getByRole('link');
  await link.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  const ring = await card(page, 'Laureles')
    .locator('article')
    .evaluate((el) => getComputedStyle(el).getPropertyValue('--tw-ring-shadow'));
  expect(ring).not.toMatch(/^s*0 0 #0000s*$/);
});

test.describe('the catalog uses the whole window', () => {
  for (const width of [1024, 1280, 1440, 1920]) {
    test(`at ${width}px cards are wide and there are no empty side bands`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const grid = await page.locator('#listing-grid').boundingBox();
      // Only the page padding (≤ 32px) is left between the grid and the window edge.
      expect(width - ((grid?.x ?? 0) + (grid?.width ?? 0))).toBeLessThanOrEqual(32);
      const filters = await page.locator('#filters').boundingBox();
      expect(filters?.x ?? 999).toBeLessThanOrEqual(32);
      const card = await page.getByTestId('listing-card').first().boundingBox();
      expect(card?.width ?? 0).toBeGreaterThanOrEqual(320);
    });
  }
});
