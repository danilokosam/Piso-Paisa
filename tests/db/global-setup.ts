import { execSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

/**
 * Reads the LOCAL Supabase stack credentials (`supabase start` must be running).
 * The service-role key used here is the well-known local development key; it is only
 * used by tests to create users and reset data, never by the application.
 */
export default function setup(project: TestProject): void {
  let raw: string;
  try {
    raw = execSync('bunx supabase status -o json', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    throw new Error('Local Supabase is not running. Start it with: bunx supabase start');
  }

  const status = JSON.parse(raw.slice(raw.indexOf('{'))) as Record<string, string>;
  const url = status['API_URL'];
  const anonKey = status['PUBLISHABLE_KEY'] ?? status['ANON_KEY'];
  const serviceKey = status['SECRET_KEY'] ?? status['SERVICE_ROLE_KEY'];
  if (!url || !anonKey || !serviceKey) {
    throw new Error(`Unexpected "supabase status" output keys: ${Object.keys(status).join(', ')}`);
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
    throw new Error(`Refusing to run destructive DB tests against a non-local URL: ${url}`);
  }

  project.provide('supabase', { url, anonKey, serviceKey });
}

declare module 'vitest' {
  export interface ProvidedContext {
    supabase: { url: string; anonKey: string; serviceKey: string };
  }
}
