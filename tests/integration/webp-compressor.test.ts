import { describe, expect, it, vi } from 'vitest';
import {
  createWebpCompressor,
  type DecodedImage,
  type WebpEncoder,
} from '../../src/adapters/image/webp-compressor';
import { ImageCompressionError } from '../../src/ports/image-compressor';

const KB = 1024;
const jpeg = (size = 3_000_000) => new Blob([new Uint8Array(size)], { type: 'image/jpeg' });

function decoded(width: number, height: number) {
  return {
    source: { fake: true },
    width,
    height,
    close: vi.fn<() => void>(),
  } satisfies DecodedImage;
}

/** Fake encoder whose output size is proportional to pixels × quality. */
function encoderProducing(bytesFor: (w: number, h: number, q: number) => number): WebpEncoder & {
  calls: Array<[number, number, number]>;
} {
  const calls: Array<[number, number, number]> = [];
  return {
    calls,
    async encode(_source, { width, height, quality }) {
      calls.push([width, height, quality]);
      return new Blob([new Uint8Array(bytesFor(width, height, quality))], { type: 'image/webp' });
    },
  };
}

describe('WebP compressor (ADR 0007, BR-51…BR-53)', () => {
  it('returns the first attempt: 1600 px at quality 0.8 when it is small enough', async () => {
    const image = decoded(4000, 3000);
    const encoder = encoderProducing(() => 150 * KB);
    const compressor = createWebpCompressor({
      decode: async () => image,
      encoder: async () => encoder,
    });

    const result = await compressor.compress(jpeg());

    expect(result).toMatchObject({ width: 1600, height: 1200 });
    expect(result.blob.type).toBe('image/webp');
    expect(encoder.calls).toEqual([[1600, 1200, 0.8]]);
    expect(image.close).toHaveBeenCalledOnce();
  });

  it('walks the quality/size ladder until the photo fits in 200 KB (BR-52)', async () => {
    const encoder = encoderProducing((w, _h, q) => (w === 1360 && q === 0.6 ? 190 * KB : 400 * KB));
    const compressor = createWebpCompressor({
      decode: async () => decoded(1600, 1200),
      encoder: async () => encoder,
    });

    const result = await compressor.compress(jpeg());

    expect(result.width).toBe(1360);
    expect(encoder.calls.map((c) => c[2])).toEqual([0.8, 0.75, 0.7, 0.65, 0.6, 0.6]);
  });

  it('fails when nothing fits, and still releases the decoded image', async () => {
    const image = decoded(1600, 1200);
    const compressor = createWebpCompressor({
      decode: async () => image,
      encoder: async () => encoderProducing(() => 900 * KB),
    });

    await expect(compressor.compress(jpeg())).rejects.toMatchObject({
      name: 'ImageCompressionError',
      reason: 'image.cannotCompress',
    });
    expect(image.close).toHaveBeenCalledOnce();
  });

  it.each([
    [new Blob(['<svg/>'], { type: 'image/svg+xml' }), 'image.unsupportedType'],
    [new Blob([], { type: 'image/png' }), 'image.empty'],
  ])('rejects invalid input before decoding (BR-53)', async (file, reason) => {
    const decode = vi.fn();
    const compressor = createWebpCompressor({
      decode,
      encoder: async () => encoderProducing(() => 1),
    });
    await expect(compressor.compress(file)).rejects.toMatchObject({ reason });
    expect(decode).not.toHaveBeenCalled();
  });

  it('reports photos the browser cannot decode (e.g. HEIC outside Safari)', async () => {
    const compressor = createWebpCompressor({
      decode: async () => {
        throw new DOMException('bad image', 'InvalidStateError');
      },
      encoder: async () => encoderProducing(() => 1),
    });
    const error = await compressor.compress(jpeg()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ImageCompressionError);
    expect(error).toMatchObject({ reason: 'image.decodeFailed' });
  });

  it('never returns anything that is not WebP', async () => {
    const compressor = createWebpCompressor({
      decode: async () => decoded(800, 600),
      encoder: async () => ({
        encode: async () => new Blob([new Uint8Array(10)], { type: 'image/png' }),
      }),
    });
    await expect(compressor.compress(jpeg())).rejects.toMatchObject({
      reason: 'image.encodeFailed',
    });
  });
});
