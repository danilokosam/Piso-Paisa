import { execSync } from 'node:child_process';

export interface LocalSupabase {
  url: string;
  anonKey: string;
  /** Well-known LOCAL development key: test setup only, never used by the application. */
  serviceKey: string;
}

/** Reads the credentials of the local stack (`bunx supabase start`). Refuses remote URLs. */
export function localSupabase(): LocalSupabase {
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
    throw new Error(`Refusing to run destructive tests against a non-local URL: ${url}`);
  }
  return { url, anonKey, serviceKey };
}
