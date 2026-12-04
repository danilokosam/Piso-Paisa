import {
  type Apartment,
  type ApartmentInput,
  ApartmentSchema,
} from '../../domain/apartment/schema';
import { isPublicStatus } from '../../domain/apartment/status';
import type { ApartmentRepository, NewApartment } from '../../ports/apartment-repository';
import { ConflictError, DataSourceError, NotFoundError } from '../../ports/errors';

export interface InMemoryOptions {
  /** Injectable clock for deterministic timestamps in tests. */
  now?: () => Date;
  /** Initial listings (e.g. the fixtures dataset). Validated on load. */
  seed?: readonly Apartment[];
}

/**
 * In-memory `ApartmentRepository` (ADR 0003). Used by tests, local development and
 * fixture builds (`DATA_SOURCE=fixtures`). Mirrors the database behavior: it owns the
 * timestamps (BR-65) and enforces unique ids and slugs.
 */
export class InMemoryApartmentRepository implements ApartmentRepository {
  readonly #store = new Map<string, Apartment>();
  readonly #now: () => Date;

  constructor(options: InMemoryOptions = {}) {
    this.#now = options.now ?? (() => new Date());
    for (const raw of options.seed ?? []) {
      const parsed = ApartmentSchema.safeParse(raw);
      if (!parsed.success) {
        throw new DataSourceError(`Invalid seed listing: ${parsed.error.issues[0]?.message}`);
      }
      this.#store.set(parsed.data.id, parsed.data);
    }
  }

  clear(): void {
    this.#store.clear();
  }

  async listPublic(): Promise<Apartment[]> {
    return this.#sorted().filter((a) => isPublicStatus(a.status));
  }

  async listAll(): Promise<Apartment[]> {
    return this.#sorted();
  }

  async findById(id: string): Promise<Apartment | null> {
    const found = this.#store.get(id);
    return found ? structuredClone(found) : null;
  }

  async create({ id, slug, input }: NewApartment): Promise<Apartment> {
    if (this.#store.has(id)) throw new ConflictError(`Listing ${id} already exists`);
    if ([...this.#store.values()].some((a) => a.slug === slug)) {
      throw new ConflictError(`Slug ${slug} is already taken`);
    }
    const now = this.#now().toISOString();
    return this.#save({
      ...input,
      id,
      slug,
      createdAt: now,
      updatedAt: now,
      publishedAt: isPublicStatus(input.status) ? now : null,
    });
  }

  async update(id: string, input: ApartmentInput): Promise<Apartment> {
    const existing = this.#store.get(id);
    if (!existing) throw new NotFoundError(`Listing ${id} not found`);
    const now = this.#now().toISOString();
    return this.#save({
      ...input,
      id,
      slug: existing.slug,
      createdAt: existing.createdAt,
      updatedAt: now,
      publishedAt: existing.publishedAt ?? (isPublicStatus(input.status) ? now : null),
    });
  }

  async delete(id: string): Promise<void> {
    if (!this.#store.delete(id)) throw new NotFoundError(`Listing ${id} not found`);
  }

  #save(apartment: Apartment): Apartment {
    const parsed = ApartmentSchema.parse(apartment);
    this.#store.set(parsed.id, parsed);
    return structuredClone(parsed);
  }

  #sorted(): Apartment[] {
    return [...this.#store.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
      .map((a) => structuredClone(a));
  }
}
