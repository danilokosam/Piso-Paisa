/**
 * File storage port for listing photos (ADR 0004, BR-56).
 * Paths are always `<listingId>/<uuid>.webp`, already validated by the domain.
 */
export interface ImageStorage {
  /** @throws {ForbiddenError} when the caller may not write. */
  upload(path: string, file: Blob): Promise<void>;
  /** Removes files; missing files are ignored. */
  remove(paths: readonly string[]): Promise<void>;
  /** Public URL used at build time to fetch and optimize the photo (ADR 0008). */
  publicUrl(path: string): string;
}
