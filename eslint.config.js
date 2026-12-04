// @ts-check
import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Hexagonal dependency rule (ADR 0003), enforced with `no-restricted-imports`.
 * Guarded by tests/unit/architecture/layer-boundaries.test.ts.
 *
 * @typedef {{ regex: string, message: string }} ImportPattern
 */

/** @param {string} name @returns {ImportPattern} */
const layer = (name) => ({
  regex: `(^|/)${name}(/|$)`,
  message: `Layer boundary: do not import ${name}/ here (ADR 0003).`,
});

/** @type {ImportPattern} */
const VENDOR_SDK = {
  regex: '^@supabase/',
  message: 'Vendor SDKs may only be imported from src/adapters/ (ADR 0003).',
};

/** @type {ImportPattern} */
const FRAMEWORK = {
  regex: '^astro(:|/|$)',
  message: 'The domain must stay framework-free (ADR 0003).',
};

/**
 * @param {string[]} files
 * @param {ImportPattern[]} patterns
 * @returns {import('eslint').Linter.Config}
 */
const restrict = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

export default defineConfig(
  {
    ignores: [
      'dist/',
      '.astro/',
      'node_modules/',
      'coverage/',
      'playwright-report/',
      'playwright-report-admin/',
      'test-results/',
      '.wrangler/',
      // Deno entry points (Deno globals, npm: specifiers); their logic lives in handler.ts.
      'supabase/functions/*/index.ts',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strict,
  astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      '@typescript-eslint/consistent-type-imports': 'error',
      // `const { omitted: _omitted, ...rest } = obj` is the idiomatic way to drop fields.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { varsIgnorePattern: '^_', argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },

  // ── Layer boundaries ───────────────────────────────────────────────
  restrict(
    ['src/domain/**'],
    [
      layer('application'),
      layer('ports'),
      layer('adapters'),
      layer('infrastructure'),
      layer('components'),
      layer('pages'),
      layer('layouts'),
      layer('scripts'),
      layer('i18n'),
      layer('seo'),
      layer('presentation'),
      VENDOR_SDK,
      FRAMEWORK,
    ],
  ),
  restrict(
    ['src/ports/**'],
    [layer('application'), layer('adapters'), layer('infrastructure'), VENDOR_SDK, FRAMEWORK],
  ),
  restrict(
    ['src/application/**'],
    [
      layer('adapters'),
      layer('infrastructure'),
      layer('i18n'),
      layer('presentation'),
      layer('components'),
      layer('pages'),
      layer('layouts'),
      layer('scripts'),
      VENDOR_SDK,
      FRAMEWORK,
    ],
  ),
  restrict(['src/adapters/**'], [layer('application'), layer('infrastructure')]),
  restrict(
    ['src/i18n/**', 'src/seo/**', 'src/presentation/**'],
    [
      layer('application'),
      layer('ports'),
      layer('adapters'),
      layer('infrastructure'),
      layer('components'),
      layer('pages'),
      layer('layouts'),
      layer('scripts'),
      VENDOR_SDK,
      FRAMEWORK,
    ],
  ),
  restrict(
    ['src/pages/**', 'src/components/**', 'src/layouts/**'],
    [layer('adapters'), VENDOR_SDK],
  ),
  // Browser code: must never pull build-time config or data sources into the bundle.
  restrict(
    ['src/scripts/**'],
    [
      layer('adapters'),
      {
        // Browser code may use the browser composition root, nothing else from infrastructure.
        regex: '(^|/)infrastructure/(?!browser/)',
        message: 'Browser scripts may only import infrastructure/browser/ (ADR 0003).',
      },
      VENDOR_SDK,
    ],
  ),
  // The browser composition root must never pull build-time code (data, images, env files).
  restrict(
    ['src/infrastructure/browser/**'],
    [
      {
        regex: '(^|/)(site-data|responsive-image|container|headers)$',
        message: 'Build-time modules must not reach the browser bundle (ADR 0003).',
      },
      FRAMEWORK,
    ],
  ),
);
