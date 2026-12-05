import { expect, test } from '@playwright/test';
import { accessibilityViolations } from '../support/axe';

/** Home page FAQ (native exclusive <details>) and the footer credit. */
test.describe('FAQ', () => {
  test('the first answer is open; opening another closes it', async ({ page }) => {
    await page.goto('/');
    const faq = page.getByRole('region', { name: 'Resolvemos tus dudas' });
    await expect(faq.locator('details')).toHaveCount(8);
    await expect(faq.locator('details[open]')).toHaveCount(1);
    await faq.getByText('¿Qué es el estrato y por qué importa?').click();
    await expect(faq.getByText(/clasificación socioeconómica/)).toBeVisible();
    await expect(faq.locator('details[open]')).toHaveCount(1);
    await expect(faq.getByText(/Depende de cada inmueble/)).toBeHidden();
  });

  test('works with the keyboard', async ({ page }) => {
    await page.goto('/');
    const question = page.locator('section[aria-labelledby="faq-heading"] summary').nth(1);
    await question.focus();
    await page.keyboard.press('Enter');
    await expect(question.locator('xpath=..')).toHaveAttribute('open', '');
  });

  test('is in English on the English home page', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.getByRole('heading', { name: 'Your questions, answered' })).toBeVisible();
    await expect(page.getByText('What documents do I need to rent?')).toBeVisible();
  });

  for (const width of [320, 768, 1440]) {
    test(`fits at ${width}px with no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.getByRole('region', { name: 'Resolvemos tus dudas' }).scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }

  test('has no accessibility violations', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('region', { name: 'Resolvemos tus dudas' }).scrollIntoViewIfNeeded();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test('the footer credits Danilokosam with a link to GitHub', async ({ page }) => {
  for (const [path, text] of [
    ['/', 'Hecho por'],
    ['/en/', 'Made by'],
  ] as const) {
    await page.goto(path);
    const footer = page.locator('body > footer');
    await expect(footer).toContainText(text);
    const link = footer.getByRole('link', { name: /Danilokosam/ });
    await expect(link).toHaveAttribute('href', 'https://github.com/danilokosam');
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
});
