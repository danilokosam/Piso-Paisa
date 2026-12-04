import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adminText, errorMessage } from '../../../src/i18n/admin';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith('.ts') ? [path] : [];
  });
}

/** Every 'namespace.key' string literal used as an error/warning code in the core layers. */
const CODE =
  /'((?:apartment|location|money|status|text|image|field|save|auth|rebuild|photos)\.[a-zA-Z]+)'/g;
const usedCodes = new Set(
  ['src/domain', 'src/application', 'src/ports', 'src/adapters/supabase'].flatMap((dir) =>
    sourceFiles(dir).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(CODE)].map((m) => m[1] ?? ''),
    ),
  ),
);

describe('admin texts (Spanish only, BR-80)', () => {
  it('finds the error codes used by the code base', () => {
    expect(usedCodes.size).toBeGreaterThan(25);
    expect(usedCodes).toContain('apartment.priceRequired');
    expect(usedCodes).toContain('auth.invalidCredentials');
  });

  it('translates every error and warning code', () => {
    const missing = [...usedCodes].filter((code) => !(code in adminText.errors));
    expect(missing).toEqual([]);
  });

  it('has no empty texts', () => {
    const values = (v: unknown): string[] =>
      typeof v === 'string' ? [v] : Object.values(v as object).flatMap(values);
    for (const value of values(adminText)) expect(value.trim()).not.toBe('');
  });

  it('falls back to a generic message for unknown codes', () => {
    expect(errorMessage('apartment.priceRequired')).toBe(
      adminText.errors['apartment.priceRequired'],
    );
    expect(errorMessage('something.new')).toBe(adminText.errors['field.invalid']);
  });
});
