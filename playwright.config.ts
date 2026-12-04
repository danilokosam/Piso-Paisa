import { defineConfig, devices } from '@playwright/test';

const PORT = 4322;
const isCI = !!process.env['CI'];

/**
 * E2E tests run against the real static build served by `wrangler pages dev`,
 * which applies `public/_headers` exactly like Cloudflare Pages does in production.
 * The build always uses fixture data, so no network or Supabase account is needed.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  ...(isCI ? { workers: 1 } : {}),
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    command: `bun run build && bunx wrangler pages dev dist --port ${PORT} --ip localhost`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
    env: {
      DATA_SOURCE: 'fixtures',
      PUBLIC_SITE_URL: `http://localhost:${PORT}`,
    },
  },
});
