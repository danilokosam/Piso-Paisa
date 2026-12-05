// zod/mini: this module ships to the browser with the catalog filters (M8 bundle budget).
import * as z from 'zod/mini';

/**
 * Fixed, translatable amenities catalog (BR-27). Ids are stored in the database:
 * add new ones freely, but never rename or remove an existing id.
 */
export const AMENITIES = [
  'elevator',
  'pool',
  'gym',
  'doorman_24h',
  'balcony',
  'terrace',
  'furnished',
  'pets_allowed',
  'bbq_area',
  'playground',
  'green_areas',
  'gated_community',
  'social_room',
  'visitor_parking',
  'storage_room',
  'laundry_area',
  'natural_gas',
  'air_conditioning',
] as const;

export const AmenitySchema = z.enum(AMENITIES);
export type Amenity = z.infer<typeof AmenitySchema>;
