# Milestones

Each milestone is delivered in its own branch and pull request(s), test-first, and must meet
its **Definition of Done** before the next one starts. Status legend:
⬜ not started · 🟨 in progress · ✅ done.

Global Definition of Done (applies to every milestone):

- Tests written **before** the implementation; all green (`bun run test`, `bun run test:e2e`).
- `bun run lint` and `bun run typecheck` pass with zero warnings.
- Business rules touched are referenced by ID in tests and kept in sync with
  [BUSINESS_RULES.md](BUSINESS_RULES.md).
- New architectural decisions have an ADR.
- No secrets in the repository.

---

## M0 — Foundation (documentation) ✅

**Goal:** agree on what we build and why, before writing code.

- [x] README with project overview and tech stack
- [x] Business rules (`BR-xx`)
- [x] Architecture overview and security model
- [x] ADRs 0001–0015
- [x] Milestones (this file)
- [x] CONTRIBUTING guide
- [x] Owner review and approval

## M1 — Project scaffolding & tooling ✅

**Goal:** an empty but production-grade project skeleton.

- [x] Astro (static) + TypeScript strict + Tailwind, created and managed with **Bun**
- [x] Vitest (with coverage) and Playwright configured; tests written first
- [x] ESLint (Astro + import boundaries between layers, tested) + Prettier
- [x] `src/` layer folders from [ARCHITECTURE.md](ARCHITECTURE.md#3-folder-layout-target)
- [x] `.env.example` + Zod-validated env loader (rejects secret keys)
- [x] GitHub Actions CI: install → format → lint → typecheck → unit → build → e2e
- [x] `public/_headers` with baseline security headers (unit + e2e tested)
- [x] First deployment on Cloudflare Pages (fixtures data): https://piso-paisa.pages.dev

**Done when:** `bun run dev`, `build`, `test`, `test:e2e`, `lint`, `typecheck` all work locally and in CI.

## M2 — Domain core ✅

**Goal:** all business rules as pure, tested TypeScript.

- [x] Antioquia subregions + 125 municipalities constant
- [x] Zod schemas: apartment input/output, custom attributes, images, status (BR-01…BR-66)
- [x] Status transition rules (BR-60…BR-63, BR-66)
- [x] COP money formatting per locale (BR-03, BR-06)
- [x] Slug generation (BR-43)
- [x] Map query builder with privacy rule (BR-14)
- [x] Search engine: filter + sort + accent-insensitive text search (BR-70…BR-76)
- [x] URL ⇄ filter-state codec with Zod (BR-75)
- [x] Performance test: 500 listings filtered < 50 ms (BR-76)

**Done when:** `domain/` coverage ≥ 90% and every BR in scope has a test. _(Reached ~99% lines, 232 tests.)_

## M3 — Persistence & ports ✅

**Goal:** the data layer, swappable and secure.

- [x] Port interfaces: `ApartmentRepository`, `ImageStorage`, `SiteRebuildTrigger`, `AuthGateway`, `ImageCompressor`
- [x] Shared **contract test suite** for `ApartmentRepository`, run against the in-memory adapter
- [x] In-memory adapters + fixture dataset (`DATA_SOURCE=fixtures`)
- [x] SQL migration: `apartments` (photos/attributes as JSONB, ADR 0016), `admins`; CHECK constraints; trigger; RLS; storage bucket + policies (`site_rebuilds` moves to M7)
- [x] Supabase adapters (repository, storage, auth) passing the same contract tests against a local Supabase (`bunx supabase start`)
- [x] RLS tests: anon cannot write or read drafts; non-admin user cannot write; admin can
- [x] Composition root selecting adapters from env
- [x] CI job running the database suite against an ephemeral local Supabase

**Result:** 51 database tests (RLS, constraints, storage, sign-up disabled) + contract suite on both adapters.

## M4 — Public site ⬜

**Goal:** the catalog visitors use.

- i18n routing (`/` es, `/en/` en), typed dictionaries with key-parity test, language switcher
- Catalog page: cards pre-rendered, embedded JSON dataset, client filter script, URL sync, empty state
- Detail page: gallery, characteristics, custom attributes, price(s), status badge, contact CTA, map embed
- SEO: titles/meta, canonical, `hreflang`, Open Graph, JSON-LD (`RealEstateListing`/`Offer`), sitemap, robots.txt
- Playwright: filter journeys (sale/rent/price/location/bedrooms), shared URL restores filters, language switch, detail page, 404

## M5 — Image pipeline ⬜

**Goal:** small, private, fast images end to end.

- `CanvasWebpCompressor` adapter: resize ≤1600 px, WebP q0.8, ≤200 KB quality/size ladder, EXIF stripping (BR-51…BR-53)
- WASM WebP fallback for browsers that can't encode WebP natively
- Playwright test running the compressor in Chromium and WebKit with real sample photos
- Build-time image mirroring with responsive `srcset` (ADR 0008)

## M6 — Admin panel ⬜

**Goal:** the owner manages everything without help.

- `/admin` login (Supabase Auth, email + password), logout, session handling, `noindex`
- Listing table with status, quick status change (BR-60…BR-63)
- Create/edit form: all fields, Zod field-level errors, custom attributes rows (add/remove/reorder)
- Photos: select, compress with progress, reorder, set cover, alt texts, remove
- Delete with confirmation (BR-64); compensating cleanup on partial failure
- Use cases `SaveApartment`, `DeleteApartment`, `ChangeStatus` tested with in-memory adapters
- Playwright journeys with mocked backend: login, create, edit, mark sold, delete

## M7 — Publishing automation ⬜

**Goal:** saving in the admin updates the public site automatically.

- Edge Function `trigger-rebuild` (JWT + admin check + cool-down) with tests (Deno test)
- `EdgeFunctionRebuildTrigger` adapter; one trigger per admin action (BR-84)
- Admin "publishing…" feedback and "retry publish" action (BR-85)
- Cloudflare Pages project + deploy hook configured (documented in `docs/DEPLOYMENT.md`)
- GitHub Action: weekly Supabase keep-alive ping

## M8 — Hardening & launch ⬜

**Goal:** production ready.

- Strict CSP and security headers verified by an automated test
- Accessibility pass (axe in Playwright), keyboard navigation
- Lighthouse CI budgets: Performance ≥ 95, SEO = 100, Accessibility ≥ 95 on mobile
- Scheduled database export / backup procedure
- `docs/DEPLOYMENT.md` and `docs/ADMIN_GUIDE.md` (step-by-step for the owner, in Spanish)
- Custom domain + Cloudflare settings

---

## Later (not planned yet)

- Contact form (would need an anti-spam strategy)
- Favorites / compare listings (local storage only)
- Machine-translation helper for English texts in the admin
- Cloudflare Access as an extra layer in front of `/admin`
