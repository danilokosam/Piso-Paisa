import { describe, expect, it } from 'vitest';
import { ApartmentInputSchema } from '../../../src/domain/apartment/schema';
import { fieldErrorsOf } from '../../../src/domain/shared/validation';
import { validInput } from '../../fixtures/apartment-input';

function errorsFor(overrides: Record<string, unknown>) {
  const result = ApartmentInputSchema.safeParse(validInput(overrides));
  if (result.success) throw new Error('expected invalid input');
  return fieldErrorsOf(result.error);
}

describe('fieldErrorsOf: Zod issues → i18n keys per field', () => {
  it('keeps domain error keys', () => {
    expect(errorsFor({ salePrice: undefined })).toEqual({ salePrice: 'apartment.priceRequired' });
  });

  it.each([
    [{ municipalityId: undefined }, 'municipalityId', 'field.required'],
    [{ neighborhood: 'a' }, 'neighborhood', 'field.tooShort'],
    [{ neighborhood: 'a'.repeat(81) }, 'neighborhood', 'field.tooLong'],
    [{ stratum: 0 }, 'stratum', 'field.tooSmall'],
    [{ stratum: 7 }, 'stratum', 'field.tooBig'],
    [{ bedrooms: 'tres' }, 'bedrooms', 'field.invalid'],
    [{ bedrooms: 2.5 }, 'bedrooms', 'field.wholeNumber'],
    [{ status: 'hacked' }, 'status', 'field.invalid'],
    [{ amenities: ['jacuzzi'] }, 'amenities.0', 'field.invalid'],
  ])('maps %j → %s: %s', (overrides, field, key) => {
    expect(errorsFor(overrides)[field]).toBe(key);
  });

  it('reports unknown fields (mass assignment) under "_"', () => {
    expect(errorsFor({ isAdmin: true })['_']).toBe('field.unknown');
  });

  it('nested paths are dotted', () => {
    expect(errorsFor({ title: { es: 'corto' } })).toEqual({ 'title.es': 'field.tooShort' });
  });

  it('keeps only the first error per field', () => {
    expect(Object.keys(errorsFor({ title: { es: '' } }))).toEqual(['title.es']);
  });
});
