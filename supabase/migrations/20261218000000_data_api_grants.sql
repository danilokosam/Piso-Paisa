-- Data API privileges are explicit on new Supabase projects.
-- RLS still restricts writes and unpublished listings to admins.
grant select on public.apartments to anon, authenticated;
grant insert, update, delete on public.apartments to authenticated;
grant select on public.admins, public.site_rebuilds to authenticated;
