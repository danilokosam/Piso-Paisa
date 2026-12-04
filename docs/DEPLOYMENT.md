# Deployment

How the production site is wired, from zero to "saving in the admin updates the public site".
Everything runs on free tiers. Architecture and reasons: [ARCHITECTURE.md](ARCHITECTURE.md),
[ADR 0005](adr/0005-cloudflare-pages-for-hosting.md) and
[ADR 0010](adr/0010-site-rebuild-via-edge-function.md).

```
 Admin (browser) ──save──▶ Supabase (Postgres + Storage, RLS)
        │
        └──POST /functions/v1/trigger-rebuild (admin's JWT)
                 │  claim_site_rebuild(): admin? cool-down 30 s?
                 ▼
          Cloudflare Pages deploy hook (secret) ──▶ build: bun run build
                                                      │ reads Supabase, mirrors photos
                                                      ▼
                                             https://piso-paisa.pages.dev
```

> **Secrets.** The only secret in production is the Cloudflare **deploy hook URL**. It lives as a
> Supabase Edge Function secret and nowhere else: not in the repository, not in Cloudflare
> environment variables and never in a `PUBLIC_*` variable. The Supabase `service_role` /
> `sb_secret_…` key is **not used** by the site, the build or the function.

## 1. Supabase project

1. Create a free project at <https://supabase.com/dashboard> (region close to Colombia, e.g.
   `sa-east-1` São Paulo or `us-east-1`). Keep the database password in a password manager.
2. Apply the schema from this repository:

   ```sh
   bunx supabase login
   bunx supabase link --project-ref <project-ref>
   bunx supabase db push        # applies supabase/migrations/*
   ```

3. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up"
   (the panel has no sign-up; admins are created by hand, step 2).
4. **Authentication → URL Configuration**: Site URL `https://piso-paisa.pages.dev`.
5. **Project Settings → API Keys**: copy the project URL and the **publishable** (anon) key.
   Both are public by design; Row Level Security protects the data.

## 2. Admin user

1. **Authentication → Users → Add user → Create new user**: email + a strong password, tick
   "Auto Confirm User".
2. **SQL Editor**, add the user to the allowlist (being signed in is not enough, BR-81):

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'owner@example.com';
   ```

To remove an admin, delete their row from `public.admins` (and optionally the auth user).

## 3. Cloudflare Pages

The project `piso-paisa` already exists and builds every push to `main` (previews for other
branches). Build command `bun run build`, output `dist`.

**Settings → Variables and Secrets** (Production; Preview may keep `DATA_SOURCE=fixtures`):

| Variable                       | Value                                                     |
| ------------------------------ | --------------------------------------------------------- |
| `DATA_SOURCE`                  | `supabase`                                                |
| `PUBLIC_SUPABASE_URL`          | `https://<project-ref>.supabase.co`                       |
| `PUBLIC_SUPABASE_ANON_KEY`     | publishable key from step 1.5                             |
| `PUBLIC_SITE_URL`              | `https://piso-paisa.pages.dev`                            |
| `PUBLIC_CONTACT_WHATSAPP`      | owner's number, `+573XXXXXXXXX` (currently a placeholder) |
| `NODE_VERSION` / `BUN_VERSION` | `24` / the version in `package.json` → `packageManager`   |

**Settings → Builds → Deploy hooks → Add deploy hook**: name `admin-publish`, branch `main`.
Copy the URL once and go straight to step 4; do not paste it anywhere else.

## 4. Edge Function `trigger-rebuild`

Put the secrets in a local file that git ignores (`.env.*`), so they never reach your shell
history:

```sh
# supabase/.env.production  (ignored by git)
CLOUDFLARE_DEPLOY_HOOK_URL=https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/…
ALLOWED_ORIGINS=https://piso-paisa.pages.dev
```

```sh
bunx supabase secrets set --env-file supabase/.env.production
bunx supabase functions deploy trigger-rebuild
```

- `ALLOWED_ORIGINS` is a comma-separated list of origins allowed to call the function from a
  browser (CORS). Add a custom domain here when there is one.
- `verify_jwt` is off for this function in `supabase/config.jsonc` on purpose: the function
  checks the bearer token itself and the database checks `is_admin()` inside
  `claim_site_rebuild()`. This lets the CORS preflight (which carries no token) through.
- `SUPABASE_URL` and `SUPABASE_ANON_KEY` are injected by Supabase; nothing else is needed.

**Rotating the hook** (if it ever leaks): delete it in Cloudflare, create a new one, update
`supabase/.env.production` and run `secrets set` again. No redeploy of the site is needed.

## 5. Keep-alive

Supabase pauses free projects after 7 days without activity. The workflow
`.github/workflows/keep-alive.yml` reads one row twice a week. Give it the two public values as
repository **variables** (not secrets):

```sh
gh variable set PUBLIC_SUPABASE_URL --body "https://<project-ref>.supabase.co"
gh variable set PUBLIC_SUPABASE_ANON_KEY --body "<publishable key>"
```

Run it once by hand (**Actions → Supabase keep-alive → Run workflow**) to check it. GitHub
disables scheduled workflows after 60 days without repository activity; re-enable it from the
Actions tab if that happens.

## 6. Check that it works

1. Open `https://piso-paisa.pages.dev/admin/` and sign in with the admin user.
2. Edit a listing and save. The dashboard shows **"Publicando los cambios…"**.
3. Cloudflare → `piso-paisa` → Deployments shows a new build started by the deploy hook.
4. After 1–3 minutes the public page shows the change; the dashboard then shows
   **"Sitio publicado: …"**.

## Troubleshooting

| Symptom in the panel                                 | Likely cause                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| "Este usuario no es administrador."                  | The user is not in `public.admins` (step 2).                                                         |
| "Hay cambios que todavía no están…" after every save | Deploy hook URL wrong or deleted: check the function logs (Dashboard → Edge Functions), then step 4. |
| Browser console: CORS error on `trigger-rebuild`     | The site origin is missing from `ALLOWED_ORIGINS`.                                                   |
| "Se acaba de iniciar otra publicación…"              | Normal: two saves within 30 s. Wait and press **Publicar ahora** so the last change is built.        |
| Site and panel fail to load data after a quiet week  | The project was paused: restore it in the Supabase dashboard and check the keep-alive runs.          |
| Build fails in Cloudflare with "invalid at …"        | A row in the database breaks a domain rule; the log names the listing and the field.                 |
