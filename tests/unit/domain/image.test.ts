import { describe, expect, it } from 'vitest';
import {
  checkInputFile,
  compressionAttempts,
  fitWithin,
  IMAGE_LIMITS,
  responsiveWidths,
} from '../../../src/domain/image/image-rules';

describe('checkInputFile (BR-53)', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])(
    'accepts %s',
    (type) => {
      expect(checkInputFile({ type, size: 5_000_000 })).toEqual({ ok: true });
    },
  );

  it.each(['image/gif', 'image/svg+xml', 'application/pdf', 'text/html', ''])(
    'rejects %j',
    (type) => {
      expect(checkInputFile({ type, size: 1000 })).toEqual({
        ok: false,
        reason: 'image.unsupportedType',
      });
    },
  );

  it('rejects files over 25 MB and empty files', () => {
    expect(checkInputFile({ type: 'image/jpeg', size: 25 * 1024 * 1024 + 1 })).toEqual({
      ok: false,
      reason: 'image.tooLarge',
    });
    expect(checkInputFile({ type: 'image/jpeg', size: 0 })).toEqual({
      ok: false,
      reason: 'image.empty',
    });
  });
});

describe('fitWithin (BR-51)', () => {
  it('scales down to the max width keeping the aspect ratio', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it('never upscales', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });

  it('caps very tall photos so they stay within the stored height limit', () => {
    const { width, height } = fitWithin(1000, 20_000, 1600);
    expect(height).toBeLessThanOrEqual(IMAGE_LIMITS.maxHeight);
    expect(width).toBe(500);
  });

  it('never returns a zero dimension', () => {
    expect(fitWithin(10_000, 1, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe('compressionAttempts (BR-52)', () => {
  const attempts = [...compressionAttempts(4000, 3000)];

  it('starts at 1600 px and quality 0.8', () => {
    expect(attempts[0]).toEqual({ width: 1600, height: 1200, quality: 0.8 });
  });

  it('then lowers quality in 0.05 steps down to 0.6', () => {
    expect(attempts.slice(0, 5).map((a) => a.quality)).toEqual([0.8, 0.75, 0.7, 0.65, 0.6]);
    expect(attempts.slice(0, 5).every((a) => a.width === 1600)).toBe(true);
  });

  it('then reduces the width by 15% per step at quality 0.6', () => {
    expect(attempts[5]).toEqual({ width: 1360, height: 1020, quality: 0.6 });
    expect(attempts[6]).toEqual({ width: 1156, height: 867, quality: 0.6 });
  });

  it('stops at a minimum useful width', () => {
    const last = attempts.at(-1);
    expect(last?.width).toBeGreaterThanOrEqual(IMAGE_LIMITS.minWidth);
    expect(attempts.length).toBeLessThan(20);
  });
});

describe('responsiveWidths (ADR 0008)', () => {
  it('uses the standard widths up to the original', () => {
    expect(responsiveWidths(1600)).toEqual([400, 800, 1200, 1600]);
  });

  it('adds the original width when it is not a standard one and never upscales', () => {
    expect(responsiveWidths(1000)).toEqual([400, 800, 1000]);
    expect(responsiveWidths(300)).toEqual([300]);
  });
});
