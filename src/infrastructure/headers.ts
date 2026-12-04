/**
 * `public/_headers` is a template: the admin CSP must allow the Supabase project
 * (`connect-src`, `img-src`), which is only known at build time. The build replaces this
 * token with the project's origin (astro.config.ts), or removes it for fixture builds.
 */
export const SUPABASE_ORIGIN_TOKEN = '{{SUPABASE_ORIGIN}}';

const SAFE_ORIGIN = /^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/;

export function renderHeaders(template: string, supabaseUrl: string | undefined): string {
  if (supabaseUrl === undefined) {
    return template
      .replaceAll(` ${SUPABASE_ORIGIN_TOKEN}`, '')
      .replaceAll(SUPABASE_ORIGIN_TOKEN, '');
  }
  let origin: string;
  try {
    origin = new URL(supabaseUrl).origin;
  } catch {
    throw new Error('Invalid Supabase URL for the admin CSP');
  }
  // Defense in depth: nothing but a bare origin may ever reach the CSP.
  if (!SAFE_ORIGIN.test(origin)) throw new Error('Invalid Supabase origin for the admin CSP');
  return template.replaceAll(SUPABASE_ORIGIN_TOKEN, origin);
}
