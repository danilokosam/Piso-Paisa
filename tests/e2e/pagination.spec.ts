import { expect, type Page, test } from '@playwright/test';
import { chooseOperation } from '../support/filters';

/** Catalog pagination (BR-77) on the fixtures build: 30 public listings, 12 per page. */
const cards = (page: Page) => page.getByTestId('listing-card').filter({ visible: true });
const pager = (page: Page) => page.getByRole('navigation', { name: 'Páginas de resultados' });
const next = (page: Page) => pager(page).getByRole('link', { name: 'Siguiente' });
const previous = (page: Page) => pager(page).locator('[data-page-prev]');
const titles = (page: Page) => cards(page).locator('h2, h3').allTextContents();

test('the first page shows 12 listings and a pager', async ({ page }) => {
  await page.goto('/apartamentos/');
  await expect(cards(page)).toHaveCount(12);
  await expect(pager(page)).toBeVisible();
  await expect(previous(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByTestId('result-count')).toHaveText('30 apartamentos');
});

test('next page shows other listings, updates the URL and moves focus to the results', async ({
  page,
}) => {
  await page.goto('/apartamentos/');
  const first = await titles(page);
  await next(page).click();
  await expect(page).toHaveURL(/[?&]page=2/);
  await expect(cards(page)).toHaveCount(12);
  const second = await titles(page);
  expect(second.filter((t) => first.includes(t))).toEqual([]);
  await expect(page.getByTestId('result-count')).toBeFocused();

  await next(page).click();
  await expect(page).toHaveURL(/[?&]page=3/);
  await expect(cards(page)).toHaveCount(6);
  await expect(pager(page).locator('[data-page-next]')).toHaveAttribute('aria-disabled', 'true');

  // Browser back returns to the previous page.
  await page.goBack();
  await expect(page).toHaveURL(/[?&]page=2/);
  await expect(cards(page)).toHaveCount(12);
});

test('a shared page URL opens on that page; out-of-range pages are clamped', async ({ page }) => {
  await page.goto('/apartamentos/?op=rent&page=2');
  await expect(cards(page)).toHaveCount(4); // 16 for rent → 12 + 4
  await page.goto('/apartamentos/?page=99');
  await expect(cards(page)).toHaveCount(6);
  await expect(page).toHaveURL(/[?&]page=3$/);
  await page.goto('/apartamentos/?page=-1');
  await expect(cards(page)).toHaveCount(12);
  await expect(page).toHaveURL(/\/$/);
});

test('changing a filter goes back to page 1', async ({ page }) => {
  await page.goto('/apartamentos/?page=2');
  await chooseOperation(page, 'Venta');
  await expect(page).not.toHaveURL(/page=/);
  await expect(cards(page)).toHaveCount(12);
});

test('no pager when everything fits in one page', async ({ page }) => {
  await page.goto('/apartamentos/?op=sale&city=medellin');
  await expect(cards(page)).toHaveCount(3);
  await expect(pager(page)).toBeHidden();
});

test('without JavaScript every listing is listed and there is no pager', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/apartamentos/');
  await expect(cards(page)).toHaveCount(30);
  await expect(pager(page)).toBeHidden();
  await context.close();
});

test('uses the page language', async ({ page }) => {
  await page.goto('/en/apartments/');
  const nav = page.getByRole('navigation', { name: 'Result pages' });
  await nav.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL(/\/en\/apartments\/\?page=2/);
});

test.describe('responsive pager', () => {
  for (const width of [320, 375, 640, 768, 1024, 1440]) {
    test(`fits and stays tappable at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/apartamentos/?page=2');
      const nav = pager(page);
      await nav.scrollIntoViewIfNeeded();
      const box = await nav.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= width).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );

      const targets = nav.locator('a:visible');
      for (const target of await targets.all()) {
        const b = await target.boundingBox();
        expect(b?.height ?? 0, await target.innerText()).toBeGreaterThanOrEqual(44);
        expect(b?.width ?? 0, await target.innerText()).toBeGreaterThanOrEqual(44);
      }

      if (width < 640) {
        // Phones: "‹ Anterior · Página 2 de 3 · Siguiente ›".
        await expect(nav.getByText('Página 2 de 3')).toBeVisible();
        await expect(nav.getByRole('link', { name: 'Página 1' })).toBeHidden();
      } else {
        await expect(nav.getByRole('link', { name: 'Página 2' })).toHaveAttribute(
          'aria-current',
          'page',
        );
        await expect(nav.getByRole('link', { name: 'Página 3' })).toBeVisible();
      }
    });
  }
});
