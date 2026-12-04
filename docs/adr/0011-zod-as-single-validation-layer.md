# 0011. Zod as the single validation layer

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The same data crosses several trust boundaries: admin form → database → build → browser
filters via URL. Duplicated hand-written validation drifts out of sync.

## Decision

Every boundary validates with **Zod schemas defined once in `src/domain/`**, and TypeScript
types are inferred from them (`z.infer`):

| Boundary                     | Schema use                                                            |
| ---------------------------- | --------------------------------------------------------------------- |
| Admin form submit            | `ApartmentInputSchema.safeParse` → field errors shown in the form     |
| Repository read (build time) | Rows parsed into domain objects; invalid data fails the build         |
| URL query → filter state     | `SearchParamsSchema` with `.catch()` defaults: invalid values ignored |
| Environment variables        | `EnvSchema` parsed at startup; missing config fails fast              |
| Edge Function request        | Request body/headers validated                                        |

The database repeats critical constraints with `CHECK` constraints as defense in depth.

## Alternatives considered

- **Valibot**: smaller bundle; less ecosystem familiarity. Can be reconsidered if the client
  bundle size becomes a concern.
- **Manual validation**: error-prone and duplicated.

## Consequences

- One definition of "valid apartment" across the system, matched to `BUSINESS_RULES.md`.
- Zod adds some KB to the admin bundle and the catalog script; tree-shaking keeps the catalog
  script small (only the search schema is imported there).
