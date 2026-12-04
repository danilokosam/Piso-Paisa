-- ============================================================================
-- Piso-Paisa — initial schema
-- Mirrors the domain rules in docs/BUSINESS_RULES.md (BR-xx) as defense in depth.
-- Security model: docs/adr/0009 (Auth + RLS allowlist). Layout: docs/adr/0016.
-- ============================================================================

-- ── Admin allowlist (ADR 0009, BR-81) ───────────────────────────────────────
-- Rows are added manually (dashboard / SQL). Being authenticated is NOT enough to write.

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

-- A signed-in user may only see whether they themselves are an admin.
create policy "admins: users read their own row"
  on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.admins from anon;
revoke insert, update, delete, truncate, references, trigger on public.admins from authenticated;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ── Listings ────────────────────────────────────────────────────────────────

create table public.apartments (
  id                  uuid primary key,
  slug                text not null unique
                      check (char_length(slug) <= 80 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), -- BR-43

  title_es            text not null check (char_length(title_es) between 10 and 120),        -- BR-42
  title_en            text check (char_length(title_en) between 10 and 120),
  description_es      text not null check (char_length(description_es) between 30 and 5000),
  description_en      text check (char_length(description_en) between 30 and 5000),

  sale_price          bigint check (sale_price between 1 and 1000000000000),                  -- BR-03
  rent_price          bigint check (rent_price between 1 and 1000000000000),                  -- BR-04
  admin_fee           bigint check (admin_fee between 0 and 100000000),                       -- BR-05

  municipality_id     text not null check (municipality_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),     -- BR-10
  neighborhood        text not null check (char_length(neighborhood) between 2 and 80),       -- BR-11
  address             text check (char_length(address) between 5 and 150),                    -- BR-12
  show_exact_location boolean not null default false,
  latitude            double precision check (latitude between 5.4 and 8.9),                   -- BR-13
  longitude           double precision check (longitude between -77.2 and -73.8),

  stratum             smallint not null check (stratum between 1 and 6),                       -- BR-20
  area_m2             numeric(7, 2) not null check (area_m2 > 0 and area_m2 <= 10000),         -- BR-21
  bedrooms            smallint not null check (bedrooms between 0 and 20),                     -- BR-22
  bathrooms           numeric(3, 1) not null
                      check (bathrooms between 0 and 20 and bathrooms * 2 = trunc(bathrooms * 2)), -- BR-23
  parking_spots       smallint not null check (parking_spots between 0 and 10),                -- BR-24
  floor               smallint check (floor between -5 and 100),                               -- BR-25
  year_built          smallint check (year_built >= 1900),                                     -- BR-26
  amenities           text[] not null default '{}' check (cardinality(amenities) <= 50),       -- BR-27

  custom_attributes   jsonb not null default '[]'
                      check (jsonb_typeof(custom_attributes) = 'array'
                             and jsonb_array_length(custom_attributes) <= 30),                 -- BR-32
  images              jsonb not null default '[]'
                      check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 30), -- BR-50

  status              text not null default 'draft'
                      check (status in ('draft', 'available', 'reserved', 'sold', 'rented')),  -- BR-60

  created_at          timestamptz not null default now(),                                      -- BR-65
  updated_at          timestamptz not null default now(),
  published_at        timestamptz,

  constraint apartments_price_required check (sale_price is not null or rent_price is not null), -- BR-02
  constraint apartments_coordinates_pair check ((latitude is null) = (longitude is null)),      -- BR-13
  constraint apartments_sold_needs_sale_price check (status <> 'sold' or sale_price is not null),     -- BR-62
  constraint apartments_rented_needs_rent_price check (status <> 'rented' or rent_price is not null), -- BR-62
  constraint apartments_public_needs_photos
    check (status not in ('available', 'reserved') or jsonb_array_length(images) >= 1)           -- BR-50
);

comment on table public.apartments is 'Listings. Photos and custom attributes are JSONB arrays (ADR 0016).';

create index apartments_status_idx on public.apartments (status);
create index apartments_created_at_idx on public.apartments (created_at desc);

-- Server-owned fields and invariants the client cannot bypass.
create function public.apartments_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_public boolean := new.status in ('available', 'reserved');
begin
  if tg_op = 'INSERT' then
    new.created_at   := now();
    new.published_at := case when is_public then now() end;
  else
    -- BR-43: the public URL never changes.
    if new.id <> old.id or new.slug <> old.slug then
      raise exception 'apartments.id and apartments.slug are immutable'
        using errcode = 'check_violation';
    end if;
    new.created_at   := old.created_at;
    -- BR-65: publishedAt records the FIRST publication only.
    new.published_at := coalesce(old.published_at, case when is_public then now() end);
  end if;

  new.updated_at := now();

  -- BR-56: every photo must live in this listing's own storage folder.
  if exists (
    select 1
    from jsonb_array_elements(new.images) as image
    where jsonb_typeof(image) <> 'object'
       or coalesce(left(image ->> 'path', 37), '') <> new.id::text || '/'
  ) then
    raise exception 'apartments.images paths must start with the listing id'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger apartments_before_write
  before insert or update on public.apartments
  for each row execute function public.apartments_before_write();

-- ── Row Level Security (ADR 0009) ───────────────────────────────────────────

alter table public.apartments enable row level security;

-- BR-61: everyone (including the static build with the anon key) reads public listings.
create policy "apartments: public listings are readable by everyone"
  on public.apartments for select to anon, authenticated
  using (status in ('available', 'reserved'));

-- BR-81/82: only allowlisted admins see drafts and closed listings, and write.
create policy "apartments: admins read everything"
  on public.apartments for select to authenticated
  using ((select public.is_admin()));

create policy "apartments: admins insert"
  on public.apartments for insert to authenticated
  with check ((select public.is_admin()));

create policy "apartments: admins update"
  on public.apartments for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "apartments: admins delete"
  on public.apartments for delete to authenticated
  using ((select public.is_admin()));

-- Defense in depth: anon never writes, and TRUNCATE bypasses RLS so nobody gets it.
revoke insert, update, delete, truncate, references, trigger on public.apartments from anon;
revoke truncate, references, trigger on public.apartments from authenticated;

-- ── Storage: listing photos (ADR 0007, BR-52, BR-56) ────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('apartment-images', 'apartment-images', true, 307200, array['image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public read happens through the public bucket URL; these policies cover the API.
create policy "apartment-images: admins read"
  on storage.objects for select to authenticated
  using (bucket_id = 'apartment-images' and (select public.is_admin()));

create policy "apartment-images: admins upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'apartment-images'
    and (select public.is_admin())
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
  );

create policy "apartment-images: admins update"
  on storage.objects for update to authenticated
  using (bucket_id = 'apartment-images' and (select public.is_admin()))
  with check (bucket_id = 'apartment-images' and (select public.is_admin()));

create policy "apartment-images: admins delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'apartment-images' and (select public.is_admin()));
