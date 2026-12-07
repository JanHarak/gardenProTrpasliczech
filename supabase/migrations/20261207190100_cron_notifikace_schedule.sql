-- Hodinovy cron pro notifikace, reseny pres Supabase (pg_cron + pg_net)
-- misto Vercel Cronu (Hobby plan povoluje jen denni crony).
--
-- Job kazdou hodinu zavola Vercel endpoint /api/cron/notifikace s hlavickou
-- Authorization: Bearer <CRON_SECRET>. Secret se cte za behu z Supabase Vaultu
-- pod nazvem 'cron_notifikace_secret' (viz nize - nutno vlozit jednorazove).

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Pokud job se stejnym nazvem uz existuje, zrus ho (idempotence pri re-runu).
do $$
begin
  if exists (select 1 from cron.job where jobname = 'notifikace-hourly') then
    perform cron.unschedule('notifikace-hourly');
  end if;
end;
$$;

select cron.schedule(
  'notifikace-hourly',
  '0 * * * *',
  $job$
  select net.http_get(
    url := 'https://trpaslicek.vercel.app/api/cron/notifikace',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'cron_notifikace_secret'
      )
    ),
    timeout_milliseconds := 300000
  );
  $job$
);
