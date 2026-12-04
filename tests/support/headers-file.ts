import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface HeaderRule {
  /** Headers set by this rule (lower-cased names). */
  set: Map<string, string>;
  /** Headers inherited from earlier rules that this rule removes (`! Name`). */
  detach: Set<string>;
}

/** Parses Cloudflare Pages' `_headers` format. */
export function parseHeadersFile(content: string): Map<string, HeaderRule> {
  const rules = new Map<string, HeaderRule>();
  let current: HeaderRule | undefined;
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) continue;
    if (!/^\s/.test(rawLine)) {
      current = { set: new Map(), detach: new Set() };
      rules.set(line, current);
      continue;
    }
    if (!current) throw new Error(`Header outside a rule: ${rawLine}`);
    if (line.startsWith('!')) {
      current.detach.add(line.slice(1).trim().toLowerCase());
      continue;
    }
    const separator = line.indexOf(':');
    if (separator === -1) throw new Error(`Malformed _headers line: ${rawLine}`);
    current.set.set(
      line.slice(0, separator).trim().toLowerCase(),
      line.slice(separator + 1).trim(),
    );
  }
  return rules;
}

export function loadHeadersFile(): Map<string, HeaderRule> {
  return parseHeadersFile(readFileSync(resolve('public/_headers'), 'utf8'));
}

export function cspDirectives(csp: string): Map<string, string[]> {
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
