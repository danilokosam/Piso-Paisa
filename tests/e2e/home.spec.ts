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

  test('the arrows move the wide photo', async ({ page }) => {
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

test.describe('home page motion', () => {
  test('the "why" cards stick and pile up; covered cards shrink', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'scroll-driven animations: checked in Chromium');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const cards = page.locator('.why-stack > li');
    await expect(cards).toHaveCount(4);
    expect(await cards.first().evaluate((li) => getComputedStyle(li).position)).toBe('sticky');
    await cards.nth(3).scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        cards
          .first()
          .locator('.why-card')
          .evaluate((card) => parseFloat(getComputedStyle(card).scale) || 1),
      )
      .toBeLessThan(0.97);
  });

  test('the step cards slide below the pinned title while scrolling', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'scroll-driven animations: checked in Chromium');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const leftAt = (fraction: number) =>
      page.evaluate(async (f) => {
        const steps = document.querySelector<HTMLElement>('.steps');
        if (!steps) return NaN;
        scrollTo(0, steps.offsetTop + (steps.offsetHeight - innerHeight) * f);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return document.querySelector('.steps-track > li')?.getBoundingClientRect().left ?? NaN;
      }, fraction);
    const start = await leftAt(0.05);
    const end = await leftAt(0.97);
    expect(start).toBeGreaterThanOrEqual(1400); // enters from the right edge
    expect(end).toBeLessThan(start - 1000);
    // At the end the last card is fully on screen.
    const lastRight = await page
      .locator('.steps-track > li')
      .last()
      .evaluate((li) => li.getBoundingClientRect().right);
    expect(lastRight).toBeLessThanOrEqual(1440);
  });

  test('marquees move, pause on demand, and list each item only once', async ({ page }) => {
    await page.goto('/');
    const gallery = page.locator('[data-motion-section]').first();
    const track = gallery.locator('.marquee-track');
    const state = () => track.evaluate((el) => el.getAnimations()[0]?.playState ?? 'none');
    await expect.poll(state).toBe('running');
    await gallery.getByText('Pausar el movimiento').click();
    await expect.poll(state).toBe('paused');
    // The visual copy is inert and hidden from assistive technology.
    const copy = gallery.locator('.marquee-copy');
    await expect(copy).toHaveAttribute('aria-hidden', 'true');
    expect(await copy.evaluate((el) => (el as HTMLElement).inert)).toBe(true);
    const links = await gallery.getByRole('link').count();
    expect(links).toBe(await gallery.locator('.marquee-group:not(.marquee-copy) a').count());
  });

  test('with reduced motion nothing moves and the steps are a plain grid', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const running = await page.evaluate(
      // CSS animations only: hover/disabled transitions are not automatic motion.
      () =>
        document
          .getAnimations()
          .filter((a) => a instanceof CSSAnimation && a.playState === 'running').length,
    );
    expect(running).toBe(0);
    await expect(page.locator('.marquee-copy').first()).toBeHidden();
    const stepsHeight = await page
      .locator('.steps')
      .evaluate((el) => (el as HTMLElement).offsetHeight);
    expect(stepsHeight).toBeLessThan(1400); // not the 320vh scroll runway
    await expect(page.getByRole('button', { name: 'Pausar el movimiento' })).toHaveCount(0);
  });

  test('demo builds show the sample reviews with an accessible rating', async ({ page }) => {
    await page.goto('/');
    const reviews = page.locator('[aria-labelledby="reviews-heading"]');
    await expect(
      reviews.getByRole('heading', { name: 'Familias que ya encontraron su hogar' }),
    ).toBeVisible();
    await expect(reviews.locator('.marquee-group:not(.marquee-copy) blockquote')).toHaveCount(8);
    await expect(reviews.getByRole('img', { name: '5 de 5 estrellas' }).first()).toBeAttached();
  });
});

test('marquees loop seamlessly even on a very wide screen (no gap before the restart)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 2560, height: 1200 });
  await page.goto('/');
  const rows = await page.locator('[data-marquee]').evaluateAll((marquees) =>
    marquees.map((m) => {
      const groups = [...m.querySelectorAll('.marquee-group')].map(
        (g) => g.getBoundingClientRect().width,
      );
      const track = m.querySelector('.marquee-track')?.getBoundingClientRect().width ?? 0;
      return {
        sameWidths: groups.every((w) => Math.abs(w - (groups[0] ?? 0)) < 1),
        // After moving one group, what is left must still fill the row.
        coversEnd: track - (groups[0] ?? 0) >= m.getBoundingClientRect().width,
      };
    }),
  );
  expect(rows.length).toBe(3);
  for (const row of rows) expect(row).toEqual({ sameWidths: true, coversEnd: true });
});

test('BR-79: hero controls switch the photo and listing together', async ({ page }) => {
  await page.goto('/');
  const current = page.locator('[data-hero-slide]:not([hidden])');
  await expect(current.locator('.property-note')).toBeVisible();
  const cover = await current.locator('img').getAttribute('src');
  await page.getByRole('button', { name: 'Siguiente vivienda' }).click();
  await expect(current.locator('img')).not.toHaveAttribute('src', cover ?? '');
  await expect(current).toHaveAttribute(
    'href',
    (await featured(page).nth(1).locator('a').getAttribute('href')) ?? '',
  );
  await page.getByRole('button', { name: 'Anterior vivienda' }).click();
  await expect(current.locator('img')).toHaveAttribute('src', cover ?? '');
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [844, 390],
  [768, 1024],
] as const) {
  test(`BR-79: photo sequence follows scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const scene = page.locator('.photo-story');
    await expect(scene.locator('img')).toHaveCount(12);
    const sample = (progress: number) =>
      scene.evaluate(async (el, p) => {
        scrollTo(0, el.getBoundingClientRect().top + scrollY + (el.clientHeight - innerHeight) * p);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const photo = el.querySelector('img');
        const title = el.querySelector('h2');
        if (!photo || !title) throw Error('Missing story');
        const box = title.getBoundingClientRect();
        return {
          transform: getComputedStyle(photo).transform,
          fits:
            box.left >= 0 &&
            box.right <= innerWidth + 1 &&
            box.top >= -1 &&
            box.bottom <= innerHeight + 1 &&
            document.documentElement.scrollWidth <= innerWidth,
        };
      }, progress);
    const start = await sample(0.15);
    const ring = await sample(0.55);
    const grid = await sample(0.95);
    for (const frame of [start, ring, grid]) expect(frame.fits).toBe(true);
    expect(new Set([start.transform, ring.transform, grid.transform]).size).toBe(3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => scene.evaluate((el) => el.clientHeight)).toBeLessThan(height * 1.6);
    await expect(scene.locator('img').first()).toHaveCSS('transform', 'none');
  });
}

test('BR-79: featured photos fan out as the gallery enters', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Native view timelines');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const gallery = page.locator('[data-gallery-track]');
  const rotation = (top: number) =>
    gallery.evaluate(async (el, y) => {
      scrollTo(0, el.getBoundingClientRect().top + scrollY - y);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return getComputedStyle(el.children[0] as HTMLElement).rotate;
    }, top);
  expect(await rotation(820)).not.toBe(await rotation(250));
});

test('BR-79: each landing section moves on entry and respects reduced motion', async ({ page }) => {
  await page.goto('/');
  const sections = page.locator('main > section');
  const finale = page.locator('.home-finale');
  await expect(finale.locator('img')).toHaveCount(7);
  for (const section of await sections.all()) {
    await section.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await expect
      .poll(() => section.evaluate((el) => el.getAnimations({ subtree: true }).length))
      .toBeGreaterThan(0);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() =>
      page
        .locator('main')
        .evaluate(
          (el) =>
            el.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSTransition)).length,
        ),
    )
    .toBe(0);
  await expect(finale.getByRole('link')).toBeVisible();
});

test('BR-79: featured images have accessible links without visible captions', async ({ page }) => {
  await page.goto('/');
  for (const card of await featured(page).all()) {
    await expect(card.getByRole('link')).toHaveAccessibleName(/.+/);
    await expect(card).toHaveText('');
    await expect(card).not.toHaveAttribute('data-number');
  }
});

test('BR-79: the step cards stay below their heading', async ({ page }) => {
  await page.goto('/');
  for (const [width, height] of [
    [1440, 900],
    [1024, 720],
    [1280, 600],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    const gap = await page.locator('.steps').evaluate(async (el) => {
      scrollTo(
        0,
        el.getBoundingClientRect().top + scrollY + (el.clientHeight - innerHeight) * 0.55,
      );
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return (
        Math.min(...Array.from(el.querySelectorAll('li'), (li) => li.getBoundingClientRect().top)) -
        (el.querySelector('h2')?.getBoundingClientRect().bottom ?? Infinity)
      );
    });
    expect(gap).toBeGreaterThan(10);
  }
});

test('BR-79: wheel steps ease into position and reduced motion keeps native scrolling', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Desktop wheel');
  await page.goto('/');
  const wheel = () =>
    page.evaluate(() =>
      document.body.dispatchEvent(
        new WheelEvent('wheel', { deltaY: 180, bubbles: true, cancelable: true }),
      ),
    );
  expect(await wheel()).toBe(false);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(180);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await wheel()).toBe(true);
});
