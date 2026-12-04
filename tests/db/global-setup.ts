import type { TestProject } from 'vitest/node';
import { localSupabase } from '../support/local-supabase';

/**
 * Reads the LOCAL Supabase stack credentials (`supabase start` must be running).
 * The service-role key used here is the well-known local development key; it is only
 * used by tests to create users and reset data, never by the application.
 */
export default function setup(project: TestProject): void {
  project.provide('supabase', localSupabase());
}

declare module 'vitest' {
  export interface ProvidedContext {
    supabase: { url: string; anonKey: string; serviceKey: string };
  }
}
