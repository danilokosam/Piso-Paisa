# Architecture Decision Records

An ADR captures **one** significant decision: its context, the decision, and its consequences.
We use the lightweight [Michael Nygard format](0001-record-architecture-decisions.md).

## Rules

- File name: `NNNN-kebab-case-title.md`, numbered sequentially. Copy [template.md](template.md).
- ADRs are **immutable once Accepted**. To change a decision, write a new ADR and mark the old
  one `Superseded by NNNN`.
- Any pull request that changes an architectural decision must include the ADR.

## Index

| #                                                       | Title                                                   | Status   |
| ------------------------------------------------------- | ------------------------------------------------------- | -------- |
| [0001](0001-record-architecture-decisions.md)           | Record architecture decisions                           | Accepted |
| [0002](0002-static-site-generation-with-astro.md)       | Static site generation with Astro                       | Accepted |
| [0003](0003-hexagonal-architecture.md)                  | Hexagonal architecture (ports & adapters)               | Accepted |
| [0004](0004-supabase-for-data-auth-and-storage.md)      | Supabase for database, auth and storage                 | Accepted |
| [0005](0005-cloudflare-pages-for-hosting.md)            | Cloudflare Pages for hosting                            | Accepted |
| [0006](0006-client-side-filtering.md)                   | Client-side filtering over a build-time dataset         | Accepted |
| [0007](0007-browser-side-image-compression.md)          | Browser-side image compression to WebP                  | Accepted |
| [0008](0008-build-time-image-mirroring.md)              | Build-time image mirroring and optimization             | Accepted |
| [0009](0009-admin-auth-with-supabase-and-rls.md)        | Admin authentication with Supabase Auth + RLS allowlist | Accepted |
| [0010](0010-site-rebuild-via-edge-function.md)          | Site rebuild via an authenticated Edge Function         | Accepted |
| [0011](0011-zod-as-single-validation-layer.md)          | Zod as the single validation layer                      | Accepted |
| [0012](0012-bilingual-site-with-astro-i18n.md)          | Bilingual site with Astro i18n routing                  | Accepted |
| [0013](0013-bun-tooling-and-test-driven-development.md) | Bun tooling and test-driven development                 | Accepted |
| [0014](0014-custom-attributes-instead-of-cms.md)        | Custom attributes instead of a CMS                      | Accepted |
| [0015](0015-google-maps-embed-and-location-privacy.md)  | Google Maps embed and location privacy                  | Accepted |
| [0016](0016-single-table-with-jsonb-collections.md)     | Single table with JSONB photo and attribute lists       | Accepted |
