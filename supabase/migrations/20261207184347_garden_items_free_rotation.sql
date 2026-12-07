-- Planner: free manual rotation of objects (any angle, 0.1 deg precision)
-- instead of the 0/90/180/270 steps. Existing values stay valid.
alter table public.garden_items drop constraint if exists garden_items_rotation_check;
alter table public.garden_items alter column rotation drop default;
alter table public.garden_items alter column rotation type numeric(4,1) using rotation::numeric(4,1);
alter table public.garden_items alter column rotation set default 0;
alter table public.garden_items add constraint garden_items_rotation_check check (rotation >= 0 and rotation < 360);
