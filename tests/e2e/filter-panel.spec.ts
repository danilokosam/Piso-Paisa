import { expect, type Page, test } from '@playwright/test';
import { chooseOperation, filterSection } from '../support/filters';

/** Filter panel redesign: active-filter chips, range sliders synced with typed boxes. */
const active = (page: Page) => page.getByRole('region', { name: 'Filtros activos' });
const chip = (page: Page, label: string) =>
  active(page).getByRole('button', { name: `Quitar filtro: ${label}` });
const count = (page: Page) => page.getByTestId('result-count');

test.describe('active filters', () => {
  test('are hidden without filters and list each active filter as a chip', async ({ page }) => {
    await page.goto('/apartamentos/');
    await expect(active(page)).toBeHidden();
    await page.goto('/apartamentos/?op=rent&beds=3&strata=3,4&amenities=pool');
    await expect(active(page)).toBeVisible();
    for (const label of ['Arriendo', 'Habitaciones: 3+', 'Estrato 3', 'Estrato 4', 'Piscina']) {
      await expect(chip(page, label)).toBeVisible();
    }
  });

  test('removing a chip clears that filter only, and focus moves to the next chip', async ({
    page,
  }) => {
    await page.goto('/apartamentos/?op=rent&beds=3');
    await expect(count(page)).toHaveText('8 apartamentos');
    await chip(page, 'Arriendo').click();
    await expect(page.locator('input[name="op"][value="any"]')).toBeChecked();
    await expect(page).not.toHaveURL(/op=/);
    await expect(page).toHaveURL(/beds=3/);
    await expect(count(page)).toHaveText('18 apartamentos');
    await expect(chip(page, 'Habitaciones: 3+')).toBeFocused();
  });

  test('a stratum chip unchecks just that stratum', async ({ page }) => {
    await page.goto('/apartamentos/?strata=3,4');
    await chip(page, 'Estrato 3').click();
    await expect(page.locator('input[name="strata"][value="3"]')).not.toBeChecked();
    await expect(page.locator('input[name="strata"][value="4"]')).toBeChecked();
    await expect(page).toHaveURL(/strata=4$/);
  });

  test('"Limpiar todo" resets every filter', async ({ page }) => {
    await page.goto('/apartamentos/?op=sale&q=laureles&pmin=100000000&strata=5');
    await active(page).getByRole('button', { name: 'Limpiar todo' }).click();
    await expect(active(page)).toBeHidden();
    await expect(count(page)).toHaveText('30 apartamentos');
    await expect(page).toHaveURL(/\/$/);
    // The search box, or the filters button when the panel is folded away (phones).
    await expect(page.locator('input[name="q"]:focus, #open-filters:focus')).toHaveCount(1);
  });

  test('chips are in English on the English site', async ({ page }) => {
    await page.goto('/en/apartments/?op=sale&amax=80');
    const region = page.getByRole('region', { name: 'Active filters' });
    await expect(region.getByRole('button', { name: 'Remove filter: For sale' })).toBeVisible();
    await expect(
      region.getByRole('button', { name: 'Remove filter: Area: up to 80 m²' }),
    ).toBeVisible();
  });
});

test.describe('price and area sliders', () => {
  const priceMin = (page: Page) => page.getByLabel('Precio mínimo (COP)', { exact: true });
  const priceMax = (page: Page) => page.getByLabel('Precio máximo (COP)', { exact: true });
  const thumb = (page: Page, which: 'mínimo' | 'máximo', name = 'Precio') =>
    page.getByRole('slider', { name: `${name}: deslizador del ${which}` });

  test('typing still works, with thousands separators', async ({ page }) => {
    await page.goto('/apartamentos/?op=sale');
    await filterSection(page, 'price');
    await priceMin(page).fill('500.000.000');
    await expect(page).toHaveURL(/pmin=500000000/);
    await expect(page.locator('details[data-section="price"] [data-summary]')).toHaveText(
      'desde $ 500 M',
    );
    // The slider follows the typed value.
    expect(Number(await thumb(page, 'mínimo').inputValue())).toBeGreaterThan(0);
    // Leaving the box shows the value grouped.
    await priceMax(page).focus();
    await expect(priceMin(page)).toHaveValue('500.000.000');
  });

  test('moving a thumb with the keyboard fills the box and filters', async ({ page }) => {
    await page.goto('/apartamentos/?op=rent');
    await expect(count(page)).toHaveText('16 apartamentos');
    await filterSection(page, 'price');
    const max = thumb(page, 'máximo');
    await max.focus();
    for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowLeft');
    await expect(priceMax(page)).not.toHaveValue('');
    await expect(page).toHaveURL(/pmax=\d+/);
    const shown = Number((await count(page).innerText()).split(' ')[0]);
    expect(shown).toBeLessThan(16);
    await expect(max).toHaveAttribute('aria-valuetext', /^\$ [\d,.]+ M$/);
  });

  test('thumbs never cross', async ({ page }) => {
    await page.goto('/apartamentos/');
    await filterSection(page, 'space');
    const min = thumb(page, 'mínimo', 'Área');
    const max = thumb(page, 'máximo', 'Área');
    await max.fill('20');
    await min.fill('80');
    expect(Number(await min.inputValue())).toBeLessThanOrEqual(Number(await max.inputValue()));
  });

  test('the price slider adapts to the operation (rents vs sales)', async ({ page }) => {
    await page.goto('/apartamentos/?op=rent&pmax=3000000');
    await filterSection(page, 'price');
    const rentPosition = Number(await thumb(page, 'máximo').inputValue());
    await chooseOperation(page, 'Venta');
    // 3 M is below every sale price: the same value sits at the very start of the sale range.
    await expect(thumb(page, 'máximo')).toHaveValue('0');
    expect(rentPosition).toBeGreaterThan(0);
    expect(rentPosition).toBeLessThan(100);
  });

  test('without JavaScript the sliders are hidden and the boxes remain', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/apartamentos/');
    await expect(page.getByRole('slider')).toHaveCount(0);
    // No script: the panel stays on the page (no sheet), sections open natively.
    await page.locator('details[data-section="price"] summary').click();
    await expect(priceMin(page)).toBeVisible();
    await context.close();
  });
});

test('custom checkboxes still toggle with the keyboard', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not Tab to checkboxes by default');
  await page.goto('/apartamentos/');
  await filterSection(page, 'amenities');
  const pool = page.getByRole('checkbox', { name: 'Piscina' });
  await pool.focus();
  await page.keyboard.press('Space');
  await expect(pool).toBeChecked();
  await expect(chip(page, 'Piscina')).toBeVisible();
});
