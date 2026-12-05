# 0012. Bilingual site with Astro i18n routing

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The site must be available in Spanish (main audience) and English (foreign buyers and
investors), with a language switch button, without hurting SEO.

## Decision

- Use Astro's built-in i18n routing: Spanish is the default locale **without prefix** (`/`),
  English under `/en/`. Route segments are localized
  (`/apartamentos/<slug>` ↔ `/en/apartments/<slug>`).
- Pages: the home page at the root (`/` ↔ `/en/`); the catalog with filters at
  `/apartamentos/` ↔ `/en/apartments/`, next to the listings it links to (since 2026-12).
- Both versions are **pre-rendered static pages**; the switcher is a plain link to the
  equivalent page in the other language (no client-side translation).
- `<html lang>`, `hreflang` alternates, localized `<title>`/meta and sitemap alternates on
  every page.
- UI strings live in typed dictionaries (`src/i18n/es.ts`, `src/i18n/en.ts`); a test ensures
  both dictionaries have exactly the same keys.
- Listing content: Spanish required, English optional with Spanish fallback (BR-41).
- The admin panel uses the same dictionaries.

## Alternatives considered

- **Client-side translation toggle**: search engines index only one language; flash of
  wrong content.
- **Automatic machine translation at build time**: cost and quality concerns; can be added
  later as an optional admin helper.

## Consequences

- Twice the number of pages (still tiny), excellent multilingual SEO.
- Every new UI string must be added to both dictionaries (enforced by a test).
