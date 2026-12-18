-- Run once per project after deploying (not a migration: it holds the site
-- URL and the cron secret). Calls /api/notify every minute to send lecture
-- reminders. Replace SITE_URL and CRON_SECRET before running.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'lecture-reminders';

select cron.schedule(
  'lecture-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'SITE_URL/api/notify',
    headers := jsonb_build_object('Authorization', 'Bearer CRON_SECRET', 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);
