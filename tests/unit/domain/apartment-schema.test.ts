import { describe, expect, it } from 'vitest';
import {
  ApartmentInputSchema,
  ApartmentSchema,
  operationsOf,
} from '../../../src/domain/apartment/schema';
import { imagePath, LISTING_ID, validInput } from '../../fixtures/apartment-input';

/** Returns the error codes (messages) per field path, or [] if valid. */
function errorsOf(input: unknown): Array<{ path: string; message: string }> {
  const result = ApartmentInputSchema.safeParse(input);
  return result.success
    ? []
    : result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}

const paths = (input: unknown) => errorsOf(input).map((e) => e.path);

describe('ApartmentInputSchema', () => {
  it('accepts a valid listing and applies defaults', () => {
    const parsed = ApartmentInputSchema.parse(
      validInput({ status: undefined, amenities: undefined }),
    );
    expect(parsed.status).toBe('draft');
    expect(parsed.amenities).toEqual([]);
    expect(parsed.customAttributes).toEqual([]);
    expect(parsed.showExactLocation).toBe(false);
  });

  it('rejects unknown fields (mass-assignment protection)', () => {
    expect(paths(validInput({ isAdmin: true }))).toEqual(['']);
    expect(paths(validInput({ id: LISTING_ID }))).toEqual(['']);
  });

  describe('operation and price (BR-01…BR-05)', () => {
    it('BR-01: accepts sale only, rent only, or both', () => {
      expect(errorsOf(validInput({ salePrice: 300_000_000, rentPrice: undefined }))).toEqual([]);
      expect(errorsOf(validInput({ salePrice: undefined, rentPrice: 2_000_000 }))).toEqual([]);
      expect(errorsOf(validInput({ salePrice: 300_000_000, rentPrice: 2_000_000 }))).toEqual([]);
    });

    it('BR-02: requires at least one price', () => {
      expect(errorsOf(validInput({ salePrice: undefined, rentPrice: undefined }))).toEqual([
        { path: 'salePrice', message: 'apartment.priceRequired' },
      ]);
    });

    it('BR-03: prices are whole positive pesos', () => {
      expect(paths(validInput({ salePrice: 0 }))).toContain('salePrice');
      expect(paths(validInput({ salePrice: 100.5 }))).toContain('salePrice');
      expect(paths(validInput({ rentPrice: -1 }))).toContain('rentPrice');
    });

    it('BR-05: admin fee is optional and may be zero', () => {
      expect(errorsOf(validInput({ adminFee: 0 }))).toEqual([]);
      expect(errorsOf(validInput({ adminFee: 350_000 }))).toEqual([]);
      expect(paths(validInput({ adminFee: -5 }))).toContain('adminFee');
    });

    it('derives the operations from the prices', () => {
      expect(operationsOf({ salePrice: 1, rentPrice: undefined })).toEqual(['sale']);
      expect(operationsOf({ salePrice: undefined, rentPrice: 1 })).toEqual(['rent']);
      expect(operationsOf({ salePrice: 1, rentPrice: 1 })).toEqual(['sale', 'rent']);
    });
  });

  describe('location (BR-10…BR-13)', () => {
    it('BR-10: only Antioquia municipalities', () => {
      expect(paths(validInput({ municipalityId: 'bogota' }))).toEqual(['municipalityId']);
    });

    it('BR-11: neighborhood is 2–80 chars', () => {
      expect(paths(validInput({ neighborhood: 'L' }))).toEqual(['neighborhood']);
      expect(paths(validInput({ neighborhood: 'x'.repeat(81) }))).toEqual(['neighborhood']);
    });

    it('BR-12: address is optional; blank means absent', () => {
      expect(ApartmentInputSchema.parse(validInput({ address: '   ' })).address).toBeUndefined();
      expect(ApartmentInputSchema.parse(validInput({ address: 'Cra 70 # 44-10' })).address).toBe(
        'Cra 70 # 44-10',
      );
    });

    it('BR-13: coordinates must be inside Antioquia and come in pairs', () => {
      expect(errorsOf(validInput({ latitude: 6.2442, longitude: -75.5812 }))).toEqual([]);
      // A point in the eastern plains: outside Antioquia on both axes.
      expect(paths(validInput({ latitude: 4.711, longitude: -72.5 }))).toEqual([
        'latitude',
        'longitude',
      ]);
      expect(errorsOf(validInput({ latitude: 6.2442 }))).toEqual([
        { path: 'longitude', message: 'location.coordinatesComeInPairs' },
      ]);
    });

    it('exact location needs an address or coordinates', () => {
      expect(errorsOf(validInput({ showExactLocation: true }))).toEqual([
        { path: 'showExactLocation', message: 'location.exactRequiresAddressOrCoordinates' },
      ]);
    });
  });

  describe('characteristics (BR-20…BR-27)', () => {
    it.each([
      ['stratum', 0],
      ['stratum', 7],
      ['stratum', 3.5],
      ['areaM2', 0],
      ['areaM2', 10_001],
      ['areaM2', 80.123],
      ['bedrooms', -1],
      ['bedrooms', 21],
      ['bathrooms', 1.25],
      ['bathrooms', 21],
      ['parkingSpots', 11],
      ['floor', -6],
      ['floor', 101],
      ['yearBuilt', 1899],
      ['yearBuilt', new Date().getFullYear() + 6],
    ])('rejects %s = %j', (field, value) => {
      expect(paths(validInput({ [field]: value }))).toEqual([field]);
    });

    it.each([
      ['bedrooms', 0],
      ['bathrooms', 2.5],
      ['areaM2', 120.25],
      ['floor', -2],
      ['yearBuilt', new Date().getFullYear() + 5],
    ])('accepts %s = %j', (field, value) => {
      expect(errorsOf(validInput({ [field]: value }))).toEqual([]);
    });

    it('BR-27: amenities come from the catalog without duplicates', () => {
      expect(paths(validInput({ amenities: ['jacuzzi_gold'] }))).toEqual(['amenities.0']);
      expect(errorsOf(validInput({ amenities: ['pool', 'pool'] }))).toEqual([
        { path: 'amenities', message: 'apartment.duplicateAmenity' },
      ]);
    });
  });

  describe('custom attributes (BR-30…BR-32)', () => {
    const attr = (labelEs: string, valueEs = 'Sí') => ({ labelEs, valueEs });

    it('accepts bilingual and Spanish-only attributes', () => {
      expect(
        errorsOf(
          validInput({
            customAttributes: [
              attr('Vista', 'A la ciudad'),
              { labelEs: 'Gas', labelEn: 'Gas', valueEs: 'Sí', valueEn: 'Yes' },
            ],
          }),
        ),
      ).toEqual([]);
    });

    it('BR-32: at most 30 attributes', () => {
      const many = Array.from({ length: 31 }, (_, i) => attr(`Campo ${i}`));
      expect(paths(validInput({ customAttributes: many }))).toEqual(['customAttributes']);
    });

    it('BR-32: label and value lengths', () => {
      expect(paths(validInput({ customAttributes: [attr('x'.repeat(41))] }))).toEqual([
        'customAttributes.0.labelEs',
      ]);
      expect(paths(validInput({ customAttributes: [attr('Vista', 'x'.repeat(121))] }))).toEqual([
        'customAttributes.0.valueEs',
      ]);
    });

    it('BR-32: duplicate labels are rejected ignoring case and accents', () => {
      expect(
        errorsOf(validInput({ customAttributes: [attr('Calefacción'), attr('CALEFACCION')] })),
      ).toEqual([{ path: 'customAttributes.1.labelEs', message: 'apartment.duplicateAttribute' }]);
    });

    it('rejects unknown keys inside an attribute', () => {
      expect(
        paths(validInput({ customAttributes: [{ ...attr('Vista'), html: '<b>x</b>' }] })),
      ).toEqual(['customAttributes.0']);
    });
  });

  describe('texts (BR-41, BR-42)', () => {
    it('English is optional; a blank English text means absent', () => {
      const parsed = ApartmentInputSchema.parse(
        validInput({ title: { es: 'Apartamento en Laureles', en: '  ' } }),
      );
      expect(parsed.title).toEqual({ es: 'Apartamento en Laureles' });
    });

    it('enforces title and description lengths', () => {
      expect(paths(validInput({ title: { es: 'Corto' } }))).toEqual(['title.es']);
      expect(paths(validInput({ title: { es: 'x'.repeat(121) } }))).toEqual(['title.es']);
      expect(paths(validInput({ description: { es: 'Muy corta' } }))).toEqual(['description.es']);
      expect(paths(validInput({ description: { es: 'x'.repeat(5001) } }))).toEqual([
        'description.es',
      ]);
    });

    it('trims surrounding whitespace', () => {
      const parsed = ApartmentInputSchema.parse(
        validInput({ title: { es: '   Apartamento en Laureles   ' } }),
      );
      expect(parsed.title.es).toBe('Apartamento en Laureles');
    });

    it('allows line breaks in descriptions but rejects other control characters', () => {
      const text = 'Primera línea del texto.\nSegunda línea con más detalles.';
      expect(errorsOf(validInput({ description: { es: text } }))).toEqual([]);
      expect(paths(validInput({ description: { es: `${text}\u0000` } }))).toEqual([
        'description.es',
      ]);
      expect(paths(validInput({ title: { es: 'Apartamento\ncon salto' } }))).toEqual(['title.es']);
    });
  });

  describe('photos (BR-50, BR-54…BR-56)', () => {
    it('BR-50: a public listing needs at least one photo, a draft does not', () => {
      expect(errorsOf(validInput({ images: [] }))).toEqual([
        { path: 'images', message: 'status.photosRequired' },
      ]);
      expect(errorsOf(validInput({ images: [], status: 'draft' }))).toEqual([]);
    });

    it('BR-50: at most 30 photos', () => {
      const images = Array.from({ length: 31 }, (_, i) => ({
        path: imagePath(i),
        width: 800,
        height: 600,
      }));
      expect(paths(validInput({ images }))).toEqual(['images']);
    });

    it('BR-56: storage paths must be <uuid>/<uuid>.webp', () => {
      for (const path of [
        'photo.jpg',
        '../secret/x.webp',
        `${LISTING_ID}/My Photo.webp`,
        `${LISTING_ID}/00000000-0000-4000-8000-000000000001.png`,
      ]) {
        expect(paths(validInput({ images: [{ path, width: 800, height: 600 }] }))).toEqual([
          'images.0.path',
        ]);
      }
    });

    it('BR-51: photos are at most 1600 px wide', () => {
      expect(
        paths(validInput({ images: [{ path: imagePath(1), width: 1601, height: 900 }] })),
      ).toEqual(['images.0.width']);
    });

    it('rejects the same photo twice', () => {
      const img = { path: imagePath(1), width: 800, height: 600 };
      expect(errorsOf(validInput({ images: [img, img] }))).toEqual([
        { path: 'images.1.path', message: 'apartment.duplicateImage' },
      ]);
    });
  });

  describe('status consistency (BR-62)', () => {
    it('"sold" requires a sale price', () => {
      expect(
        errorsOf(validInput({ status: 'sold', salePrice: undefined, rentPrice: 2_000_000 })),
      ).toEqual([{ path: 'status', message: 'status.soldRequiresSalePrice' }]);
    });

    it('"rented" requires a rent price', () => {
      expect(errorsOf(validInput({ status: 'rented' }))).toEqual([
        { path: 'status', message: 'status.rentedRequiresRentPrice' },
      ]);
    });
  });
});

describe('ApartmentSchema (stored listing)', () => {
  const stored = (overrides: Record<string, unknown> = {}) => ({
    ...validInput(),
    id: LISTING_ID,
    slug: 'apartamento-en-laureles-medellin-7k2f',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
    publishedAt: '2026-12-01T10:05:00.000Z',
    ...overrides,
  });

  it('accepts a complete stored listing', () => {
    expect(ApartmentSchema.safeParse(stored()).success).toBe(true);
  });

  it('allows a never-published listing', () => {
    expect(ApartmentSchema.safeParse(stored({ status: 'draft', publishedAt: null })).success).toBe(
      true,
    );
  });

  it('validates id, slug and timestamps', () => {
    expect(ApartmentSchema.safeParse(stored({ id: 'not-a-uuid' })).success).toBe(false);
    expect(ApartmentSchema.safeParse(stored({ slug: 'Bad Slug' })).success).toBe(false);
    expect(ApartmentSchema.safeParse(stored({ createdAt: 'yesterday' })).success).toBe(false);
  });

  it('applies the same business rules as the input schema', () => {
    expect(
      ApartmentSchema.safeParse(stored({ salePrice: undefined, rentPrice: undefined })).success,
    ).toBe(false);
  });

  it('requires photos to belong to the listing folder', () => {
    const otherFolder =
      '11111111-1111-4111-8111-111111111111/00000000-0000-4000-8000-000000000001.webp';
    const result = ApartmentSchema.safeParse(
      stored({ images: [{ path: otherFolder, width: 800, height: 600 }] }),
    );
    expect(result.success).toBe(false);
  });
});
