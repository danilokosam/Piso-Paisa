# 0003. Hexagonal architecture (ports & adapters)

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The owner explicitly wants to be able to swap the database, storage or hosting in the
future and to keep scaling. Coupling Astro pages directly to `supabase-js` would spread
vendor-specific code everywhere and make tests depend on the network.

## Decision

We will organize the code in layers with the dependency rule pointing inwards:

- `domain/` — pure business rules, types and Zod schemas. No I/O, no framework imports.
- `ports/` — TypeScript interfaces describing what the application needs:
  `ApartmentRepository`, `ImageStorage`, `ImageCompressor`, `SiteRebuildTrigger`, `AuthGateway`.
- `application/` — use cases that orchestrate domain + ports.
- `adapters/` — concrete implementations (Supabase, in-memory, canvas WebP, edge function).
- A single **composition root** wires adapters to ports based on validated environment
  variables.

Lint rules will forbid imports that break the dependency rule.

## Alternatives considered

- **Direct Supabase calls from pages/components**: less code at first, but vendor lock-in
  and hard-to-test code.
- **Full DDD with aggregates, domain events, CQRS**: overkill for a single-admin catalog.

## Consequences

- Changing the database means writing one new adapter that passes the same contract tests.
- Use cases are tested quickly with in-memory adapters, no network.
- Slightly more files and indirection than a "just call Supabase" approach.
