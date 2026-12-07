-- Planner objects: fire pit and a user-defined object (own name, size and
-- "plantable" flag; garden_items.plantable already stores the flag per item).
alter type public.item_kind add value if not exists 'fire_pit';
alter type public.item_kind add value if not exists 'custom';
