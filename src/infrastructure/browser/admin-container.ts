import { createClient } from '@supabase/supabase-js';
import { createBrowserWebpCompressor } from '../../adapters/image/browser-webp-compressor';
import { EdgeFunctionRebuildTrigger } from '../../adapters/supabase/edge-function-rebuild-trigger';
import { SupabaseApartmentRepository } from '../../adapters/supabase/supabase-apartment-repository';
import { SupabaseAuthGateway } from '../../adapters/supabase/supabase-auth-gateway';
import { SupabaseImageStorage } from '../../adapters/supabase/supabase-image-storage';
import { type AdminUseCases, createAdminUseCases } from '../../application/admin-use-cases';
import type { AuthGateway } from '../../ports/auth-gateway';
import type { ImageCompressor } from '../../ports/image-compressor';
import { parseBrowserEnv } from '../env';

/**
 * Composition root of the admin panel (browser). Uses ONLY the public anon key: what the
 * signed-in user may do is decided by Row Level Security and the admins table (ADR 0009).
 */
export interface AdminContainer {
  auth: AuthGateway;
  admin: AdminUseCases;
  compressor: ImageCompressor;
  photoUrl(path: string): string;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** 4 unbiased random characters for slugs (BR-43). */
export function randomSuffix(): string {
  const out: string[] = [];
  while (out.length < 4) {
    const [byte = 255] = crypto.getRandomValues(new Uint8Array(1));
    if (byte < 252) out.push(ALPHABET[byte % 36] ?? 'a'); // 252 = 36 × 7: no modulo bias
  }
  return out.join('');
}

let container: AdminContainer | null | undefined;

/** Null when the site was built without a database (fixtures): the panel is disabled. */
export function getAdminContainer(): AdminContainer | null {
  if (container !== undefined) return container;
  const env = parseBrowserEnv({
    PUBLIC_SUPABASE_URL: import.meta.env.PUBLIC_SUPABASE_URL,
    PUBLIC_SUPABASE_ANON_KEY: import.meta.env.PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!env) return (container = null);

  const client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'piso-paisa-admin' },
  });
  const images = new SupabaseImageStorage(client);
  container = {
    auth: new SupabaseAuthGateway(client),
    admin: createAdminUseCases({
      apartments: new SupabaseApartmentRepository(client),
      images,
      rebuild: new EdgeFunctionRebuildTrigger(client),
      randomSuffix,
    }),
    compressor: createBrowserWebpCompressor(),
    photoUrl: (path) => images.publicUrl(path),
  };
  return container;
}
