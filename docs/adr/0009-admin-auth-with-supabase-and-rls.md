# 0009. Admin authentication with Supabase Auth + RLS allowlist

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The admin panel is part of a static site. Any password check implemented in client-side
JavaScript can be read and bypassed. The real protection must live where the data lives.

## Decision

- The administrator logs in at `/admin` with **email and password via Supabase Auth**.
- **Public sign-ups are disabled** in the Supabase project. The admin user is created
  manually in the Supabase dashboard.
- An `admins(user_id)` table lists who may write. All write policies (tables and storage)
  require `auth.uid() IN (SELECT user_id FROM admins)` — being authenticated is not enough.
- Anonymous users can only `SELECT` listings whose status is `available` or `reserved`, and
  their images.
- `/admin` is static HTML plus a client script; it is `noindex`, disallowed in `robots.txt`,
  and served with strict security headers (CSP, `frame-ancestors 'none'`).
- The `service_role` key is never used by the website.

## Alternatives considered

- **Shared password in client JS / env var**: not real security on a static site.
- **Cloudflare Access in front of `/admin`**: good extra layer, can be added later; it does not
  replace database-level authorization.
- **Magic links / OAuth**: the owner prefers email + password.

## Consequences

- Even if someone obtains the public anon key or creates a session, they cannot modify data.
- Password reset goes through Supabase's email flow (free tier has low email rate limits;
  fine for one user).
- RLS policies must be covered by tests (Milestone 3) since they are the security boundary.

## Implementation notes (M6)

- The panel is static (`/admin/`, `/admin/apartamento/`); its scripts talk to Supabase with the
  public anon key and the admin's session. `src/infrastructure/browser/admin-container.ts` is
  the only browser composition root, and lint rules keep build-time code out of it.
- After sign-in the panel also checks `is_admin()`; non-admin users are signed out at once.
- The `/admin/*` CSP allows only `'self'` and the configured Supabase origin, rendered into
  `dist/_headers` at build time (`src/infrastructure/headers.ts`).
