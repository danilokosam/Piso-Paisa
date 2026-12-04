# 0014. Custom attributes instead of a CMS

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The owner wants to add extra information to a listing in the future without asking a
developer (e.g. "View: city", "Gas installation: yes"), but explicitly does not want a CMS.

## Decision

Each listing has a `custom_attributes` **JSONB** column holding an ordered list of
`{ labelEs, labelEn?, valueEs, valueEn? }`, validated with Zod (BR-30…BR-33). The admin form
offers an "Add field" button that appends a label/value row, and rows can be removed or
reordered. Values are always rendered as escaped plain text.

Custom attributes are display-only. When one becomes important enough to filter by, it is
promoted to a typed column through a migration and a new business rule.

## Alternatives considered

- **Headless CMS (Decap, Sanity, Strapi)**: more power, more moving parts, unwanted.
- **EAV tables**: flexible but complex to query and validate.
- **Adding columns for every request**: needs a developer each time.

## Consequences

- The owner can extend listings on their own, with no schema changes.
- No filtering, sorting or typed validation on custom attributes (by design).
- Size limits prevent abuse of the JSONB column.
