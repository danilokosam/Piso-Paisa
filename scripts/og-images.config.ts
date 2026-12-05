import { defineConfig, devices } from '@playwright/test';

/** Runs scripts/generate-og-images.ts (see there). Not part of the test suites. */
export default defineConfig({
  testDir: '.',
  testMatch: 'generate-og-images.ts',
  reporter: 'line',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], deviceScaleFactor: 1 } }],
});
