import { expect, type Page, test } from '@playwright/test';

/** Home page (BR-79): hero with search, about, featured listings and a call to action. */
const featured = (page: Page) => page.locator('[data-gallery-item]');
const mainNav = (page: Page) => page.getByRole('navigation', { name: 'Principal' });

test('shows the hero, and the main navigation marks the current page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Encuentra tu próximo hogar en Antioquia' }),
  ).toBeVisible();
  await expect(mainNav(page).getByRole('link', { name: 'Inicio' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await mainNav(page).getByRole('link', { name: 'Apartamentos' }).click();
  await expect(page).toHaveURL(/\/apartamentos\/$/);
  await expect(mainNav(page).getByRole('link', { name: 'Apartamentos' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  // The logo always goes home.
  await page.getByRole('link', { name: 'Piso-Paisa' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('the hero search opens the catalog with those filters', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Operación').selectOption('sale');
  await page.getByLabel('Buscar por barrio, municipio o título').fill('laureles');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page).toHaveURL(/\/apartamentos\/\?(.*&)?op=sale/);
  await expect(page).toHaveURL(/q=laureles/);
  await expect(
    page.getByRole('heading', { name: 'Apartamento con balcón en Laureles' }),
  ).toBeVisible();
});

test('an empty hero search simply opens the whole catalog', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page).toHaveURL(/\/apartamentos\//);
  await expect(page.getByTestId('result-count')).toHaveText('30 apartamentos');
});

test('shows four featured listings that link to their pages', async ({ page }) => {
  await page.goto('/');
  await expect(featured(page)).toHaveCount(4);
  const href = await featured(page).first().getByRole('link').getAttribute('href');
  expect(href).toMatch(/^\/apartamentos\/[a-z0-9-]+\/$/);
  await featured(page).first().getByRole('link').click();
  await expect(page).toHaveURL(href ?? '');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test.describe('featured gallery on a large screen', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await featured(page).first().scrollIntoViewIfNeeded();
  });

  test('the arrows move the wide, detailed photo', async ({ page }) => {
    await expect(featured(page).first()).toHaveAttribute('data-active', 'true');
    await page.getByRole('button', { name: 'Destacado siguiente' }).click();
    await expect(featured(page).nth(1)).toHaveAttribute('data-active', 'true');
    await expect(featured(page).first()).not.toHaveAttribute('data-active');
    await page.getByRole('button', { name: 'Destacado anterior' }).click();
    await page.getByRole('button', { name: 'Destacado anterior' }).click();
    await expect(featured(page).nth(3)).toHaveAttribute('data-active', 'true'); // wraps around
  });

  test('the active photo is wider than the others; hover and focus activate', async ({ page }) => {
    await featured(page).nth(2).hover();
    await expect(featured(page).nth(2)).toHaveAttribute('data-active', 'true');
    await expect
      .poll(async () => {
        const [wide, narrow] = await Promise.all([
          featured(page).nth(2).boundingBox(),
          featured(page).nth(0).boundingBox(),
        ]);
        return (wide?.width ?? 0) / (narrow?.width ?? 1);
      })
      .toBeGreaterThan(2.5);
    await featured(page).nth(1).getByRole('link').focus();
    await expect(featured(page).nth(1)).toHaveAttribute('data-active', 'true');
  });
});

test('the about photo strip scrolls with its arrows', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const track = page.locator('[data-carousel-track]');
  await track.scrollIntoViewIfNeeded();
  const previous = page.getByRole('button', { name: 'Foto anterior' });
  await expect(previous).toBeDisabled();
  await page.getByRole('button', { name: 'Foto siguiente' }).click();
  await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(50);
  await expect(previous).toBeEnabled();
});

test('"see all" and the call to action lead to the catalog', async ({ page }) => {
  await page.goto('/');
  const links = page.getByRole('link', { name: 'Ver todos los apartamentos' });
  expect(await links.count()).toBeGreaterThanOrEqual(2);
  for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))) {
    expect(href).toBe('/apartamentos/');
  }
});

test('the header favourites link opens the favourites view of the catalog', async ({ page }) => {
  await page.goto('/');
  await page.locator('#favorites-link').click();
  await expect(page).toHaveURL(/\/apartamentos\/\?fav=1$/);
});

test('English home page: texts, search and language switch', async ({ page }) => {
  await page.goto('/en/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Find your next home in Antioquia' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/en\/apartments\//);
  await page.goto('/en/');
  await page
    .getByRole('link', { name: /Español|ES/ })
    .first()
    .click();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test('without JavaScript the page works: links, search, no dead arrows', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(featured(page)).toHaveCount(4);
  await expect(page.locator('[data-gallery-prev], [data-carousel-prev]').first()).toBeHidden();
  await page.getByLabel('Buscar por barrio, municipio o título').fill('envigado');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page).toHaveURL(/\/apartamentos\/\?.*q=envigado/);
  await context.close();
});

test('no console errors and no layout shift while loading', async ({ page, browserName }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
  test.skip(browserName !== 'chromium', 'layout-shift entries are Chromium-only');
  const shift = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) total += (e as unknown as { value: number }).value;
        }).observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => resolve(total), 300);
      }),
  );
  expect(shift).toBeLessThan(0.01);
});
