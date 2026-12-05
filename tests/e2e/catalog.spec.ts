import { expect, type Page, test } from '@playwright/test';
import { chooseMinimum, chooseOperation, closeFilters, searchBox } from '../support/filters';

/**
 * Public catalog journeys on the fixtures build (30 public listings: 16 for rent, 21 for sale,
 * 3 for sale in Medellín). Business rules BR-70…BR-77. Pages show up to 12 cards.
 */
const cards = (page: Page) => page.getByTestId('listing-card').filter({ visible: true });

/** Total in the result counter, and the cards of the first page actually shown. */
async function expectResults(page: Page, total: number, locale: 'es' | 'en' = 'es') {
  const noun = locale === 'es' ? 'apartamento' : 'apartment';
  await expect(page.getByTestId('result-count')).toHaveText(
    total === 1 ? `1 ${noun}` : `${total} ${noun}s`,
  );
  await expect(cards(page)).toHaveCount(Math.min(total, 12));
}

test.describe('catalog (es)', () => {
  test('lists only public listings (BR-61)', async ({ page }) => {
    await page.goto('/apartamentos/');
    await expectResults(page, 30);
    await expect(page.getByText('Borrador: apartamento en Bello')).toHaveCount(0);
    await expect(page.getByText('Apartamento vendido en Itagüí')).toHaveCount(0);
  });

  test('shows a reserved badge (BR-61)', async ({ page }) => {
    await page.goto('/apartamentos/?city=sabaneta');
    const reserved = cards(page).filter({ hasText: 'Apartamento familiar en Sabaneta' });
    await expect(reserved.getByText('Reservado')).toBeVisible();
  });

  test('filters by operation and reflects it in the URL (BR-71, BR-75)', async ({ page }) => {
    await page.goto('/apartamentos/');
    await chooseOperation(page, 'Arriendo');
    await expectResults(page, 16);
    await expect(page).toHaveURL(/[?&]op=rent/);
  });

  test('restores filters from a shared URL', async ({ page }) => {
    await page.goto('/apartamentos/?op=sale&city=medellin');
    await expectResults(page, 3);
    await expect(page.locator('input[name="op"][value="sale"]')).toBeChecked();
    await expect(page.locator('select[name="city"]')).toHaveValue('medellin');
  });

  test('searches text ignoring accents and case (BR-73)', async ({ page }) => {
    await page.goto('/apartamentos/');
    await (await searchBox(page)).fill('ZUNIGA');
    await expectResults(page, 1);
    await closeFilters(page);
    await expect(cards(page).first()).toContainText('Zúñiga');
  });

  test('filters by minimum bedrooms', async ({ page }) => {
    await page.goto('/apartamentos/');
    await chooseMinimum(page, 'Habitaciones (mín.)', '3+');
    await expectResults(page, 18);
  });

  test('sorts by price (BR-74)', async ({ page }) => {
    await page.goto('/apartamentos/?op=sale&sort=price_desc');
    await expect(cards(page).first()).toContainText('Penthouse en El Poblado');
  });

  test('ignores tampered URL parameters (BR-75)', async ({ page }) => {
    await page.goto('/apartamentos/?op=hack&beds=999&city=%3Cscript%3E&pmin=1e99');
    await expectResults(page, 30);
  });

  test('shows an empty state that can be cleared', async ({ page }) => {
    await page.goto('/apartamentos/?q=no-existe-este-barrio');
    await expectResults(page, 0);
    await expect(
      page.getByText('No hay apartamentos que coincidan con tu búsqueda.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await expectResults(page, 30);
    await expect(page).toHaveURL(/\/$/);
  });

  test('filtering never makes network requests (BR-70)', async ({ page }) => {
    await page.goto('/apartamentos/');
    await expectResults(page, 30);
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));

    await chooseOperation(page, 'Venta');
    await (await searchBox(page)).fill('laureles');
    await chooseMinimum(page, 'Habitaciones (mín.)', '2+');
    await expectResults(page, 1);

    expect(requests.filter((u) => !u.includes('/_astro/'))).toEqual([]);
  });

  test('has no console errors (including CSP violations)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/apartamentos/?op=rent');
    await expectResults(page, 16);
    expect(errors).toEqual([]);
  });
});

test.describe('catalog (en)', () => {
  test('renders in English with the same listings', async ({ page }) => {
    await page.goto('/en/apartments/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expectResults(page, 30, 'en');
    await chooseOperation(page, 'For rent');
    await expectResults(page, 16, 'en');
  });
});
