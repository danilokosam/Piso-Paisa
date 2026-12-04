import { describe, expect, it } from 'vitest';
import { renderHeaders, SUPABASE_ORIGIN_TOKEN } from '../../../src/infrastructure/headers';

const TEMPLATE = `/admin/*
  Content-Security-Policy: default-src 'self'; connect-src 'self' ${SUPABASE_ORIGIN_TOKEN}; img-src 'self' blob: ${SUPABASE_ORIGIN_TOKEN}
`;

describe('renderHeaders (admin CSP needs the Supabase origin, M6)', () => {
  it('inserts only the origin of the Supabase URL', () => {
    expect(renderHeaders(TEMPLATE, 'https://abc.supabase.co/')).toBe(`/admin/*
  Content-Security-Policy: default-src 'self'; connect-src 'self' https://abc.supabase.co; img-src 'self' blob: https://abc.supabase.co
`);
  });

  it('keeps the port for local development', () => {
    expect(renderHeaders(TEMPLATE, 'http://127.0.0.1:54321')).toContain(
      "connect-src 'self' http://127.0.0.1:54321;",
    );
  });

  it('removes the placeholder when there is no database (fixtures)', () => {
    const out = renderHeaders(TEMPLATE, undefined);
    expect(out).not.toContain(SUPABASE_ORIGIN_TOKEN);
    expect(out).toContain("connect-src 'self';");
    expect(out).toContain("img-src 'self' blob:\n");
  });

  it('refuses values that could inject CSP directives', () => {
    expect(() => renderHeaders(TEMPLATE, "https://x.co; script-src 'unsafe-inline'")).toThrow();
  });
});
