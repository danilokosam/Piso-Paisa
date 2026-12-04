import { defineConfig, devices } from '@playwright/test';
import { localSupabase } from './tests/support/local-supabase';

const PORT = 4323;
const isCI = !!process.env['CI'];
const supabase = localSupabase();

/**
 * Admin panel journeys (M6) against the LOCAL Supabase stack: real Auth, RLS and Storage.
 * The site is built with DATA_SOURCE=supabase and served by `wrangler pages dev`, so the
 * admin CSP from public/_headers is applied exactly as in production.
 */
export default defineConfig({
  testDir: 'tests/e2e-admin',
  fullyParallel: false,
  workers: 1, // tests share one database
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI
    ? [['github'], ['html', { open: 'never', outputFolder: 'playwright-report-admin' }]]
    : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `bun tests/e2e-admin/reset-data.ts && bun run build && bunx wrangler pages dev dist --port ${PORT} --ip localhost`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      DATA_SOURCE: 'supabase',
      PUBLIC_SITE_URL: `http://localhost:${PORT}`,
      PUBLIC_SUPABASE_URL: supabase.url,
      PUBLIC_SUPABASE_ANON_KEY: supabase.anonKey,
    },
  },
});
