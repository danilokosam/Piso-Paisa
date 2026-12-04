import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { parseEnv } from './src/infrastructure/env';

// Fail fast: an invalid or dangerous configuration must never produce a build.
const mode = process.env['NODE_ENV'] === 'production' ? 'production' : 'development';
const env = parseEnv({ ...loadEnv(mode, process.cwd(), ''), ...process.env });

// https://docs.astro.build
export default defineConfig({
  site: env.siteUrl,
  output: 'static', // ADR 0002: every public page is pre-rendered.
  // `/ruta/` URLs map 1:1 to `ruta/index.html`, which Cloudflare Pages serves natively,
  // so canonical URLs always match the URL actually served.
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // Keep CSS and JS as external files so the strict CSP needs no 'unsafe-inline'.
    inlineStylesheets: 'never',
  },
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
  },
});
