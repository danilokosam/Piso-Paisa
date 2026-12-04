# 0015. Google Maps embed and location privacy

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

Each listing detail page should show a map. Interactive map APIs require API keys and
billing accounts. Publishing the exact address of an occupied apartment can also be a
privacy and security concern for the owner or tenants.

## Decision

- Use a **Google Maps `<iframe>` embed without an API key**
  (`https://www.google.com/maps?q=<query>&output=embed`), with `loading="lazy"`,
  `referrerpolicy="no-referrer-when-downgrade"` and a descriptive `title`.
- The query is built by a pure domain function (BR-14): exact coordinates/address only when
  `showExactLocation` is `true`; otherwise `"<neighborhood>, <municipality>, Antioquia, Colombia"`.
- The query is URL-encoded; the iframe `src` is built only from validated fields.
- The CSP allows `frame-src https://www.google.com`.
- The URL builder lives behind a small function so switching to the official Maps Embed API
  (free, needs a key) or to OpenStreetMap is a one-file change.

## Alternatives considered

- **Google Maps JavaScript API**: requires key + billing account; heavier.
- **Leaflet + OpenStreetMap**: free and open, but needs JS and tile usage policy compliance.
- **Static map images**: require an API key.

## Consequences

- Zero cost, zero JavaScript, lazy-loaded so it doesn't affect initial load.
- The keyless embed URL format is not an officially documented contract; if Google changes
  it, we switch to the Maps Embed API (keyed, still free).
