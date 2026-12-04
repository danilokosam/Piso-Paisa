import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

/**
 * Guards the hexagonal dependency rule (ADR 0003) enforced through ESLint.
 * Each case lints a one-line snippet as if it lived in a given layer.
 */
const eslint = new ESLint();

async function boundaryErrors(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(`${code}\nexport {};\n`, { filePath });
  return (result?.messages ?? [])
    .filter((m) => m.ruleId === 'no-restricted-imports')
    .map((m) => m.message);
}

describe('layer boundaries (ADR 0003)', () => {
  it.each([
    ['src/domain/x.ts', "import '@supabase/supabase-js';"],
    ['src/domain/x.ts', "import '../adapters/supabase/repo';"],
    ['src/domain/x.ts', "import '../application/save';"],
    ['src/domain/x.ts', "import '../infrastructure/env';"],
    ['src/domain/x.ts', "import 'astro:content';"],
    ['src/ports/x.ts', "import '../adapters/in-memory/repo';"],
    ['src/application/x.ts', "import '@supabase/supabase-js';"],
    ['src/application/x.ts', "import '../adapters/supabase/repo';"],
    ['src/application/x.ts', "import '../infrastructure/container';"],
    ['src/pages/x.ts', "import '@supabase/supabase-js';"],
    ['src/components/x.ts', "import '../adapters/supabase/repo';"],
    ['src/domain/x.ts', "import '../i18n/translate';"],
    ['src/i18n/x.ts', "import '../infrastructure/env';"],
    ['src/seo/x.ts', "import '../adapters/in-memory/fixtures';"],
    ['src/presentation/x.ts', "import 'astro';"],
    ['src/scripts/x.ts', "import '../infrastructure/site-data';"],
    ['src/scripts/admin/x.ts', "import '../../infrastructure/container';"],
    ['src/scripts/admin/x.ts', "import '@supabase/supabase-js';"],
    ['src/infrastructure/browser/x.ts', "import '../site-data';"],
    ['src/infrastructure/browser/x.ts', "import 'astro:assets';"],
    ['src/application/x.ts', "import '../i18n/admin';"],
  ])('forbids in %s: %s', async (file, code) => {
    expect(await boundaryErrors(file, code)).not.toHaveLength(0);
  });

  it.each([
    ['src/domain/x.ts', "import { z } from 'zod';"],
    ['src/seo/x.ts', "import '../i18n/translate';"],
    ['src/scripts/x.ts', "import '../domain/search/search';"],
    ['src/components/x.ts', "import '../infrastructure/site-data';"],
    ['src/scripts/admin/x.ts', "import '../../infrastructure/browser/admin-container';"],
    ['src/infrastructure/browser/x.ts', "import '@supabase/supabase-js';"],
    ['src/infrastructure/browser/x.ts', "import '../env';"],
    ['src/application/x.ts', "import '../domain/apartment';"],
    ['src/application/x.ts', "import '../ports/apartment-repository';"],
    ['src/adapters/supabase/x.ts', "import '@supabase/supabase-js';"],
    ['src/adapters/supabase/x.ts', "import '../../ports/apartment-repository';"],
    ['src/infrastructure/x.ts', "import '../adapters/supabase/repo';"],
    ['src/pages/x.ts', "import '../infrastructure/container';"],
  ])('allows in %s: %s', async (file, code) => {
    expect(await boundaryErrors(file, code)).toHaveLength(0);
  });
});
