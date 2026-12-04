import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryApartmentRepository } from '../../../src/adapters/in-memory/in-memory-apartment-repository';
import { InMemoryImageStorage } from '../../../src/adapters/in-memory/in-memory-image-storage';
import { createAdminUseCases, type AdminUseCases } from '../../../src/application/admin-use-cases';
import { ConflictError, ForbiddenError } from '../../../src/ports/errors';
import type { RebuildRecord, SiteRebuildTrigger } from '../../../src/ports/site-rebuild-trigger';
import { imagePath, LISTING_ID, validInput } from '../../fixtures/apartment-input';

const OTHER_ID = '9b1c2d3e-4f50-4a6b-8c7d-8e9f0a1b2c3d';
const photo = () => new Blob([new Uint8Array(10)], { type: 'image/webp' });
const upload = (n: number) => ({ path: imagePath(n), blob: photo() });

let repo: InMemoryApartmentRepository;
let storage: InMemoryImageStorage;
let rebuild: SiteRebuildTrigger & { calls: number; record: RebuildRecord | null };
let admin: AdminUseCases;
let suffixes: string[];

beforeEach(() => {
  repo = new InMemoryApartmentRepository();
  storage = new InMemoryImageStorage('https://cdn.test');
  rebuild = {
    calls: 0,
    record: null,
    request: async () => {
      rebuild.calls++;
      return { outcome: 'triggered' };
    },
    latest: async () => rebuild.record,
  };
  suffixes = ['a1b2', 'c3d4', 'e5f6', 'g7h8'];
  admin = createAdminUseCases({
    apartments: repo,
    images: storage,
    rebuild,
    randomSuffix: () => suffixes.shift() ?? 'zzzz',
  });
});

async function createDefault(overrides: Record<string, unknown> = {}) {
  const result = await admin.save({
    mode: 'create',
    id: LISTING_ID,
    input: validInput(overrides),
    uploads: [upload(1)],
  });
  if (!result.ok) throw new Error(`setup failed: ${result.error}`);
  return result.value;
}

describe('save — create', () => {
  it('uploads the photos, stores the listing with a slug and requests ONE rebuild (BR-84)', async () => {
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput({
        images: [
          { path: imagePath(1), width: 1600, height: 1067 },
          { path: imagePath(2), width: 1600, height: 1067 },
        ],
      }),
      uploads: [upload(1), upload(2)],
    });

    expect(result).toMatchObject({ ok: true, warnings: [] });
    if (!result.ok) return;
    expect(result.value.slug).toBe('apartamento-en-laureles-con-balcon-medellin-a1b2');
    expect(storage.has(imagePath(1)) && storage.has(imagePath(2))).toBe(true);
    expect(await repo.findById(LISTING_ID)).not.toBeNull();
    expect(rebuild.calls).toBe(1);
  });

  it('reports field errors and touches nothing when the input is invalid (BR-83)', async () => {
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput({ salePrice: undefined, neighborhood: '' }),
      uploads: [upload(1)],
    });

    expect(result).toMatchObject({
      ok: false,
      error: 'save.invalid',
      fieldErrors: { salePrice: 'apartment.priceRequired', neighborhood: 'field.tooShort' },
    });
    expect(storage.has(imagePath(1))).toBe(false);
    expect(rebuild.calls).toBe(0);
  });

  it('rejects photos that were not uploaded in this save (no foreign paths)', async () => {
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput(),
      uploads: [],
    });
    expect(result).toMatchObject({ ok: false, fieldErrors: { 'images.0': 'image.notUploaded' } });
  });

  it('rejects uploads outside the listing folder (BR-56)', async () => {
    const foreign = `${OTHER_ID}/00000000-0000-4000-8000-000000000001.webp`;
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput({ images: [{ path: foreign, width: 10, height: 10 }] }),
      uploads: [{ path: foreign, blob: photo() }],
    });
    expect(result).toMatchObject({ ok: false, fieldErrors: { 'images.0': 'image.wrongFolder' } });
  });

  it('only allows new listings as draft or available (BR-60)', async () => {
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput({ status: 'sold' }),
      uploads: [upload(1)],
    });
    expect(result).toMatchObject({ ok: false, fieldErrors: { status: 'status.notAllowed' } });
  });

  it('retries with another slug suffix on a slug collision', async () => {
    await createDefault();
    const result = await admin.save({
      mode: 'create',
      id: OTHER_ID,
      input: validInput({ images: [], status: 'draft' }),
      uploads: [],
    });
    expect(result.ok && result.value.slug.endsWith('-c3d4')).toBe(true);
  });

  it('removes the uploaded photos when the database write fails (compensation)', async () => {
    vi.spyOn(repo, 'create').mockRejectedValue(new ForbiddenError('rls'));
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput(),
      uploads: [upload(1)],
    });

    expect(result).toEqual({ ok: false, error: 'auth.forbidden' });
    expect(storage.has(imagePath(1))).toBe(false);
    expect(rebuild.calls).toBe(0);
  });

  it('removes already-uploaded photos when a later upload fails', async () => {
    const real = storage.upload.bind(storage);
    vi.spyOn(storage, 'upload').mockImplementation(async (path, blob) => {
      if (path === imagePath(2)) throw new Error('network');
      return real(path, blob);
    });
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput({
        images: [
          { path: imagePath(1), width: 10, height: 10 },
          { path: imagePath(2), width: 10, height: 10 },
        ],
      }),
      uploads: [upload(1), upload(2)],
    });

    expect(result).toEqual({ ok: false, error: 'save.uploadFailed' });
    expect(storage.has(imagePath(1))).toBe(false);
    expect(await repo.findById(LISTING_ID)).toBeNull();
  });

  it('reports upload progress', async () => {
    const progress = vi.fn();
    await admin.save(
      { mode: 'create', id: LISTING_ID, input: validInput(), uploads: [upload(1)] },
      { onProgress: progress },
    );
    expect(progress.mock.calls).toEqual([
      [0, 1],
      [1, 1],
    ]);
  });

  it('still succeeds, with a warning, when the rebuild request fails', async () => {
    rebuild.request = async () => {
      throw new Error('edge function down');
    };
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput(),
      uploads: [upload(1)],
    });
    expect(result).toMatchObject({ ok: true, warnings: ['rebuild.failed'] });
  });

  it('gives up after repeated slug collisions', async () => {
    vi.spyOn(repo, 'create').mockRejectedValue(new ConflictError('slug'));
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput(),
      uploads: [upload(1)],
    });
    expect(result).toEqual({ ok: false, error: 'save.conflict' });
  });
});

describe('save — update', () => {
  it('keeps existing photos, adds new ones and deletes the ones removed from the form', async () => {
    await createDefault({ images: [{ path: imagePath(1), width: 10, height: 10 }] });
    rebuild.calls = 0;

    const result = await admin.save({
      mode: 'update',
      id: LISTING_ID,
      input: validInput({ images: [{ path: imagePath(2), width: 10, height: 10 }] }),
      uploads: [upload(2)],
    });

    expect(result.ok).toBe(true);
    expect(storage.has(imagePath(1))).toBe(false);
    expect(storage.has(imagePath(2))).toBe(true);
    expect(rebuild.calls).toBe(1);
  });

  it('keeps the slug stable (BR-43)', async () => {
    const created = await createDefault();
    const result = await admin.save({
      mode: 'update',
      id: LISTING_ID,
      input: validInput({ title: { es: 'Un título completamente distinto' } }),
      uploads: [],
    });
    expect(result.ok && result.value.slug).toBe(created.slug);
  });

  it('validates status changes against the transition rules (BR-60…BR-63)', async () => {
    await createDefault({ status: 'draft' });
    const result = await admin.save({
      mode: 'update',
      id: LISTING_ID,
      input: validInput({ status: 'sold' }),
      uploads: [],
    });
    expect(result).toMatchObject({ ok: false, fieldErrors: { status: 'status.notAllowed' } });
  });

  it('fails for a listing that does not exist', async () => {
    const result = await admin.save({
      mode: 'update',
      id: OTHER_ID,
      input: validInput(),
      uploads: [],
    });
    expect(result).toEqual({ ok: false, error: 'save.notFound' });
  });

  it('warns but succeeds when old photos cannot be cleaned up', async () => {
    await createDefault();
    vi.spyOn(storage, 'remove').mockRejectedValue(new Error('storage down'));
    const result = await admin.save({
      mode: 'update',
      id: LISTING_ID,
      input: validInput({ images: [{ path: imagePath(2), width: 10, height: 10 }] }),
      uploads: [upload(2)],
    });
    expect(result).toMatchObject({ ok: true, warnings: ['photos.cleanupFailed'] });
  });
});

describe('changeStatus', () => {
  it('applies an allowed transition and requests a rebuild', async () => {
    await createDefault();
    rebuild.calls = 0;
    const result = await admin.changeStatus(LISTING_ID, 'sold');
    expect(result.ok && result.value.status).toBe('sold');
    expect(rebuild.calls).toBe(1);
  });

  it('refuses forbidden transitions with the domain reason (BR-62)', async () => {
    await createDefault();
    expect(await admin.changeStatus(LISTING_ID, 'rented')).toEqual({
      ok: false,
      error: 'status.rentedRequiresRentPrice',
    });
    expect(await admin.changeStatus(LISTING_ID, 'available')).toEqual({
      ok: false,
      error: 'status.unchanged',
    });
  });

  it('can always unpublish to draft (BR-66)', async () => {
    await createDefault();
    const result = await admin.changeStatus(LISTING_ID, 'draft');
    expect(result.ok).toBe(true);
  });

  it('fails for an unknown listing', async () => {
    expect(await admin.changeStatus(OTHER_ID, 'draft')).toEqual({
      ok: false,
      error: 'save.notFound',
    });
  });
});

describe('remove (BR-64)', () => {
  it('deletes the listing and its photos, then requests a rebuild', async () => {
    await createDefault();
    rebuild.calls = 0;
    const result = await admin.remove(LISTING_ID);
    expect(result).toEqual({ ok: true, value: undefined, warnings: [] });
    expect(await repo.findById(LISTING_ID)).toBeNull();
    expect(storage.has(imagePath(1))).toBe(false);
    expect(rebuild.calls).toBe(1);
  });

  it('deletes the listing even if the photos cannot be removed (warning only)', async () => {
    await createDefault();
    vi.spyOn(storage, 'remove').mockRejectedValue(new Error('down'));
    const result = await admin.remove(LISTING_ID);
    expect(result).toMatchObject({ ok: true, warnings: ['photos.cleanupFailed'] });
    expect(await repo.findById(LISTING_ID)).toBeNull();
  });

  it('maps permission errors', async () => {
    await createDefault();
    vi.spyOn(repo, 'delete').mockRejectedValue(new ForbiddenError('rls'));
    expect(await admin.remove(LISTING_ID)).toEqual({ ok: false, error: 'auth.forbidden' });
  });
});

describe('list', () => {
  it('returns every listing, including drafts', async () => {
    await createDefault({ status: 'draft' });
    const result = await admin.list();
    expect(result.ok && result.value.map((a) => a.id)).toEqual([LISTING_ID]);
  });
});

describe('find', () => {
  it('returns a listing by id, including drafts', async () => {
    await createDefault({ status: 'draft' });
    const result = await admin.find(LISTING_ID);
    expect(result.ok && result.value.id).toBe(LISTING_ID);
  });

  it('reports unknown listings', async () => {
    expect(await admin.find(OTHER_ID)).toEqual({ ok: false, error: 'save.notFound' });
  });

  it('maps data source failures', async () => {
    vi.spyOn(repo, 'findById').mockRejectedValue(new Error('down'));
    expect(await admin.find(LISTING_ID)).toEqual({ ok: false, error: 'save.failed' });
  });
});

describe('publishing (BR-84, BR-85)', () => {
  it('warns when the rebuild was throttled, so the admin can publish again', async () => {
    rebuild.request = async () => ({ outcome: 'throttled', retryAfter: 12 });
    const result = await admin.save({
      mode: 'create',
      id: LISTING_ID,
      input: validInput(),
      uploads: [upload(1)],
    });
    expect(result).toMatchObject({ ok: true, warnings: ['rebuild.throttled'] });
  });

  it('publish() requests one rebuild and returns its outcome', async () => {
    expect(await admin.publish()).toEqual({
      ok: true,
      value: { outcome: 'triggered' },
      warnings: [],
    });
    expect(rebuild.calls).toBe(1);
  });

  it('publish() passes the cool-down through', async () => {
    rebuild.request = async () => ({ outcome: 'throttled', retryAfter: 7 });
    expect(await admin.publish()).toMatchObject({
      ok: true,
      value: { outcome: 'throttled', retryAfter: 7 },
    });
  });

  it('publish() fails with rebuild.failed, or auth.forbidden for non-admins', async () => {
    rebuild.request = async () => {
      throw new Error('down');
    };
    expect(await admin.publish()).toEqual({ ok: false, error: 'rebuild.failed' });
    rebuild.request = async () => {
      throw new ForbiddenError('no');
    };
    expect(await admin.publish()).toEqual({ ok: false, error: 'auth.forbidden' });
  });

  it('publishState() reads the latest rebuild record', async () => {
    const now = new Date('2026-12-05T12:00:00Z');
    rebuild.record = { outcome: 'triggered', requestedAt: new Date('2026-12-05T11:59:00Z') };
    expect(await admin.publishState(now)).toEqual({
      kind: 'publishing',
      since: rebuild.record.requestedAt,
    });
    rebuild.latest = async () => {
      throw new Error('offline');
    };
    expect(await admin.publishState(now)).toEqual({ kind: 'unknown' });
  });
});
