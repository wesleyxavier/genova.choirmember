-- Supabase pg_cron + pg_net schedule for Kit de Ensaio do Coral.
-- Run manually in the Supabase SQL Editor AFTER creating Vault secrets:
--   SELECT vault.create_secret('https://<api-domain>', 'coral_api_url');
--   SELECT vault.create_secret('<CRON_SECRET>', 'coral_cron_secret');
--
-- Schedule: daily at 03:00 BRT = 06:00 UTC (`0 6 * * *`).
-- Never hardcode CRON_SECRET or the API URL in SQL files.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.unschedule('coral_daily_maintenance')
WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'coral_daily_maintenance'
);

SELECT cron.schedule(
    'coral_daily_maintenance',
    '0 6 * * *',
    $$
    SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'coral_api_url') || '/api/cron/heartbeat',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'coral_cron_secret')
        ),
        body := '{}'::jsonb
    );
    SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'coral_api_url') || '/api/cron/cleanup',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'coral_cron_secret')
        ),
        body := '{}'::jsonb
    );
    $$
);
