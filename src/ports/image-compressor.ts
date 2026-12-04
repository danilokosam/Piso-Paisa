import type { InputFileProblem } from '../domain/image/image-rules';

export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Turns a user-selected photo into a small, metadata-free WebP (BR-51…BR-53, ADR 0007).
 * Implemented by the browser adapter in `src/adapters/image/`.
 */
export interface ImageCompressor {
  compress(file: Blob): Promise<CompressedImage>;
}

export type ImageCompressionProblem =
  | InputFileProblem
  /** The browser cannot read this file (corrupt, or HEIC outside Safari). */
  | 'image.decodeFailed'
  /** No WebP encoder produced a valid result. */
  | 'image.encodeFailed'
  /** Even the smallest allowed size stays above the 200 KB target (BR-52). */
  | 'image.cannotCompress';

/** Carries an i18n key the admin UI can show; never the file name or contents. */
export class ImageCompressionError extends Error {
  override readonly name = 'ImageCompressionError';
  constructor(
    readonly reason: ImageCompressionProblem,
    options?: ErrorOptions,
  ) {
    super(reason, options);
  }
}
