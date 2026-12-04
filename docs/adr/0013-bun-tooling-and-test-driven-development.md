# 0013. Bun tooling and test-driven development

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

We want fast local feedback and confidence that business rules hold as the project evolves.

## Decision

**Tooling**

- **Bun** is the package manager and script runner: `bun install`, `bun run <script>`,
  `bunx <bin>`. **npm, yarn and pnpm are not used**; only `bun.lock` is committed.
- **Vitest** for unit and integration tests, run with `bun run test` (which invokes Vitest).
  Note: `bun test` is Bun's *own* test runner and is **not** used.
- **Playwright** for end-to-end tests against the built static site with fixture data,
  run with `bun run test:e2e`.
- TypeScript `strict`, ESLint (with Astro plugin and import-boundary rules), Prettier.

**Workflow: test first (TDD)**

1. Write a failing test that expresses a business rule (reference its `BR-xx` ID).
2. Write the minimum code to pass it.
3. Refactor with the test green.

Coverage targets: `domain/` and `application/` ≥ 90% lines; adapters covered by contract
tests; critical user journeys covered by Playwright.

## Alternatives considered

- **npm/pnpm**: slower; owner's preference is Bun.
- **`bun test`**: fast, but weaker ecosystem (DOM environments, Vitest-compatible mocks,
  coverage reporters) for this stack.
- **Cypress**: heavier, slower; Playwright covers multiple browsers including WebKit.

## Consequences

- CI installs Bun (`oven-sh/setup-bun`) and Playwright browsers.
- Some tools still execute on Node under the hood (Playwright); that is transparent.
- Writing tests first slows the first draft of each feature but prevents regressions.
