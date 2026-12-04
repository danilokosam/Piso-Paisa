import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import { parseEnv } from './src/infrastructure/env';
import { renderHeaders } from './src/infrastructure/headers';
import { IMAGE_BUCKET } from './src/adapters/supabase/supabase-image-storage';

// Fail fast: an invalid or dangerous configuration must never produce a build.
const mode = process.env['NODE_ENV'] === 'production' ? 'production' : 'development';
const env = parseEnv({ ...loadEnv(mode, process.cwd(), ''), ...process.env });

/**
 * ADR 0008: the build may download listing photos ONLY from the public bucket of the
 * configured Supabase project. Nothing else can be fetched by the image pipeline.
 */
const remotePatterns =
  env.dataSource === 'supabase'
    ? [
        {
          protocol: new URL(env.supabaseUrl).protocol.replace(':', ''),
          hostname: new URL(env.supabaseUrl).hostname,
          pathname: `/storage/v1/object/public/${IMAGE_BUCKET}/**`,
        },
      ]
    : [];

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
  image: { remotePatterns },
  integrations: [
    {
      // public/_headers is a template: fill in the Supabase origin of the admin CSP.
      name: 'piso-paisa:headers',
      hooks: {
        'astro:build:done': async ({ dir }) => {
          const file = fileURLToPath(new URL('_headers', dir));
          const supabaseUrl = env.dataSource === 'supabase' ? env.supabaseUrl : undefined;
          await writeFile(file, renderHeaders(await readFile(file, 'utf8'), supabaseUrl));
        },
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
  },
});
