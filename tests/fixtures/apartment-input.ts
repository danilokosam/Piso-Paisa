/**
 * Raw (unvalidated) admin-form payloads used by schema tests.
 * `validInput()` always passes `ApartmentInputSchema`; tests override one field at a time.
 */
export const LISTING_ID = '3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c';

export const imagePath = (n: number) =>
  `${LISTING_ID}/00000000-0000-4000-8000-${String(n).padStart(12, '0')}.webp`;

export function validInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    title: { es: 'Apartamento en Laureles con balcón' },
    description: {
      es: 'Apartamento iluminado, cerca a la estación del metro y a la avenida Nutibara.',
    },
    salePrice: 450_000_000,
    municipalityId: 'medellin',
    neighborhood: 'Laureles',
    stratum: 4,
    areaM2: 85.5,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpots: 1,
    amenities: ['elevator', 'balcony'],
    images: [{ path: imagePath(1), width: 1600, height: 1067 }],
    status: 'available',
    ...overrides,
  };
}
