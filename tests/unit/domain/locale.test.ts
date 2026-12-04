import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, LOCALES, LocaleSchema } from '../../../src/domain/shared/locale';

describe('locales (BR-40)', () => {
  it('supports Spanish (default) and English', () => {
    expect(LOCALES).toEqual(['es', 'en']);
    expect(DEFAULT_LOCALE).toBe('es');
  });

  it('validates locale codes', () => {
    expect(LocaleSchema.safeParse('en').success).toBe(true);
    expect(LocaleSchema.safeParse('fr').success).toBe(false);
  });
});
