// Deno entry point for the `trigger-rebuild` Edge Function. Logic and tests: ./handler.ts.
// Secrets: CLOUDFLARE_DEPLOY_HOOK_URL (Cloudflare Pages deploy hook), ALLOWED_ORIGINS (site origins).
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by the Supabase runtime.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandler, parseAllowedOrigins, rpcRebuildGateway } from './handler.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const deployHookUrl = Deno.env.get('CLOUDFLARE_DEPLOY_HOOK_URL') ?? '';

Deno.serve(
  createHandler({
    allowedOrigins: parseAllowedOrigins(Deno.env.get('ALLOWED_ORIGINS')),
    gatewayFor: (authorization) =>
      rpcRebuildGateway(
        createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: authorization } },
          auth: { persistSession: false, autoRefreshToken: false },
        }),
      ),
    callDeployHook: async () => {
      if (!deployHookUrl) return false;
      const response = await fetch(deployHookUrl, {
        method: 'POST',
        signal: AbortSignal.timeout(10_000),
      });
      await response.body?.cancel();
      return response.ok;
    },
  }),
);
