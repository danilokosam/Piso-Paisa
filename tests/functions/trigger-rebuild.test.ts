import { beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { serviceClient, signedInClient } from '../db/helpers';
import { SITE_ORIGIN } from './global-setup';

/** The deployed shape: Deno runtime, Kong gateway, real Auth and RLS, fake deploy hook. */

const fnUrl = () => `${inject('supabase').url}/functions/v1/trigger-rebuild`;
const hook = (path: string, init?: RequestInit) => fetch(`${inject('hookUrl')}${path}`, init);
const hits = async () => ((await (await hook('/hits')).json()) as { hits: number }).hits;

async function call(token?: string) {
  const res = await fetch(fnUrl(), {
    method: 'POST',
    headers: {
      apikey: inject('supabase').anonKey,
      origin: SITE_ORIGIN,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

const tokenOf = async (email: string, admin: boolean) => {
  const { client } = await signedInClient(email, { admin });
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? '';
};

let adminToken: string;
let userToken: string;

beforeAll(async () => {
  adminToken = await tokenOf('admin@piso-paisa.test', true);
  userToken = await tokenOf('user@piso-paisa.test', false);
});

beforeEach(async () => {
  await serviceClient().from('site_rebuilds').delete().gte('id', 0);
  await hook('/mode?fail=0', { method: 'POST' });
});

describe('trigger-rebuild Edge Function', () => {
  it('lets an admin trigger exactly one deploy, then throttles the burst', async () => {
    expect(await call(adminToken)).toEqual({ status: 200, body: { outcome: 'triggered' } });
    const second = await call(adminToken);
    expect(second.body).toMatchObject({ outcome: 'throttled' });
    expect(await hits()).toBe(1);
  });

  it('refuses non-admins and anonymous callers without calling the hook', async () => {
    expect((await call(userToken)).status).toBe(403);
    expect((await call()).status).toBe(401);
    expect((await call('not-a-jwt')).status).toBe(401);
    expect(await hits()).toBe(0);
  });

  it('reports and records a deploy hook failure', async () => {
    await hook('/mode?fail=1', { method: 'POST' });
    expect(await call(adminToken)).toEqual({ status: 502, body: { outcome: 'failed' } });
    const { data } = await serviceClient().from('site_rebuilds').select('outcome');
    expect(data).toEqual([{ outcome: 'failed' }]);
  });
});
