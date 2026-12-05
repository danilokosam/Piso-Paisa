import { expect, type Page, test } from '@playwright/test';
import { accessibilityViolations } from '../support/axe';
import { chooseMinimum, filterSection, openFilters } from '../support/filters';

/** Filter panel in sections (Airbnb-like) and the filters sheet on phones and tablets. */
const summary = (page: Page, id: string) =>
  page.locator(`details[data-section="${id}"] [data-summary]`);
const count = (page: Page) => page.getByTestId('result-count');

test.describe('sections', () => {
  test('each closed section shows what is chosen, or its "any" text', async ({ page }) => {
    await page.goto('/apartamentos/?city=medellin&beds=2&strata=4,5');
    await openFilters(page);
    await expect(summary(page, 'where')).toHaveText('Medellín');
    await expect(summary(page, 'space')).toHaveText('2+ habitaciones');
    await expect(summary(page, 'strata')).toHaveText('4, 5');
    await expect(summary(page, 'price')).toHaveText('Cualquier precio');
    await expect(summary(page, 'amenities')).toHaveText('Cualquiera');
    // The summary follows new choices at once.
    await chooseMinimum(page, 'Baños (mín.)', '2+');
    await expect(summary(page, 'space')).toHaveText('2+ habitaciones · 2+ baños');
  });

  test('opening a section closes the one that was open', async ({ page }) => {
    await page.goto('/apartamentos/');
    await filterSection(page, 'where');
    await filterSection(page, 'strata');
    await expect(page.locator('details[data-section="where"]')).not.toHaveAttribute('open');
    await expect(page.locator('details[data-section][open]')).toHaveCount(1);
  });

  test('the English panel uses English section names', async ({ page }) => {
    await page.goto('/en/apartments/?op=rent');
    await openFilters(page);
    await expect(page.locator('details[data-section="where"] summary')).toContainText('Where?');
    await expect(summary(page, 'where')).toHaveText('All of Antioquia');
    await expect(page.getByRole('radio', { name: 'For rent', exact: true })).toBeChecked();
  });
});

test.describe('filters sheet (phones and tablets)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('the sidebar is folded into a "Filtros" button with the number of active filters', async ({
    page,
  }) => {
    await page.goto('/apartamentos/?op=rent&beds=3');
    await expect(page.locator('#filters')).toBeHidden();
    const opener = page.getByRole('button', { name: /Filtros/ });
    await expect(opener).toBeVisible();
    await expect(opener).toHaveAccessibleName('Filtros 2 filtros activos');
  });

  test('opens as a dialog, filters live, and "Ver N apartamentos" closes it', async ({ page }) => {
    await page.goto('/apartamentos/');
    await page.getByRole('button', { name: /Filtros/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Filtros' });
    await expect(sheet).toBeVisible();
    await chooseMinimum(page, 'Habitaciones (mín.)', '3+');
    const done = sheet.getByRole('button', { name: 'Ver 18 apartamentos' });
    await expect(done).toBeVisible();
    await done.click();
    await expect(sheet).toBeHidden();
    await expect(count(page)).toHaveText('18 apartamentos');
    await expect(page).toHaveURL(/beds=3/);
    // The form is back in its place, with its state.
    await expect(page.locator('[data-filter-home] #filters')).toBeAttached();
    await expect(page.locator('input[name="beds"][value="3"]')).toBeChecked();
  });

  test('Escape closes it and "Restablecer" clears every filter', async ({ page }) => {
    await page.goto('/apartamentos/?op=sale&strata=5');
    await page.getByRole('button', { name: /Filtros/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Filtros' });
    await sheet.getByRole('button', { name: 'Restablecer' }).click();
    await expect(sheet.getByRole('button', { name: 'Ver 30 apartamentos' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/apartamentos\/$/);
  });

  test('the open sheet has no accessibility violations', async ({ page }) => {
    await page.goto('/apartamentos/?city=medellin');
    await filterSection(page, 'space');
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('without JavaScript the filters stay on the page and there is no button', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    await page.goto('/apartamentos/');
    await expect(page.locator('#filters')).toBeVisible();
    await expect(page.locator('#open-filters')).toBeHidden();
    await context.close();
  });
});
