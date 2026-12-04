import { beforeEach, describe, expect, inject, it } from 'vitest';
import { EdgeFunctionRebuildTrigger } from '../../src/adapters/supabase/edge-function-rebuild-trigger';
import { ForbiddenError } from '../../src/ports/errors';
import { serviceClient, signedInClient } from '../db/helpers';

const hook = (path: string) => fetch(`${inject('hookUrl')}${path}`, { method: 'POST' });

beforeEach(async () => {
  await serviceClient().from('site_rebuilds').delete().gte('id', 0);
  await hook('/mode?fail=0');
});

describe('EdgeFunctionRebuildTrigger (adapter for the SiteRebuildTrigger port)', () => {
  it('requests a rebuild, reports the cool-down and reads the latest record', async () => {
    const { client } = await signedInClient('admin@piso-paisa.test', { admin: true });
    const trigger = new EdgeFunctionRebuildTrigger(client);

    expect(await trigger.latest()).toBeNull();
    expect(await trigger.request()).toEqual({ outcome: 'triggered' });
    const second = await trigger.request();
    expect(second.outcome).toBe('throttled');
    if (second.outcome === 'throttled') expect(second.retryAfter).toBeGreaterThan(0);

    const latest = await trigger.latest();
    expect(latest?.outcome).toBe('throttled');
    expect(latest?.requestedAt).toBeInstanceOf(Date);
  });

  it('throws ForbiddenError for non-admins', async () => {
    const { client } = await signedInClient('user@piso-paisa.test', { admin: false });
    await expect(new EdgeFunctionRebuildTrigger(client).request()).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('throws when the deploy hook fails', async () => {
    await hook('/mode?fail=1');
    const { client } = await signedInClient('admin@piso-paisa.test', { admin: true });
    await expect(new EdgeFunctionRebuildTrigger(client).request()).rejects.toThrow();
  });
});
