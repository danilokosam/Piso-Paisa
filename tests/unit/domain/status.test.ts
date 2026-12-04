import { describe, expect, it } from 'vitest';
import {
  APARTMENT_STATUSES,
  type ApartmentStatus,
  checkStatusTransition,
  isPublicStatus,
  type StatusSubject,
} from '../../../src/domain/apartment/status';

const listing = (overrides: Partial<StatusSubject> = {}): StatusSubject => ({
  status: 'available',
  salePrice: 450_000_000,
  rentPrice: 2_500_000,
  imageCount: 3,
  ...overrides,
});

const allowed = (subject: StatusSubject, to: ApartmentStatus) =>
  checkStatusTransition(subject, to).ok;

describe('statuses (BR-60)', () => {
  it('has exactly the five documented statuses', () => {
    expect(APARTMENT_STATUSES).toEqual(['draft', 'available', 'reserved', 'sold', 'rented']);
  });
});

describe('isPublicStatus (BR-61)', () => {
  it.each([
    ['available', true],
    ['reserved', true],
    ['draft', false],
    ['sold', false],
    ['rented', false],
  ] as const)('%s → %s', (status, expected) => {
    expect(isPublicStatus(status)).toBe(expected);
  });
});

describe('checkStatusTransition', () => {
  it('publishes a draft that has photos', () => {
    expect(allowed(listing({ status: 'draft' }), 'available')).toBe(true);
  });

  it('BR-50: refuses to publish a listing without photos', () => {
    expect(checkStatusTransition(listing({ status: 'draft', imageCount: 0 }), 'available')).toEqual(
      {
        ok: false,
        reason: 'status.photosRequired',
      },
    );
  });

  it('reserves only available listings', () => {
    expect(allowed(listing({ status: 'available' }), 'reserved')).toBe(true);
    expect(allowed(listing({ status: 'draft' }), 'reserved')).toBe(false);
    expect(allowed(listing({ status: 'sold' }), 'reserved')).toBe(false);
  });

  it.each(['available', 'reserved'] as const)('closes a %s listing as sold or rented', (from) => {
    expect(allowed(listing({ status: from }), 'sold')).toBe(true);
    expect(allowed(listing({ status: from }), 'rented')).toBe(true);
  });

  it('BR-62: "sold" requires a sale price', () => {
    expect(checkStatusTransition(listing({ salePrice: undefined }), 'sold')).toEqual({
      ok: false,
      reason: 'status.soldRequiresSalePrice',
    });
  });

  it('BR-62: "rented" requires a rent price', () => {
    expect(checkStatusTransition(listing({ rentPrice: undefined }), 'rented')).toEqual({
      ok: false,
      reason: 'status.rentedRequiresRentPrice',
    });
  });

  it('cannot close a draft directly', () => {
    expect(allowed(listing({ status: 'draft' }), 'sold')).toBe(false);
    expect(allowed(listing({ status: 'draft' }), 'rented')).toBe(false);
  });

  it.each(['reserved', 'sold', 'rented'] as const)(
    'BR-63: a %s listing can always go back to available',
    (from) => {
      expect(allowed(listing({ status: from }), 'available')).toBe(true);
    },
  );

  it.each(['available', 'reserved', 'sold', 'rented'] as const)(
    'BR-66: a %s listing can be unpublished back to draft',
    (from) => {
      expect(allowed(listing({ status: from }), 'draft')).toBe(true);
    },
  );

  it('rejects a no-op transition', () => {
    expect(checkStatusTransition(listing({ status: 'sold' }), 'sold')).toEqual({
      ok: false,
      reason: 'status.unchanged',
    });
  });

  it('does not allow jumping between closed states', () => {
    expect(allowed(listing({ status: 'sold' }), 'rented')).toBe(false);
    expect(allowed(listing({ status: 'rented' }), 'sold')).toBe(false);
  });
});
