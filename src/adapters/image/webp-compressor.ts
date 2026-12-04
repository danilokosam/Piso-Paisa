import {
  checkInputFile,
  type CompressionAttempt,
  compressionAttempts,
  IMAGE_LIMITS,
} from '../../domain/image/image-rules';
import {
  type CompressedImage,
  ImageCompressionError,
  type ImageCompressor,
} from '../../ports/image-compressor';

/** A decoded photo, already rotated according to its EXIF orientation. */
export interface DecodedImage {
  source: unknown;
  width: number;
  height: number;
  close(): void;
}

/** Encodes a decoded image to WebP at the given size and quality. Metadata is never copied. */
export interface WebpEncoder {
  encode(source: unknown, attempt: CompressionAttempt): Promise<Blob>;
}

export interface WebpCompressorDeps {
  decode(file: Blob): Promise<DecodedImage>;
  /** Resolved lazily, so a WASM fallback is only downloaded when needed. */
  encoder(): Promise<WebpEncoder>;
}

/**
 * Compression algorithm of ADR 0007, independent of the browser APIs (injected), so it is
 * unit-tested in Node and run for real in Playwright.
 */
export function createWebpCompressor(deps: WebpCompressorDeps): ImageCompressor {
  return {
    async compress(file: Blob): Promise<CompressedImage> {
      const check = checkInputFile(file);
      if (!check.ok) throw new ImageCompressionError(check.reason);

      let image: DecodedImage;
      try {
        image = await deps.decode(file);
      } catch (cause) {
        throw new ImageCompressionError('image.decodeFailed', { cause });
      }

      try {
        const encoder = await deps.encoder();
        // Sequential on purpose: one canvas in memory at a time (slow phones).
        for (const attempt of compressionAttempts(image.width, image.height)) {
          let blob: Blob;
          try {
            blob = await encoder.encode(image.source, attempt);
          } catch (cause) {
            throw new ImageCompressionError('image.encodeFailed', { cause });
          }
          if (blob.type !== 'image/webp') throw new ImageCompressionError('image.encodeFailed');
          if (blob.size <= IMAGE_LIMITS.targetBytes) {
            return { blob, width: attempt.width, height: attempt.height };
          }
        }
        throw new ImageCompressionError('image.cannotCompress');
      } finally {
        image.close();
      }
    },
  };
}
