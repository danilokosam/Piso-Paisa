import { expect, type Page, test } from '@playwright/test';

/** Catalog card design: light card, rounded photo, one link per card, features, price and CTA. */
const card = (page: Page, text: string) =>
  page.getByTestId('listing-card').filter({ hasText: text }).first();

test('a card shows operation, prices, features and a call to action', async ({ page }) => {
  await page.goto('/apartamentos/?q=laureles');
  const laureles = card(page, 'Apartamento con balcón en Laureles');
  await expect(laureles.getByText('Venta y arriendo')).toBeVisible();
  await expect(laureles.getByText('$ 480.000.000 COP')).toBeVisible();
  // The description lives on the listing page only.
  await expect(laureles.getByText(/Apartamento iluminado a dos cuadras/)).toHaveCount(0);
  for (const feature of ['92 m²', '3 hab.', '2 baños', 'Estrato 5']) {
    await expect(laureles.getByText(feature, { exact: true })).toBeVisible();
  }
  await expect(laureles.getByText('Ver detalles')).toBeVisible();
});

test('each card is a single link named by its title', async ({ page }) => {
  await page.goto('/apartamentos/');
  const first = page.getByTestId('listing-card').first();
  await expect(first.getByRole('link')).toHaveCount(1);
  const title = await first.getByRole('heading').innerText();
  await expect(first.getByRole('link')).toHaveAccessibleName(title);
});

test('clicking anywhere on the card, e.g. "Ver detalles", opens the listing', async ({ page }) => {
  await page.goto('/apartamentos/?q=zuniga');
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
  await page.goto('/apartamentos/?q=zuniga');
  const studio = card(page, 'Zúñiga');
  await expect(studio.getByText('1 baño', { exact: true })).toBeVisible();
  await expect(studio.getByText('Apartaestudio', { exact: true })).toBeVisible();
});

test('the keyboard focus ring outlines the whole card', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not Tab to links by default');
  await page.goto('/apartamentos/?q=laureles');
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
      await page.goto('/apartamentos/');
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

test.describe('price and call to action at the bottom of the card', () => {
  for (const width of [320, 375, 768, 1280, 1440, 1920]) {
    test(`fit inside the card at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/apartamentos/');
      await page.evaluate(() => document.fonts.ready); // measure with the real typeface
      const rows = await page.locator('[data-testid="listing-card"]:visible').evaluateAll((cards) =>
        cards.map((card) => {
          const cta = card.querySelector('[data-card-cta]')?.getBoundingClientRect();
          const price = card.querySelector('[data-card-price]')?.getBoundingClientRect();
          const box = card.querySelector('article')?.getBoundingClientRect();
          if (!cta || !price || !box)
            return { inside: false, overlap: true, sameRow: false, single: false };
          const sameRow = cta.top < price.bottom && cta.bottom > price.top;
          return {
            inside: cta.right <= box.right + 0.5 && price.left >= box.left - 0.5,
            // On the same row they must not touch; otherwise the button sits below the price.
            overlap: sameRow ? cta.left < price.right : cta.top < price.bottom,
            sameRow,
            single: card.querySelectorAll('[data-card-price] li').length === 1,
          };
        }),
      );
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row).toMatchObject({ inside: true, overlap: false });
      // On desktop a single price sits next to the button, as in the reference; sale + rent
      // cards may drop the button below the two prices.
      if (width >= 1280) expect(rows.filter((r) => r.single).every((r) => r.sameRow)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
});

test('each price stays on one line', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/apartamentos/?op=rent');
  await page.evaluate(() => document.fonts.ready);
  const heights = await page
    .locator('[data-testid="listing-card"]:visible [data-card-price] li')
    .evaluateAll((items) =>
      items.map(
        (li) => li.getBoundingClientRect().height / parseFloat(getComputedStyle(li).lineHeight),
      ),
    );
  expect(heights.length).toBeGreaterThan(0);
  for (const lines of heights) expect(lines).toBeLessThan(1.5);
});
