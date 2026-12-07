-- ZahradniCzech application schema (docs/podklady.md, "Datový model").
-- The crop catalog stays in schema encyclopedia (editorial source of truth, unchanged).
-- This migration adds the app layer in public:
--   * crop_profiles / crop_neighbors: structured, app-facing data per encyclopedia crop
--   * read-only views over encyclopedia for the catalog screens
--   * user data: profiles, preferences, gardens, items, plantings, tasks, journal, tips
-- Every public table has RLS enabled; user rows are scoped by auth.uid().

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.experience_level as enum ('beginner', 'intermediate', 'advanced');
create type public.garden_type as enum ('house', 'cottage', 'allotment', 'balcony');
create type public.garden_size as enum ('lt50', '50_200', '200_500', 'gt500');
create type public.theme_pref as enum ('system', 'light', 'dark');
create type public.item_kind as enum (
  'bed', 'raised_bed', 'greenhouse', 'cold_frame', 'gazebo', 'pool', 'pond', 'terrace',
  'shed', 'rain_barrel', 'fruit_tree', 'compost', 'sandpit', 'path', 'house', 'lawn'
);
create type public.item_source as enum ('manual', 'cadastre', 'detected');
create type public.season as enum ('spring', 'summer', 'autumn', 'winter');
create type public.app_category as enum ('vegetable', 'fruit', 'herb', 'flower');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.task_type as enum ('sow', 'harvest', 'care', 'observe', 'work', 'custom');
create type public.task_source as enum ('catalog', 'crop', 'weather', 'custom');
create type public.journal_type as enum ('sow', 'harvest', 'care', 'observe');
create type public.neighbor_relation as enum ('good', 'bad');
create type public.rotation_group as enum ('brassica', 'fruiting', 'root', 'legume', 'allium', 'leafy', 'perennial', 'other');

-- ---------------------------------------------------------------------------
-- Crop app layer (keyed by encyclopedia.crops.crop_pk)
-- ---------------------------------------------------------------------------
create table public.crop_profiles (
  crop_pk bigint primary key references encyclopedia.crops (crop_pk) on delete cascade,
  slug text not null unique,
  app_category public.app_category not null default 'vegetable',
  difficulty public.difficulty,
  is_common boolean not null default false,           -- běžná česká zahradní plodina
  short_description text,
  icon text not null default 'leaf',
  sow_months smallint[] not null default '{}',        -- výsev / výsadba
  harvest_months smallint[] not null default '{}',
  care_months smallint[] not null default '{}',
  drying_months smallint[] not null default '{}',
  spacing_cm smallint,
  row_spacing_cm smallint,
  depth_cm numeric(4, 1),
  frost_hardiness text,
  rotation_group public.rotation_group,
  rotation_pause_years smallint not null default 3,
  steps jsonb not null default '[]'::jsonb,           -- [{ "title", "when", "text" }]
  tips jsonb not null default '[]'::jsonb,            -- ["…"]
  growth_stages jsonb not null default '[]'::jsonb,   -- [{ "name", "days" }]
  yield_kg_per_m2 numeric(5, 2),
  months_source text not null default 'parsed' check (months_source in ('parsed', 'curated', 'none')),
  reviewed boolean not null default false,            -- ověřeno redakcí zadavatele
  updated_at timestamptz not null default now(),
  constraint crop_profiles_months_valid check (
    sow_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]
    and harvest_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]
    and care_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]
    and drying_months <@ array[1,2,3,4,5,6,7,8,9,10,11,12]::smallint[]
  )
);
create index crop_profiles_common_idx on public.crop_profiles (is_common) where is_common;

create table public.crop_neighbors (
  crop_pk bigint not null references encyclopedia.crops (crop_pk) on delete cascade,
  other_crop_pk bigint not null references encyclopedia.crops (crop_pk) on delete cascade,
  relation public.neighbor_relation not null,
  note text,
  primary key (crop_pk, other_crop_pk),
  check (crop_pk <> other_crop_pk)
);
create index crop_neighbors_other_idx on public.crop_neighbors (other_crop_pk);

-- Read access to the catalog parts of encyclopedia (the schema is not exposed
-- through the Data API; clients reach it only through the views below).
grant usage on schema encyclopedia to anon, authenticated;
grant select on encyclopedia.crops, encyclopedia.cultivation, encyclopedia.protection,
  encyclopedia.storage, encyclopedia.sources, encyclopedia.nutrition to anon, authenticated;

create policy "catalog: read all" on encyclopedia.crops for select to anon, authenticated using (true);
create policy "catalog: read all" on encyclopedia.cultivation for select to anon, authenticated using (true);
create policy "catalog: read all" on encyclopedia.protection for select to anon, authenticated using (true);
create policy "catalog: read all" on encyclopedia.storage for select to anon, authenticated using (true);
create policy "catalog: read all" on encyclopedia.sources for select to anon, authenticated using (true);
create policy "catalog: read all" on encyclopedia.nutrition for select to anon, authenticated using (true);

-- Catalog views (security_invoker: they honour the policies above)
create view public.crops with (security_invoker = true) as
select
  c.crop_pk,
  coalesce(p.slug, 'plodina-' || c.crop_pk) as slug,
  c.legacy_id,
  c.czech_name as name,
  c.scientific_name as latin_name,
  c.family,
  c.category as encyclopedia_category,
  c.edible_part,
  c.status as research_status,
  coalesce(p.app_category, 'vegetable'::public.app_category) as category,
  p.difficulty,
  coalesce(p.is_common, false) as is_common,
  p.short_description,
  coalesce(p.icon, 'leaf') as icon,
  coalesce(p.sow_months, '{}') as sow_months,
  coalesce(p.harvest_months, '{}') as harvest_months,
  coalesce(p.care_months, '{}') as care_months,
  coalesce(p.drying_months, '{}') as drying_months,
  p.spacing_cm,
  p.row_spacing_cm,
  p.depth_cm,
  p.frost_hardiness,
  p.rotation_group,
  coalesce(p.rotation_pause_years, 3) as rotation_pause_years,
  coalesce(p.steps, '[]') as steps,
  coalesce(p.tips, '[]') as tips,
  coalesce(p.growth_stages, '[]') as growth_stages,
  p.yield_kg_per_m2,
  coalesce(p.months_source, 'none') as months_source,
  coalesce(p.reviewed, false) as reviewed,
  cu.site,
  cu.soil,
  cu.watering,
  cu.ph_min,
  cu.ph_max,
  cu.temperature_c,
  cu.sowing_cz as sowing_text,
  cu.germination_days,
  cu.harvest_days
from encyclopedia.crops c
left join public.crop_profiles p on p.crop_pk = c.crop_pk
left join lateral (
  select * from encyclopedia.cultivation x where x.crop_pk = c.crop_pk order by x.id limit 1
) cu on true
where c.canonical_crop_pk is null;

create view public.crop_protection with (security_invoker = true) as
select id, crop_pk, problem, symptoms, prevention, source_url
from encyclopedia.protection;

create view public.crop_storage with (security_invoker = true) as
select id, crop_pk, temperature_c, relative_humidity_pct, shelf_life, usage, source_url
from encyclopedia.storage;

create view public.crop_sources with (security_invoker = true) as
select id, crop_pk, topic, organization, url
from encyclopedia.sources;

-- ---------------------------------------------------------------------------
-- Users: profile + preferences (auth.users holds identities and sessions)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  nickname text,
  avatar_url text,
  experience public.experience_level,
  onboarding_completed boolean not null default false,
  onboarding_step smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  notify_frost boolean not null default true,
  notify_drought boolean not null default true,
  notify_storm boolean not null default true,
  notify_tasks boolean not null default true,
  notify_nameday boolean not null default false,
  channel_push boolean not null default true,
  channel_email boolean not null default false,
  digest_time time not null default '07:00',
  quiet_hours_enabled boolean not null default true,
  quiet_from time not null default '22:00',
  quiet_to time not null default '07:00',
  theme public.theme_pref not null default 'system',
  font_size text not null default 'normal' check (font_size in ('normal', 'large', 'xlarge')),
  temp_unit text not null default 'C' check (temp_unit in ('C', 'F')),
  week_start smallint not null default 1 check (week_start in (0, 1)),
  calendar_layers text[] not null default array['work', 'sow', 'harvest', 'mine', 'weather', 'holidays', 'moon'],
  selected_garden_id uuid,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Gardens and items (Garden 1 : N per user from MVP, decision 6. 12. 2026)
-- ---------------------------------------------------------------------------
create table public.gardens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  municipality text,
  region text,
  postcode text,
  lat double precision,
  lon double precision,
  garden_type public.garden_type,
  size_category public.garden_size,
  width_m numeric(6, 2) not null default 12,
  length_m numeric(6, 2) not null default 8,
  parcels jsonb not null default '[]'::jsonb,       -- [{ "ku": "Chotěboř", "kuCode": 123, "number": "1234/5", "accuracy": "…" }]
  outline jsonb,                                    -- GeoJSON polygon in local metres
  origin jsonb,                                     -- { "lat", "lon" } of the local origin
  north_rotation numeric(6, 2) not null default 0,  -- degrees
  boundary_approximate boolean not null default false,
  share_token text unique,
  setup_dismissed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gardens_user_id_idx on public.gardens (user_id);

alter table public.preferences
  add constraint preferences_selected_garden_fk
  foreign key (selected_garden_id) references public.gardens (id) on delete set null;
create index preferences_selected_garden_idx on public.preferences (selected_garden_id);

create table public.garden_items (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.gardens (id) on delete cascade,
  kind public.item_kind not null,
  name text not null,
  x numeric(6, 2) not null default 0,
  y numeric(6, 2) not null default 0,
  width numeric(6, 2) not null default 1,
  length numeric(6, 2) not null default 1,
  rotation smallint not null default 0 check (rotation in (0, 90, 180, 270)),
  plantable boolean not null default false,
  source public.item_source not null default 'manual',
  confirmed boolean not null default true,
  needs_check boolean not null default false,       -- štítek „Ověřte“ u rozpoznaných objektů
  geometry jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index garden_items_garden_id_idx on public.garden_items (garden_id);

create table public.plantings (
  id uuid primary key default gen_random_uuid(),
  garden_item_id uuid not null references public.garden_items (id) on delete cascade,
  crop_pk bigint not null references encyclopedia.crops (crop_pk) on delete restrict,
  year smallint not null,
  season public.season not null,
  plant_count integer,
  planted_on date,
  stage text,
  created_at timestamptz not null default now()
);
create index plantings_item_idx on public.plantings (garden_item_id);
create index plantings_crop_idx on public.plantings (crop_pk);

create table public.user_crops (
  user_id uuid not null references auth.users (id) on delete cascade,
  crop_pk bigint not null references encyclopedia.crops (crop_pk) on delete cascade,
  favorite boolean not null default false,
  growing boolean not null default false,
  primary key (user_id, crop_pk)
);
create index user_crops_crop_idx on public.user_crops (crop_pk);

-- ---------------------------------------------------------------------------
-- Tasks and journal
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  garden_id uuid references public.gardens (id) on delete cascade,
  date date not null,
  title text not null,
  meta text,
  type public.task_type not null default 'custom',
  source public.task_source not null default 'custom',
  source_key text,                 -- stable key of a generated task, e.g. "weather:frost:2026-12-08"
  garden_item_id uuid references public.garden_items (id) on delete set null,
  crop_pk bigint references encyclopedia.crops (crop_pk) on delete set null,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index tasks_user_date_idx on public.tasks (user_id, date);
create index tasks_garden_idx on public.tasks (garden_id);
create index tasks_item_idx on public.tasks (garden_item_id);
create index tasks_crop_idx on public.tasks (crop_pk);
create unique index tasks_source_key_idx on public.tasks (user_id, garden_id, source_key) where source_key is not null;

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  garden_id uuid references public.gardens (id) on delete cascade,
  occurred_at timestamptz not null default now(),
  type public.journal_type not null,
  text text not null check (length(btrim(text)) > 0),
  garden_item_id uuid references public.garden_items (id) on delete set null,
  crop_pk bigint references encyclopedia.crops (crop_pk) on delete set null,
  weather jsonb,                   -- snapshot { "temp", "code", "label" }
  photos text[] not null default '{}',  -- storage paths in bucket journal-photos
  from_task_id uuid references public.tasks (id) on delete set null,
  harvest_kg numeric(7, 2),
  client_id text,                  -- offline queue idempotency key
  created_at timestamptz not null default now()
);
create index journal_user_time_idx on public.journal_entries (user_id, occurred_at desc);
create index journal_garden_idx on public.journal_entries (garden_id);
create index journal_item_idx on public.journal_entries (garden_item_id);
create index journal_crop_idx on public.journal_entries (crop_pk);
create index journal_task_idx on public.journal_entries (from_task_id);
create unique index journal_client_id_idx on public.journal_entries (user_id, client_id) where client_id is not null;

-- ---------------------------------------------------------------------------
-- Tips (content from the client's own data source)
-- ---------------------------------------------------------------------------
create table public.tips (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  perex text not null,
  body text not null default '',
  steps jsonb not null default '[]'::jsonb,
  topic text not null check (topic in ('sowing', 'care', 'protection', 'wintering', 'harvest', 'compost')),
  crop_pks bigint[] not null default '{}',
  months smallint[] not null default '{}',
  difficulty public.difficulty not null default 'easy',
  weather_trigger text check (weather_trigger in ('frost', 'drought', 'storm', 'heat')),
  read_minutes smallint not null default 2,
  source text,
  created_at timestamptz not null default now()
);

create table public.user_tips (
  user_id uuid not null references auth.users (id) on delete cascade,
  tip_id uuid not null references public.tips (id) on delete cascade,
  saved boolean not null default false,
  tried boolean not null default false,
  primary key (user_id, tip_id)
);
create index user_tips_tip_idx on public.user_tips (tip_id);

-- ---------------------------------------------------------------------------
-- Code lists: Czech name days and fixed-date public holidays
-- (Velký pátek and Velikonoční pondělí are computed from Easter in code.)
-- ---------------------------------------------------------------------------
create table public.name_days (
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  names text not null,
  primary key (month, day)
);

create table public.holidays (
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  name text not null,
  primary key (month, day)
);

-- ---------------------------------------------------------------------------
-- Web Push subscriptions
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Triggers and helper functions
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger preferences_updated_at before update on public.preferences
  for each row execute function public.set_updated_at();
create trigger gardens_updated_at before update on public.gardens
  for each row execute function public.set_updated_at();
create trigger garden_items_updated_at before update on public.garden_items
  for each row execute function public.set_updated_at();
create trigger crop_profiles_updated_at before update on public.crop_profiles
  for each row execute function public.set_updated_at();

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- New auth user -> profile + preferences. Security definer because it fires
-- from auth.users; it only inserts rows keyed by new.id.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  full_name text := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '');
  first_part text := split_part(full_name, ' ', 1);
begin
  insert into public.profiles (id, first_name, last_name, avatar_url)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'first_name', ''), first_part, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'last_name', ''), nullif(btrim(substr(full_name, length(first_part) + 1)), ''), ''),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  insert into public.preferences (user_id) values (new.id);
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Ownership helpers for RLS (definer so policies avoid recursive RLS checks)
create or replace function private.owns_garden(g uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (select 1 from public.gardens where id = g and user_id = (select auth.uid()));
$$;

create or replace function private.owns_item(i uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.garden_items gi
    join public.gardens g on g.id = gi.garden_id
    where gi.id = i and g.user_id = (select auth.uid())
  );
$$;

-- Signed-in devices of the current user (Nastavení > Účet a zabezpečení)
create or replace function private.list_my_sessions()
returns table (id uuid, user_agent text, ip text, created_at timestamptz, last_active timestamptz)
language sql
security definer
set search_path = ''
stable
as $$
  select s.id, s.user_agent, host(s.ip), s.created_at, coalesce(s.refreshed_at::timestamptz, s.updated_at)
  from auth.sessions s
  where s.user_id = (select auth.uid())
  order by coalesce(s.refreshed_at::timestamptz, s.updated_at) desc nulls last;
$$;

create or replace function private.revoke_my_session(session_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.sessions s
  where s.id = session_id and s.user_id = (select auth.uid());
$$;

revoke all on function private.owns_garden(uuid), private.owns_item(uuid),
  private.list_my_sessions(), private.revoke_my_session(uuid) from public, anon;
grant execute on function private.owns_garden(uuid), private.owns_item(uuid),
  private.list_my_sessions(), private.revoke_my_session(uuid) to authenticated;

-- Invoker wrappers in public so PostgREST can call them via rpc()
create or replace function public.my_sessions()
returns table (id uuid, user_agent text, ip text, created_at timestamptz, last_active timestamptz)
language sql
security invoker
set search_path = ''
stable
as $$ select * from private.list_my_sessions(); $$;

create or replace function public.revoke_session(session_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.revoke_my_session(session_id); $$;

revoke all on function public.my_sessions(), public.revoke_session(uuid) from public, anon;
grant execute on function public.my_sessions(), public.revoke_session(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.crop_profiles enable row level security;
alter table public.crop_neighbors enable row level security;
alter table public.profiles enable row level security;
alter table public.preferences enable row level security;
alter table public.gardens enable row level security;
alter table public.garden_items enable row level security;
alter table public.plantings enable row level security;
alter table public.user_crops enable row level security;
alter table public.tasks enable row level security;
alter table public.journal_entries enable row level security;
alter table public.tips enable row level security;
alter table public.user_tips enable row level security;
alter table public.name_days enable row level security;
alter table public.holidays enable row level security;
alter table public.push_subscriptions enable row level security;

-- Catalog and code lists: public read; writes only via service role
create policy "crop_profiles: read all" on public.crop_profiles for select to anon, authenticated using (true);
create policy "crop_neighbors: read all" on public.crop_neighbors for select to anon, authenticated using (true);
create policy "tips: read all" on public.tips for select to anon, authenticated using (true);
create policy "name_days: read all" on public.name_days for select to anon, authenticated using (true);
create policy "holidays: read all" on public.holidays for select to anon, authenticated using (true);

-- Own profile / preferences
create policy "profiles: read own" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "preferences: read own" on public.preferences for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "preferences: update own" on public.preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (selected_garden_id is null or (select private.owns_garden(selected_garden_id))));

-- Gardens
create policy "gardens: read own" on public.gardens for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "gardens: insert own" on public.gardens for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "gardens: update own" on public.gardens for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "gardens: delete own" on public.gardens for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Garden items via garden ownership
create policy "items: read own" on public.garden_items for select to authenticated
  using ((select private.owns_garden(garden_id)));
create policy "items: insert own" on public.garden_items for insert to authenticated
  with check ((select private.owns_garden(garden_id)));
create policy "items: update own" on public.garden_items for update to authenticated
  using ((select private.owns_garden(garden_id))) with check ((select private.owns_garden(garden_id)));
create policy "items: delete own" on public.garden_items for delete to authenticated
  using ((select private.owns_garden(garden_id)));

-- Plantings via item ownership
create policy "plantings: read own" on public.plantings for select to authenticated
  using ((select private.owns_item(garden_item_id)));
create policy "plantings: insert own" on public.plantings for insert to authenticated
  with check ((select private.owns_item(garden_item_id)));
create policy "plantings: update own" on public.plantings for update to authenticated
  using ((select private.owns_item(garden_item_id))) with check ((select private.owns_item(garden_item_id)));
create policy "plantings: delete own" on public.plantings for delete to authenticated
  using ((select private.owns_item(garden_item_id)));

-- Per-user rows
create policy "user_crops: select own" on public.user_crops for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "user_crops: insert own" on public.user_crops for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "user_crops: update own" on public.user_crops for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "user_crops: delete own" on public.user_crops for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_tips: select own" on public.user_tips for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "user_tips: insert own" on public.user_tips for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "user_tips: update own" on public.user_tips for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "user_tips: delete own" on public.user_tips for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "push: select own" on public.push_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "push: insert own" on public.push_subscriptions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "push: delete own" on public.push_subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "tasks: select own" on public.tasks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "tasks: insert own" on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id and (garden_id is null or (select private.owns_garden(garden_id))));
create policy "tasks: update own" on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (garden_id is null or (select private.owns_garden(garden_id))));
create policy "tasks: delete own" on public.tasks for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "journal: select own" on public.journal_entries for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "journal: insert own" on public.journal_entries for insert to authenticated
  with check ((select auth.uid()) = user_id and (garden_id is null or (select private.owns_garden(garden_id))));
create policy "journal: update own" on public.journal_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (garden_id is null or (select private.owns_garden(garden_id))));
create policy "journal: delete own" on public.journal_entries for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit grants (do not rely on auto-expose)
grant select on public.crops, public.crop_protection, public.crop_storage, public.crop_sources,
  public.crop_profiles, public.crop_neighbors, public.tips, public.name_days, public.holidays
  to anon, authenticated;
grant select, update on public.profiles, public.preferences to authenticated;
grant select, insert, update, delete on
  public.gardens, public.garden_items, public.plantings, public.user_crops,
  public.tasks, public.journal_entries, public.user_tips
  to authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: journal photos (private) and avatars (public), one folder per user
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('journal-photos', 'journal-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "zc photos: read own" on storage.objects for select to authenticated
  using (bucket_id in ('journal-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "zc photos: insert own" on storage.objects for insert to authenticated
  with check (bucket_id in ('journal-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "zc photos: update own" on storage.objects for update to authenticated
  using (bucket_id in ('journal-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('journal-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "zc photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id in ('journal-photos', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
