-- ============================================================================
-- Publishing bookkeeping for the `trigger-rebuild` Edge Function (ADR 0010).
-- BR-84: one rebuild per admin action, with a cool-down that collapses bursts.
-- BR-85: the admin panel reads the latest outcome to show "publishing…" or
--        "unpublished changes — retry".
-- The function calls these RPCs with the admin's own JWT: the database decides
-- who may publish and when, so the function never needs the service key.
-- ============================================================================

create table public.site_rebuilds (
  id           bigint generated always as identity primary key,
  requested_at timestamptz not null default now(),
  requested_by uuid default auth.uid() references auth.users (id) on delete set null,
  outcome      text not null default 'pending'
               check (outcome in ('pending', 'triggered', 'throttled', 'failed'))
);

create index site_rebuilds_requested_at_idx on public.site_rebuilds (requested_at desc);

alter table public.site_rebuilds enable row level security;

create policy "site_rebuilds: admins read the history"
  on public.site_rebuilds for select to authenticated
  using ((select public.is_admin()));

-- Read-only through the API: rows are written only by the functions below.
revoke all on public.site_rebuilds from anon;
revoke insert, update, delete, truncate, references, trigger on public.site_rebuilds from authenticated;

-- Reserves the right to call the deploy hook. Returns `pending` (go ahead, then call
-- finish_site_rebuild) or `throttled` with the seconds left in the cool-down.
create function public.claim_site_rebuild()
returns table (id bigint, outcome text, retry_after integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cooldown constant interval := interval '30 seconds';
  last_at timestamptz;
  new_id bigint;
begin
  if not public.is_admin() then
    raise exception 'only administrators can publish the site' using errcode = '42501';
  end if;

  -- Serialize concurrent claims so a burst hands out exactly one slot.
  perform pg_advisory_xact_lock(hashtext('public.site_rebuilds'));

  select max(r.requested_at) into last_at
  from public.site_rebuilds r
  where r.outcome in ('pending', 'triggered');

  if last_at is not null and last_at > clock_timestamp() - cooldown then
    insert into public.site_rebuilds (outcome) values ('throttled')
    returning site_rebuilds.id into new_id;
    return query select new_id, 'throttled'::text,
      greatest(1, ceil(extract(epoch from (last_at + cooldown - clock_timestamp()))))::integer;
  else
    insert into public.site_rebuilds (requested_at, outcome) values (clock_timestamp(), 'pending')
    returning site_rebuilds.id into new_id;
    return query select new_id, 'pending'::text, 0;
  end if;
end;
$$;

-- Records whether the deploy hook accepted the request. Only a pending slot changes.
create function public.finish_site_rebuild(rebuild_id bigint, succeeded boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'only administrators can publish the site' using errcode = '42501';
  end if;

  update public.site_rebuilds
  set outcome = case when succeeded then 'triggered' else 'failed' end
  where site_rebuilds.id = rebuild_id and site_rebuilds.outcome = 'pending';
end;
$$;

revoke execute on function public.claim_site_rebuild() from public, anon;
revoke execute on function public.finish_site_rebuild(bigint, boolean) from public, anon;
grant execute on function public.claim_site_rebuild() to authenticated;
grant execute on function public.finish_site_rebuild(bigint, boolean) to authenticated;
