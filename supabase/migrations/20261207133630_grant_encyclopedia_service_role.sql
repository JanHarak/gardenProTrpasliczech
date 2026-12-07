-- Server code (seed script, cron, public share page) uses the admin client
-- (service_role) and reads the catalog through the security_invoker views,
-- so service_role needs the same read access as signed-in users.
-- service_role bypasses RLS, so no policies are needed.
grant usage on schema encyclopedia to service_role;
grant select on encyclopedia.crops, encyclopedia.cultivation, encyclopedia.protection,
  encyclopedia.storage, encyclopedia.sources, encyclopedia.nutrition to service_role;
