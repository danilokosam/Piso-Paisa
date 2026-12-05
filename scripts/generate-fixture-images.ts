/**
 * Generates placeholder WebP photos for the fixture dataset into src/assets/fixtures/images.
 * Run with: bun scripts/generate-fixture-images.ts
 * Output is committed so builds and e2e tests need no network.
 */
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { FIXTURE_APARTMENTS, FIXTURE_PHOTO_ALIASES } from '../src/adapters/in-memory/fixtures';

const OUT = join(import.meta.dirname, '..', 'src', 'assets', 'fixtures', 'images');
const PALETTE = ['#0f766e', '#1d4ed8', '#b45309', '#7c3aed', '#be123c', '#15803d', '#0369a1'];

for (const [index, apartment] of FIXTURE_APARTMENTS.entries()) {
  for (const [n, image] of apartment.images.entries()) {
    if (FIXTURE_PHOTO_ALIASES.has(image.path)) continue; // demo extras reuse existing photos
    const color = PALETTE[(index + n) % PALETTE.length];
    const label = `${apartment.neighborhood} · ${n + 1}/${apartment.images.length}`
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${image.width}" height="${image.height}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#f8fafc"/>
  </linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <text x="50%" y="50%" font-family="sans-serif" font-size="72" fill="#ffffff" text-anchor="middle">${label}</text>
  <text x="50%" y="62%" font-family="sans-serif" font-size="40" fill="#ffffff" text-anchor="middle">Foto de ejemplo · Piso-Paisa</text>
</svg>`;
    const file = join(OUT, image.path);
    await mkdir(dirname(file), { recursive: true });
    await sharp(Buffer.from(svg)).webp({ quality: 70 }).toFile(file);
  }
}
console.warn('Fixture images written to', OUT);
