-- ============================================================================
-- Migration: 20261202000001_expand_price_alerts_status_check.sql
-- Purpose: Expand fortunato.price_alerts.status CHECK constraint to support
--          'notified' and 'expired' transitions used by send-price-alert.
-- ============================================================================

ALTER TABLE fortunato.price_alerts
  DROP CONSTRAINT IF EXISTS price_alerts_status_check;

ALTER TABLE fortunato.price_alerts
  ADD CONSTRAINT price_alerts_status_check
  CHECK (status IN ('active', 'reached', 'notified', 'expired', 'canceled'));
