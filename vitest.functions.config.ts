import { defineConfig } from 'vitest/config';

/**
 * Edge Function tests: serve the real function with the Supabase CLI (Deno) against the
 * LOCAL stack. Needs `bunx supabase start` and Docker.
 */
export default defineConfig({
  test: {
    include: ['tests/functions/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/functions/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 200_000,
  },
});
