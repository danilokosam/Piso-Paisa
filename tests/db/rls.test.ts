import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { toWriteRow } from '../../src/adapters/supabase/apartment-row';
import { newApartment } from '../contracts/apartment-repository.contract';
import { anonClient, resetData, serviceClient, signedInClient } from './helpers';

/**
 * Row Level Security and database constraints are the real security boundary (ADR 0009).
 * These tests talk to the local database directly, bypassing our adapters on purpose:
 * they prove that a malicious client using the public key cannot do more than the UI.
 */

const row = (overrides: Record<string, unknown> = {}) => {
  const data = newApartment(overrides);
  return { id: data.id, slug: data.slug, ...toWriteRow(data.input) };
};

let anon: SupabaseClient;
let user: SupabaseClient;
let admin: SupabaseClient;

beforeAll(async () => {
  anon = anonClient();
  user = (await signedInClient('user@piso-paisa.test', { admin: false })).client;
  admin = (await signedInClient('admin@piso-paisa.test', { admin: true })).client;
});

beforeEach(resetData);

describe('apartments table: reads (BR-61)', () => {
  beforeEach(async () => {
    const { error } = await serviceClient()
      .from('apartments')
      .insert([
        row({ status: 'available' }),
        row({ status: 'reserved' }),
        row({ status: 'draft' }),
        row({ status: 'sold' }),
      ]);
    expect(error).toBeNull();
  });

  const statuses = async (client: SupabaseClient) => {
    const { data, error } = await client.from('apartments').select('status');
    expect(error).toBeNull();
    return (data ?? []).map((r) => r.status).sort();
  };

  it('anon sees only public listings', async () => {
    expect(await statuses(anon)).toEqual(['available', 'reserved']);
  });

  it('a signed-in non-admin sees only public listings', async () => {
    expect(await statuses(user)).toEqual(['available', 'reserved']);
  });

  it('an admin sees every listing', async () => {
    expect(await statuses(admin)).toEqual(['available', 'draft', 'reserved', 'sold']);
  });
});

describe('apartments table: writes (BR-81, BR-83)', () => {
  it.each([
    ['anon', () => anon],
    ['non-admin user', () => user],
  ])('%s cannot insert', async (_name, client) => {
    const { error } = await client().from('apartments').insert(row());
    expect(error).not.toBeNull();
  });

  it.each([
    ['anon', () => anon],
    ['non-admin user', () => user],
  ])('%s cannot update or delete a public listing', async (_name, client) => {
    const target = row({ status: 'available' });
    await serviceClient().from('apartments').insert(target);

    const { data: updated } = await client()
      .from('apartments')
      .update({ neighborhood: 'Hackeado' })
      .eq('id', target.id)
      .select('id');
    const { data: deleted } = await client()
      .from('apartments')
      .delete()
      .eq('id', target.id)
      .select('id');

    expect(updated ?? []).toEqual([]);
    expect(deleted ?? []).toEqual([]);
    const { data: still } = await serviceClient()
      .from('apartments')
      .select('neighborhood')
      .eq('id', target.id)
      .single();
    expect(still?.neighborhood).toBe('Laureles');
  });

  it('an admin can insert, update and delete', async () => {
    const target = row();
    expect((await admin.from('apartments').insert(target)).error).toBeNull();
    expect(
      (await admin.from('apartments').update({ bedrooms: 4 }).eq('id', target.id)).error,
    ).toBeNull();
    expect((await admin.from('apartments').delete().eq('id', target.id)).error).toBeNull();
  });
});

describe('apartments table: constraints the client cannot bypass', () => {
  const insertAsAdmin = (values: Record<string, unknown>) =>
    admin.from('apartments').insert(values).select('created_at, published_at').single();

  it.each([
    ['no price at all (BR-02)', { sale_price: null, rent_price: null }],
    ['negative price (BR-03)', { sale_price: -1 }],
    ['stratum 7 (BR-20)', { stratum: 7 }],
    ['quarter bathroom (BR-23)', { bathrooms: 1.25 }],
    ['latitude without longitude (BR-13)', { latitude: 6.2, longitude: null }],
    ['coordinates outside Antioquia (BR-13)', { latitude: 4.7, longitude: -74.1 }],
    ['unknown status', { status: 'deleted' }],
    ['sold without sale price (BR-62)', { sale_price: null, rent_price: 1, status: 'sold' }],
    ['public without photos (BR-50)', { images: [], status: 'available' }],
    ['too many photos (BR-50)', { images: Array.from({ length: 31 }, () => ({})) }],
    ['a short title (BR-42)', { title_es: 'Corto' }],
  ])('rejects %s', async (_name, overrides) => {
    const { error } = await insertAsAdmin({ ...row(), ...overrides });
    expect(error).not.toBeNull();
  });

  it('BR-56: rejects photos stored in another listing folder', async () => {
    const other = '11111111-1111-4111-8111-111111111111';
    const { error } = await insertAsAdmin({
      ...row(),
      images: [
        { path: `${other}/22222222-2222-4222-8222-222222222222.webp`, width: 800, height: 600 },
      ],
    });
    expect(error?.message).toMatch(/listing id/);
  });

  it('BR-65: ignores client-supplied timestamps', async () => {
    const { data, error } = await insertAsAdmin({
      ...row({ status: 'draft' }),
      created_at: '2000-01-01T00:00:00Z',
      published_at: '2000-01-01T00:00:00Z',
    });
    expect(error).toBeNull();
    expect(new Date(data?.created_at).getFullYear()).toBeGreaterThan(2000);
    expect(data?.published_at).toBeNull();
  });

  it('BR-43: id and slug are immutable', async () => {
    const target = row();
    await insertAsAdmin(target);
    const { error } = await admin
      .from('apartments')
      .update({ slug: 'otro-slug-nuevo' })
      .eq('id', target.id);
    expect(error).not.toBeNull();
  });
});

describe('admins allowlist (BR-81)', () => {
  it('anon cannot read it', async () => {
    const { data } = await anon.from('admins').select('user_id');
    expect(data ?? []).toEqual([]);
  });

  it('a user can only see their own row and cannot add themselves', async () => {
    const { data } = await admin.from('admins').select('user_id');
    expect(data).toHaveLength(1);

    const { data: me } = await user.auth.getUser();
    const { error } = await user.from('admins').insert({ user_id: me.user?.id });
    expect(error).not.toBeNull();
  });

  it('is_admin() is true only for allowlisted users', async () => {
    expect((await admin.rpc('is_admin')).data).toBe(true);
    expect((await user.rpc('is_admin')).data).toBe(false);
    expect((await anon.rpc('is_admin')).error).not.toBeNull();
  });
});

describe('auth configuration (ADR 0009)', () => {
  it('public sign-up is disabled', async () => {
    const { error } = await anonClient().auth.signUp({
      email: `intruder-${Date.now()}@piso-paisa.test`,
      password: 'Str0ng!Intruder-Passw0rd',
    });
    expect(error).not.toBeNull();
  });
});

describe('storage bucket apartment-images (BR-52, BR-56)', () => {
  const folder = '33333333-3333-4333-8333-333333333333';
  const path = `${folder}/44444444-4444-4444-8444-444444444444.webp`;
  const webp = (bytes = 1024) => new Blob([new Uint8Array(bytes)], { type: 'image/webp' });
  const upload = (client: SupabaseClient, name: string, blob: Blob) =>
    client.storage.from('apartment-images').upload(name, blob, { contentType: blob.type });

  it.each([
    ['anon', () => anon],
    ['non-admin user', () => user],
  ])('%s cannot upload', async (_name, client) => {
    expect((await upload(client(), path, webp())).error).not.toBeNull();
  });

  it('an admin can upload a WebP that is then publicly readable', async () => {
    expect((await upload(admin, path, webp())).error).toBeNull();
    const url = anon.storage.from('apartment-images').getPublicUrl(path).data.publicUrl;
    expect((await fetch(url)).status).toBe(200);
  });

  it('rejects other file types, even for admins', async () => {
    const png = new Blob([new Uint8Array(1024)], { type: 'image/png' });
    expect((await upload(admin, path.replace('.webp', '.png'), png)).error).not.toBeNull();
  });

  it('rejects files over 300 KB, even for admins', async () => {
    expect((await upload(admin, path, webp(310 * 1024))).error).not.toBeNull();
  });

  it('rejects user-chosen file names (BR-56)', async () => {
    expect((await upload(admin, `${folder}/mi foto.webp`, webp())).error).not.toBeNull();
    expect((await upload(admin, `../${folder}/x.webp`, webp())).error).not.toBeNull();
  });

  it('non-admins cannot delete photos', async () => {
    await upload(admin, path, webp());
    await user.storage.from('apartment-images').remove([path]);
    const { data } = await serviceClient().storage.from('apartment-images').list(folder);
    expect(data?.map((f) => f.name)).toContain('44444444-4444-4444-8444-444444444444.webp');
  });
});
