import { expect, test } from '@playwright/test';

const LAURELES = '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/';

test.describe('icons (Lucide, inline SVG)', () => {
  test('catalog filters and cards show decorative icons next to their texts', async ({ page }) => {
    await page.goto('/apartamentos/');
    const filterIcons = page.locator('#filters svg[aria-hidden="true"]');
    expect(await filterIcons.count()).toBeGreaterThanOrEqual(8);
    const card = page.getByTestId('listing-card').first();
    expect(await card.locator('svg[aria-hidden="true"]').count()).toBeGreaterThanOrEqual(3);
    // Icons never replace the text: labels keep their accessible names.
    await expect(page.locator('#filters legend', { hasText: 'Operación' })).toBeAttached();
  });

  test('every amenity and characteristic on a listing has an icon', async ({ page }) => {
    await page.goto(LAURELES);
    const amenities = page.getByTestId('amenity');
    expect(await amenities.count()).toBeGreaterThan(0);
    for (const item of await amenities.all()) {
      await expect(item.locator('svg[aria-hidden="true"]')).toHaveCount(1);
    }
    for (const row of await page.getByTestId('characteristic').all()) {
      await expect(row.locator('svg[aria-hidden="true"]')).toHaveCount(1);
    }
  });
});

test.describe('view transitions', () => {
  test('pages opt in to cross-document view transitions', async ({ page, request }) => {
    await page.goto('/apartamentos/');
    const hrefs = await page
      .locator('link[rel="stylesheet"]')
      .evaluateAll((links) => links.map((l) => (l as HTMLLinkElement).href));
    let css = '';
    for (const href of hrefs) css += await (await request.get(href)).text();
    expect(css).toMatch(/@view-transition\s*\{\s*navigation:\s*auto/);
    expect(css).toContain('prefers-reduced-motion');
  });

  test('the card photo block and the listing photo share a transition key', async ({ page }) => {
    await page.goto('/apartamentos/');
    const card = page.getByTestId('listing-card').filter({ hasText: 'Laureles' }).first();
    const key = await card.locator('.card-media').getAttribute('data-transition-key');
    expect(key).toBe('apartamento-con-balcon-en-laureles-medellin-a1b2');

    await card.getByRole('link').click();
    await expect(page).toHaveURL(LAURELES);
    await expect(page.locator(`main img[data-transition-key="${key}"]`).first()).toBeVisible();
  });

  test('navigating with transitions causes no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/apartamentos/');
    await page.getByTestId('listing-card').first().getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('listing-card').first()).toBeVisible();
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(errors).toEqual([]);
  });
});

test.describe('skeletons', () => {
  test('photos and the map sit on a skeleton placeholder while they load', async ({ page }) => {
    await page.goto('/apartamentos/');
    await expect(page.getByTestId('listing-card').first().locator('.skeleton')).toHaveCount(1);
    await page.goto(LAURELES);
    expect(await page.locator('main .skeleton img').count()).toBeGreaterThan(0);
    await expect(page.locator('.skeleton iframe')).toHaveCount(1);
  });

  test('the shimmer is disabled for users who prefer reduced motion', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/apartamentos/');
    const animation = await page
      .locator('.skeleton')
      .first()
      .evaluate((el) => getComputedStyle(el, '::before').animationName);
    expect(animation).toBe('none');
    await context.close();
  });
});
