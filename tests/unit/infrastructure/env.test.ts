import { describe, expect, it } from 'vitest';
import { EnvError, parseBrowserEnv, parseEnv } from '../../../src/infrastructure/env';

const SITE = 'https://piso-paisa.pages.dev';

/** Builds a fake JWT (header.payload.signature) with the given payload. */
function fakeJwt(payload: Record<string, unknown>): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.signature`;
}

const ANON_JWT = fakeJwt({ role: 'anon', iss: 'supabase' });
const SERVICE_JWT = fakeJwt({ role: 'service_role', iss: 'supabase' });

describe('parseEnv', () => {
  describe('fixtures data source', () => {
    it('accepts a minimal fixtures configuration', () => {
      const env = parseEnv({ DATA_SOURCE: 'fixtures', PUBLIC_SITE_URL: SITE });
      expect(env).toEqual({ dataSource: 'fixtures', siteUrl: SITE });
    });

    it('does not require Supabase credentials', () => {
      expect(() => parseEnv({ DATA_SOURCE: 'fixtures', PUBLIC_SITE_URL: SITE })).not.toThrow();
    });
  });

  describe('supabase data source', () => {
    const base = {
      DATA_SOURCE: 'supabase',
      PUBLIC_SITE_URL: SITE,
      PUBLIC_SUPABASE_URL: 'https://abcd.supabase.co',
    };

    it('accepts a legacy anon JWT key', () => {
      const env = parseEnv({ ...base, PUBLIC_SUPABASE_ANON_KEY: ANON_JWT });
      expect(env).toEqual({
        dataSource: 'supabase',
        siteUrl: SITE,
        supabaseUrl: 'https://abcd.supabase.co',
        supabaseAnonKey: ANON_JWT,
      });
    });

    it('accepts a new-style publishable key', () => {
      const key = 'sb_publishable_abc123XYZ';
      expect(parseEnv({ ...base, PUBLIC_SUPABASE_ANON_KEY: key })).toMatchObject({
        supabaseAnonKey: key,
      });
    });

    it('requires the Supabase URL and key', () => {
      expect(() => parseEnv({ DATA_SOURCE: 'supabase', PUBLIC_SITE_URL: SITE })).toThrow(EnvError);
    });

    it('rejects a non-https Supabase URL outside localhost', () => {
      expect(() =>
        parseEnv({
          ...base,
          PUBLIC_SUPABASE_URL: 'http://abcd.supabase.co',
          PUBLIC_SUPABASE_ANON_KEY: ANON_JWT,
        }),
      ).toThrow(EnvError);
    });

    it('allows http for a local Supabase instance', () => {
      expect(() =>
        parseEnv({
          ...base,
          PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
          PUBLIC_SUPABASE_ANON_KEY: ANON_JWT,
        }),
      ).not.toThrow();
    });

    describe('security: never accept privileged keys in public variables', () => {
      it('rejects a service_role JWT', () => {
        expect(() => parseEnv({ ...base, PUBLIC_SUPABASE_ANON_KEY: SERVICE_JWT })).toThrow(
          /service.?role|secret/i,
        );
      });

      it('rejects a new-style secret key', () => {
        expect(() =>
          parseEnv({ ...base, PUBLIC_SUPABASE_ANON_KEY: 'sb_secret_abc123XYZ' }),
        ).toThrow(EnvError);
      });

      it('never echoes the key value in the error message', () => {
        try {
          parseEnv({ ...base, PUBLIC_SUPABASE_ANON_KEY: 'sb_secret_TOPSECRETVALUE' });
          expect.unreachable();
        } catch (error) {
          expect(String((error as Error).message)).not.toContain('TOPSECRETVALUE');
        }
      });
    });
  });

  describe('common rules', () => {
    it('requires DATA_SOURCE to be explicit (no silent fixtures in production)', () => {
      expect(() => parseEnv({ PUBLIC_SITE_URL: SITE })).toThrow(EnvError);
    });

    it('rejects unknown data sources', () => {
      expect(() => parseEnv({ DATA_SOURCE: 'mysql', PUBLIC_SITE_URL: SITE })).toThrow(EnvError);
    });

    it('requires an https site URL (http allowed only for localhost)', () => {
      expect(() =>
        parseEnv({ DATA_SOURCE: 'fixtures', PUBLIC_SITE_URL: 'http://example.com' }),
      ).toThrow(EnvError);
      expect(
        parseEnv({ DATA_SOURCE: 'fixtures', PUBLIC_SITE_URL: 'http://localhost:4321' }),
      ).toMatchObject({ siteUrl: 'http://localhost:4321' });
    });

    it('removes a trailing slash from the site URL', () => {
      expect(parseEnv({ DATA_SOURCE: 'fixtures', PUBLIC_SITE_URL: `${SITE}/` })).toMatchObject({
        siteUrl: SITE,
      });
    });

    it('lists every invalid variable name in one error', () => {
      try {
        parseEnv({ DATA_SOURCE: 'supabase' });
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(EnvError);
        const message = (error as EnvError).message;
        expect(message).toContain('PUBLIC_SITE_URL');
        expect(message).toContain('PUBLIC_SUPABASE_URL');
        expect(message).toContain('PUBLIC_SUPABASE_ANON_KEY');
      }
    });
  });
});

describe('PUBLIC_CONTACT_WHATSAPP (optional contact number)', () => {
  const base = { DATA_SOURCE: 'fixtures', PUBLIC_SITE_URL: SITE };

  it('is optional', () => {
    expect(parseEnv(base)).not.toHaveProperty('contactWhatsapp');
    expect(parseEnv({ ...base, PUBLIC_CONTACT_WHATSAPP: '' })).not.toHaveProperty(
      'contactWhatsapp',
    );
  });

  it('accepts a Colombian mobile number in international format', () => {
    expect(parseEnv({ ...base, PUBLIC_CONTACT_WHATSAPP: '+573001234567' })).toMatchObject({
      contactWhatsapp: '+573001234567',
    });
  });

  it.each(['3001234567', '+57 300 123 4567', '+5730012345', '+14155550123', 'abc'])(
    'rejects %j',
    (value) => {
      expect(() => parseEnv({ ...base, PUBLIC_CONTACT_WHATSAPP: value })).toThrow(EnvError);
    },
  );
});

describe('parseBrowserEnv (admin panel, runs in the browser)', () => {
  it('is null when the site has no database (fixtures build)', () => {
    expect(parseBrowserEnv({})).toBeNull();
    expect(parseBrowserEnv({ PUBLIC_SUPABASE_URL: '', PUBLIC_SUPABASE_ANON_KEY: '' })).toBeNull();
  });

  it('returns the public Supabase settings', () => {
    expect(
      parseBrowserEnv({
        PUBLIC_SUPABASE_URL: 'https://abc.supabase.co/',
        PUBLIC_SUPABASE_ANON_KEY: 'sb_publishable_abc123',
      }),
    ).toEqual({ supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: 'sb_publishable_abc123' });
  });

  it('never accepts a secret key, even in the browser', () => {
    expect(() =>
      parseBrowserEnv({
        PUBLIC_SUPABASE_URL: 'https://abc.supabase.co',
        PUBLIC_SUPABASE_ANON_KEY: 'sb_secret_abc123',
      }),
    ).toThrow(EnvError);
  });
});
