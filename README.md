# Piso-Paisa

A fast, SEO-friendly, bilingual (Spanish / English) real-estate catalog for apartments
for **sale and rent** across the department of **Antioquia, Colombia**. Prices are in **COP**.

The whole stack runs on free tiers. The site is a set of pure static pages: listing data is
downloaded **once, at build time**, and search filters run **locally in the visitor's browser**,
so filtering never hits the database.

> Status: **M9 — Home page and catalog polish** done. Live with sample data:
> https://piso-paisa.pages.dev. Before launch: real listings and photos, the real WhatsApp
> number and real customer reviews (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)). Roadmap:
> [docs/MILESTONES.md](docs/MILESTONES.md).

## What it does

**For visitors** (Spanish at `/`, English at `/en/`):

- **Home page**: a search box, featured apartments, why to choose us, a photo gallery, how it
  works step by step and customer reviews, with scroll animations made in CSS only (static
  for reduced motion).
- **Catalog** (`/apartamentos/`): filters by sale or rent, price, town, bedrooms, bathrooms,
  stratum, area, parking and amenities. They run in the browser and are kept in the URL, so a
  search can be shared.
- **Apartment page**: photo gallery, prices in COP, features, an approximate map and a
  WhatsApp button with a message that names the apartment.
- **Favourites**: save apartments with the heart. They stay in the browser; no account needed.
- **Light and dark theme**, accessible (WCAG 2.2 AA, checked with axe) and fast (Lighthouse
  99–100).
- **Link previews**: sharing a link on WhatsApp, Facebook or X shows a card with an image,
  title and description.

**For the owner** (`/admin/`, Spanish, sign-in required):

- Create, edit and delete listings in both languages, with custom features.
- Upload photos from the phone: they are compressed in the browser before upload.
- Change the status (draft, available, reserved, sold, rented).
- **Publish now**: rebuilds the public site in about a minute.

## Tech stack

| Concern                   | Choice                                                       | Why (short)                                                          | ADR                                                              |
| ------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Framework                 | [Astro](https://astro.build) in static (SSG) mode            | Zero-JS-by-default static HTML, great SEO                            | [0002](docs/adr/0002-static-site-generation-with-astro.md)       |
| Language                  | TypeScript (strict)                                          | Type safety across domain, adapters and UI                           | —                                                                |
| Styles                    | Tailwind CSS                                                 | Utility-first, purged CSS, tiny output                               | —                                                                |
| Validation                | [Zod](https://zod.dev)                                       | One schema validates the admin form, the database rows and the build | [0011](docs/adr/0011-zod-as-single-validation-layer.md)          |
| Database, Auth, Storage   | [Supabase](https://supabase.com) (free tier)                 | Postgres + Row Level Security + Auth + Storage in one place          | [0004](docs/adr/0004-supabase-for-data-auth-and-storage.md)      |
| Hosting                   | [Cloudflare Pages](https://pages.cloudflare.com) (free tier) | Commercial use allowed, unlimited static bandwidth                   | [0005](docs/adr/0005-cloudflare-pages-for-hosting.md)            |
| Maps                      | Google Maps `<iframe>` embed (no API key)                    | Free and simple                                                      | [0015](docs/adr/0015-google-maps-embed-and-location-privacy.md)  |
| Runtime / package manager | [Bun](https://bun.sh)                                        | Fast installs and scripts. **Do not use npm.**                       | [0013](docs/adr/0013-bun-tooling-and-test-driven-development.md) |
| Tests                     | Vitest (unit/integration) + Playwright (end-to-end)          | Test-first workflow                                                  | [0013](docs/adr/0013-bun-tooling-and-test-driven-development.md) |
| i18n                      | Astro i18n routing, typed dictionaries                       | Spanish by default, English at `/en/`                                | [0012](docs/adr/0012-bilingual-site-with-astro-i18n.md)          |

## How it works (one minute version)

```mermaid
flowchart LR
  admin["/admin<br/>(owner's browser)"]
  supa[("Supabase<br/>Postgres + Storage")]
  fn["Edge Function<br/>trigger-rebuild"]
  cf["Cloudflare Pages<br/>astro build"]
  visitors(["Visitors"])

  admin -- "1 · save listing + WebP photos<br/>(compressed in the browser)" --> supa
  admin -- "2 · publish (signed in)" --> fn
  fn -- "3 · deploy hook" --> cf
  supa -- "4 · listings read once,<br/>at build time" --> cf
  cf -- "5 · static HTML + JSON +<br/>optimized images" --> visitors
```

Read the full picture in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documentation map

| Document                                         | What it answers                                                      |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) | What a listing is, its lifecycle, which rules the code must enforce  |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)     | Layers, ports & adapters, data flow, folder layout, security model   |
| [docs/MILESTONES.md](docs/MILESTONES.md)         | Roadmap, scope and acceptance criteria of every milestone            |
| [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md)       | Owner's guide to the admin panel (Spanish)                           |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)         | Production setup: Supabase, admin user, Cloudflare, deploy hook      |
| [docs/adr/](docs/adr/README.md)                  | Architecture Decision Records: why each important decision was made  |
| [CONTRIBUTING.md](CONTRIBUTING.md)               | Setup, TDD workflow, commit and branch conventions, review checklist |

## Quick start

> Requires Bun ≥ 1.3 and Node.js ≥ 22.23.

```bash
bun install
cp .env.example .env      # fill in your Supabase project values
bun run dev               # http://localhost:4321
bun run test              # Vitest
bunx playwright install   # once, browsers for e2e
bun run test:e2e          # Playwright (public site, sample data)
```

Without Supabase values the site builds from the sample data (`DATA_SOURCE=fixtures`). To try
the admin panel locally, start the local stack (`bunx supabase start`, needs Docker) and run
`bun run test:e2e:admin`; [CONTRIBUTING.md](CONTRIBUTING.md) has the details.

### Useful scripts

| Command                                                     | What it does                                       |
| ----------------------------------------------------------- | -------------------------------------------------- |
| `bun run lint` · `bun run typecheck` · `bun run format`     | Code checks                                        |
| `bun run test:coverage`                                     | Unit tests with coverage thresholds                |
| `bun run test:e2e:admin`                                    | Admin panel journeys against local Supabase        |
| `bun run lighthouse`                                        | Performance, accessibility and SEO budgets         |
| `bunx playwright test --config scripts/og-images.config.ts` | Regenerates the link preview cards in `public/og/` |

## License

All rights reserved. This repository is private-use software for a family real-estate business.
