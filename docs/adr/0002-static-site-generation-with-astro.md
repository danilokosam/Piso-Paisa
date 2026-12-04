# 0002. Static site generation with Astro

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The catalog changes a few times per week at most, but it is read many times per day.
It must load fast on mobile networks in Colombia and rank well in search engines. The
budget is zero, so we want to avoid servers and per-request compute.

## Decision

We will build the site with **Astro in `output: 'static'` mode**. All listing data is
fetched **once during `astro build`**, and every public page (catalog and listing detail, in
both languages) is pre-rendered to HTML. The site is rebuilt whenever the administrator
changes data ([ADR 0010](0010-site-rebuild-via-edge-function.md)).

JavaScript is shipped only where it is needed: the catalog filter script and the admin panel.

## Alternatives considered

- **SSR / on-demand rendering**: always fresh data, but costs compute per request, adds
  latency, and would query the database on every visit.
- **Next.js static export**: works, but ships a React runtime by default; Astro ships zero
  JS by default and has first-class i18n, sitemap and image tooling.
- **Single-page app fetching from Supabase**: poor SEO and a database request per visit.

## Consequences

- Very fast pages, cheap hosting, great SEO, and the database is not on the hot path.
- Data changes appear only after a rebuild (1–3 minutes). Acceptable for a catalog.
- The build depends on the database being reachable; a failing or invalid read **fails the
  build** and the previous deployment stays live (safe failure).
