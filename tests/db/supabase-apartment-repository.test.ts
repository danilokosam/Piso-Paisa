import { describe, expect, it } from 'vitest';
import { toWriteRow } from '../../src/adapters/supabase/apartment-row';
import { SupabaseApartmentRepository } from '../../src/adapters/supabase/supabase-apartment-repository';
import { DataSourceError, ForbiddenError } from '../../src/ports/errors';
import {
  describeApartmentRepositoryContract,
  newApartment,
} from '../contracts/apartment-repository.contract';
import { anonClient, resetData, serviceClient, signedInClient } from './helpers';

describeApartmentRepositoryContract('supabase (admin session)', async () => {
  const { client } = await signedInClient('admin@piso-paisa.test', { admin: true });
  return { repo: new SupabaseApartmentRepository(client), reset: resetData };
});

describe('SupabaseApartmentRepository specifics', () => {
  it('a non-admin session gets ForbiddenError when creating', async () => {
    await resetData();
    const { client } = await signedInClient('user@piso-paisa.test', { admin: false });
    await expect(
      new SupabaseApartmentRepository(client).create(newApartment()),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('the anon (build-time) client sees only public listings', async () => {
    await resetData();
    const { client } = await signedInClient('admin@piso-paisa.test', { admin: true });
    const admin = new SupabaseApartmentRepository(client);
    const live = await admin.create(newApartment({ status: 'available' }));
    await admin.create(newApartment({ status: 'draft' }));

    const anon = new SupabaseApartmentRepository(anonClient());
    expect((await anon.listPublic()).map((a) => a.id)).toEqual([live.id]);
    expect((await anon.listAll()).map((a) => a.id)).toEqual([live.id]);
  });

  it('fails loudly (DataSourceError) when a stored row violates the domain schema', async () => {
    await resetData();
    const data = newApartment();
    // Written directly as superuser with a value the domain rejects (unknown amenity).
    const { error } = await serviceClient()
      .from('apartments')
      .insert({ id: data.id, slug: data.slug, ...toWriteRow(data.input), amenities: ['jacuzzi'] });
    expect(error).toBeNull();

    const anon = new SupabaseApartmentRepository(anonClient());
    await expect(anon.listPublic()).rejects.toBeInstanceOf(DataSourceError);
  });
});
