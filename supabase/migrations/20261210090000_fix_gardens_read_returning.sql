-- Fix: creating a garden in the wizard failed with
--   "new row violates row-level security policy for table \"gardens\""
-- even though the INSERT itself was allowed.
--
-- The garden-sharing migration (20261207200000) changed the gardens SELECT
-- policy to `private.can_view_garden(id)`, which re-queries public.gardens by
-- id. The app inserts a garden with `.insert(...).select("id")`, i.e.
-- INSERT ... RETURNING. A STABLE SECURITY DEFINER function evaluated during
-- RETURNING does not see the row the same statement is inserting, so ownership
-- resolved to NULL, the returned row was filtered out, and PostgREST surfaced a
-- 42501. The row was actually created, which is why it "worked after refresh".
--
-- Fix: check ownership directly on the row (user_id = auth.uid()), which is
-- always available in RETURNING, and keep shared-garden access through a
-- membership-only helper that never touches public.gardens. Same visibility as
-- before (owner OR member), just without the self-reference.

create or replace function private.is_garden_member(g uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.garden_members m
    where m.garden_id = g and m.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_garden_member(uuid) from public, anon;
grant execute on function private.is_garden_member(uuid) to authenticated;

drop policy "gardens: read" on public.gardens;
create policy "gardens: read" on public.gardens for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.is_garden_member(id))
  );
