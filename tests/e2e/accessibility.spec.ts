import { expect, test } from '@playwright/test';
import { filterSection } from '../support/filters';
import { accessibilityViolations } from '../support/axe';

/** Automated WCAG 2.1 AA checks (axe) on every kind of public page and state. */

const LISTING = '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/';

for (const [name, path] of [
  ['home (es)', '/'],
  ['home (en)', '/en/'],
  ['catalog (es)', '/apartamentos/'],
  ['catalog (en)', '/en/apartments/'],
  ['catalog, page 2', '/apartamentos/?page=2'],
  ['listing (es)', LISTING],
  ['listing (en)', '/en/apartments/apartamento-con-balcon-en-laureles-medellin-a1b2/'],
  ['not found', '/no-existe/'],
  ['admin without database', '/admin/'],
] as const) {
  test(`${name} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(path);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test('catalog with open amenities and no results has no violations', async ({ page }) => {
  await page.goto('/apartamentos/?q=zzzz-no-existe');
  await expect(page.locator('#empty-state')).toBeVisible();
  await filterSection(page, 'amenities'); // on phones: inside the open filters sheet
  expect(await accessibilityViolations(page)).toEqual([]);
});

test('the open photo viewer has no violations', async ({ page }) => {
  await page.goto(LISTING);
  await page.getByTestId('gallery-main').click();
  await expect(page.locator('.pswp')).toBeFocused();
  expect(await accessibilityViolations(page, '.pswp')).toEqual([]);
});

test.describe('keyboard', () => {
  test('a skip link jumps to the content', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari does not Tab to links by default');
    await page.goto('/apartamentos/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#content$/);
  });

  test('a listing can be opened and its viewer used with the keyboard only', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'Safari does not Tab to links by default');
    await page.goto(LISTING);
    const main = page.getByTestId('gallery-main');
    for (let i = 0; i < 30 && !(await main.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(main).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.pswp')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(main).toBeFocused();
  });

  test('focus is always visible on interactive elements', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari does not Tab to links by default');
    await page.goto('/apartamentos/');
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      const visible = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return true;
        const shows = (node: Element) => {
          const style = getComputedStyle(node);
          return (
            (style.outlineStyle !== 'none' && style.outlineWidth !== '0px') ||
            style.boxShadow !== 'none'
          );
        };
        // Catalog cards and the min/max boxes draw the ring around the whole box.
        // Its Tailwind ring variable is only set while the link inside has keyboard focus.
        const ring = el.closest('[data-focus-ring]');
        const ringOn = (node: Element) =>
          !/^s*0 0 #0000s*$/.test(getComputedStyle(node).getPropertyValue('--tw-ring-shadow'));
        return shows(el) || (ring !== null && ringOn(ring));
      });
      expect(visible, `focus indicator on tab stop ${i + 1}`).toBe(true);
    }
  });
});
