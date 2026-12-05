import { expect, test, type Page } from '@playwright/test';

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
      const outside = box.left < panel.left - 0.5 || box.right > panel.right + 0.5;
      const clipped =
        el.scrollWidth > el.clientWidth + 1 && !['INPUT', 'SELECT'].includes(el.tagName);
      if (outside || clipped)
        bad.push(`${el.tagName} "${el.textContent?.trim().slice(0, 30) ?? ''}"`);
    }
    return bad;
  });
}

/** Opens the amenities list and waits for the chevron to finish rotating. */
async function openAmenities(page: Page): Promise<void> {
  await page.locator('#filters summary').click();
  await page
    .locator('#filters')
    .evaluate((form) => Promise.all(form.getAnimations({ subtree: true }).map((a) => a.finished)));
}

for (const width of [320, 390, 768, 1024, 1280, 1536]) {
  test(`the filter panel fits at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/apartamentos/');
    await openAmenities(page);
    expect(await overflowingElements(page)).toEqual([]);
    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(pageOverflow).toBe(false);
  });
}

test('the English filter panel fits in the desktop sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/en/apartments/');
  await openAmenities(page);
  expect(await overflowingElements(page)).toEqual([]);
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
  await expect(page.getByRole('switch', { name: 'Solo mis favoritos' })).toBeVisible();
  await page.waitForTimeout(500);
  const total = await page.evaluate(() =>
    (window as unknown as { shifts: number[] }).shifts.reduce((a, b) => a + b, 0),
  );
  expect(total).toBeLessThan(0.01);
});
