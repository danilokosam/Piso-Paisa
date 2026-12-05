import { expect, test, type Page } from '@playwright/test';

const LISTING = '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/';
const LISTING_EN = '/en/apartments/apartamento-con-balcon-en-laureles-medellin-a1b2/';

const gallery = (page: Page) => page.getByRole('region', { name: 'Fotos' });
const mainPhoto = (page: Page) => gallery(page).getByTestId('gallery-main');
const thumbs = (page: Page) => gallery(page).getByTestId('gallery-thumb');
const viewer = (page: Page) => page.locator('.pswp');

/** Current zoom of the visible slide (1 = fit to screen). */
const zoomOf = (page: Page) =>
  page.evaluate(() => {
    const img = document.querySelector<HTMLElement>('.pswp__item[aria-hidden="false"] .pswp__img');
    return img ? img.getBoundingClientRect().width : 0;
  });

test.describe('photo gallery on the listing page', () => {
  test('shows the main photo with every photo as a thumbnail below it', async ({ page }) => {
    await page.goto(LISTING);
    await expect(mainPhoto(page)).toBeVisible();
    const count = await thumbs(page).count();
    expect(count).toBeGreaterThanOrEqual(2);
    await expect(thumbs(page).first()).toHaveAttribute('aria-current', 'true');
    const main = await mainPhoto(page).boundingBox();
    const thumb = await thumbs(page).first().boundingBox();
    expect(thumb?.y).toBeGreaterThan((main?.y ?? 0) + (main?.height ?? 0) - 1);
    await expect(mainPhoto(page)).toHaveAccessibleName(new RegExp(`Ampliar foto 1 de ${count}$`));
  });

  test('a thumbnail swaps the main photo without opening the viewer', async ({ page }) => {
    await page.goto(LISTING);
    const before = await mainPhoto(page).locator('img').getAttribute('src');
    await thumbs(page).nth(1).click();
    await expect(mainPhoto(page).locator('img')).not.toHaveAttribute('src', before ?? '');
    await expect(thumbs(page).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(thumbs(page).first()).not.toHaveAttribute('aria-current');
    await expect(mainPhoto(page)).toHaveAccessibleName(/Ampliar foto 2 de \d+$/);
    await expect(viewer(page)).toHaveCount(0);
  });

  test('without JavaScript the photos are plain links to the full image', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(LISTING);
    const href = await mainPhoto(page).getAttribute('href');
    expect(href).toMatch(/\.webp($|\?)/);
    expect(await thumbs(page).nth(1).getAttribute('href')).toMatch(/\.webp($|\?)/);
    await context.close();
  });
});

test.describe('photo viewer (zoom)', () => {
  test('opens on the selected photo, navigates and closes back to the page', async ({ page }) => {
    await page.goto(LISTING);
    const count = await thumbs(page).count();
    await thumbs(page).nth(1).click();
    await mainPhoto(page).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.locator('.pswp__counter')).toHaveText(`2 / ${count}`);
    // Keyboard control starts once the opening animation hands focus to the viewer.
    await expect(viewer(page)).toBeFocused();

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.pswp__counter')).toHaveText(`${Math.min(3, count)} / ${count}`);

    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(mainPhoto(page)).toBeFocused();
  });

  test('the zoom button enlarges the photo and zooms back out', async ({ page }) => {
    await page.goto(LISTING);
    await mainPhoto(page).click();
    await expect(page.locator('.pswp__item[aria-hidden="false"] .pswp__img').first()).toBeVisible();
    // Wait for the opening animation to settle (a fixed delay is flaky on a busy machine).
    let fit = 0;
    await expect
      .poll(async () => {
        const previous = fit;
        fit = await zoomOf(page);
        return fit > 0 && fit === previous;
      })
      .toBe(true);

    await page.getByRole('button', { name: 'Acercar o alejar' }).click();
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(fit * 1.5);
    const zoomed = await zoomOf(page);

    // Zooming out returns to "fit". PhotoSwipe may settle on a slightly different fit than on
    // opening (e.g. full screen width on phones), so compare with the zoomed size instead.
    await page.getByRole('button', { name: 'Acercar o alejar' }).click();
    await expect.poll(() => zoomOf(page)).toBeLessThan(zoomed / 1.4);
    // …and once the animation ends the photo fits the screen again.
    const screen = page.viewportSize()?.width ?? Infinity;
    await expect.poll(() => zoomOf(page)).toBeLessThanOrEqual(screen + 1);
  });

  test('the viewer shows the photos as thumbnails at the bottom', async ({ page }) => {
    await page.goto(LISTING);
    const count = await thumbs(page).count();
    await mainPhoto(page).click();
    const strip = page.getByRole('group', { name: 'Todas las fotos' });
    await expect(strip.getByRole('button')).toHaveCount(count);
    await expect(strip.getByRole('button').first()).toHaveAttribute('aria-current', 'true');

    await strip.getByRole('button', { name: 'Ver foto 2' }).click();
    await expect(page.locator('.pswp__counter')).toHaveText(`2 / ${count}`);
    await expect(strip.getByRole('button').nth(1)).toHaveAttribute('aria-current', 'true');
  });

  test('uses the page language', async ({ page }) => {
    await page.goto(LISTING_EN);
    await page.getByRole('region', { name: 'Photos' }).getByTestId('gallery-main').click();
    await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in or out' })).toBeVisible();
  });

  test('opening and using the viewer logs no errors (strict CSP)', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(LISTING);
    await mainPhoto(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
    expect(errors).toEqual([]);
  });

  test('a listing with one photo has no thumbnails but still opens the viewer', async ({
    page,
  }) => {
    await page.goto('/apartamentos/');
    const href = await page.evaluate(async () => {
      for (const a of document.querySelectorAll<HTMLAnchorElement>(
        '[data-testid="listing-card"] a',
      )) {
        const html = await (await fetch(a.href)).text();
        if (!html.includes('data-testid="gallery-thumb"')) return a.getAttribute('href');
      }
      return null;
    });
    test.skip(href === null, 'every sample listing has several photos');
    await page.goto(href ?? '/');
    await expect(thumbs(page)).toHaveCount(0);
    await mainPhoto(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('.pswp__counter')).toHaveText('1 / 1');
  });
});

test('on a laptop screen the thumbnails are visible without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(LISTING);
  await expect(thumbs(page).first()).toBeInViewport();
});
