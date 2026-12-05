import { type APIRequestContext, expect, test } from '@playwright/test';
import { chooseOperation, closeFilters } from '../support/filters';

/**
 * Every page the site serves is covered by the security headers, and its HTML stays compatible
 * with the strict CSP (no inline scripts except JSON data blocks, no style attributes, no inline
 * event handlers). Pages come from the sitemap, so new routes are checked automatically.
 */

test.describe.configure({ mode: 'serial' });

async function sitePaths(request: APIRequestContext) {
  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1] ?? '').pathname);
  return [...new Set([...paths, '/admin/', '/admin/apartamento/', '/no-existe/'])];
}

const COMMON = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cross-origin-opener-policy': 'same-origin',
};

test('every page is served with the security headers and a single strict CSP', async ({
  request,
}) => {
  const paths = await sitePaths(request);
  expect(paths.length).toBeGreaterThan(5);
  for (const path of paths) {
    const response = await request.get(path);
    const headers = response.headersArray();
    const csp = headers.filter((h) => h.name.toLowerCase() === 'content-security-policy');
    expect(csp, `${path}: exactly one CSP`).toHaveLength(1);
    const policy = csp[0]?.value ?? '';
    expect(policy, path).toContain("default-src 'self'");
    expect(policy, path).toMatch(/script-src 'self'( 'wasm-unsafe-eval')?;/);
    expect(policy, path).not.toContain('unsafe-inline');
    expect(policy, path).toContain("frame-ancestors 'none'");
    for (const [name, value] of Object.entries(COMMON)) {
      expect(response.headers()[name], `${path}: ${name}`).toBe(value);
    }
    expect(response.headers()['strict-transport-security'], path).toMatch(/max-age=\d{8,}/);
    expect(response.headers()['permissions-policy'], path).toContain('camera=()');
  }
});

test('no page relies on inline code or styles the CSP would block', async ({ request }) => {
  for (const path of await sitePaths(request)) {
    const html = await (await request.get(path)).text();
    const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(
      ([, attributes = '', body = '']) =>
        !/\bsrc=/.test(attributes) &&
        // JSON data blocks (JSON-LD, the catalog index) are never executed.
        !/type="application\/(ld\+)?json"/.test(attributes) &&
        body.trim() !== '',
    );
    expect(
      inlineScripts.map(([tag]) => tag.slice(0, 80)),
      `${path}: inline scripts`,
    ).toEqual([]);
    expect(html, `${path}: style attributes`).not.toMatch(/<[^>]+\sstyle=/);
    expect(html, `${path}: <style> blocks`).not.toMatch(/<style[\s>]/);
    expect(html, `${path}: inline event handlers`).not.toMatch(/<[^>]+\son[a-z]+=/);
    expect(html, `${path}: javascript: URLs`).not.toMatch(/(href|src)="javascript:/i);
  }
});

test('the admin area is never indexed nor cached', async ({ request }) => {
  for (const path of ['/admin/', '/admin/apartamento/']) {
    const response = await request.get(path);
    expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
    expect(response.headers()['cache-control']).toBe('no-store');
  }
});

test('browsing the site triggers no CSP violation (not even caught ones)', async ({ page }) => {
  const violations: string[] = [];
  await page.exposeFunction('reportViolation', (v: string) => violations.push(v));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      void (window as unknown as { reportViolation: (v: string) => void }).reportViolation(
        `${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`,
      );
    });
  });
  await page.goto('/apartamentos/?beds=1');
  await chooseOperation(page, 'Venta');
  await closeFilters(page);
  await page
    .locator('[data-testid="listing-card"]:not([hidden])')
    .first()
    .getByRole('link')
    .click();
  await page.getByTestId('gallery-main').click();
  await expect(page.locator('.pswp')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.goto('/en/apartments/?q=laureles');
  await page.goto('/admin/');
  await page.waitForTimeout(300);
  expect(violations).toEqual([]);
});
