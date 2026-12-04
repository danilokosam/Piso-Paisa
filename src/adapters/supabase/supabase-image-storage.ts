import type { SupabaseClient } from '@supabase/supabase-js';
import type { ImageStorage } from '../../ports/image-storage';
import { DataSourceError, ForbiddenError } from '../../ports/errors';

export const IMAGE_BUCKET = 'apartment-images';

/** Supabase Storage implementation of the `ImageStorage` port (ADR 0004, ADR 0007). */
export class SupabaseImageStorage implements ImageStorage {
  constructor(
    private readonly client: SupabaseClient,
    private readonly bucket = IMAGE_BUCKET,
  ) {}

  async upload(path: string, file: Blob): Promise<void> {
    const { error } = await this.client.storage.from(this.bucket).upload(path, file, {
      contentType: 'image/webp',
      cacheControl: '31536000', // file names are random and never reused
      upsert: false,
    });
    if (!error) return;
    const status = 'statusCode' in error ? String(error.statusCode) : '';
    if (status === '403' || /row-level security|unauthorized/i.test(error.message)) {
      throw new ForbiddenError(`upload(${path}): not allowed`);
    }
    throw new DataSourceError(`upload(${path}): ${error.message}`);
  }

  async remove(paths: readonly string[]): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await this.client.storage.from(this.bucket).remove([...paths]);
    if (error) throw new DataSourceError(`remove: ${error.message}`);
  }

  publicUrl(path: string): string {
    return this.client.storage.from(this.bucket).getPublicUrl(path).data.publicUrl;
  }
}
