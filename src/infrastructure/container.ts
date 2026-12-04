import { createClient } from '@supabase/supabase-js';
import { FIXTURE_APARTMENTS } from '../adapters/in-memory/fixtures';
import { InMemoryApartmentRepository } from '../adapters/in-memory/in-memory-apartment-repository';
import { InMemoryImageStorage } from '../adapters/in-memory/in-memory-image-storage';
import { SupabaseApartmentRepository } from '../adapters/supabase/supabase-apartment-repository';
import { SupabaseImageStorage } from '../adapters/supabase/supabase-image-storage';
import type { ApartmentRepository } from '../ports/apartment-repository';
import type { ImageStorage } from '../ports/image-storage';
import type { Env } from './env';

/** Where fixture photos are served from (files live in `public/fixtures/images`). */
export const FIXTURE_IMAGES_BASE = '/fixtures/images';

/** Dependencies the static build needs (read-only, public data). */
export interface BuildContainer {
  apartments: ApartmentRepository;
  images: Pick<ImageStorage, 'publicUrl'>;
}

/**
 * Composition root for build time (ADR 0003): the ONLY place that decides which
 * adapters implement the ports. The Supabase client uses the public anon key, so
 * Row Level Security limits the build to public listings.
 */
export function createBuildContainer(env: Env): BuildContainer {
  if (env.dataSource === 'fixtures') {
    return {
      apartments: new InMemoryApartmentRepository({ seed: FIXTURE_APARTMENTS }),
      images: new InMemoryImageStorage(FIXTURE_IMAGES_BASE),
    };
  }

  const client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    apartments: new SupabaseApartmentRepository(client),
    images: new SupabaseImageStorage(client),
  };
}
