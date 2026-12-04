import { expect, type Page, test } from '@playwright/test';

/**
 * Public catalog journeys on the fixtures build (7 public listings:
 * 4 for rent, 5 for sale, 2 in Medellín). Business rules BR-70…BR-76.
 */
const cards = (page: Page) => page.getByTestId('listing-card').filter({ visible: true });

test.describe('catalog (es)', () => {
  test('lists only public listings (BR-61)', async ({ page }) => {
    await page.goto('/');
    await expect(cards(page)).toHaveCount(7);
    await expect(page.getByTestId('result-count')).toHaveText('7 apartamentos');
    await expect(page.getByText('Borrador: apartamento en Bello')).toHaveCount(0);
    await expect(page.getByText('Apartamento vendido en Itagüí')).toHaveCount(0);
  });

  test('shows a reserved badge (BR-61)', async ({ page }) => {
    await page.goto('/');
    const reserved = cards(page).filter({ hasText: 'Apartamento familiar en Sabaneta' });
    await expect(reserved.getByText('Reservado')).toBeVisible();
  });

  test('filters by operation and reflects it in the URL (BR-71, BR-75)', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Operación').selectOption('rent');
    await expect(cards(page)).toHaveCount(4);
    await expect(page).toHaveURL(/[?&]op=rent/);
  });

  test('restores filters from a shared URL', async ({ page }) => {
    await page.goto('/?op=sale&city=medellin');
    await expect(cards(page)).toHaveCount(2);
    await expect(page.getByLabel('Operación')).toHaveValue('sale');
    await expect(page.locator('select[name="city"]')).toHaveValue('medellin');
  });

  test('searches text ignoring accents and case (BR-73)', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Buscar por barrio, municipio o título').fill('ZUNIGA');
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText('Zúñiga');
  });

  test('filters by minimum bedrooms', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Habitaciones (mín.)').selectOption('3');
    await expect(cards(page)).toHaveCount(4);
  });

  test('sorts by price (BR-74)', async ({ page }) => {
    await page.goto('/?op=sale&sort=price_desc');
    await expect(cards(page).first()).toContainText('Penthouse en El Poblado');
  });

  test('ignores tampered URL parameters (BR-75)', async ({ page }) => {
    await page.goto('/?op=hack&beds=999&city=%3Cscript%3E&pmin=1e99');
    await expect(cards(page)).toHaveCount(7);
  });

  test('shows an empty state that can be cleared', async ({ page }) => {
    await page.goto('/?q=no-existe-este-barrio');
    await expect(cards(page)).toHaveCount(0);
    await expect(
      page.getByText('No hay apartamentos que coincidan con tu búsqueda.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Limpiar filtros' }).click();
    await expect(cards(page)).toHaveCount(7);
    await expect(page).toHaveURL(/\/$/);
  });

  test('filtering never makes network requests (BR-70)', async ({ page }) => {
    await page.goto('/');
    await expect(cards(page)).toHaveCount(7);
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));

    await page.getByLabel('Operación').selectOption('sale');
    await page.getByLabel('Buscar por barrio, municipio o título').fill('laureles');
    await page.getByLabel('Habitaciones (mín.)').selectOption('2');
    await expect(cards(page)).toHaveCount(1);

    expect(requests.filter((u) => !u.includes('/fixtures/images/'))).toEqual([]);
  });

  test('has no console errors (including CSP violations)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/?op=rent');
    await expect(cards(page)).toHaveCount(4);
    expect(errors).toEqual([]);
  });
});

test.describe('catalog (en)', () => {
  test('renders in English with the same listings', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(cards(page)).toHaveCount(7);
    await expect(page.getByTestId('result-count')).toHaveText('7 apartments');
    await page.getByLabel('Operation').selectOption('rent');
    await expect(cards(page)).toHaveCount(4);
  });
});
