export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
}

/**
 * Turns a user-selected photo into a small, metadata-free WebP (BR-51…BR-53, ADR 0007).
 * Implemented in M5 by a browser canvas adapter.
 */
export interface ImageCompressor {
  compress(file: Blob): Promise<CompressedImage>;
}
