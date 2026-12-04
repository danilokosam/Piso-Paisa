import type { Apartment } from '../../domain/apartment/schema';

/**
 * Sample listings for `DATA_SOURCE=fixtures`: local development, CI builds and e2e tests.
 * Fictional data. Covers sale/rent/both, several subregions, statuses and optional fields.
 */

const id = (n: number) => `f0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const photos = (n: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({
    path: `${id(n)}/f1000000-0000-4000-8000-${String(n * 100 + i).padStart(12, '0')}.webp`,
    width: 1600,
    height: 1067,
  }));
const at = (day: number) => `2026-11-${String(day).padStart(2, '0')}T15:00:00.000Z`;

type Fixture = Omit<
  Apartment,
  | 'id'
  | 'images'
  | 'createdAt'
  | 'updatedAt'
  | 'publishedAt'
  | 'customAttributes'
  | 'amenities'
  | 'showExactLocation'
> &
  Partial<Pick<Apartment, 'customAttributes' | 'amenities' | 'showExactLocation'>> & {
    n: number;
    photoCount: number;
    day: number;
  };

function fixture({ n, photoCount, day, ...data }: Fixture): Apartment {
  const isPublic = data.status === 'available' || data.status === 'reserved';
  return {
    amenities: [],
    customAttributes: [],
    showExactLocation: false,
    ...data,
    id: id(n),
    images: photos(n, photoCount),
    createdAt: at(day),
    updatedAt: at(day),
    publishedAt: isPublic || data.status === 'sold' ? at(day) : null,
  };
}

export const FIXTURE_APARTMENTS: readonly Apartment[] = [
  fixture({
    n: 1,
    day: 20,
    photoCount: 3,
    slug: 'apartamento-con-balcon-en-laureles-medellin-a1b2',
    title: {
      es: 'Apartamento con balcón en Laureles',
      en: 'Apartment with balcony in Laureles',
    },
    description: {
      es: 'Apartamento iluminado a dos cuadras de la avenida Nutibara.\nCerca de la estación del metro Estadio, parques y restaurantes.',
      en: 'Bright apartment two blocks from Nutibara avenue.\nClose to the Estadio metro station, parks and restaurants.',
    },
    salePrice: 480_000_000,
    rentPrice: 2_900_000,
    adminFee: 380_000,
    municipalityId: 'medellin',
    neighborhood: 'Laureles',
    stratum: 5,
    areaM2: 92,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpots: 1,
    floor: 6,
    yearBuilt: 2012,
    amenities: ['elevator', 'balcony', 'doorman_24h', 'social_room'],
    customAttributes: [
      { labelEs: 'Vista', labelEn: 'View', valueEs: 'Exterior, a la ciudad', valueEn: 'City view' },
    ],
    status: 'available',
  }),
  fixture({
    n: 2,
    day: 18,
    photoCount: 4,
    slug: 'penthouse-en-el-poblado-medellin-c3d4',
    title: {
      es: 'Penthouse en El Poblado con terraza',
      en: 'Penthouse in El Poblado with terrace',
    },
    description: {
      es: 'Penthouse dúplex con terraza privada y vista panorámica del valle. Unidad con piscina y gimnasio.',
      en: 'Duplex penthouse with private terrace and panoramic valley views. Building with pool and gym.',
    },
    salePrice: 1_850_000_000,
    adminFee: 1_200_000,
    municipalityId: 'medellin',
    neighborhood: 'El Poblado',
    address: 'Carrera 37 # 8A-50',
    showExactLocation: true,
    latitude: 6.2088,
    longitude: -75.5671,
    stratum: 6,
    areaM2: 240.5,
    bedrooms: 4,
    bathrooms: 4.5,
    parkingSpots: 3,
    floor: 18,
    yearBuilt: 2020,
    amenities: ['elevator', 'pool', 'gym', 'terrace', 'doorman_24h', 'bbq_area', 'gated_community'],
    status: 'available',
  }),
  fixture({
    n: 3,
    day: 22,
    photoCount: 2,
    slug: 'apartaestudio-amoblado-en-zuniga-envigado-e5f6',
    title: { es: 'Apartaestudio amoblado en Zúñiga' },
    description: {
      es: 'Apartaestudio amoblado ideal para una persona, con todos los servicios y cerca al centro comercial Viva Envigado.',
    },
    rentPrice: 1_700_000,
    adminFee: 220_000,
    municipalityId: 'envigado',
    neighborhood: 'Zúñiga',
    stratum: 4,
    areaM2: 38,
    bedrooms: 0,
    bathrooms: 1,
    parkingSpots: 0,
    floor: 3,
    amenities: ['furnished', 'elevator', 'laundry_area'],
    status: 'available',
  }),
  fixture({
    n: 4,
    day: 15,
    photoCount: 2,
    slug: 'apartamento-familiar-en-sabaneta-g7h8',
    title: { es: 'Apartamento familiar en Sabaneta', en: 'Family apartment in Sabaneta' },
    description: {
      es: 'Unidad cerrada con zonas verdes y parque infantil, a cinco minutos del parque principal de Sabaneta.',
      en: 'Gated community with green areas and playground, five minutes from Sabaneta main square.',
    },
    salePrice: 395_000_000,
    adminFee: 310_000,
    municipalityId: 'sabaneta',
    neighborhood: 'Las Vegas',
    stratum: 4,
    areaM2: 78,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpots: 1,
    floor: 9,
    yearBuilt: 2016,
    amenities: ['gated_community', 'green_areas', 'playground', 'pool', 'elevator'],
    status: 'reserved',
  }),
  fixture({
    n: 5,
    day: 25,
    photoCount: 3,
    slug: 'apartamento-en-san-antonio-de-pereira-rionegro-i9j0',
    title: {
      es: 'Apartamento en San Antonio de Pereira',
      en: 'Apartment in San Antonio de Pereira',
    },
    description: {
      es: 'Clima frío, aire puro y cerca al aeropuerto José María Córdova. Conjunto con zonas verdes y parqueadero de visitantes.',
      en: 'Cool climate, fresh air and close to José María Córdova airport. Complex with green areas and visitor parking.',
    },
    salePrice: 520_000_000,
    rentPrice: 3_100_000,
    municipalityId: 'rionegro',
    neighborhood: 'San Antonio de Pereira',
    stratum: 4,
    areaM2: 105,
    bedrooms: 3,
    bathrooms: 2.5,
    parkingSpots: 2,
    amenities: ['green_areas', 'visitor_parking', 'natural_gas', 'storage_room'],
    customAttributes: [
      { labelEs: 'Chimenea', labelEn: 'Fireplace', valueEs: 'Sí, a gas', valueEn: 'Yes, gas' },
      { labelEs: 'Calentador', valueEs: 'Gas' },
    ],
    status: 'available',
  }),
  fixture({
    n: 6,
    day: 12,
    photoCount: 2,
    slug: 'apartamento-con-piscina-santa-fe-de-antioquia-k1l2',
    title: { es: 'Apartamento con piscina en Santa Fe de Antioquia' },
    description: {
      es: 'Apartamento de descanso en clima cálido, a pocos minutos del centro histórico y del puente de Occidente.',
    },
    salePrice: 310_000_000,
    municipalityId: 'santa-fe-de-antioquia',
    neighborhood: 'Centro',
    stratum: 3,
    areaM2: 70,
    bedrooms: 2,
    bathrooms: 2,
    parkingSpots: 1,
    amenities: ['pool', 'air_conditioning', 'bbq_area', 'gated_community'],
    status: 'available',
  }),
  fixture({
    n: 7,
    day: 10,
    photoCount: 1,
    slug: 'apartamento-en-arriendo-en-apartado-m3n4',
    title: { es: 'Apartamento en arriendo en Apartadó', en: 'Apartment for rent in Apartadó' },
    description: {
      es: 'Apartamento fresco con aire acondicionado en zona residencial tranquila, cerca de comercio y transporte.',
      en: 'Cool apartment with air conditioning in a quiet residential area, close to shops and transport.',
    },
    rentPrice: 1_300_000,
    municipalityId: 'apartado',
    neighborhood: 'Ortiz',
    stratum: 3,
    areaM2: 64,
    bedrooms: 2,
    bathrooms: 1,
    parkingSpots: 0,
    amenities: ['air_conditioning', 'pets_allowed'],
    status: 'available',
  }),
  fixture({
    n: 8,
    day: 26,
    photoCount: 0,
    slug: 'borrador-apartamento-en-bello-o5p6',
    title: { es: 'Borrador: apartamento en Bello' },
    description: { es: 'Borrador pendiente de fotos y revisión antes de publicarlo en el sitio.' },
    salePrice: 260_000_000,
    municipalityId: 'bello',
    neighborhood: 'Niquía',
    stratum: 3,
    areaM2: 60,
    bedrooms: 3,
    bathrooms: 1,
    parkingSpots: 0,
    status: 'draft',
  }),
  fixture({
    n: 9,
    day: 5,
    photoCount: 1,
    slug: 'apartamento-vendido-en-itagui-q7r8',
    title: { es: 'Apartamento vendido en Itagüí' },
    description: {
      es: 'Este apartamento ya fue vendido y no debe aparecer en el catálogo público.',
    },
    salePrice: 290_000_000,
    municipalityId: 'itagui',
    neighborhood: 'Santa María',
    stratum: 3,
    areaM2: 58,
    bedrooms: 2,
    bathrooms: 1,
    parkingSpots: 1,
    status: 'sold',
  }),
];
