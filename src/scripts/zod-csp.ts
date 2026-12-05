import { config } from 'zod/mini';

/**
 * Zod probes `new Function` once to enable its JIT. Our CSP forbids eval, so the probe would
 * log a CSP violation on every page that validates data in the browser. Import this module
 * FIRST in each page script that uses Zod. Validation results are identical without the JIT.
 */
config({ jitless: true });
