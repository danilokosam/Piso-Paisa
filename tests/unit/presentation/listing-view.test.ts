import { describe, expect, it } from 'vitest';
import {
  excerpt,
  operationOf,
  priceSummary,
  whatsappUrl,
} from '../../../src/presentation/listing-view';

describe('priceSummary', () => {
  it('shows the sale price, then the monthly rent', () => {
    expect(priceSummary({ salePrice: 480_000_000, rentPrice: 2_900_000 }, 'es')).toEqual([
      { kind: 'sale', label: 'Precio de venta', amount: '$ 480.000.000 COP', suffix: '' },
      { kind: 'rent', label: 'Arriendo mensual', amount: '$ 2.900.000 COP', suffix: '/mes' },
    ]);
  });

  it('shows only the prices that exist, in the requested language', () => {
    expect(priceSummary({ rentPrice: 1_700_000 }, 'en')).toEqual([
      { kind: 'rent', label: 'Monthly rent', amount: '$1,700,000 COP', suffix: '/month' },
    ]);
  });
});

describe('whatsappUrl', () => {
  it('builds a wa.me link with an encoded message', () => {
    const url = new URL(whatsappUrl('+573001234567', 'Hola & "chao"'));
    expect(url.origin).toBe('https://wa.me');
    expect(url.pathname).toBe('/573001234567');
    expect(url.searchParams.get('text')).toBe('Hola & "chao"');
  });
});

describe('excerpt (catalog cards)', () => {
  it('keeps short text whole, first paragraph only', () => {
    expect(excerpt('Apartamento iluminado.\nCerca del metro.', 120)).toBe('Apartamento iluminado.');
  });

  it('cuts long text at a word boundary with an ellipsis', () => {
    const text = 'Rodeado de bosque nativo, con senderos ecológicos y chimenea a cuarenta minutos';
    const result = excerpt(text, 40);
    expect(result).toBe('Rodeado de bosque nativo, con senderos…');
    expect(result.length).toBeLessThanOrEqual(40);
  });

  it('never ends on a comma or space before the ellipsis', () => {
    expect(excerpt('uno, dos, tres, cuatro, cinco', 12)).toBe('uno, dos…');
  });

  it('cuts a single huge word hard', () => {
    expect(excerpt('a'.repeat(50), 10)).toBe(`${'a'.repeat(9)}…`);
  });
});

describe('operationOf', () => {
  it('names what the listing is offered for', () => {
    expect(operationOf({ salePrice: 1 })).toBe('sale');
    expect(operationOf({ rentPrice: 1 })).toBe('rent');
    expect(operationOf({ salePrice: 1, rentPrice: 1 })).toBe('any');
  });
});
