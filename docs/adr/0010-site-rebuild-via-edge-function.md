# 0010. Site rebuild via an authenticated Edge Function

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

After the admin saves a change, the static site must be rebuilt. Cloudflare Pages exposes a
**Deploy Hook URL**: whoever knows it can trigger builds, so it is a secret and cannot be
shipped to the browser. A Postgres row-level webhook would fire once **per row** (a listing
with 10 photos would trigger 11 builds), wasting the 500 builds/month quota.

## Decision

We will expose a Supabase **Edge Function `trigger-rebuild`** that:

1. Requires a valid Supabase JWT and verifies the caller is in `admins`.
2. Applies a short cool-down (e.g. ignores calls within 30 s of the previous accepted call,
   tracked in a `site_rebuilds` table) to collapse bursts.
3. `POST`s to the Cloudflare Pages deploy hook, whose URL is stored as a function secret.

The `SaveApartment`, `DeleteApartment` and `ChangeStatus` use cases call the
`SiteRebuildTrigger` port **once, after all writes succeed**. A failed rebuild request does not
roll back the data change; the admin UI shows a "retry publish" action.

## Alternatives considered

- **Supabase Database Webhooks on table changes**: per-row firing, no batching.
- **Calling the deploy hook from the browser**: leaks the secret.
- **Scheduled rebuilds (cron)**: delays changes by hours; wastes builds when nothing changed.

## Consequences

- The deploy hook secret never leaves the server side.
- Exactly one build per admin action, protected against abuse.
- One small piece of Deno code to maintain and test.
- Swapping hosting (e.g. back to Vercel/Netlify) only means changing the secret URL.

## Implementation notes (M7)

- The cool-down and the admin check are SQL functions (`claim_site_rebuild`,
  `finish_site_rebuild`) over the `site_rebuilds` table, called with the caller's JWT. An
  advisory lock makes concurrent claims hand out a single slot. Admins can read the table;
  nobody writes it directly.
- Calls inside the 30 s cool-down are answered `throttled` (with `retryAfter`) instead of
  being silently dropped; the panel shows "unpublished changes" and a **Publicar ahora** button.
- `verify_jwt` is off for the function so the CORS preflight reaches it; the function rejects
  requests without a bearer token and the database rejects non-admins (`42501` → 403).
- Setup steps: [docs/DEPLOYMENT.md](../DEPLOYMENT.md).
