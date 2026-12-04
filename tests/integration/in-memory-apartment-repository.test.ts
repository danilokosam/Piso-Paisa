import { describe, expect, it } from 'vitest';
import { InMemoryApartmentRepository } from '../../src/adapters/in-memory/in-memory-apartment-repository';
import { DataSourceError } from '../../src/ports/errors';
import {
  describeApartmentRepositoryContract,
  newApartment,
} from '../contracts/apartment-repository.contract';

describeApartmentRepositoryContract('in-memory', () => {
  const repo = new InMemoryApartmentRepository();
  return { repo, reset: async () => repo.clear() };
});

describe('InMemoryApartmentRepository specifics', () => {
  it('uses the injected clock for timestamps', async () => {
    const repo = new InMemoryApartmentRepository({
      now: () => new Date('2026-01-02T03:04:05.000Z'),
    });
    const created = await repo.create(newApartment());
    expect(created.createdAt).toBe('2026-01-02T03:04:05.000Z');
  });

  it('returns copies, so callers cannot mutate the store', async () => {
    const repo = new InMemoryApartmentRepository();
    const created = await repo.create(newApartment());
    created.amenities.push('pool');
    expect((await repo.findById(created.id))?.amenities).not.toContain('pool');
  });

  it('rejects invalid seed data', () => {
    expect(() => new InMemoryApartmentRepository({ seed: [{ id: 'broken' } as never] })).toThrow(
      DataSourceError,
    );
  });
});
