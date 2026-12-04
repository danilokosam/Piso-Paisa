import { defineConfig } from 'vitest/config';

/**
 * Database tests: run against the LOCAL Supabase stack (`bunx supabase start`).
 * Kept separate from `bun run test` so unit tests stay fast and offline.
 */
export default defineConfig({
  test: {
    include: ['tests/db/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/db/global-setup.ts'],
    // All files share one database: run them one at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
