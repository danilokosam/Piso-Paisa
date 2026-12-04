# 0016. Single `apartments` table with JSONB photo and attribute lists

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The first architecture draft listed a separate `apartment_images` table. Saving a listing then
means several statements (listing row + N image rows) that must succeed or fail together.
`supabase-js` talks to PostgREST, which has no client-side transactions; atomic multi-table
writes would need a Postgres function (RPC) per operation, adding SQL to maintain and test.

Photos (max 30) and custom attributes (max 30) are small, always read together with their
listing, never queried on their own, and already validated as arrays by the domain schema.

## Decision

Store listings in **one `apartments` row** with:

- `images jsonb` — ordered array of `{ path, width, height, altEs?, altEn? }` (order = position, BR-54)
- `custom_attributes jsonb` — ordered array of `{ labelEs, labelEn?, valueEs, valueEn? }`
- `amenities text[]`

The database still defends itself:

- `CHECK` constraints on array type and length (≤ 30), price/status consistency, ranges.
- A `BEFORE INSERT OR UPDATE` trigger enforces that every photo path is inside the listing's
  own folder (`<id>/…`), that `id`/`slug` are immutable, and sets timestamps (BR-65).
- Element shapes are validated by the shared Zod schema on write and again on every read
  (adapters parse rows with `ApartmentSchema`).

## Alternatives considered

- **`apartment_images` table + RPC for atomic saves**: more normalized, but more SQL and
  more round trips for no query we actually need.
- **`apartment_images` table without transactions**: risk of half-saved listings.

## Consequences

- Create, update and delete are single atomic statements.
- Reordering photos is just writing a new array.
- Querying "all photos across listings" requires `jsonb_array_elements`; acceptable (not needed).
- If photos ever need their own lifecycle (e.g. per-photo moderation), revisit with a new ADR.
