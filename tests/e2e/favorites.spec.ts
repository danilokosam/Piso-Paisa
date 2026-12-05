import { expect, type Page, test } from '@playwright/test';
import { chooseOperation, closeFilters, openFilters } from '../support/filters';

/** Favourites in the visitor's browser (BR-78). */
const LAURELES = '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/';
const LAURELES_ID = 'f0000000-0000-4000-8000-000000000001';
const cards = (page: Page) => page.getByTestId('listing-card').filter({ visible: true });
const saveButton = (page: Page, title: string) =>
  page.getByRole('button', { name: `Guardar en favoritos: ${title}` });
const headerLink = (page: Page) => page.locator('#favorites-link');
const count = (page: Page) => page.getByTestId('result-count');

test('saving a card marks it, counts it in the header and survives a reload', async ({ page }) => {
  await page.goto('/apartamentos/?q=laureles');
  const save = saveButton(page, 'Apartamento con balcón en Laureles');
  await expect(save).toHaveAttribute('aria-pressed', 'false');
  await save.click();
  await expect(page).toHaveURL(/\?q=laureles$/); // the card link was not followed
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await expect(headerLink(page)).toHaveAttribute('aria-label', 'Favoritos (1)');

  await page.reload();
  await expect(saveButton(page, 'Apartamento con balcón en Laureles')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await page.evaluate(() => localStorage.getItem('favorites'))).toBe(
    JSON.stringify(['f0000000-0000-4000-8000-000000000001']),
  );
});

test('the listing page has its own save button, in sync with the catalog', async ({ page }) => {
  await page.goto(LAURELES);
  const save = page.getByRole('button', { name: 'Guardar', exact: true });
  await save.click();
  await expect(page.getByRole('button', { name: 'Guardado', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goto('/apartamentos/?q=laureles');
  await expect(saveButton(page, 'Apartamento con balcón en Laureles')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test.describe('favourites view', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((id) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem(
          'favorites',
          JSON.stringify([id, 'f0000000-0000-4000-8000-000000000003']),
        );
        sessionStorage.setItem('seeded', '1');
      }
    }, LAURELES_ID);
  });

  test('the header link opens the catalog with only the saved listings', async ({ page }) => {
    await page.goto('/apartamentos/');
    await headerLink(page).click();
    await expect(page).toHaveURL(/\?fav=1$/);
    await expect(count(page)).toHaveText('2 apartamentos');
    await expect(page.locator('input[name="fav"]')).toBeChecked();
    await expect(
      page.getByRole('region', { name: 'Filtros activos' }).getByRole('button', {
        name: 'Quitar filtro: Favoritos',
      }),
    ).toBeVisible();
  });

  test('unsaving a listing removes it from the view; the last one leaves a hint', async ({
    page,
  }) => {
    await page.goto('/apartamentos/?fav=1');
    await expect(cards(page)).toHaveCount(2);
    await saveButton(page, 'Apartamento con balcón en Laureles').click();
    await expect(cards(page)).toHaveCount(1);
    await saveButton(page, 'Apartaestudio amoblado en Zúñiga').click();
    await expect(cards(page)).toHaveCount(0);
    await expect(page.getByText('Todavía no has guardado apartamentos.')).toBeVisible();
  });

  test('the switch combines with the other filters', async ({ page }) => {
    await page.goto('/apartamentos/?op=rent');
    await openFilters(page);
    await page.getByRole('switch', { name: 'Solo mis favoritos' }).check();
    await expect(page).toHaveURL(/op=rent&fav=1/);
    await expect(count(page)).toHaveText('2 apartamentos'); // both saved ones are for rent
    await chooseOperation(page, 'Venta');
    await expect(count(page)).toHaveText('1 apartamento');
  });
});

test('another tab sees the change at once', async ({ context }) => {
  const one = await context.newPage();
  const two = await context.newPage();
  await one.goto('/apartamentos/?q=laureles');
  await two.goto('/apartamentos/');
  await saveButton(one, 'Apartamento con balcón en Laureles').click();
  await expect(headerLink(two)).toHaveAttribute('aria-label', 'Favoritos (1)');
});

test('broken or stale storage is ignored and cleaned up', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('favorites', '{"oops":');
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/apartamentos/');
  await expect(headerLink(page)).toHaveAttribute('aria-label', 'Favoritos (0)');

  // A listing that is no longer published is dropped from the saved list.
  await page.evaluate(() =>
    localStorage.setItem(
      'favorites',
      JSON.stringify([
        'f0000000-0000-4000-8000-000000000009',
        'f0000000-0000-4000-8000-000000000001',
      ]),
    ),
  );
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('favorites'))).toBe(
    JSON.stringify(['f0000000-0000-4000-8000-000000000001']),
  );
  expect(errors).toEqual([]);
});

test('saving and filtering favourites never touch the network', async ({ page }) => {
  await page.goto('/apartamentos/?q=laureles');
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await saveButton(page, 'Apartamento con balcón en Laureles').click();
  await openFilters(page);
  await page.getByRole('switch', { name: 'Solo mis favoritos' }).check();
  await expect(count(page)).toHaveText('1 apartamento');
  await closeFilters(page);
  await saveButton(page, 'Apartamento con balcón en Laureles').click();
  await expect(count(page)).toHaveText('0 apartamentos');
  // Lazy-loaded photos of our own site may arrive; nothing else is requested.
  expect(requests.filter((u) => !u.includes('/_astro/'))).toEqual([]);
});

test('without JavaScript there are no save buttons nor favourites link', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/apartamentos/');
  await expect(page.locator('button[data-favorite-id]').first()).toBeHidden();
  await expect(headerLink(page)).toBeHidden();
  await expect(page.getByRole('switch')).toHaveCount(0);
  await context.close();
});

test('the heart pops on every click and bursts only when saving', async ({ page }) => {
  await page.goto('/apartamentos/?q=laureles');
  const save = saveButton(page, 'Apartamento con balcón en Laureles');
  await save.click();
  await expect(save).toHaveAttribute('data-pop', 'add');
  const animated = await save.evaluate((b) =>
    b.getAnimations({ subtree: true }).map((a) => (a as CSSAnimation).animationName),
  );
  expect(animated).toEqual(expect.arrayContaining(['heart-pop', 'heart-ring', 'heart-sparks']));
  await expect(save).not.toHaveAttribute('data-pop'); // cleaned up afterwards
  await save.click();
  await expect(save).toHaveAttribute('data-pop', 'remove');
  await expect(save).toHaveAttribute('aria-pressed', 'false');
});

test('with reduced motion the heart does not animate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/apartamentos/?q=laureles');
  const save = saveButton(page, 'Apartamento con balcón en Laureles');
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  // Colour transitions may run; keyframe animations must not.
  const keyframes = await save.evaluate(
    (b) => b.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length,
  );
  expect(keyframes).toBe(0);
});
