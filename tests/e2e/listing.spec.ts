import { expect, test } from '@playwright/test';

const LAURELES = '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/';
const POBLADO = '/apartamentos/penthouse-en-el-poblado-medellin-c3d4/';
const ZUNIGA_EN = '/en/apartments/apartaestudio-amoblado-en-zuniga-envigado-e5f6/';

test.describe('listing detail page', () => {
  test('opens from the catalog and shows the listing', async ({ page }) => {
    await page.goto('/apartamentos/');
    await page
      .getByRole('link', { name: /Apartamento con balcón en Laureles/ })
      .first()
      .click();
    await expect(page).toHaveURL(LAURELES);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Apartamento con balcón en Laureles',
    );
    await expect(page.getByText('$ 480.000.000 COP')).toBeVisible();
    await expect(page.getByText('$ 2.900.000 COP')).toBeVisible();
    await expect(page.getByText('Ascensor')).toBeVisible();
    await expect(page.getByText('Exterior, a la ciudad')).toBeVisible(); // custom attribute
  });

  test('BR-14: private listings show only the approximate area on the map', async ({ page }) => {
    await page.goto(LAURELES);
    const src = await page.locator('iframe[title^="Mapa"]').getAttribute('src');
    expect(new URL(src ?? '').searchParams.get('q')).toBe(
      'Laureles, Medellín, Antioquia, Colombia',
    );
    await expect(page.getByText('La ubicación en el mapa es aproximada.')).toBeVisible();
  });

  test('BR-14: public exact location uses the coordinates', async ({ page }) => {
    await page.goto(POBLADO);
    const src = await page.locator('iframe[title^="Mapa"]').getAttribute('src');
    expect(new URL(src ?? '').searchParams.get('q')).toBe('6.2088,-75.5671');
  });

  test('switches language to the same listing and back (ADR 0012)', async ({ page }) => {
    await page.goto(LAURELES);
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(
      '/en/apartments/apartamento-con-balcon-en-laureles-medellin-a1b2/',
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Apartment with balcony in Laureles',
    );
    await page.getByRole('link', { name: 'Español' }).click();
    await expect(page).toHaveURL(LAURELES);
  });

  test('BR-41: English page falls back to Spanish texts', async ({ page }) => {
    await page.goto(ZUNIGA_EN);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Apartaestudio amoblado en Zúñiga',
    );
    await expect(page.getByText('Monthly rent')).toBeVisible();
  });

  test('BR-61: drafts and sold listings have no page', async ({ page }) => {
    for (const slug of [
      'borrador-apartamento-en-bello-o5p6',
      'apartamento-vendido-en-itagui-q7r8',
    ]) {
      const response = await page.goto(`/apartamentos/${slug}/`);
      expect(response?.status()).toBe(404);
    }
  });

  test('publishes valid structured data (SEO)', async ({ page }) => {
    await page.goto(LAURELES);
    const json = await page.locator('script[type="application/ld+json"]').textContent();
    const data = JSON.parse(json ?? '{}');
    expect(data['@type']).toBe('RealEstateListing');
    expect(data.offers).toHaveLength(2);
  });

  test('has no console errors (including CSP violations)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(LAURELES);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('BR-14: the summary links to the map and fits beside or below the photos', async ({
  page,
}) => {
  await page.goto(LAURELES);
  const summary = page.locator('.property-summary');
  await expect(summary.getByText('$ 480.000.000 COP')).toBeVisible();
  await expect(summary.getByTestId('characteristic')).toHaveCount(4);
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const photo = await page.getByTestId('gallery-main').boundingBox();
    const panel = await summary.boundingBox();
    if (!photo || !panel) throw Error('Missing property overview');
    if (width >= 1024) expect(panel.x).toBeGreaterThan(photo.x + photo.width);
    else expect(panel.y).toBeGreaterThan(photo.y + photo.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await summary.locator('a[href="#location"]').first().click();
  await expect(page.locator('#location')).toBeInViewport();
});

test('listing photos wrap in both directions without opening the viewer', async ({ page }) => {
  await page.goto(LAURELES);
  const thumbs = page.getByTestId('gallery-thumb');
  await page.locator('[data-photo-prev]').click({ timeout: 3000 });
  await expect(thumbs.last()).toHaveAttribute('aria-current', 'true');
  await page.locator('[data-photo-next]').click();
  await expect(thumbs.first()).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.pswp')).toHaveCount(0);
});

test('listing link can be copied', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.body.dataset['copied'] = value;
        },
      },
    }),
  );
  await page.goto(LAURELES);
  await page.getByRole('button', { name: 'Copiar enlace' }).click({ timeout: 3000 });
  await expect(page.locator('body')).toHaveAttribute('data-copied', page.url());
  await expect(page.getByText('Enlace copiado')).toBeVisible();
});
