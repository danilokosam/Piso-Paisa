import { describe, expect, it } from 'vitest';
import { FIXTURE_APARTMENTS } from '../../../src/adapters/in-memory/fixtures';
import { ApartmentInputSchema } from '../../../src/domain/apartment/schema';
import { formToInput, formValuesOf } from '../../../src/presentation/admin-form';
import { imagePath } from '../../fixtures/apartment-input';

function form(entries: Array<[string, string]>): FormData {
  const data = new FormData();
  for (const [k, v] of entries) data.append(k, v);
  return data;
}

const BASE: Array<[string, string]> = [
  ['title.es', 'Apartamento en Laureles con balcón'],
  ['title.en', ''],
  ['description.es', 'Apartamento iluminado, cerca a la estación del metro.\r\nSegunda línea.'],
  ['description.en', ''],
  ['salePrice', '450000000'],
  ['rentPrice', ''],
  ['adminFee', '350000'],
  ['municipalityId', 'medellin'],
  ['neighborhood', 'Laureles'],
  ['address', ''],
  ['latitude', ''],
  ['longitude', ''],
  ['stratum', '4'],
  ['areaM2', '85,5'],
  ['bedrooms', '3'],
  ['bathrooms', '2.5'],
  ['parkingSpots', '1'],
  ['floor', ''],
  ['yearBuilt', ''],
  ['amenities', 'elevator'],
  ['amenities', 'balcony'],
  ['status', 'available'],
];
const IMAGES = [{ path: imagePath(1), width: 1600, height: 1067, altEs: 'Sala' }];

describe('formToInput', () => {
  it('produces a payload the domain schema accepts', () => {
    const input = formToInput(form(BASE), IMAGES);
    const parsed = ApartmentInputSchema.parse(input);
    expect(parsed).toMatchObject({
      title: { es: 'Apartamento en Laureles con balcón' },
      salePrice: 450_000_000,
      adminFee: 350_000,
      areaM2: 85.5,
      bathrooms: 2.5,
      amenities: ['elevator', 'balcony'],
      showExactLocation: false,
      images: IMAGES,
    });
    expect(parsed.rentPrice).toBeUndefined();
    expect(parsed.title.en).toBeUndefined();
  });

  it('reads the exact-location checkbox', () => {
    const input = formToInput(form([...BASE, ['showExactLocation', 'on']]), IMAGES);
    expect(input['showExactLocation']).toBe(true);
  });

  it('accepts thousands separators in prices (450.000.000)', () => {
    const entries = BASE.map(([k, v]): [string, string] =>
      k === 'salePrice' ? [k, '450.000.000'] : [k, v],
    );
    expect(formToInput(form(entries), IMAGES)['salePrice']).toBe(450_000_000);
  });

  it('keeps unparseable numbers as text so validation reports them', () => {
    const entries = BASE.map(([k, v]): [string, string] =>
      k === 'bedrooms' ? [k, 'tres'] : [k, v],
    );
    expect(formToInput(form(entries), IMAGES)['bedrooms']).toBe('tres');
  });

  it('collects custom attribute rows and skips empty ones (BR-30)', () => {
    const input = formToInput(
      form([
        ...BASE,
        ['customAttributes.labelEs', 'Vista'],
        ['customAttributes.labelEn', 'View'],
        ['customAttributes.valueEs', 'A la ciudad'],
        ['customAttributes.valueEn', ''],
        ['customAttributes.labelEs', ''],
        ['customAttributes.labelEn', ''],
        ['customAttributes.valueEs', ''],
        ['customAttributes.valueEn', ''],
      ]),
      IMAGES,
    );
    expect(input['customAttributes']).toEqual([
      { labelEs: 'Vista', labelEn: 'View', valueEs: 'A la ciudad', valueEn: '' },
    ]);
  });

  it('ignores fields the form does not own (mass assignment)', () => {
    const input = formToInput(form([...BASE, ['id', 'x'], ['publishedAt', 'y']]), IMAGES);
    expect(input).not.toHaveProperty('id');
    expect(input).not.toHaveProperty('publishedAt');
  });
});

describe('formValuesOf (edit form prefill)', () => {
  it('round-trips a stored listing through the form', () => {
    const apartment = FIXTURE_APARTMENTS.find((a) => a.customAttributes.length > 0);
    if (!apartment) throw new Error('fixture missing');
    const { fields, customAttributes } = formValuesOf(apartment);

    const entries: Array<[string, string]> = [];
    for (const [name, value] of Object.entries(fields)) {
      if (Array.isArray(value)) value.forEach((v) => entries.push([name, v]));
      else if (value === true) entries.push([name, 'on']);
      else if (value !== false) entries.push([name, value]);
    }
    for (const row of customAttributes) {
      for (const [k, v] of Object.entries(row)) entries.push([`customAttributes.${k}`, v]);
    }

    const parsed = ApartmentInputSchema.parse(formToInput(form(entries), apartment.images));
    const {
      id: _i,
      slug: _s,
      createdAt: _c,
      updatedAt: _u,
      publishedAt: _p,
      ...expected
    } = apartment;
    expect(parsed).toEqual(expected);
  });
});
