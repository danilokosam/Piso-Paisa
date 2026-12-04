import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { inject } from 'vitest';

const NO_SESSION = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export const config = () => inject('supabase');

export const anonClient = (): SupabaseClient =>
  createClient(config().url, config().anonKey, NO_SESSION);

/** Local-only superuser client for setup and teardown. Bypasses RLS. */
export const serviceClient = (): SupabaseClient =>
  createClient(config().url, config().serviceKey, NO_SESSION);

export const TEST_PASSWORD = 'Str0ng!Local-Test-Passw0rd';

/** Creates (or reuses) a confirmed user and returns a client signed in as them. */
export async function signedInClient(email: string, { admin }: { admin: boolean }) {
  const service = serviceClient();
  const { data: list } = await service.auth.admin.listUsers();
  let user = list.users.find((u) => u.email === email);
  if (!user) {
    const { data, error } = await service.auth.admin.createUser({
      email,
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
  }

  if (admin) {
    const { error } = await service.from('admins').upsert({ user_id: user.id });
    if (error) throw error;
  } else {
    await service.from('admins').delete().eq('user_id', user.id);
  }

  const client = createClient(config().url, config().anonKey, NO_SESSION);
  const { error } = await client.auth.signInWithPassword({ email, password: TEST_PASSWORD });
  if (error) throw error;
  return { client, userId: user.id };
}

/** Removes every listing and every stored photo. */
export async function resetData(): Promise<void> {
  const service = serviceClient();
  const { error } = await service.from('apartments').delete().not('id', 'is', null);
  if (error) throw error;

  const bucket = service.storage.from('apartment-images');
  const { data: folders } = await bucket.list('', { limit: 1000 });
  for (const folder of folders ?? []) {
    const { data: files } = await bucket.list(folder.name, { limit: 1000 });
    const paths = (files ?? []).map((f) => `${folder.name}/${f.name}`);
    if (paths.length > 0) await bucket.remove(paths);
  }
}
