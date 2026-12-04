import type { ImageStorage } from '../../ports/image-storage';

/** In-memory `ImageStorage` for tests and fixture builds. Files are served from `baseUrl`. */
export class InMemoryImageStorage implements ImageStorage {
  readonly #files = new Map<string, Blob>();

  constructor(private readonly baseUrl: string) {}

  async upload(path: string, file: Blob): Promise<void> {
    this.#files.set(path, file);
  }

  async remove(paths: readonly string[]): Promise<void> {
    for (const path of paths) this.#files.delete(path);
  }

  publicUrl(path: string): string {
    return `${this.baseUrl}/${path}`;
  }

  has(path: string): boolean {
    return this.#files.has(path);
  }
}
