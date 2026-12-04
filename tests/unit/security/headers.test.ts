import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Cloudflare Pages applies `public/_headers` to every response.
 * These tests guard the baseline security headers (see docs/ARCHITECTURE.md §5).
 */
function parseHeadersFile(content: string): Map<string, Map<string, string>> {
  const rules = new Map<string, Map<string, string>>();
  let current: Map<string, string> | undefined;
  for (const rawLine of content.split(/\r?\n/)) {
    if (rawLine.trim() === '' || rawLine.trim().startsWith('#')) continue;
    if (!/^\s/.test(rawLine)) {
      current = new Map();
      rules.set(rawLine.trim(), current);
      continue;
    }
    const separator = rawLine.indexOf(':');
    if (!current || separator === -1) throw new Error(`Malformed _headers line: ${rawLine}`);
    current.set(
      rawLine.slice(0, separator).trim().toLowerCase(),
      rawLine.slice(separator + 1).trim(),
    );
  }
  return rules;
}

const rules = parseHeadersFile(readFileSync(resolve('public/_headers'), 'utf8'));
const global = rules.get('/*');

function cspDirectives(): Map<string, string[]> {
  const csp = global?.get('content-security-policy') ?? '';
  return new Map(
    csp
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const [name = '', ...values] = d.split(/\s+/);
        return [name, values] as const;
      }),
  );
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
});
