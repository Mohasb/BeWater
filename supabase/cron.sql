-- =====================================================================
-- BE WATER · notificaciones push automáticas
--
-- Ejecútalo en Supabase → SQL Editor cuando hayas DESPLEGADO la función "push"
-- (ver README, apartado "Notificaciones push").
--
-- ANTES de ejecutar, cambia estos dos valores (solo aquí, no en la web):
--   TU_PROYECTO   → la referencia de tu proyecto (Project Settings → General → Reference ID)
--   TU_CRON_SECRET → el mismo texto que pusiste con: supabase secrets set CRON_SECRET=…
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1) Dónde está la función y el secreto (la tabla no se puede leer desde la web)
insert into public.app_config (key, value) values
  ('push_url', 'https://TU_PROYECTO.supabase.co/functions/v1/push'),
  ('cron_secret', 'TU_CRON_SECRET')
on conflict (key) do update set value = excluded.value;

-- 2) Cada hora (en el minuto 5): revisar la previsión de todos los avisos de olas
select cron.unschedule('bewater-alerts') where exists (select 1 from cron.job where jobname = 'bewater-alerts');
select cron.schedule(
  'bewater-alerts',
  '5 * * * *',
  $$
  select net.http_post(
    url := (select value from public.app_config where key = 'push_url'),
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select value from public.app_config where key = 'cron_secret')),
    body := '{"type":"alerts"}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

-- 3) Limpieza semanal: notificaciones leídas de hace más de 90 días
select cron.unschedule('bewater-cleanup') where exists (select 1 from cron.job where jobname = 'bewater-cleanup');
select cron.schedule(
  'bewater-cleanup',
  '30 4 * * 1',
  $$ delete from public.notifications where read and created_at < now() - interval '90 days'; $$
);

-- Comprobación
select jobname, schedule, active from cron.job where jobname like 'bewater-%';
-- Para ver si se ejecuta bien (al cabo de una hora):
-- select * from cron.job_run_details order by start_time desc limit 5;
-- select status_code, content from net._http_response order by created desc limit 5;
