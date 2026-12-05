# Contributing to Piso-Paisa

Thanks for helping! Please read this whole page once; it is short.

## 1. Read these first

1. [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) — what the product must do. **Rules win
   over code**: if they disagree, the code is wrong (or the rule must be changed explicitly).
2. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — layers and where code belongs.
3. [docs/adr/](docs/adr/README.md) — why things are the way they are.
4. [docs/MILESTONES.md](docs/MILESTONES.md) — what is being worked on now.

## 2. Setup

Requirements: **[Bun](https://bun.sh) ≥ 1.3**, **Node.js ≥ 22.23** (Astro and Playwright run on it), Git.
**Docker** (running) for the database tests, which use a local Supabase stack.

> TypeScript is pinned to `~6.0` until `typescript-eslint` and `@astrojs/check` support TypeScript 7.

```bash
git clone https://github.com/danilokosam/Piso-Paisa.git
cd Piso-Paisa
bun install
cp .env.example .env          # DATA_SOURCE=fixtures works without any Supabase account
bunx playwright install       # browsers for e2e tests
bun run dev
```

> **Use Bun only.** Do not run `npm`, `yarn` or `pnpm`, and do not commit their lock files.
> Use `bun add <pkg>` / `bun add -d <pkg>` to add dependencies, `bunx <bin>` to run binaries.

### Scripts (available from M1)

| Command                                  | What it does                                                                       |
| ---------------------------------------- | ---------------------------------------------------------------------------------- |
| `bun run dev`                            | Astro dev server                                                                   |
| `bun run build`                          | Static production build into `dist/`                                               |
| `bun run test`                           | Vitest (unit + integration) — **not** `bun test`                                   |
| `bun run test:watch`                     | Vitest in watch mode                                                               |
| `bun run test:e2e`                       | Playwright on a fixtures build served by `wrangler pages dev` (applies `_headers`) |
| `bun run test:e2e:admin`                 | Admin panel journeys against local Supabase (`bun run db:start` first)             |
| `bun run db:start` / `bun run db:reset`  | Start local Supabase / re-apply migrations from scratch                            |
| `bun run test:db`                        | RLS, constraints and Supabase adapter tests against local Supabase                 |
| `bun run lighthouse`                     | Lighthouse budgets on the built site (run `bun run build` first)                   |
| `bun run test:functions`                 | The real `trigger-rebuild` Edge Function (Deno) against local Supabase + fake hook |
| `bun run lint` / `bun run format`        | ESLint / Prettier                                                                  |
| `bun run typecheck`                      | `astro check` + `tsc --noEmit`                                                     |
| `bun scripts/generate-fixture-images.ts` | Regenerate the placeholder photos used by the fixture dataset                      |

## 3. How we work: test first

Every change follows **Red → Green → Refactor**:

1. **Red** — write a test that fails, named after the behavior and the rule ID:
   ```ts
   it('BR-62: rejects "sold" when the listing has no sale price', () => { ... });
   ```
2. **Green** — write the simplest code that makes it pass.
3. **Refactor** — clean up with all tests green.

Where tests go:

| Kind        | Location               | Runner     | Use for                                                   |
| ----------- | ---------------------- | ---------- | --------------------------------------------------------- |
| Unit        | `tests/unit/**`        | Vitest     | `domain/`, pure helpers                                   |
| Integration | `tests/integration/**` | Vitest     | use cases with in-memory adapters, adapter contract tests |
| End-to-end  | `tests/e2e/**`         | Playwright | user journeys on the built site / admin                   |

Pull requests that add behavior without tests will not be merged.

## 4. Architecture rules (enforced by lint)

- `src/domain/` is pure: no I/O, no `fetch`, no Supabase, no DOM, no Astro.
- `src/application/` depends only on `domain/` and `ports/`.
- Only `src/adapters/` may import vendor SDKs (`@supabase/supabase-js`, etc.).
- Adapters are chosen only in the composition root (`src/infrastructure/container.ts`).
- New adapter for an existing port? It must pass that port's **contract test suite**.

## 5. Security rules (non-negotiable)

- Validate every external input with the Zod schemas from `src/domain/` (forms, URL params,
  env vars, database rows, request bodies).
- Never render user-provided content as HTML (`set:html`, `innerHTML`). Use text nodes.
- Never commit secrets. Only `PUBLIC_*` variables may reach the browser, and they must be
  safe to publish. The Supabase **service_role key is never used** in this project.
- Every new table gets **RLS enabled** with explicit policies and tests for anon, non-admin
  and admin users.
- Keep dependencies minimal; justify new ones in the PR description.

## 6. Git workflow

### Branches

`main` is always deployable and protected. Create a branch from `main`:

```
<type>/<milestone>-<short-description>
feat/m2-search-engine
fix/m4-price-filter-rounding
docs/m0-project-foundation
```

### Commits — [Conventional Commits](https://www.conventionalcommits.org)

```
<type>(<optional scope>): <imperative summary, ≤ 72 chars>

<optional body: what and why, not how>
```

Types: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `ci`, `perf`, `build`, `style`.
Scopes: `domain`, `search`, `admin`, `catalog`, `i18n`, `images`, `supabase`, `adr`, …

- One logical change per commit; split large changes into several commits
  (e.g. `test(search): …` then `feat(search): …`).
- The test commit may precede the implementation commit, but **every commit on `main` must
  build**; squash if needed.

### Pull requests

- Small and focused; link the milestone and the business rules involved.
- CI must be green. At least one review before merging.
- Checklist:
  - [ ] Tests written first and passing
  - [ ] Business rules / ADRs updated if behavior or architecture changed
  - [ ] Both languages updated for any new UI text
  - [ ] No secrets, no `console.log` leftovers
  - [ ] Screenshots for UI changes

## 7. Style

- Code, comments, commit messages and docs: **English**.
- Public site text: **Spanish and English** via `src/i18n/` dictionaries — never hard-code UI
  strings in components.
- Names: `camelCase` for variables/functions, `PascalCase` for types/components,
  `snake_case` for database columns (mapped in the adapters), `kebab-case` for files except
  components.
- Prefer small pure functions; avoid classes in `domain/` unless they add clarity.
