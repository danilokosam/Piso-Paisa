import { expect, test, type Page } from '@playwright/test';
import { filterSection } from '../support/filters';

/** Elements of the filter panel whose box spills out of the panel or out of their own field. */
async function overflowingElements(page: Page): Promise<string[]> {
  return page.locator('#filters').evaluate((form) => {
    const panel = form.getBoundingClientRect();
    const bad: string[] = [];
    for (const el of form.querySelectorAll<HTMLElement>(
      'label, legend, span, select, input, summary',
    )) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      // Screen-reader-only text (1px boxes) is not on screen.
      if (el.closest('.sr-only')) continue;
      const outside = box.left < panel.left - 0.5 || box.right > panel.right + 0.5;
      // Section summaries end with "…" on purpose when the value is long.
      const clipped =
        el.scrollWidth > el.clientWidth + 1 &&
        !['INPUT', 'SELECT'].includes(el.tagName) &&
        !el.hasAttribute('data-summary');
      if (outside || clipped)
        bad.push(`${el.tagName} "${el.textContent?.trim().slice(0, 30) ?? ''}"`);
    }
    return bad;
  });
}

const SECTIONS = ['where', 'price', 'space', 'strata', 'amenities'] as const;

/** The scrolling box that holds the form: the sidebar, or the body of the phone sheet. */
async function horizontalOverflow(page: Page): Promise<number> {
  return page.locator('#filters').evaluate((form) => {
    const box = form.closest<HTMLElement>('[data-filter-home], [data-sheet-body]');
    return box ? box.scrollWidth - box.clientWidth : 0;
  });
}

for (const width of [320, 390, 768, 1024, 1280, 1536]) {
  test(`every filter section fits at ${width}px wide, with no sideways scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/apartamentos/');
    for (const id of SECTIONS) {
      await filterSection(page, id);
      expect(await overflowingElements(page), id).toEqual([]);
      expect(await horizontalOverflow(page), id).toBeLessThanOrEqual(0);
    }
    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(pageOverflow).toBe(false);
  });
}

test('the English filter panel fits in the desktop sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/en/apartments/');
  for (const id of SECTIONS) {
    await filterSection(page, id);
    expect(await overflowingElements(page), id).toEqual([]);
  }
});

test('opening a section never shifts the sidebar sideways (scrollbar space is kept)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/apartamentos/');
  const edges = () =>
    page
      .locator('details[data-section="price"]')
      .evaluate((d) => [d.getBoundingClientRect().left, d.getBoundingClientRect().right]);
  const before = await edges();
  await filterSection(page, 'amenities'); // tall enough to make the sidebar scroll
  expect(await edges()).toEqual(before);
});

test('min/max and room filters keep their full accessible names', async ({ page }) => {
  await page.goto('/apartamentos/');
  for (const name of [
    'Precio mínimo (COP)',
    'Precio máximo (COP)',
    'Área mínima (m²)',
    'Área máxima (m²)',
    'Habitaciones (mín.)',
    'Baños (mín.)',
    'Parqueaderos (mín.)',
  ]) {
    await expect(page.getByLabel(name, { exact: true })).toHaveCount(1);
  }
});

test('the footer separates the year from the site name', async ({ page }) => {
  await page.goto('/apartamentos/');
  await expect(page.locator('footer')).toContainText(/© \d{4} Piso-Paisa · /);
});

test('controls shown by scripts keep their room: the page does not jump on load', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'layout-shift entries are Chromium-only');
  await page.setViewportSize({ width: 412, height: 823 });
  await page.addInitScript(() => {
    const shifts: number[] = [];
    (window as unknown as { shifts: number[] }).shifts = shifts;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        shifts.push((entry as unknown as { value: number }).value);
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 }); // scripts run after first paint
  await page.goto('/apartamentos/');
  await expect(page.locator('#open-filters')).toBeVisible();
  await page.waitForTimeout(500);
  const total = await page.evaluate(() =>
    (window as unknown as { shifts: number[] }).shifts.reduce((a, b) => a + b, 0),
  );
  expect(total).toBeLessThan(0.01);
});
