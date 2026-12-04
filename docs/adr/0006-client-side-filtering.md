# 0006. Client-side filtering over a build-time dataset

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

Visitors filter by price, location, bedrooms, etc. Querying the database on each change would
add latency, consume free-tier quota and require the database to be on the hot path.
The catalog is small (tens to a few hundred listings).

## Decision

At build time we embed a **compact JSON dataset** of all public listings (only the fields
needed for filtering and cards) in the catalog page. A small TypeScript script runs the
**pure filter/sort engine** from `src/domain/search` in the browser and shows/hides the
pre-rendered cards. Filter state is encoded in the URL query string and parsed with Zod.

All listing cards are present in the HTML, so search engines see every listing.

## Alternatives considered

- **Supabase queries per filter change**: violates the "zero unnecessary requests" goal.
- **Client-rendered cards from JSON**: smaller HTML, but worse SEO and first paint.
- **Search service (Algolia, Pagefind)**: unnecessary for this data size.

## Consequences

- Filtering is instant and works offline once loaded.
- The filter engine is pure and therefore trivially unit-testable.
- HTML size grows linearly with listings. Reconsider (e.g. pagination or a separate
  `catalog.json` file) if the catalog exceeds ~1 000 listings.
