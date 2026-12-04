import { z } from 'zod';

/** Listing lifecycle (BR-60). See docs/BUSINESS_RULES.md §3. */
export const APARTMENT_STATUSES = ['draft', 'available', 'reserved', 'sold', 'rented'] as const;

export const ApartmentStatusSchema = z.enum(APARTMENT_STATUSES);
export type ApartmentStatus = z.infer<typeof ApartmentStatusSchema>;

const PUBLIC_STATUSES: ReadonlySet<ApartmentStatus> = new Set(['available', 'reserved']);

/** Only available and reserved listings appear on the public site (BR-61). */
export function isPublicStatus(status: ApartmentStatus): boolean {
  return PUBLIC_STATUSES.has(status);
}

/** The minimum a transition check needs to know about a listing. */
export interface StatusSubject {
  status: ApartmentStatus;
  salePrice?: number | undefined;
  rentPrice?: number | undefined;
  imageCount: number;
}

export type StatusTransitionError =
  | 'status.unchanged'
  | 'status.notAllowed'
  | 'status.photosRequired'
  | 'status.soldRequiresSalePrice'
  | 'status.rentedRequiresRentPrice';

export type StatusTransitionResult = { ok: true } | { ok: false; reason: StatusTransitionError };

/** Which statuses each status may move to. */
const TRANSITIONS: Record<ApartmentStatus, readonly ApartmentStatus[]> = {
  draft: ['available'],
  available: ['draft', 'reserved', 'sold', 'rented'],
  reserved: ['draft', 'available', 'sold', 'rented'],
  sold: ['draft', 'available'],
  rented: ['draft', 'available'],
};

const fail = (reason: StatusTransitionError): StatusTransitionResult => ({ ok: false, reason });

/**
 * Checks whether a listing may move to another status (BR-50, BR-60…BR-63, BR-66).
 * Returns a reason code (an i18n key) instead of throwing, so the UI can explain it.
 */
export function checkStatusTransition(
  listing: StatusSubject,
  to: ApartmentStatus,
): StatusTransitionResult {
  if (listing.status === to) return fail('status.unchanged');
  if (!TRANSITIONS[listing.status].includes(to)) return fail('status.notAllowed');
  if (isPublicStatus(to) && listing.imageCount < 1) return fail('status.photosRequired');
  if (to === 'sold' && listing.salePrice === undefined) return fail('status.soldRequiresSalePrice');
  if (to === 'rented' && listing.rentPrice === undefined) {
    return fail('status.rentedRequiresRentPrice');
  }
  return { ok: true };
}
