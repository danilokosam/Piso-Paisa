/**
 * Photo rules shared by the browser compressor, the admin form and the build (BR-51…BR-53,
 * ADR 0007, ADR 0008). Pure functions: no DOM, no I/O.
 */

export const IMAGE_LIMITS = Object.freeze({
  /** BR-51: stored photos are at most this wide. */
  maxWidth: 1600,
  /** Matches the `height` bound of ApartmentImageSchema. */
  maxHeight: 10_000,
  /** BR-52: target size of a compressed photo. */
  targetBytes: 200 * 1024,
  /** Bucket limit (supabase migration): anything bigger is rejected server-side. */
  bucketMaxBytes: 300 * 1024,
  /** BR-53: largest file the admin may select. */
  maxInputBytes: 25 * 1024 * 1024,
  initialQuality: 0.8,
  minQuality: 0.6,
  qualityStep: 0.05,
  widthStep: 0.85,
  /** Below this width a photo is no longer useful in a listing. */
  minWidth: 480,
});

/** BR-53: formats the browser may be able to decode. HEIC/HEIF only where supported. */
export const ACCEPTED_INPUT_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const);

export type InputFileProblem = 'image.unsupportedType' | 'image.tooLarge' | 'image.empty';

export function checkInputFile(file: {
  type: string;
  size: number;
}): { ok: true } | { ok: false; reason: InputFileProblem } {
  if (!(ACCEPTED_INPUT_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, reason: 'image.unsupportedType' };
  }
  if (file.size <= 0) return { ok: false, reason: 'image.empty' };
  if (file.size > IMAGE_LIMITS.maxInputBytes) return { ok: false, reason: 'image.tooLarge' };
  return { ok: true };
}

export interface Dimensions {
  width: number;
  height: number;
}

/** Scales down (never up) so the photo fits `maxWidth` and the stored height limit. */
export function fitWithin(width: number, height: number, maxWidth: number): Dimensions {
  const scale = Math.min(1, maxWidth / width, IMAGE_LIMITS.maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export interface CompressionAttempt extends Dimensions {
  quality: number;
}

/**
 * BR-52 quality/size ladder: quality 0.8 → 0.6 in 0.05 steps at full size, then the width
 * shrinks 15% per step at quality 0.6 until it would drop below a useful width.
 */
export function* compressionAttempts(
  sourceWidth: number,
  sourceHeight: number,
): Generator<CompressionAttempt> {
  const L = IMAGE_LIMITS;
  const base = fitWithin(sourceWidth, sourceHeight, L.maxWidth);

  const steps = Math.round((L.initialQuality - L.minQuality) / L.qualityStep);
  for (let i = 0; i <= steps; i++) {
    const quality = Math.round((L.initialQuality - i * L.qualityStep) * 100) / 100;
    yield { ...base, quality };
  }

  let width = base.width;
  for (;;) {
    width = Math.round(width * L.widthStep);
    if (width < L.minWidth) return;
    yield { ...fitWithin(base.width, base.height, width), quality: L.minQuality };
  }
}

/** Standard responsive widths (ADR 0008), never larger than the original. */
const STANDARD_WIDTHS = [400, 800, 1200, 1600] as const;

export function responsiveWidths(originalWidth: number): number[] {
  const widths: number[] = STANDARD_WIDTHS.filter((w) => w <= originalWidth);
  if (!widths.includes(originalWidth)) widths.push(originalWidth);
  return widths;
}
