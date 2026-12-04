import {
  type Apartment,
  type ApartmentInput,
  ApartmentSchema,
} from '../../domain/apartment/schema';
import { DataSourceError } from '../../ports/errors';

/**
 * Mapping between the `apartments` table (snake_case, nulls) and the domain
 * (camelCase, optional fields). Rows are always re-validated with the domain schema.
 */

export const APARTMENT_COLUMNS = [
  'id',
  'slug',
  'title_es',
  'title_en',
  'description_es',
  'description_en',
  'sale_price',
  'rent_price',
  'admin_fee',
  'municipality_id',
  'neighborhood',
  'address',
  'show_exact_location',
  'latitude',
  'longitude',
  'stratum',
  'area_m2',
  'bedrooms',
  'bathrooms',
  'parking_spots',
  'floor',
  'year_built',
  'amenities',
  'custom_attributes',
  'images',
  'status',
  'created_at',
  'updated_at',
  'published_at',
] as const;

export const APARTMENT_SELECT = APARTMENT_COLUMNS.join(',');

export interface ApartmentRow {
  id: string;
  slug: string;
  title_es: string;
  title_en: string | null;
  description_es: string;
  description_en: string | null;
  sale_price: number | null;
  rent_price: number | null;
  admin_fee: number | null;
  municipality_id: string;
  neighborhood: string;
  address: string | null;
  show_exact_location: boolean;
  latitude: number | null;
  longitude: number | null;
  stratum: number;
  area_m2: number | string;
  bedrooms: number;
  bathrooms: number | string;
  parking_spots: number;
  floor: number | null;
  year_built: number | null;
  amenities: string[];
  custom_attributes: unknown;
  images: unknown;
  status: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

/** Writable columns (the trigger owns timestamps). */
export type ApartmentWriteRow = Omit<
  ApartmentRow,
  'id' | 'slug' | 'created_at' | 'updated_at' | 'published_at'
>;

const orNull = <T>(value: T | undefined): T | null => (value === undefined ? null : value);
const orUndefined = <T>(value: T | null): T | undefined => (value === null ? undefined : value);

/** JSON objects without keys whose value is undefined (JSONB must not get `null` noise). */
const compact = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;

export function toWriteRow(input: ApartmentInput): ApartmentWriteRow {
  return {
    title_es: input.title.es,
    title_en: orNull(input.title.en),
    description_es: input.description.es,
    description_en: orNull(input.description.en),
    sale_price: orNull(input.salePrice),
    rent_price: orNull(input.rentPrice),
    admin_fee: orNull(input.adminFee),
    municipality_id: input.municipalityId,
    neighborhood: input.neighborhood,
    address: orNull(input.address),
    show_exact_location: input.showExactLocation,
    latitude: orNull(input.latitude),
    longitude: orNull(input.longitude),
    stratum: input.stratum,
    area_m2: input.areaM2,
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    parking_spots: input.parkingSpots,
    floor: orNull(input.floor),
    year_built: orNull(input.yearBuilt),
    amenities: input.amenities,
    custom_attributes: input.customAttributes.map(compact),
    images: input.images.map(compact),
    status: input.status,
  };
}

/** Converts a row into a validated domain object. Invalid data is a data-source error. */
export function fromRow(row: ApartmentRow): Apartment {
  const candidate = {
    id: row.id,
    slug: row.slug,
    title: compact({ es: row.title_es, en: orUndefined(row.title_en) }),
    description: compact({ es: row.description_es, en: orUndefined(row.description_en) }),
    salePrice: orUndefined(row.sale_price),
    rentPrice: orUndefined(row.rent_price),
    adminFee: orUndefined(row.admin_fee),
    municipalityId: row.municipality_id,
    neighborhood: row.neighborhood,
    address: orUndefined(row.address),
    showExactLocation: row.show_exact_location,
    latitude: orUndefined(row.latitude),
    longitude: orUndefined(row.longitude),
    stratum: row.stratum,
    areaM2: Number(row.area_m2),
    bedrooms: row.bedrooms,
    bathrooms: Number(row.bathrooms),
    parkingSpots: row.parking_spots,
    floor: orUndefined(row.floor),
    yearBuilt: orUndefined(row.year_built),
    amenities: row.amenities,
    customAttributes: row.custom_attributes,
    images: row.images,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
  };

  const parsed = ApartmentSchema.safeParse(compact(candidate));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new DataSourceError(
      `Listing ${row.id} in the database is invalid at "${issue?.path.join('.')}": ${issue?.message}`,
    );
  }
  return parsed.data;
}
