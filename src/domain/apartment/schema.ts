import { z } from 'zod';
import { MunicipalityIdSchema } from '../location/antioquia';
import { CopAmountSchema } from '../money/cop';
import { normalizeText } from '../shared/text';
import { AmenitySchema } from './amenities';
import { LISTING_SLUG_PATTERN } from './slug';
import { ApartmentStatusSchema, isPublicStatus } from './status';

/**
 * Apartment schemas: the single definition of a valid listing (ADR 0011).
 * Rule IDs refer to docs/BUSINESS_RULES.md. Custom messages are i18n keys.
 */

// ── Text helpers ─────────────────────────────────────────────────────

/** Any ASCII control character. */
// eslint-disable-next-line no-control-regex -- matching control characters is the point.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Control characters except tab and line feed (allowed in multi-line text). */
// eslint-disable-next-line no-control-regex -- matching control characters is the point.
const CONTROL_CHARS_MULTILINE = /[\u0000-\u0008\u000b-\u001f\u007f]/;

const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

function singleLine(min: number, max: number) {
  return z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !CONTROL_CHARS.test(v), { error: 'text.invalidCharacters' });
}

function multiLine(min: number, max: number) {
  return z
    .string()
    .transform((v) => v.replace(/\r\n?/g, '\n').trim())
    .pipe(
      z
        .string()
        .min(min)
        .max(max)
        .refine((v) => !CONTROL_CHARS_MULTILINE.test(v), { error: 'text.invalidCharacters' }),
    );
}

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankToUndefined, schema.optional());

/** Spanish required, English optional with Spanish fallback (BR-41). */
function localized(text: z.ZodType<string>) {
  return z.strictObject({ es: text, en: optional(text) });
}

// ── Building blocks ──────────────────────────────────────────────────

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** `<listingId>/<random uuid>.webp` — user file names are never used (BR-56). */
const IMAGE_PATH_PATTERN = new RegExp(`^(${UUID})/${UUID}\\.webp$`);

/** Approximate bounding box of the department of Antioquia (BR-13). */
export const ANTIOQUIA_BOUNDS = { minLat: 5.4, maxLat: 8.9, minLng: -77.2, maxLng: -73.8 };

const isMultipleOf = (value: number, step: number) =>
  Math.abs(value / step - Math.round(value / step)) < 1e-9;

export const ApartmentImageSchema = z.strictObject({
  path: z.string().regex(IMAGE_PATH_PATTERN, { error: 'image.invalidPath' }),
  width: z.int().min(1).max(1600), // BR-51
  height: z.int().min(1).max(10_000),
  altEs: optional(singleLine(1, 150)), // BR-55
  altEn: optional(singleLine(1, 150)),
});

export const CustomAttributeSchema = z.strictObject({
  labelEs: singleLine(1, 40),
  labelEn: optional(singleLine(1, 40)),
  valueEs: singleLine(1, 120),
  valueEn: optional(singleLine(1, 120)),
});

export type ApartmentImage = z.infer<typeof ApartmentImageSchema>;
export type CustomAttribute = z.infer<typeof CustomAttributeSchema>;

// ── Listing fields ───────────────────────────────────────────────────

const apartmentFields = {
  title: localized(singleLine(10, 120)), // BR-42
  description: localized(multiLine(30, 5000)), // BR-42

  salePrice: CopAmountSchema.optional(), // BR-01…BR-03
  rentPrice: CopAmountSchema.optional(), // BR-04 (monthly)
  adminFee: z.int().min(0).max(100_000_000).optional(), // BR-05

  municipalityId: MunicipalityIdSchema, // BR-10
  neighborhood: singleLine(2, 80), // BR-11
  address: optional(singleLine(5, 150)), // BR-12
  showExactLocation: z.boolean().default(false), // BR-12, BR-14
  latitude: z.number().min(ANTIOQUIA_BOUNDS.minLat).max(ANTIOQUIA_BOUNDS.maxLat).optional(),
  longitude: z.number().min(ANTIOQUIA_BOUNDS.minLng).max(ANTIOQUIA_BOUNDS.maxLng).optional(),

  stratum: z.int().min(1).max(6), // BR-20
  areaM2: z
    .number()
    .positive()
    .max(10_000)
    .refine((v) => isMultipleOf(v, 0.01), { error: 'apartment.maxTwoDecimals' }), // BR-21
  bedrooms: z.int().min(0).max(20), // BR-22
  bathrooms: z
    .number()
    .min(0)
    .max(20)
    .refine((v) => isMultipleOf(v, 0.5), { error: 'apartment.halfBathSteps' }), // BR-23
  parkingSpots: z.int().min(0).max(10), // BR-24
  floor: z.int().min(-5).max(100).optional(), // BR-25
  yearBuilt: z
    .int()
    .min(1900)
    .refine((y) => y <= new Date().getFullYear() + 5, { error: 'apartment.yearTooFar' })
    .optional(), // BR-26
  amenities: z
    .array(AmenitySchema)
    .refine((list) => new Set(list).size === list.length, { error: 'apartment.duplicateAmenity' })
    .default([]), // BR-27

  customAttributes: z.array(CustomAttributeSchema).max(30).default([]), // BR-30…BR-32
  images: z.array(ApartmentImageSchema).max(30).default([]), // BR-50, BR-54 (order = position)
  status: ApartmentStatusSchema.default('draft'),
};

const ApartmentInputObject = z.strictObject(apartmentFields);
type ApartmentInputData = z.output<typeof ApartmentInputObject>;

/** Cross-field rules shared by the input and stored schemas. */
function checkBusinessRules(data: ApartmentInputData, ctx: z.RefinementCtx): void {
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: 'custom', path, message });

  // BR-02: at least one price.
  if (data.salePrice === undefined && data.rentPrice === undefined) {
    issue(['salePrice'], 'apartment.priceRequired');
  }

  // BR-13: coordinates come in pairs.
  if ((data.latitude === undefined) !== (data.longitude === undefined)) {
    issue(
      [data.latitude === undefined ? 'latitude' : 'longitude'],
      'location.coordinatesComeInPairs',
    );
  }

  // BR-14: an exact location needs something exact to show.
  if (data.showExactLocation && data.address === undefined && data.latitude === undefined) {
    issue(['showExactLocation'], 'location.exactRequiresAddressOrCoordinates');
  }

  // BR-32: unique custom attribute labels (case- and accent-insensitive).
  const labels = new Set<string>();
  data.customAttributes.forEach((attribute, index) => {
    const key = normalizeText(attribute.labelEs);
    if (labels.has(key))
      issue(['customAttributes', index, 'labelEs'], 'apartment.duplicateAttribute');
    labels.add(key);
  });

  // No photo twice.
  const imagePaths = new Set<string>();
  data.images.forEach((image, index) => {
    if (imagePaths.has(image.path)) issue(['images', index, 'path'], 'apartment.duplicateImage');
    imagePaths.add(image.path);
  });

  // BR-50: public listings need photos.
  if (isPublicStatus(data.status) && data.images.length === 0) {
    issue(['images'], 'status.photosRequired');
  }

  // BR-62: closed statuses must match an offered operation.
  if (data.status === 'sold' && data.salePrice === undefined) {
    issue(['status'], 'status.soldRequiresSalePrice');
  }
  if (data.status === 'rented' && data.rentPrice === undefined) {
    issue(['status'], 'status.rentedRequiresRentPrice');
  }
}

/** What the admin form submits. Unknown fields are rejected (mass-assignment protection). */
export const ApartmentInputSchema = ApartmentInputObject.superRefine(checkBusinessRules);
export type ApartmentInput = z.output<typeof ApartmentInputSchema>;

/** A listing as stored and read back (adds identity and server-set timestamps, BR-43, BR-65). */
export const ApartmentSchema = ApartmentInputObject.extend({
  id: z.uuid(),
  slug: z.string().regex(LISTING_SLUG_PATTERN),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  publishedAt: z.iso.datetime({ offset: true }).nullable(),
}).superRefine((data, ctx) => {
  checkBusinessRules(data, ctx);
  // BR-56: every photo lives in the listing's own folder.
  data.images.forEach((image, index) => {
    if (IMAGE_PATH_PATTERN.exec(image.path)?.[1] !== data.id) {
      ctx.addIssue({
        code: 'custom',
        path: ['images', index, 'path'],
        message: 'image.wrongFolder',
      });
    }
  });
});
export type Apartment = z.output<typeof ApartmentSchema>;

export type Operation = 'sale' | 'rent';

/** The operation is derived from the prices, never stored (BR-02). */
export function operationsOf(listing: {
  salePrice?: number | undefined;
  rentPrice?: number | undefined;
}): Operation[] {
  const operations: Operation[] = [];
  if (listing.salePrice !== undefined) operations.push('sale');
  if (listing.rentPrice !== undefined) operations.push('rent');
  return operations;
}
