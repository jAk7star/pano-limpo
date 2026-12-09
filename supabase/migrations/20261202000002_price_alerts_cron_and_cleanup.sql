-- ============================================================================
-- Migration: 20261202000002_price_alerts_cron_and_cleanup.sql
-- Purpose:
--   1. Cancel synthetic/E2E test alerts in fortunato.price_alerts so they are
--      never scanned by the production price monitor.
--   2. Schedule pg_cron job 'fortunato-price-alerts-monitor' every 30 minutes
--      via pg_net -> Edge Function check-price-alerts.
-- ============================================================================

-- 1. Cancelar alertas sintéticos/de teste (mantendo alertas reais intactos)
UPDATE fortunato.price_alerts
SET
  status = 'canceled',
  updated_at = now()
WHERE status IN ('active', 'reached')
  AND (
    product_id IN (
      'prod-123',
      'MLB98765432',
      'mlb98765-0000-4000-8000-000000000001',
      'fallback-product-uuid',
      'MLB_REVIEW_TEST_99',
      'MLB-TESTE-FINAL-100'
    )
    OR product_id LIKE 'adv-%'
    OR lower(coalesce(email, '')) LIKE '%@fortunato.app'
    OR lower(coalesce(email, '')) LIKE '%@exemplo.com'
    OR lower(coalesce(email, '')) LIKE '%@example.com'
    OR lower(coalesce(email, '')) LIKE '%@test.com'
    OR lower(coalesce(email, '')) LIKE '%@teamwork.audit'
  );

-- 2. Agendar monitoramento automático a cada 30 minutos via pg_cron + pg_net
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'fortunato-price-alerts-monitor') THEN
    PERFORM cron.unschedule('fortunato-price-alerts-monitor');
  END IF;

  PERFORM cron.schedule(
    'fortunato-price-alerts-monitor',
    '*/30 * * * *',
    $cron$
    SELECT net.http_post(
      url := 'https://vkqzbedbobqaregtdcbz.supabase.co/functions/v1/check-price-alerts',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{"trigger": "pg_cron_30m", "limit": 25}'::jsonb
    );
    $cron$
  );
END $$;
