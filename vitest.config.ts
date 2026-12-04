import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
    // ESLint-based architecture tests load the TypeScript parser; give them room.
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'supabase/functions/**/handler.ts'],
      exclude: ['src/**/*.d.ts', 'src/env.d.ts'],
      reporter: ['text', 'html', 'lcov'],
      thresholds: {
        // Business logic must stay well covered (ADR 0013).
        'src/domain/**': { lines: 90, functions: 90, branches: 85, statements: 90 },
        'src/application/**': { lines: 90, functions: 90, branches: 85, statements: 90 },
      },
    },
  },
});
