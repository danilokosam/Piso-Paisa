/**
 * `trigger-rebuild` Edge Function logic (ADR 0010, BR-84). Runtime-agnostic on purpose:
 * no Deno or npm imports, so Vitest tests it and `index.ts` only wires it for Deno.
 *
 * Flow: the admin's own JWT claims a slot in the database (admin check + 30 s cool-down,
 * see the `site_rebuilds` migration), then the Cloudflare deploy hook is called and the
 * outcome recorded. The deploy hook URL is a function secret: it never reaches the browser.
 */

export type RebuildResponse =
  { outcome: 'triggered' } | { outcome: 'throttled'; retryAfter: number } | { outcome: 'failed' };

export interface Claim {
  id: number;
  outcome: 'pending' | 'throttled';
  retryAfter: number;
}

export interface RebuildGateway {
  claim(): Promise<Claim>;
  finish(id: number, succeeded: boolean): Promise<void>;
}

export interface HandlerDeps {
  /** Database access acting as the caller (their `Authorization` header). */
  gatewayFor(authorization: string): RebuildGateway;
  /** POSTs to the deploy hook; true when it accepted the request. */
  callDeployHook(): Promise<boolean>;
  allowedOrigins: readonly string[];
}

/** The part of a Supabase client the gateway needs. */
export interface RpcClient {
  rpc(
    fn: string,
    args?: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}

export class UnauthorizedError extends Error {}
export class ForbiddenError extends Error {}

const AUTH_ERROR_CODES = new Set(['PGRST301', 'PGRST302', 'PGRST303']);

function raise(error: { code?: string; message: string }): never {
  if (error.code === '42501') throw new ForbiddenError(error.message);
  if (error.code && AUTH_ERROR_CODES.has(error.code)) throw new UnauthorizedError(error.message);
  throw new Error(error.message);
}

export function rpcRebuildGateway(client: RpcClient): RebuildGateway {
  return {
    async claim() {
      const { data, error } = await client.rpc('claim_site_rebuild');
      if (error) raise(error);
      const row = (Array.isArray(data) ? data[0] : data) as
        { id: number; outcome: string; retry_after: number } | undefined;
      if (!row || (row.outcome !== 'pending' && row.outcome !== 'throttled')) {
        throw new Error('unexpected claim_site_rebuild result');
      }
      return { id: row.id, outcome: row.outcome, retryAfter: row.retry_after };
    },
    async finish(id, succeeded) {
      const { error } = await client.rpc('finish_site_rebuild', { rebuild_id: id, succeeded });
      if (error) raise(error);
    },
  };
}

const ALLOW_METHODS = 'POST, OPTIONS';
const ALLOW_HEADERS = 'authorization, x-client-info, apikey, content-type';

export function createHandler(deps: HandlerDeps): (request: Request) => Promise<Response> {
  function corsHeaders(request: Request): Headers {
    const headers = new Headers({ Vary: 'Origin' });
    const origin = request.headers.get('origin');
    if (origin && deps.allowedOrigins.includes(origin)) {
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Access-Control-Allow-Methods', ALLOW_METHODS);
      headers.set('Access-Control-Allow-Headers', ALLOW_HEADERS);
      headers.set('Access-Control-Max-Age', '600');
    }
    return headers;
  }

  function json(request: Request, status: number, body: unknown): Response {
    const headers = corsHeaders(request);
    headers.set('Content-Type', 'application/json; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    return new Response(JSON.stringify(body), { status, headers });
  }

  return async (request) => {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (request.method !== 'POST') {
      const response = json(request, 405, { error: 'method not allowed' });
      response.headers.set('Allow', ALLOW_METHODS);
      return response;
    }

    const authorization = request.headers.get('authorization') ?? '';
    if (!/^Bearer \S+$/.test(authorization)) {
      return json(request, 401, { error: 'unauthorized' });
    }

    const gateway = deps.gatewayFor(authorization);
    try {
      const claim = await gateway.claim();
      if (claim.outcome === 'throttled') {
        return json(request, 200, { outcome: 'throttled', retryAfter: claim.retryAfter });
      }

      let accepted = false;
      try {
        accepted = await deps.callDeployHook();
      } catch {
        accepted = false;
      }
      await gateway.finish(claim.id, accepted);
      return accepted
        ? json(request, 200, { outcome: 'triggered' })
        : json(request, 502, { outcome: 'failed' });
    } catch (error) {
      if (error instanceof UnauthorizedError) return json(request, 401, { error: 'unauthorized' });
      if (error instanceof ForbiddenError) return json(request, 403, { error: 'forbidden' });
      return json(request, 500, { error: 'internal error' });
    }
  };
}

/** Comma-separated origins from the `ALLOWED_ORIGINS` secret. */
export function parseAllowedOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => /^https?:\/\/[^/\s]+$/.test(o));
}
