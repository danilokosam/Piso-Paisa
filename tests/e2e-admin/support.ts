import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { toWriteRow } from '../../src/adapters/supabase/apartment-row';
import { ApartmentInputSchema } from '../../src/domain/apartment/schema';
import { localSupabase } from '../support/local-supabase';

const supabase = localSupabase();
export const BUCKET = 'apartment-images';
export const PASSWORD = 'Str0ng!Admin-E2E-Passw0rd';
export const ADMIN_EMAIL = 'admin-e2e@piso-paisa.test';
export const VISITOR_EMAIL = 'visitor-e2e@piso-paisa.test';

/** Local superuser client for setup and assertions (bypasses RLS). */
export const service: SupabaseClient = createClient(supabase.url, supabase.serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export async function ensureUser(email: string, { admin }: { admin: boolean }): Promise<string> {
  const { data: list } = await service.auth.admin.listUsers();
  let user = list.users.find((u) => u.email === email);
  if (!user) {
    const { data, error } = await service.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    user = data.user;
  }
  if (admin) await service.from('admins').upsert({ user_id: user.id });
  else await service.from('admins').delete().eq('user_id', user.id);
  return user.id;
}

export async function resetData(): Promise<void> {
  await service.from('site_rebuilds').delete().gte('id', 0);
  await service.from('apartments').delete().not('id', 'is', null);
  const bucket = service.storage.from(BUCKET);
  const { data: folders } = await bucket.list('', { limit: 1000 });
  for (const folder of folders ?? []) {
    const { data: files } = await bucket.list(folder.name, { limit: 1000 });
    const paths = (files ?? []).map((f) => `${folder.name}/${f.name}`);
    if (paths.length > 0) await bucket.remove(paths);
  }
}

export async function storedFiles(listingId: string): Promise<string[]> {
  const { data } = await service.storage.from(BUCKET).list(listingId, { limit: 100 });
  return (data ?? []).map((f) => `${listingId}/${f.name}`).sort();
}

/** A real camera-like JPEG for the file picker. */
export async function cameraPhoto(color: string, width = 3000, height = 2000): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: color } })
    .jpeg({ quality: 90 })
    .toBuffer();
}

/** Inserts a listing with real photos directly (setup for edit/delete journeys). */
export async function seedListing(overrides: Record<string, unknown> = {}) {
  const id = randomUUID();
  const images = [];
  for (const n of [1, 2]) {
    const path = `${id}/${randomUUID()}.webp`;
    const webp = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#2a9d8f' },
    })
      .webp()
      .toBuffer();
    const { error } = await service.storage
      .from(BUCKET)
      .upload(path, webp, { contentType: 'image/webp' });
    if (error) throw error;
    images.push({ path, width: 800, height: 600, altEs: `Foto ${n}` });
  }
  const input = ApartmentInputSchema.parse({
    title: { es: 'Apartamento de prueba en Envigado' },
    description: { es: 'Descripción suficientemente larga para pasar la validación del dominio.' },
    salePrice: 390_000_000,
    municipalityId: 'envigado',
    neighborhood: 'Zúñiga',
    stratum: 4,
    areaM2: 70,
    bedrooms: 2,
    bathrooms: 2,
    parkingSpots: 1,
    images,
    status: 'available',
    ...overrides,
  });
  const slug = `apartamento-de-prueba-envigado-${id.slice(0, 4)}`;
  const { error } = await service.from('apartments').insert({ id, slug, ...toWriteRow(input) });
  if (error) throw error;
  return { id, slug, images };
}

export async function signIn(page: Page, email = ADMIN_EMAIL): Promise<void> {
  await page.goto('/admin/');
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

export function dashboardHeading(page: Page) {
  return page.getByRole('heading', { level: 1, name: 'Apartamentos', exact: true });
}

export async function signInAsAdmin(page: Page): Promise<void> {
  await signIn(page);
  await expect(dashboardHeading(page)).toBeVisible();
}

/** Fails the test on any console error, including CSP violations. */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

type RebuildOutcome = 'pending' | 'triggered' | 'throttled' | 'failed';

/** Records a past rebuild request, as the Edge Function would. */
export async function recordRebuild(outcome: RebuildOutcome, secondsAgo = 0): Promise<void> {
  const requested_at = new Date(Date.now() - secondsAgo * 1000).toISOString();
  const { error } = await service.from('site_rebuilds').insert({ outcome, requested_at });
  if (error) throw error;
}

export type RebuildReply = 'triggered' | 'failed' | { throttled: number };

/**
 * Stands in for the `trigger-rebuild` Edge Function (tested on its own in tests/functions):
 * answers like it and records the outcome in `site_rebuilds`. Returns the call counter.
 */
export async function stubRebuild(
  page: Page,
  reply: RebuildReply = 'triggered',
): Promise<{ calls: number }> {
  const counter = { calls: 0 };
  await page.route('**/functions/v1/trigger-rebuild', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204 });
    counter.calls++;
    if (reply === 'triggered') {
      await recordRebuild('triggered');
      return route.fulfill({ json: { outcome: 'triggered' } });
    }
    if (reply === 'failed') {
      await recordRebuild('failed');
      return route.fulfill({ status: 502, json: { outcome: 'failed' } });
    }
    await recordRebuild('throttled');
    return route.fulfill({ json: { outcome: 'throttled', retryAfter: reply.throttled } });
  });
  return counter;
}
