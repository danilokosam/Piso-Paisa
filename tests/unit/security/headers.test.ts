import { describe, expect, it } from 'vitest';
import { cspDirectives as parseCsp, loadHeadersFile } from '../../support/headers-file';

/**
 * Cloudflare Pages applies `public/_headers` to every response.
 * These tests guard the baseline security headers (see docs/ARCHITECTURE.md §5).
 */
const rules = loadHeadersFile();
const global = rules.get('/*')?.set;
const admin = rules.get('/admin/*');

function cspDirectives(): Map<string, string[]> {
  return parseCsp(global?.get('content-security-policy') ?? '');
}

describe('public/_headers', () => {
  it('defines headers for every path', () => {
    expect(global).toBeDefined();
  });

  it.each([
    ['x-content-type-options', 'nosniff'],
    ['x-frame-options', 'DENY'],
    ['referrer-policy', 'strict-origin-when-cross-origin'],
    ['cross-origin-opener-policy', 'same-origin'],
  ])('sets %s: %s', (name, value) => {
    expect(global?.get(name)).toBe(value);
  });

  it('enables HSTS for at least one year', () => {
    const hsts = global?.get('strict-transport-security') ?? '';
    const maxAge = Number(/max-age=(\d+)/.exec(hsts)?.[1] ?? 0);
    expect(maxAge).toBeGreaterThanOrEqual(31_536_000);
  });

  it('disables powerful browser features', () => {
    const policy = global?.get('permissions-policy') ?? '';
    for (const feature of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()']) {
      expect(policy).toContain(feature);
    }
  });

  describe('Content-Security-Policy', () => {
    const csp = cspDirectives();

    it('defaults to self', () => {
      expect(csp.get('default-src')).toEqual(["'self'"]);
    });

    it('forbids inline and eval scripts', () => {
      const scriptSrc = csp.get('script-src') ?? csp.get('default-src') ?? [];
      expect(scriptSrc).not.toContain("'unsafe-inline'");
      expect(scriptSrc).not.toContain("'unsafe-eval'");
    });

    it('blocks plugins, framing and base-tag hijacking', () => {
      expect(csp.get('object-src')).toEqual(["'none'"]);
      expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
      expect(csp.get('base-uri')).toEqual(["'self'"]);
      expect(csp.get('form-action')).toEqual(["'self'"]);
    });

    it('only allows Google Maps as an embedded frame (ADR 0015)', () => {
      expect(csp.get('frame-src')).toEqual(['https://www.google.com']);
    });
  });

  describe('admin area (/admin/*)', () => {
    const csp = parseCsp(admin?.set.get('content-security-policy') ?? '');

    it('replaces the site CSP instead of adding a second policy', () => {
      expect(admin?.detach.has('content-security-policy')).toBe(true);
    });

    it('allows WebAssembly only here, for the photo encoder fallback (ADR 0007)', () => {
      expect(csp.get('script-src')).toEqual(["'self'", "'wasm-unsafe-eval'"]);
      expect(cspDirectives().get('script-src')).not.toContain("'wasm-unsafe-eval'");
    });

    it('still forbids inline scripts, eval, plugins and framing', () => {
      expect(csp.get('script-src')).not.toContain("'unsafe-inline'");
      expect(csp.get('script-src')).not.toContain("'unsafe-eval'");
      expect(csp.get('object-src')).toEqual(["'none'"]);
      expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
      expect(csp.get('frame-src')).toEqual(["'none'"]);
    });

    it('lets the admin preview selected photos', () => {
      expect(csp.get('img-src')).toContain('blob:');
    });

    it('talks only to itself and the Supabase project, filled in at build time', () => {
      expect(csp.get('connect-src')).toEqual(["'self'", '{{SUPABASE_ORIGIN}}']);
      expect(csp.get('img-src')).toContain('{{SUPABASE_ORIGIN}}');
    });

    it('is never indexed nor cached (BR-80)', () => {
      expect(admin?.set.get('x-robots-tag')).toBe('noindex, nofollow');
      expect(admin?.set.get('cache-control')).toBe('no-store');
    });
  });
});
