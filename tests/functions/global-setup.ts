import { spawn, type ChildProcess, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import { localSupabase } from '../support/local-supabase';

/**
 * Serves the real `trigger-rebuild` function (Deno, `supabase functions serve`) against the
 * LOCAL stack, with a fake Cloudflare deploy hook on this machine. The hook counts requests
 * at GET /hits and can be told to fail with POST /mode?fail=1.
 */

export const HOOK_PORT = 54399;
export const SITE_ORIGIN = 'http://localhost:4323';

let hook: Server | undefined;
let serve: ChildProcess | undefined;

function startHook(): Promise<void> {
  let hits = 0;
  let fail = false;
  hook = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://hook');
    if (url.pathname === '/hits') {
      res.end(JSON.stringify({ hits }));
    } else if (url.pathname === '/mode') {
      fail = url.searchParams.get('fail') === '1';
      hits = 0;
      res.end('ok');
    } else {
      hits++;
      res.statusCode = fail ? 500 : 200;
      res.end('{}');
    }
  });
  return new Promise((resolve) => hook?.listen(HOOK_PORT, '0.0.0.0', resolve));
}

async function waitForFunction(url: string): Promise<void> {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { method: 'OPTIONS', headers: { origin: SITE_ORIGIN } });
      if (res.status === 204) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error('trigger-rebuild did not start (is `supabase start` running?)');
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const supabase = localSupabase();
  project.provide('supabase', supabase);
  project.provide('hookUrl', `http://127.0.0.1:${HOOK_PORT}`);

  await startHook();
  const envFile = join(mkdtempSync(join(tmpdir(), 'piso-paisa-fn-')), 'functions.env');
  writeFileSync(
    envFile,
    `CLOUDFLARE_DEPLOY_HOOK_URL=http://host.docker.internal:${HOOK_PORT}/deploy\nALLOWED_ORIGINS=${SITE_ORIGIN}\n`,
  );
  serve = spawn(
    'bunx',
    ['supabase', 'functions', 'serve', 'trigger-rebuild', '--env-file', envFile],
    {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    },
  );
  await waitForFunction(`${supabase.url}/functions/v1/trigger-rebuild`);

  return async () => {
    serve?.kill();
    try {
      execFileSync('docker', ['rm', '-f', 'supabase_edge_runtime_Piso-Paisa'], { stdio: 'ignore' });
    } catch {
      // already gone
    }
    await new Promise((r) => hook?.close(r));
  };
}

declare module 'vitest' {
  export interface ProvidedContext {
    supabase: { url: string; anonKey: string; serviceKey: string };
    hookUrl: string;
  }
}
