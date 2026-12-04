# 0004. Supabase for database, auth and storage

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

We need a relational store for listings, file storage for photos, and authentication for a
single administrator, all free and without running our own server.

## Decision

We will use **Supabase (Free plan)**:

- **Postgres** for `apartments`, `apartment_images` and `admins`, with `CHECK` constraints
  mirroring the business rules and **Row Level Security** on every table.
- **Storage** bucket `apartment-images`: public read, admin-only write, restricted to
  `image/webp` and 300 KB per file.
- **Auth** with email + password for the administrator.
- **Edge Functions** for the one piece of server logic we need (rebuild trigger).

Schema changes are versioned as SQL files in `supabase/migrations/`.

## Alternatives considered

- **Firebase**: NoSQL fits relational filtering worse; vendor-specific rules language.
- **Cloudflare D1 + R2**: attractive (same vendor as hosting) but would require writing our own
  auth and API layer.
- **Google Sheets / JSON in the repo**: no auth, no storage, fragile.

## Consequences

- One vendor covers data, files and auth; RLS lets the browser talk to it safely.
- Free projects are **paused after ~7 days of inactivity**. Because the public site is
  static it keeps working, but the admin and builds would fail; mitigated by a weekly
  keep-alive job.
- Free tier has no automatic backups we can rely on; a scheduled export is planned (M8).
- Thanks to [ADR 0003](0003-hexagonal-architecture.md), Supabase is replaceable.
