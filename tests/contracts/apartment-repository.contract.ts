import { beforeEach, describe, expect, it } from 'vitest';
import {
  type ApartmentInput,
  ApartmentInputSchema,
  ApartmentSchema,
} from '../../src/domain/apartment/schema';
import type { ApartmentRepository, NewApartment } from '../../src/ports/apartment-repository';
import { ConflictError, NotFoundError } from '../../src/ports/errors';
import { validInput } from '../fixtures/apartment-input';

/**
 * Contract every `ApartmentRepository` adapter must satisfy (ADR 0003).
 * Run it from an adapter's test file with a factory that returns a clean repository.
 */
export interface RepositoryHarness {
  repo: ApartmentRepository;
  /** Deletes all listings so each test starts from an empty store. */
  reset(): Promise<void>;
}

let sequence = 0;

/** Builds a valid new listing whose photo paths live in its own folder. */
export function newApartment(overrides: Record<string, unknown> = {}): NewApartment {
  sequence += 1;
  const suffix = String(sequence).padStart(12, '0');
  const id = `aaaaaaaa-0000-4000-8000-${suffix}`;
  const input = ApartmentInputSchema.parse(
    validInput({
      images: [{ path: `${id}/bbbbbbbb-0000-4000-8000-${suffix}.webp`, width: 1600, height: 900 }],
      ...overrides,
    }),
  );
  return { id, slug: `apartamento-contrato-${sequence.toString(36).padStart(4, '0')}`, input };
}

const FULL_OPTIONALS = {
  title: { es: 'Apartamento completo en Envigado', en: 'Complete apartment in Envigado' },
  description: {
    es: 'Descripción completa con todos los campos opcionales llenos.\nSegunda línea.',
    en: 'Full description with every optional field filled in.\nSecond line.',
  },
  rentPrice: 3_200_000,
  adminFee: 450_000,
  municipalityId: 'envigado',
  neighborhood: 'Zúñiga',
  address: 'Calle 37 Sur # 27-50',
  showExactLocation: true,
  latitude: 6.1759,
  longitude: -75.5917,
  stratum: 5,
  areaM2: 120.75,
  bedrooms: 3,
  bathrooms: 2.5,
  parkingSpots: 2,
  floor: 12,
  yearBuilt: 2018,
  amenities: ['elevator', 'pool', 'gym'],
  customAttributes: [
    { labelEs: 'Vista', labelEn: 'View', valueEs: 'A la ciudad', valueEn: 'City view' },
    { labelEs: 'Calentador', valueEs: 'Gas' },
  ],
};

export function describeApartmentRepositoryContract(
  name: string,
  setup: () => Promise<RepositoryHarness> | RepositoryHarness,
): void {
  describe(`ApartmentRepository contract: ${name}`, () => {
    let repo: ApartmentRepository;

    beforeEach(async () => {
      const harness = await setup();
      await harness.reset();
      repo = harness.repo;
    });

    describe('create', () => {
      it('stores a listing and returns a valid Apartment', async () => {
        const created = await repo.create(newApartment());
        expect(ApartmentSchema.safeParse(created).success).toBe(true);
      });

      it('round-trips every field, including optional ones', async () => {
        const data = newApartment(FULL_OPTIONALS);
        const created = await repo.create(data);
        const { id, slug, createdAt, updatedAt, publishedAt, ...fields } = created;
        expect({ id, slug }).toEqual({ id: data.id, slug: data.slug });
        expect(fields).toEqual(data.input);
        expect(
          [createdAt, updatedAt, publishedAt].every(
            (t) => t === null || !Number.isNaN(Date.parse(t)),
          ),
        ).toBe(true);
      });

      it('BR-65: sets timestamps itself; publishedAt only for public listings', async () => {
        const draft = await repo.create(newApartment({ status: 'draft' }));
        const live = await repo.create(newApartment({ status: 'available' }));
        expect(draft.publishedAt).toBeNull();
        expect(live.publishedAt).not.toBeNull();
        expect(Date.parse(live.createdAt)).toBeLessThanOrEqual(Date.now() + 60_000);
      });

      it('rejects a duplicate id', async () => {
        const data = newApartment();
        await repo.create(data);
        await expect(repo.create({ ...data, slug: `${data.slug}-otro` })).rejects.toBeInstanceOf(
          ConflictError,
        );
      });

      it('rejects a duplicate slug', async () => {
        const first = await repo.create(newApartment());
        await expect(repo.create({ ...newApartment(), slug: first.slug })).rejects.toBeInstanceOf(
          ConflictError,
        );
      });
    });

    describe('findById', () => {
      it('finds an existing listing', async () => {
        const created = await repo.create(newApartment());
        expect(await repo.findById(created.id)).toEqual(created);
      });

      it('returns null for an unknown id', async () => {
        expect(await repo.findById(newApartment().id)).toBeNull();
      });
    });

    describe('update', () => {
      it('replaces editable fields and keeps identity and creation date', async () => {
        const created = await repo.create(newApartment());
        const changed: ApartmentInput = { ...created, neighborhood: 'Belén', bedrooms: 4 };
        const updated = await repo.update(created.id, stripIdentity(changed));

        expect(updated.neighborhood).toBe('Belén');
        expect(updated.bedrooms).toBe(4);
        expect(updated.id).toBe(created.id);
        expect(updated.slug).toBe(created.slug);
        expect(updated.createdAt).toBe(created.createdAt);
        expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(Date.parse(created.updatedAt));
      });

      it('BR-65: sets publishedAt on first publication and keeps it afterwards', async () => {
        const draft = await repo.create(newApartment({ status: 'draft' }));
        const published = await repo.update(draft.id, {
          ...stripIdentity(draft),
          status: 'available',
        });
        expect(published.publishedAt).not.toBeNull();

        const reserved = await repo.update(draft.id, {
          ...stripIdentity(published),
          status: 'reserved',
        });
        expect(reserved.publishedAt).toBe(published.publishedAt);

        const hidden = await repo.update(draft.id, { ...stripIdentity(reserved), status: 'draft' });
        expect(hidden.publishedAt).toBe(published.publishedAt);
      });

      it('can clear optional fields', async () => {
        const created = await repo.create(newApartment(FULL_OPTIONALS));
        const { address: _a, floor: _f, ...rest } = stripIdentity(created);
        const updated = await repo.update(created.id, { ...rest, showExactLocation: true });
        expect(updated.address).toBeUndefined();
        expect(updated.floor).toBeUndefined();
      });

      it('throws NotFoundError for an unknown id', async () => {
        const data = newApartment();
        await expect(repo.update(data.id, data.input)).rejects.toBeInstanceOf(NotFoundError);
      });
    });

    describe('delete', () => {
      it('removes the listing', async () => {
        const created = await repo.create(newApartment());
        await repo.delete(created.id);
        expect(await repo.findById(created.id)).toBeNull();
      });

      it('throws NotFoundError for an unknown id', async () => {
        await expect(repo.delete(newApartment().id)).rejects.toBeInstanceOf(NotFoundError);
      });
    });

    describe('listing', () => {
      it('BR-61: listPublic returns only available and reserved listings', async () => {
        const available = await repo.create(newApartment({ status: 'available' }));
        const reserved = await repo.create(newApartment({ status: 'reserved' }));
        await repo.create(newApartment({ status: 'draft' }));
        await repo.create(newApartment({ status: 'sold' }));
        await repo.create(newApartment({ status: 'rented', rentPrice: 2_000_000 }));

        const ids = (await repo.listPublic()).map((a) => a.id).sort();
        expect(ids).toEqual([available.id, reserved.id].sort());
      });

      it('listAll returns every listing', async () => {
        await repo.create(newApartment({ status: 'available' }));
        await repo.create(newApartment({ status: 'draft' }));
        await repo.create(newApartment({ status: 'sold' }));
        expect(await repo.listAll()).toHaveLength(3);
      });
    });
  });
}

/** Removes repository-managed fields, leaving only the editable input. */
export function stripIdentity(apartment: ApartmentInput & Record<string, unknown>): ApartmentInput {
  const {
    id: _id,
    slug: _slug,
    createdAt: _c,
    updatedAt: _u,
    publishedAt: _p,
    ...input
  } = apartment;
  return input as ApartmentInput;
}
