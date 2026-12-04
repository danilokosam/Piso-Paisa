import { beforeEach, describe, expect, it } from 'vitest';
import {
  createHandler,
  parseAllowedOrigins,
  rpcRebuildGateway,
  type HandlerDeps,
  type RpcClient,
} from '../../../supabase/functions/trigger-rebuild/handler';

const ORIGIN = 'https://piso-paisa.pages.dev';
const TOKEN = 'Bearer header.payload.signature';

type RpcReply = { data: unknown; error: { code?: string; message: string } | null };

let replies: Record<string, RpcReply>;
let calls: { fn: string; args: unknown; authorization: string }[];
let hookCalls: number;
let hookOk: boolean;

function deps(overrides: Partial<HandlerDeps> = {}): HandlerDeps {
  return {
    allowedOrigins: [ORIGIN],
    gatewayFor: (authorization) =>
      rpcRebuildGateway({
        rpc: async (fn, args) => {
          calls.push({ fn, args, authorization });
          return replies[fn] ?? { data: null, error: null };
        },
      } satisfies RpcClient),
    callDeployHook: async () => {
      hookCalls++;
      return hookOk;
    },
    ...overrides,
  };
}

const post = (headers: Record<string, string> = { authorization: TOKEN, origin: ORIGIN }) =>
  new Request('https://x.supabase.co/functions/v1/trigger-rebuild', { method: 'POST', headers });

beforeEach(() => {
  replies = {
    claim_site_rebuild: { data: [{ id: 7, outcome: 'pending', retry_after: 0 }], error: null },
  };
  calls = [];
  hookCalls = 0;
  hookOk = true;
});

describe('trigger-rebuild', () => {
  it('claims a slot with the caller token, calls the deploy hook once and records success', async () => {
    const res = await createHandler(deps())(post());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ outcome: 'triggered' });
    expect(hookCalls).toBe(1);
    expect(calls).toEqual([
      { fn: 'claim_site_rebuild', args: undefined, authorization: TOKEN },
      { fn: 'finish_site_rebuild', args: { rebuild_id: 7, succeeded: true }, authorization: TOKEN },
    ]);
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
  });

  it('does not call the hook during the cool-down and says when to retry', async () => {
    replies['claim_site_rebuild'] = {
      data: [{ id: 8, outcome: 'throttled', retry_after: 12 }],
      error: null,
    };
    const res = await createHandler(deps())(post());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ outcome: 'throttled', retryAfter: 12 });
    expect(hookCalls).toBe(0);
  });

  it('reports a failed deploy hook as 502 and records the failure', async () => {
    hookOk = false;
    const res = await createHandler(deps())(post());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ outcome: 'failed' });
    expect(calls.at(-1)?.args).toEqual({ rebuild_id: 7, succeeded: false });
  });

  it('treats a throwing deploy hook (network error, timeout) as a failure', async () => {
    const res = await createHandler(
      deps({
        callDeployHook: async () => {
          throw new Error('timeout');
        },
      }),
    )(post());
    expect(res.status).toBe(502);
    expect(calls.at(-1)?.args).toEqual({ rebuild_id: 7, succeeded: false });
  });

  it('rejects calls without a bearer token before touching the database', async () => {
    const res = await createHandler(deps())(post({ origin: ORIGIN }));
    expect(res.status).toBe(401);
    expect(calls).toEqual([]);
    expect(hookCalls).toBe(0);
  });

  it('rejects non-admins (42501) with 403 and never calls the hook', async () => {
    replies['claim_site_rebuild'] = { data: null, error: { code: '42501', message: 'nope' } };
    const res = await createHandler(deps())(post());
    expect(res.status).toBe(403);
    expect(hookCalls).toBe(0);
  });

  it('maps an invalid or expired token to 401', async () => {
    replies['claim_site_rebuild'] = {
      data: null,
      error: { code: 'PGRST301', message: 'JWT expired' },
    };
    expect((await createHandler(deps())(post())).status).toBe(401);
  });

  it('answers 500 without details on unexpected database errors', async () => {
    replies['claim_site_rebuild'] = {
      data: null,
      error: { code: 'XX000', message: 'secret detail' },
    };
    const res = await createHandler(deps())(post());
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('secret detail');
  });

  it('only accepts POST', async () => {
    const res = await createHandler(deps())(
      new Request('https://x.supabase.co/functions/v1/trigger-rebuild', { method: 'GET' }),
    );
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('POST, OPTIONS');
  });

  it('answers the CORS preflight for allowed origins only', async () => {
    const preflight = (origin: string) =>
      createHandler(deps())(
        new Request('https://x.supabase.co/functions/v1/trigger-rebuild', {
          method: 'OPTIONS',
          headers: { origin, 'access-control-request-method': 'POST' },
        }),
      );
    const ok = await preflight(ORIGIN);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(ok.headers.get('access-control-allow-headers')).toContain('authorization');
    expect(ok.headers.get('vary')).toBe('Origin');

    const evil = await preflight('https://evil.example');
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('parseAllowedOrigins', () => {
  it('keeps well-formed origins only', () => {
    expect(
      parseAllowedOrigins(
        ' https://piso-paisa.pages.dev, http://localhost:4321 ,bad, https://a.b/path',
      ),
    ).toEqual(['https://piso-paisa.pages.dev', 'http://localhost:4321']);
    expect(parseAllowedOrigins(undefined)).toEqual([]);
  });
});
