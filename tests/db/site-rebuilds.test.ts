import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { anonClient, serviceClient, signedInClient } from './helpers';

/**
 * Publishing bookkeeping (ADR 0010, BR-84/85). The Edge Function calls these RPCs with the
 * admin's own token, so the database decides who may publish and when; no service key needed.
 */

let anon: SupabaseClient;
let user: SupabaseClient;
let admin: SupabaseClient;

beforeAll(async () => {
  anon = anonClient();
  user = (await signedInClient('user@piso-paisa.test', { admin: false })).client;
  admin = (await signedInClient('admin@piso-paisa.test', { admin: true })).client;
});

beforeEach(async () => {
  const { error } = await serviceClient().from('site_rebuilds').delete().gte('id', 0);
  expect(error).toBeNull();
});

const claim = (client: SupabaseClient) =>
  client.rpc('claim_site_rebuild').single<{
    id: number;
    outcome: string;
    retry_after: number;
  }>();

/** Moves every recorded rebuild back in time, as if the cool-down had passed. */
async function age(seconds: number): Promise<void> {
  const service = serviceClient();
  const { data } = await service.from('site_rebuilds').select('id, requested_at');
  for (const r of data ?? []) {
    const at = new Date(new Date(r.requested_at as string).getTime() - seconds * 1000);
    await service.from('site_rebuilds').update({ requested_at: at.toISOString() }).eq('id', r.id);
  }
}

describe('claim_site_rebuild', () => {
  it('gives an admin a pending slot', async () => {
    const { data, error } = await claim(admin);
    expect(error).toBeNull();
    expect(data).toMatchObject({ outcome: 'pending', retry_after: 0 });
  });

  it('refuses visitors and signed-in non-admins', async () => {
    expect((await claim(anon)).error).not.toBeNull();
    const { error } = await claim(user);
    expect(error?.code).toBe('42501');
  });

  it('throttles a second request inside the 30 s cool-down, and records it', async () => {
    await claim(admin);
    const { data } = await claim(admin);
    expect(data?.outcome).toBe('throttled');
    expect(data?.retry_after).toBeGreaterThan(0);
    expect(data?.retry_after).toBeLessThanOrEqual(30);
    const { data: rows } = await admin.from('site_rebuilds').select('outcome').order('id');
    expect(rows?.map((r) => r.outcome)).toEqual(['pending', 'throttled']);
  });

  it('allows a new rebuild once the cool-down has passed', async () => {
    await claim(admin);
    await age(31);
    expect((await claim(admin)).data?.outcome).toBe('pending');
  });

  it('does not count failed or throttled requests towards the cool-down', async () => {
    const first = await claim(admin);
    await admin.rpc('finish_site_rebuild', { rebuild_id: first.data?.id, succeeded: false });
    expect((await claim(admin)).data?.outcome).toBe('pending');
  });

  it('hands out one slot when two requests race', async () => {
    const results = await Promise.all([claim(admin), claim(admin), claim(admin)]);
    const outcomes = results.map((r) => r.data?.outcome).sort();
    expect(outcomes).toEqual(['pending', 'throttled', 'throttled']);
  });
});

describe('finish_site_rebuild', () => {
  it('records the outcome of a pending slot only once', async () => {
    const { data } = await claim(admin);
    const finish = (succeeded: boolean) =>
      admin.rpc('finish_site_rebuild', { rebuild_id: data?.id, succeeded });
    expect((await finish(true)).error).toBeNull();
    await finish(false); // ignored: already finished
    const { data: row } = await admin.from('site_rebuilds').select('outcome').single();
    expect(row?.outcome).toBe('triggered');
  });

  it('refuses non-admins', async () => {
    const { data } = await claim(admin);
    const { error } = await user.rpc('finish_site_rebuild', {
      rebuild_id: data?.id,
      succeeded: true,
    });
    expect(error?.code).toBe('42501');
  });
});

describe('site_rebuilds table (read-only history)', () => {
  it('admins read it; others see nothing', async () => {
    await claim(admin);
    expect((await admin.from('site_rebuilds').select('id')).data).toHaveLength(1);
    expect((await user.from('site_rebuilds').select('id')).data ?? []).toHaveLength(0);
    expect((await anon.from('site_rebuilds').select('id')).data ?? []).toHaveLength(0);
  });

  it('nobody writes it directly, not even admins', async () => {
    const insert = await admin.from('site_rebuilds').insert({ outcome: 'triggered' });
    expect(insert.error).not.toBeNull();
    await claim(admin);
    await admin.from('site_rebuilds').update({ outcome: 'triggered' }).gte('id', 0);
    await admin.from('site_rebuilds').delete().gte('id', 0);
    const { data } = await admin.from('site_rebuilds').select('outcome');
    expect(data).toEqual([{ outcome: 'pending' }]);
  });
});
