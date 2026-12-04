import { describe, expect, it } from 'vitest';
import { CopAmountSchema, formatCop } from '../../../src/domain/money/cop';

describe('CopAmountSchema (BR-03)', () => {
  it.each([1, 450_000_000, 2_500_000])('accepts whole positive pesos: %i', (value) => {
    expect(CopAmountSchema.safeParse(value).success).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 1e15, '1000'])(
    'rejects %j',
    (value) => {
      expect(CopAmountSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('formatCop (BR-06)', () => {
  it('formats with Colombian separators in Spanish', () => {
    expect(formatCop(450_000_000, 'es')).toBe('$ 450.000.000 COP');
  });

  it('formats with English separators in English', () => {
    expect(formatCop(2_500_000, 'en')).toBe('$2,500,000 COP');
  });

  it('never shows decimals', () => {
    expect(formatCop(1_234_567, 'es')).toBe('$ 1.234.567 COP');
  });

  it('only uses regular spaces (safe for tests and copy/paste)', () => {
    expect(formatCop(1000, 'es')).not.toMatch(/[\u00a0\u202f]/);
  });
});
