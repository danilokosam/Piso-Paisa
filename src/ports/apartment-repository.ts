import type { Apartment, ApartmentInput } from '../domain/apartment/schema';

/** Data needed to create a listing: validated input plus client-generated identity. */
export interface NewApartment {
  /** Generated before upload so photos can live in `<id>/…` (BR-56). */
  id: string;
  /** Permanent slug (BR-43). */
  slug: string;
  input: ApartmentInput;
}

/**
 * Persistence port for listings (ADR 0003).
 *
 * Every implementation must pass `tests/contracts/apartment-repository.contract.ts`.
 * Implementations set `createdAt`, `updatedAt` and `publishedAt` themselves (BR-65)
 * and must return fully validated `Apartment` objects.
 */
export interface ApartmentRepository {
  /** Public listings only (`available`, `reserved`), for the static build (BR-61). */
  listPublic(): Promise<Apartment[]>;
  /** Every listing, newest first. Requires admin rights. */
  listAll(): Promise<Apartment[]>;
  findById(id: string): Promise<Apartment | null>;
  /** @throws {ConflictError} if the id or slug already exists. */
  create(apartment: NewApartment): Promise<Apartment>;
  /** Replaces all editable fields. Id and slug never change. @throws {NotFoundError} */
  update(id: string, input: ApartmentInput): Promise<Apartment>;
  /** @throws {NotFoundError} */
  delete(id: string): Promise<void>;
}
