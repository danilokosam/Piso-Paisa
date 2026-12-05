# Piso-Paisa

A fast, SEO-friendly, bilingual (Spanish / English) real-estate catalog for apartments
for **sale and rent** across the department of **Antioquia, Colombia**. Prices are in **COP**.

The whole stack runs on free tiers. The site is a set of pure static pages: listing data is
downloaded **once, at build time**, and search filters run **locally in the visitor's browser**,
so filtering never hits the database.

> Status: **Milestone 8 — Hardening & launch** done. Live (sample data): https://piso-paisa.pages.dev. See [docs/MILESTONES.md](docs/MILESTONES.md).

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

## How it works (one minute version)

```
 ┌──────────────┐  1. save listing + WebP photos   ┌───────────────────────┐
 │  /admin      │ ───────────────────────────────▶ │ Supabase              │
 │  (browser)   │  (photos compressed in browser)   │  Postgres + Storage   │
 └──────┬───────┘                                   └──────────┬────────────┘
        │ 2. "rebuild please" (authenticated)                  │
        ▼                                                      │ 4. read listings
 ┌──────────────────────┐ 3. deploy hook ┌──────────────────┐  │    once, at build
 │ Supabase Edge Fn     │ ─────────────▶ │ Cloudflare Pages │◀─┘
 │ trigger-rebuild      │                │ astro build      │
 └──────────────────────┘                └────────┬─────────┘
                                                  │ 5. static HTML + JSON + optimized images
                                                  ▼
                                        Visitors: instant local filtering, no DB calls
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
bun run test:e2e          # Playwright
```

## License

All rights reserved. This repository is private-use software for a family real-estate business.
