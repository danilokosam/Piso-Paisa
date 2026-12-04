import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { DataSourceError, ForbiddenError } from '../../ports/errors';
import type {
  RebuildRecord,
  RebuildRequestResult,
  SiteRebuildTrigger,
} from '../../ports/site-rebuild-trigger';

/** Calls the `trigger-rebuild` Edge Function with the signed-in admin's session (ADR 0010). */

const ResponseSchema = z.discriminatedUnion('outcome', [
  z.object({ outcome: z.literal('triggered') }),
  z.object({ outcome: z.literal('throttled'), retryAfter: z.number().int().nonnegative() }),
]);

const RecordSchema = z.object({
  outcome: z.enum(['pending', 'triggered', 'throttled', 'failed']),
  requested_at: z.iso.datetime({ offset: true }),
});

export class EdgeFunctionRebuildTrigger implements SiteRebuildTrigger {
  constructor(private readonly client: SupabaseClient) {}

  async request(): Promise<RebuildRequestResult> {
    const { data, error } = await this.client.functions.invoke('trigger-rebuild', {
      method: 'POST',
    });
    if (error) {
      const status = error instanceof FunctionsHttpError ? (error.context as Response).status : 0;
      if (status === 401 || status === 403) throw new ForbiddenError('not allowed to publish');
      throw new DataSourceError(`rebuild request failed (${status || 'network'})`);
    }
    const parsed = ResponseSchema.safeParse(data);
    if (!parsed.success) throw new DataSourceError('unexpected trigger-rebuild response');
    return parsed.data;
  }

  async latest(): Promise<RebuildRecord | null> {
    const { data, error } = await this.client
      .from('site_rebuilds')
      .select('outcome, requested_at')
      .order('requested_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new DataSourceError(error.message);
    if (!data) return null;
    const row = RecordSchema.parse(data);
    return { outcome: row.outcome, requestedAt: new Date(row.requested_at) };
  }
}
