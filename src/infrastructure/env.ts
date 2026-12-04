import { z } from 'zod';

/**
 * Environment configuration, validated with Zod (ADR 0011).
 *
 * Only `PUBLIC_*` variables may reach the browser. Privileged Supabase keys
 * (service_role JWTs or `sb_secret_*` keys) are rejected outright, because a
 * misconfigured deployment would otherwise publish them in the HTML bundle.
 */

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** https everywhere; plain http is tolerated only for local development. */
const secureUrl = z
  .string({ error: 'is required' })
  .trim()
  .pipe(z.url({ error: 'must be a valid URL' }))
  .refine(
    (value) => {
      const url = new URL(value);
      return (
        url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))
      );
    },
    { error: 'must use https (http is only allowed for localhost)' },
  )
  .transform((value) => value.replace(/\/+$/, ''));

function decodeJwtRole(token: string): string | undefined {
  const payload = token.split('.')[1];
  if (!payload) return undefined;
  try {
    // atob works both at build time (Node/Bun) and in the browser (admin panel).
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    return typeof json === 'object' &&
      json !== null &&
      'role' in json &&
      typeof json.role === 'string'
      ? json.role
      : undefined;
  } catch {
    return undefined;
  }
}

const JWT_PATTERN = /^[\w-]+\.[\w-]+\.[\w-]+$/;
const PUBLISHABLE_PATTERN = /^sb_publishable_[\w-]+$/;

const publicSupabaseKey = z
  .string({ error: 'is required' })
  .trim()
  .min(1, { error: 'is required' })
  .superRefine((key, ctx) => {
    if (key.startsWith('sb_secret_') || decodeJwtRole(key) === 'service_role') {
      ctx.addIssue({
        code: 'custom',
        message:
          'looks like a secret/service_role key; only the public anon/publishable key is allowed',
      });
      return;
    }
    if (
      !PUBLISHABLE_PATTERN.test(key) &&
      !(JWT_PATTERN.test(key) && decodeJwtRole(key) === 'anon')
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'must be a Supabase anon JWT or sb_publishable_ key',
      });
    }
  });

/** Colombian mobile number in E.164 format, e.g. +573001234567. Blank means not set. */
const whatsappNumber = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z
    .string()
    .regex(/^\+573\d{9}$/, { error: 'must be a Colombian mobile number like +573001234567' })
    .optional(),
);

const common = { PUBLIC_SITE_URL: secureUrl, PUBLIC_CONTACT_WHATSAPP: whatsappNumber };

const EnvSchema = z.discriminatedUnion(
  'DATA_SOURCE',
  [
    z.object({
      DATA_SOURCE: z.literal('fixtures'),
      ...common,
    }),
    z.object({
      DATA_SOURCE: z.literal('supabase'),
      ...common,
      PUBLIC_SUPABASE_URL: secureUrl,
      PUBLIC_SUPABASE_ANON_KEY: publicSupabaseKey,
    }),
  ],
  { error: 'must be "fixtures" or "supabase"' },
);

interface CommonEnv {
  siteUrl: string;
  /** Optional WhatsApp number shown on listing pages. */
  contactWhatsapp?: string;
}

export type Env =
  | (CommonEnv & { dataSource: 'fixtures' })
  | (CommonEnv & { dataSource: 'supabase'; supabaseUrl: string; supabaseAnonKey: string });

export class EnvError extends Error {
  override readonly name = 'EnvError';
}

/**
 * Parses raw environment variables into a typed configuration.
 * Throws an {@link EnvError} listing every invalid variable by name — never by value.
 */
export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = EnvSchema.safeParse(raw);

  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const name = issue.path.join('.') || 'DATA_SOURCE';
      return `  - ${name}: ${issue.message}`;
    });
    throw new EnvError(`Invalid environment configuration:\n${problems.join('\n')}`);
  }

  const env = result.data;
  const common: CommonEnv = {
    siteUrl: env.PUBLIC_SITE_URL,
    ...(env.PUBLIC_CONTACT_WHATSAPP ? { contactWhatsapp: env.PUBLIC_CONTACT_WHATSAPP } : {}),
  };
  if (env.DATA_SOURCE === 'fixtures') {
    return { ...common, dataSource: 'fixtures' };
  }
  return {
    ...common,
    dataSource: 'supabase',
    supabaseUrl: env.PUBLIC_SUPABASE_URL,
    supabaseAnonKey: env.PUBLIC_SUPABASE_ANON_KEY,
  };
}

const BrowserEnvSchema = z.object({
  PUBLIC_SUPABASE_URL: secureUrl,
  PUBLIC_SUPABASE_ANON_KEY: publicSupabaseKey,
});

export interface BrowserEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

/**
 * Public settings the admin panel needs in the browser (inlined by Vite from `PUBLIC_*`).
 * Returns null when the site has no database (fixture builds): the panel is then disabled.
 */
export function parseBrowserEnv(raw: Record<string, string | undefined>): BrowserEnv | null {
  const blank = (v: string | undefined) => v === undefined || v.trim() === '';
  if (blank(raw['PUBLIC_SUPABASE_URL']) && blank(raw['PUBLIC_SUPABASE_ANON_KEY'])) return null;

  const result = BrowserEnvSchema.safeParse(raw);
  if (!result.success) {
    const names = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new EnvError(`Invalid admin configuration:\n${names.join('\n')}`);
  }
  return {
    supabaseUrl: result.data.PUBLIC_SUPABASE_URL,
    supabaseAnonKey: result.data.PUBLIC_SUPABASE_ANON_KEY,
  };
}
