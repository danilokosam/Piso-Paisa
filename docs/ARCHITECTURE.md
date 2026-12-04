# Architecture

## 1. Goals and constraints

1. **Fast**: static HTML, minimal JavaScript, images served from a CDN.
2. **SEO-first**: every listing is a real, crawlable page in two languages.
3. **Free**: everything fits in free tiers (Cloudflare Pages, Supabase Free).
4. **Zero unnecessary requests**: data is read once at build time. Filtering never calls the backend.
5. **Decoupled**: the database, storage, hosting and image codec can be replaced without
   touching business logic.
6. **Secure by default**: the browser is never trusted; the database enforces the rules.

## 2. Style: Hexagonal (Ports & Adapters)

```
                ┌──────────────────────────────────────────────┐
                │                    UI                         │
                │  Astro pages · catalog filter script · admin  │
                └───────────────────────┬──────────────────────┘
                                        │ calls
                ┌───────────────────────▼──────────────────────┐
                │              APPLICATION (use cases)          │
                │  ListPublicApartments · SaveApartment ·       │
                │  DeleteApartment · ChangeStatus · ...          │
                └───────┬─────────────────────────────┬────────┘
                        │ uses                        │ depends on interfaces
                ┌───────▼────────┐          ┌─────────▼─────────────────┐
                │    DOMAIN      │          │          PORTS             │
                │ entities, Zod  │          │ ApartmentRepository        │
                │ schemas, rules,│          │ ImageStorage               │
                │ filter engine  │          │ ImageCompressor            │
                └────────────────┘          │ SiteRebuildTrigger         │
                                            │ AuthGateway                │
                                            └─────────▲─────────────────┘
                                                      │ implemented by
                ┌─────────────────────────────────────┴────────────────┐
                │                     ADAPTERS                          │
                │ Supabase* · InMemory* (tests/fixtures) · CanvasWebp*  │
                │ EdgeFunctionRebuildTrigger · NoopRebuildTrigger       │
                └───────────────────────────────────────────────────────┘
```

**Dependency rule:** arrows point inwards. `domain/` imports nothing from the project except
itself (and Zod). `application/` imports `domain/` and `ports/`. Only `adapters/` may import
`@supabase/supabase-js` or browser APIs like `OffscreenCanvas`. The **composition root**
(`src/infrastructure/container.ts`) is the only place that chooses which adapter is used.

This is enforced by lint rules (`import/no-restricted-paths`) from Milestone 1.

## 3. Folder layout (target)

```
src/
  domain/            # Pure TS. No I/O. 100% unit-tested.
    apartment/       #   entity types, Zod schemas, status transitions
    location/        #   Antioquia subregions + municipalities
    money/           #   COP validation + formatting
    shared/          #   locales, text normalization, slugify
    search/          #   filter + sort engine, URL <-> filter state codec
    image/           #   photo rules: input check, compression ladder, responsive widths
  ports/             # Interfaces only.
  application/       # Use cases (admin: save, status, delete). Tested with in-memory adapters.
  adapters/
    supabase/        # Repository, storage, auth
    in-memory/       # Fakes used by tests and the `fixtures` data source
    image/           # WebP compressor: ladder (pure) + browser codecs (canvas, WASM fallback)
    rebuild/         # Edge-function trigger, no-op trigger
  infrastructure/    # env parsing (Zod), build composition root, _headers rendering
    browser/         #   admin panel composition root (public anon key only)
  i18n/              # UI dictionaries (es, en), localized routes, text helpers
  seo/               # JSON-LD, safe JSON embedding, sitemap builder
  presentation/      # Pure view helpers (price lines, contact links)
  components/        # Astro/UI components
  pages/             # Astro routes (es at /, en at /en/)
  scripts/           # Client-side scripts (catalog filters, admin/ panel)
supabase/
  migrations/        # SQL: tables, CHECK constraints, RLS, storage policies
  functions/
    trigger-rebuild/ # Edge Function (Deno)
tests/
  unit/  integration/  contracts/  db/  e2e/  e2e-admin/  fixtures/
  browser/           # Test-only pages bundled by Playwright specs (never deployed)
  support/           # Shared test helpers (e.g. _headers parser)
docs/
```

## 4. Data flow

### 4.1 Build time (public site)

1. Cloudflare Pages runs `bun run build`.
2. `astro build` calls the `ListPublicApartments` use case through the `ApartmentRepository`
   port. In production that is the Supabase adapter, using the **public anon/publishable key**;
   RLS only exposes `available` and `reserved` listings.
3. Rows are parsed with the domain Zod schema. **An invalid row fails the build** instead of
   publishing broken pages.
4. Astro generates, per language:
   - the catalog page with a compact JSON dataset embedded in the HTML,
   - one detail page per listing,
   - `sitemap.xml` with `hreflang` alternates, and `robots.txt`.
5. Photos are downloaded from Supabase Storage and re-emitted as optimized, responsive
   images in the build output, so visitors download them from Cloudflare's CDN, not from
   Supabase ([ADR 0008](adr/0008-build-time-image-mirroring.md)).

In CI and E2E tests, `DATA_SOURCE=fixtures` swaps in the in-memory adapter with fixture data,
so builds and tests don't need network access.

### 4.2 Run time (visitor)

- HTML + CSS arrive from the CDN. The only JavaScript on the catalog is a small filter
  script that reads the embedded JSON, applies the pure filter engine from `domain/search`,
  and toggles which cards are visible.
- Filter state is synchronized with the URL query string.
- Detail pages are fully static. The map is a lazily loaded Google Maps `<iframe>`.

### 4.3 Admin (write path)

```
Admin form ─▶ Zod validate ─▶ ImageCompressor (WebP ≤200 KB) ─▶ ImageStorage.upload
          ─▶ ApartmentRepository.save ─▶ SiteRebuildTrigger.request()  (once per save)
```

- Runs entirely in the browser with the logged-in user's Supabase session.
- The database enforces the same rules again (CHECK constraints + RLS).
- `SiteRebuildTrigger` calls the `trigger-rebuild` Edge Function with the user's JWT. The
  function checks that the caller is an admin and then calls the Cloudflare Pages
  **deploy hook**, whose URL is stored only as an Edge Function secret
  ([ADR 0010](adr/0010-site-rebuild-via-edge-function.md)).
- If a save fails halfway (e.g. a photo upload fails), the use case removes the files it
  already uploaded (compensating action) and reports the error.

## 5. Security model

| Threat                                                    | Mitigation                                                                                                               |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Someone writes to the DB with the public anon key         | RLS: anon can only `SELECT` public listings. Writes require `auth.uid()` in `admins`.                                    |
| Someone signs up to get a session                         | Sign-ups disabled in Supabase Auth **and** write policies require the `admins` allowlist.                                |
| Leaking the deploy hook URL (anyone could trigger builds) | Only stored as an Edge Function secret; never in client code or the repo.                                                |
| Leaking the service-role key                              | It is **never used** by the app. Not present in any env file of the site.                                                |
| Malicious file upload                                     | Bucket accepts only `image/webp` ≤ 300 KB, admins only; random file names; files are re-encoded through canvas.          |
| XSS through listing texts                                 | All texts rendered as escaped text (Astro default); no `set:html` on user content; strict CSP via Cloudflare `_headers`. |
| Clickjacking of `/admin`                                  | `X-Frame-Options: DENY` / `frame-ancestors 'none'`.                                                                      |
| Tampered filter URLs                                      | Query string parsed with Zod; invalid values are ignored.                                                                |
| Brute-force login                                         | Supabase Auth rate limiting; generic error messages; strong password required.                                           |
| Location privacy                                          | Exact address/coordinates hidden unless `showExactLocation`; EXIF/GPS stripped from photos.                              |
| Secrets committed by mistake                              | `.env*` git-ignored; env is parsed and validated with Zod at startup; only `PUBLIC_*` vars reach the browser.            |

## 5a. User experience (no client framework)

- **Page transitions:** native cross-document View Transitions (`@view-transition { navigation: auto }` in `global.css`), only when the user does not prefer reduced motion. Browsers without support simply navigate. The catalog card photo morphs into the listing photo: `src/scripts/view-transitions.ts` names the clicked card photo on `pageswap`/`pagereveal` (CSSOM, so the strict CSP holds); `src/presentation/view-transitions.ts` maps URLs to listing slugs.
- **Icons:** [Lucide](https://lucide.dev) via `@lucide/astro`, one import per icon, rendered to inline SVG at build time (zero JS, no `style` attributes, `aria-hidden`). Icons always accompany text, never replace it. Amenity icons live in `src/components/icons/AmenityIcon.astro`, typed `Record<Amenity, …>` so a new amenity cannot ship without one.
- **Photo viewer:** the listing page shows the main photo with every photo as a thumbnail below it (`PhotoGallery.astro`). The main photo opens [PhotoSwipe](https://photoswipe.com) (MIT, no dependencies, CSP-safe) with pinch, wheel, double-tap and button zoom, swipe, keyboard and a thumbnail strip. Only a 3 KB script loads with the page; PhotoSwipe is imported when the viewer opens. Without JavaScript every photo is a link to the full image.
- **Skeletons:** `.skeleton` placeholders behind photos and the map, and while the admin list, editor and photo compression load. The shimmer animates only `transform` and stops under reduced motion.

## 6. Environment variables

| Variable                     | Where                                | Secret?               |
| ---------------------------- | ------------------------------------ | --------------------- |
| `PUBLIC_SUPABASE_URL`        | site (build + browser)               | No                    |
| `PUBLIC_SUPABASE_ANON_KEY`   | site (build + browser)               | No — protected by RLS |
| `PUBLIC_SITE_URL`            | site (canonical URLs, sitemap)       | No                    |
| `DATA_SOURCE`                | build (`supabase` \| `fixtures`)     | No                    |
| `PUBLIC_CONTACT_WHATSAPP`    | site (optional, `+573XXXXXXXXX`)     | No                    |
| `CLOUDFLARE_DEPLOY_HOOK_URL` | Supabase Edge Function secret only   | **Yes**               |
| `ALLOWED_ORIGINS`            | Supabase Edge Function secret (CORS) | No                    |

## 7. Free-tier budget (approximate)

| Service                  | Limit that matters                        | Our expected use                                      |
| ------------------------ | ----------------------------------------- | ----------------------------------------------------- |
| Cloudflare Pages         | 500 builds / month, 20 000 files / deploy | One build per admin save; a few hundred images        |
| Supabase DB              | 500 MB                                    | A few MB of rows                                      |
| Supabase Storage         | 1 GB                                      | ~200 KB × photos → ~5 000 photos                      |
| Supabase egress          | 5 GB / month                              | Only at build time (images served from Cloudflare)    |
| Supabase project pausing | Paused after ~7 days of inactivity        | Weekly keep-alive GitHub Action ([M7](MILESTONES.md)) |
