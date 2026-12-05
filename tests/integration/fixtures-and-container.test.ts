import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { FIXTURE_APARTMENTS, FIXTURE_PHOTO_ALIASES } from '../../src/adapters/in-memory/fixtures';
import { InMemoryApartmentRepository } from '../../src/adapters/in-memory/in-memory-apartment-repository';
import { InMemoryImageStorage } from '../../src/adapters/in-memory/in-memory-image-storage';
import { SupabaseApartmentRepository } from '../../src/adapters/supabase/supabase-apartment-repository';
import { ApartmentSchema } from '../../src/domain/apartment/schema';
import { isPublicStatus } from '../../src/domain/apartment/status';
import { findMunicipality } from '../../src/domain/location/antioquia';
import { createBuildContainer } from '../../src/infrastructure/container';

describe('fixture dataset', () => {
  it('every fixture is a valid listing', () => {
    for (const apartment of FIXTURE_APARTMENTS) {
      expect(ApartmentSchema.safeParse(apartment).success, apartment.slug).toBe(true);
    }
  });

  it('covers the cases the site must render', () => {
    const publicOnes = FIXTURE_APARTMENTS.filter((a) => isPublicStatus(a.status));
    expect(publicOnes.length).toBeGreaterThanOrEqual(6);
    expect(FIXTURE_APARTMENTS.some((a) => a.status === 'reserved')).toBe(true);
    expect(FIXTURE_APARTMENTS.some((a) => !isPublicStatus(a.status))).toBe(true);
    expect(publicOnes.some((a) => a.salePrice && a.rentPrice)).toBe(true);
    expect(publicOnes.some((a) => a.salePrice && !a.rentPrice)).toBe(true);
    expect(publicOnes.some((a) => !a.salePrice && a.rentPrice)).toBe(true);
    expect(publicOnes.some((a) => a.title.en === undefined)).toBe(true);
    expect(publicOnes.some((a) => a.customAttributes.length > 0)).toBe(true);
    expect(publicOnes.some((a) => a.showExactLocation)).toBe(true);
    const subregions = new Set(
      publicOnes.map((a) => findMunicipality(a.municipalityId)?.subregionId),
    );
    expect(subregions.size).toBeGreaterThanOrEqual(3);
  });

  it('has enough public listings to show pagination (BR-77)', () => {
    expect(
      FIXTURE_APARTMENTS.filter((a) => isPublicStatus(a.status)).length,
    ).toBeGreaterThanOrEqual(30);
  });

  it('every photo exists on disk, directly or through an alias', () => {
    const dir = join(import.meta.dirname, '../../src/assets/fixtures/images');
    for (const apartment of FIXTURE_APARTMENTS) {
      for (const image of apartment.images) {
        const file = FIXTURE_PHOTO_ALIASES.get(image.path) ?? image.path;
        expect(existsSync(join(dir, file)), `${apartment.slug}: ${file}`).toBe(true);
        expect(FIXTURE_PHOTO_ALIASES.has(file), 'aliases point at real files').toBe(false);
      }
    }
  });

  it('uses unique ids and slugs', () => {
    expect(new Set(FIXTURE_APARTMENTS.map((a) => a.id)).size).toBe(FIXTURE_APARTMENTS.length);
    expect(new Set(FIXTURE_APARTMENTS.map((a) => a.slug)).size).toBe(FIXTURE_APARTMENTS.length);
  });
});

describe('InMemoryImageStorage', () => {
  it('stores, serves and removes files', async () => {
    const storage = new InMemoryImageStorage('/fixtures/images');
    const path = 'a/b.webp';
    await storage.upload(path, new Blob(['x']));
    expect(storage.has(path)).toBe(true);
    expect(storage.publicUrl(path)).toBe('/fixtures/images/a/b.webp');
    await storage.remove([path, 'missing.webp']);
    expect(storage.has(path)).toBe(false);
  });
});

describe('createBuildContainer (composition root)', () => {
  it('wires in-memory adapters seeded with fixtures for DATA_SOURCE=fixtures', async () => {
    const container = createBuildContainer({ dataSource: 'fixtures', siteUrl: 'http://localhost' });
    expect(container.apartments).toBeInstanceOf(InMemoryApartmentRepository);
    const publicCount = FIXTURE_APARTMENTS.filter((a) => isPublicStatus(a.status)).length;
    expect(await container.apartments.listPublic()).toHaveLength(publicCount);
    expect(container.images.publicUrl('x/y.webp')).toBe('/fixtures/images/x/y.webp');
  });

  it('wires Supabase adapters for DATA_SOURCE=supabase (no network on creation)', () => {
    const container = createBuildContainer({
      dataSource: 'supabase',
      siteUrl: 'https://piso-paisa.pages.dev',
      supabaseUrl: 'https://abcd.supabase.co',
      supabaseAnonKey: 'sb_publishable_abc',
    });
    expect(container.apartments).toBeInstanceOf(SupabaseApartmentRepository);
    expect(container.images.publicUrl('x/y.webp')).toBe(
      'https://abcd.supabase.co/storage/v1/object/public/apartment-images/x/y.webp',
    );
  });
});
