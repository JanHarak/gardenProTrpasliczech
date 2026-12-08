-- Garden sharing (docs/superpowers/specs/2026-12-07-garden-sharing-design.md)
-- Share a whole garden with other users by role (viewer / editor), via an
-- invite link. RLS is extended from "owner only" to "owner OR member", using
-- SECURITY DEFINER helpers (same proven pattern as private.owns_garden).
--
-- Backward compatible: until someone creates and accepts an invite,
-- garden_members is empty and every new policy behaves exactly like the old one.

create type public.garden_role as enum ('viewer', 'editor');

-- ---------------------------------------------------------------------------
-- Membership and invites
-- ---------------------------------------------------------------------------
create table public.garden_members (
  garden_id uuid not null references public.gardens (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.garden_role not null default 'viewer',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (garden_id, user_id)
);
create index garden_members_user_idx on public.garden_members (user_id);

create table public.garden_invites (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.gardens (id) on delete cascade,
  token text not null unique,
  role public.garden_role not null default 'viewer',
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index garden_invites_garden_idx on public.garden_invites (garden_id);

alter table public.garden_members enable row level security;
alter table public.garden_invites enable row level security;

-- ---------------------------------------------------------------------------
-- Access helpers (SECURITY DEFINER so policies avoid recursive RLS)
-- ---------------------------------------------------------------------------
-- 'owner' | 'editor' | 'viewer' | null
create or replace function private.garden_access(g uuid)
returns text
language sql
security definer
set search_path = ''
stable
as $$
  select case
    when g is null then null
    when exists (select 1 from public.gardens where id = g and user_id = (select auth.uid())) then 'owner'
    else (
      select m.role::text
      from public.garden_members m
      where m.garden_id = g and m.user_id = (select auth.uid())
    )
  end;
$$;

create or replace function private.can_view_garden(g uuid)
returns boolean language sql security definer set search_path = '' stable
as $$ select private.garden_access(g) is not null; $$;

create or replace function private.can_edit_garden(g uuid)
returns boolean language sql security definer set search_path = '' stable
as $$ select private.garden_access(g) in ('owner', 'editor'); $$;

create or replace function private.can_view_item(i uuid)
returns boolean language sql security definer set search_path = '' stable
as $$
  select exists (
    select 1 from public.garden_items gi
    where gi.id = i and private.can_view_garden(gi.garden_id)
  );
$$;

create or replace function private.can_edit_item(i uuid)
returns boolean language sql security definer set search_path = '' stable
as $$
  select exists (
    select 1 from public.garden_items gi
    where gi.id = i and private.can_edit_garden(gi.garden_id)
  );
$$;

revoke all on function private.garden_access(uuid), private.can_view_garden(uuid),
  private.can_edit_garden(uuid), private.can_view_item(uuid), private.can_edit_item(uuid)
  from public, anon;
grant execute on function private.garden_access(uuid), private.can_view_garden(uuid),
  private.can_edit_garden(uuid), private.can_view_item(uuid), private.can_edit_item(uuid)
  to authenticated;

-- Prevent ownership transfer, and non-owners changing the public share link.
create or replace function private.guard_garden_update()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'garden owner cannot be changed';
  end if;
  if new.share_token is distinct from old.share_token
     and old.user_id <> (select auth.uid()) then
    raise exception 'only the owner can change the share link';
  end if;
  return new;
end;
$$;
create trigger gardens_guard_update before update on public.gardens
  for each row execute function private.guard_garden_update();

-- ---------------------------------------------------------------------------
-- RLS: extend from owner-only to owner-or-member
-- ---------------------------------------------------------------------------
-- Gardens: view = member, edit = editor/owner, delete/insert = owner (unchanged)
drop policy "gardens: read own" on public.gardens;
create policy "gardens: read" on public.gardens for select to authenticated
  using ((select private.can_view_garden(id)));
drop policy "gardens: update own" on public.gardens;
create policy "gardens: update" on public.gardens for update to authenticated
  using ((select private.can_edit_garden(id))) with check ((select private.can_edit_garden(id)));

-- Garden items
drop policy "items: read own" on public.garden_items;
create policy "items: read" on public.garden_items for select to authenticated
  using ((select private.can_view_garden(garden_id)));
drop policy "items: insert own" on public.garden_items;
create policy "items: insert" on public.garden_items for insert to authenticated
  with check ((select private.can_edit_garden(garden_id)));
drop policy "items: update own" on public.garden_items;
create policy "items: update" on public.garden_items for update to authenticated
  using ((select private.can_edit_garden(garden_id))) with check ((select private.can_edit_garden(garden_id)));
drop policy "items: delete own" on public.garden_items;
create policy "items: delete" on public.garden_items for delete to authenticated
  using ((select private.can_edit_garden(garden_id)));

-- Plantings
drop policy "plantings: read own" on public.plantings;
create policy "plantings: read" on public.plantings for select to authenticated
  using ((select private.can_view_item(garden_item_id)));
drop policy "plantings: insert own" on public.plantings;
create policy "plantings: insert" on public.plantings for insert to authenticated
  with check ((select private.can_edit_item(garden_item_id)));
drop policy "plantings: update own" on public.plantings;
create policy "plantings: update" on public.plantings for update to authenticated
  using ((select private.can_edit_item(garden_item_id))) with check ((select private.can_edit_item(garden_item_id)));
drop policy "plantings: delete own" on public.plantings;
create policy "plantings: delete" on public.plantings for delete to authenticated
  using ((select private.can_edit_item(garden_item_id)));

-- Tasks: each member keeps a personal calendar (own rows), but may generate it
-- for any garden they can view. Select/update/delete stay own (see design doc).
drop policy "tasks: insert own" on public.tasks;
create policy "tasks: insert" on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id and (garden_id is null or (select private.can_view_garden(garden_id))));

-- Journal: members see the shared garden's diary; editors may add entries;
-- only the author edits/deletes their own entries.
drop policy "journal: select own" on public.journal_entries;
create policy "journal: select" on public.journal_entries for select to authenticated
  using ((select auth.uid()) = user_id or (select private.can_view_garden(garden_id)));
drop policy "journal: insert own" on public.journal_entries;
create policy "journal: insert" on public.journal_entries for insert to authenticated
  with check ((select auth.uid()) = user_id and (garden_id is null or (select private.can_edit_garden(garden_id))));
drop policy "journal: update own" on public.journal_entries;
create policy "journal: update" on public.journal_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (garden_id is null or (select private.can_edit_garden(garden_id))));

-- Preferences: allow selecting a shared garden as current
drop policy "preferences: update own" on public.preferences;
create policy "preferences: update own" on public.preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (selected_garden_id is null or (select private.can_view_garden(selected_garden_id))));

-- Membership / invites visibility (writes happen only through the RPCs below)
create policy "members: read" on public.garden_members for select to authenticated
  using (user_id = (select auth.uid()) or (select private.garden_access(garden_id)) = 'owner');
create policy "invites: owner reads" on public.garden_invites for select to authenticated
  using ((select private.garden_access(garden_id)) = 'owner');

grant select on public.garden_members, public.garden_invites to authenticated;

-- ---------------------------------------------------------------------------
-- RPCs (SECURITY DEFINER; each authorises internally)
-- ---------------------------------------------------------------------------
create or replace function public.create_garden_invite(p_garden uuid, p_role public.garden_role, p_ttl interval default interval '14 days')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if not exists (select 1 from public.gardens where id = p_garden and user_id = (select auth.uid())) then
    raise exception 'only the garden owner can invite';
  end if;
  -- 64 hex chars (~244 bits) from built-in gen_random_uuid (pg_catalog, works
  -- with empty search_path). Avoids a pgcrypto schema dependency.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.garden_invites (garden_id, token, role, created_by, expires_at)
  values (p_garden, v_token, p_role, (select auth.uid()), now() + coalesce(p_ttl, interval '14 days'));
  return v_token;
end;
$$;

-- Read an invite by token (invitee is not the owner, so cannot select the row).
create or replace function public.get_garden_invite(p_token text)
returns table (garden_id uuid, garden_name text, role public.garden_role, owner_name text, valid boolean)
language sql
security definer
set search_path = ''
stable
as $$
  select
    g.id,
    g.name,
    i.role,
    coalesce(nullif(btrim(p.first_name || ' ' || p.last_name), ''), p.nickname, 'Zahrádkář'),
    (i.accepted_at is null and i.expires_at > now())
  from public.garden_invites i
  join public.gardens g on g.id = i.garden_id
  left join public.profiles p on p.id = i.created_by
  where i.token = p_token;
$$;

create or replace function public.accept_garden_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.garden_invites;
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'must be signed in';
  end if;
  select * into v_invite from public.garden_invites
  where token = p_token and accepted_at is null and expires_at > now()
  for update;
  if not found then
    raise exception 'invite not found or expired';
  end if;
  -- Owner accepting their own garden is a no-op.
  if exists (select 1 from public.gardens where id = v_invite.garden_id and user_id = v_uid) then
    return v_invite.garden_id;
  end if;
  insert into public.garden_members (garden_id, user_id, role, invited_by)
  values (v_invite.garden_id, v_uid, v_invite.role, v_invite.created_by)
  on conflict (garden_id, user_id) do update set role = excluded.role;
  update public.garden_invites set accepted_at = now(), accepted_by = v_uid where id = v_invite.id;
  return v_invite.garden_id;
end;
$$;

create or replace function public.list_garden_members(p_garden uuid)
returns table (user_id uuid, name text, role public.garden_role, created_at timestamptz)
language sql
security definer
set search_path = ''
stable
as $$
  select m.user_id,
         coalesce(nullif(btrim(p.first_name || ' ' || p.last_name), ''), p.nickname, 'Zahrádkář'),
         m.role,
         m.created_at
  from public.garden_members m
  left join public.profiles p on p.id = m.user_id
  where m.garden_id = p_garden
    and exists (select 1 from public.gardens g where g.id = p_garden and g.user_id = (select auth.uid()))
  order by m.created_at;
$$;

create or replace function public.list_garden_invites(p_garden uuid)
returns table (id uuid, role public.garden_role, token text, expires_at timestamptz, created_at timestamptz)
language sql
security definer
set search_path = ''
stable
as $$
  select i.id, i.role, i.token, i.expires_at, i.created_at
  from public.garden_invites i
  where i.garden_id = p_garden
    and i.accepted_at is null and i.expires_at > now()
    and exists (select 1 from public.gardens g where g.id = p_garden and g.user_id = (select auth.uid()))
  order by i.created_at desc;
$$;

create or replace function public.remove_garden_member(p_garden uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.gardens where id = p_garden and user_id = (select auth.uid())) then
    raise exception 'only the garden owner can remove members';
  end if;
  delete from public.garden_members where garden_id = p_garden and user_id = p_user;
end;
$$;

create or replace function public.revoke_garden_invite(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.garden_invites i
  where i.id = p_id
    and exists (select 1 from public.gardens g where g.id = i.garden_id and g.user_id = (select auth.uid()));
end;
$$;

-- Let a member leave a garden shared with them.
create or replace function public.leave_garden(p_garden uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.garden_members where garden_id = p_garden and user_id = (select auth.uid());
$$;

revoke all on function
  public.create_garden_invite(uuid, public.garden_role, interval),
  public.get_garden_invite(text),
  public.accept_garden_invite(text),
  public.list_garden_members(uuid),
  public.list_garden_invites(uuid),
  public.remove_garden_member(uuid, uuid),
  public.revoke_garden_invite(uuid),
  public.leave_garden(uuid)
  from public, anon;
grant execute on function
  public.create_garden_invite(uuid, public.garden_role, interval),
  public.get_garden_invite(text),
  public.accept_garden_invite(text),
  public.list_garden_members(uuid),
  public.list_garden_invites(uuid),
  public.remove_garden_member(uuid, uuid),
  public.revoke_garden_invite(uuid),
  public.leave_garden(uuid)
  to authenticated;
