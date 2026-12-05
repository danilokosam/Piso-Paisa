/**
 * Lighthouse CI budgets (M8): mobile emulation (Lighthouse default), against the built site
 * served by Wrangler so the real _headers (CSP, caching) apply.
 * Run: bun run build && bun run lighthouse
 */
const LISTING = '/apartamentos/apartamento-con-balcon-en-laureles-medellin-a1b2/';

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'bunx wrangler pages dev dist --port 4329 --ip localhost',
      startServerReadyPattern: 'Ready on',
      startServerReadyTimeout: 120000,
      url: [
        'http://localhost:4329/',
        'http://localhost:4329/apartamentos/',
        `http://localhost:4329${LISTING}`,
        'http://localhost:4329/en/',
      ],
      numberOfRuns: 3,
      settings: {
        chromePath: process.env.CHROME_PATH,
        // GitHub's Ubuntu runners block Chromium's user-namespace sandbox (AppArmor).
        chromeFlags: process.env.CI ? '--no-sandbox' : '',
        // Throttling is simulated, so results stay comparable on CI machines.
        throttlingMethod: 'simulate',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
        'categories:accessibility': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
        'categories:seo': ['error', { minScore: 1, aggregationMethod: 'median-run' }],
        'categories:best-practices': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
      },
    },
    upload: { target: 'filesystem', outputDir: 'lighthouse-report' },
  },
};
