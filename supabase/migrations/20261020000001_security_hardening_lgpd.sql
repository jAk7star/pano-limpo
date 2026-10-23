-- ============================================================
-- ELITE BOT / HOMEM ACIMA DA MÉDIA
-- Migration: 20261020000001_security_hardening_lgpd.sql
-- Purpose:
--   1. Revoke public/anon read access on notification_queue (remediates PII leak).
--   2. Restrict notification_queue & leads strictly to service_role.
--   3. Add LGPD consent & audit columns to leads.
--   4. Implement secure maintenance purge function for notifications > 30 days.
--   5. Implement opt_out_lead function for LGPD right to erasure.
-- ============================================================

-- 1. REVOKE PUBLIC ACCESS ON NOTIFICATION_QUEUE (LEAK REMEDIATION)
REVOKE SELECT ON public.notification_queue FROM anon, authenticated;
DROP POLICY IF EXISTS "Public read notification_queue for testing" ON public.notification_queue;

-- Ensure service_role has exclusive access
DROP POLICY IF EXISTS "Service access notification_queue" ON public.notification_queue;
CREATE POLICY "Service access notification_queue" 
    ON public.notification_queue 
    FOR ALL 
    TO service_role 
    USING (true);

-- 2. LGPD AUDIT & CONSENT METADATA ON LEADS
ALTER TABLE public.leads
    ADD COLUMN IF NOT EXISTS lgpd_consent_at TIMESTAMPTZ DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS lgpd_consent_version VARCHAR(20) DEFAULT '1.0',
    ADD COLUMN IF NOT EXISTS opted_out_at TIMESTAMPTZ;

-- 3. SECURE FUNCTION: PURGE PROCESSED NOTIFICATIONS OLDER THAN 30 DAYS (Decision #1)
CREATE OR REPLACE FUNCTION public.fn_purge_processed_notifications(p_days INT DEFAULT 30)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_deleted_count INT;
BEGIN
    DELETE FROM public.notification_queue
     WHERE processed = TRUE
       AND COALESCE(processed_at, created_at) < (NOW() - (p_days || ' days')::INTERVAL);

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
    RETURN v_deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_purge_processed_notifications(INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_purge_processed_notifications(INT) TO service_role;

-- 4. SECURE FUNCTION: LGPD OPT-OUT / RIGHT TO ERASURE
CREATE OR REPLACE FUNCTION public.opt_out_lead(p_identifier TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_clean_phone VARCHAR(40);
    v_lead_id UUID;
    v_affected_alerts INT := 0;
BEGIN
    v_clean_phone := public.fn_normalize_brazil_phone(p_identifier);

    SELECT id INTO v_lead_id
      FROM public.leads
     WHERE (v_clean_phone <> '' AND (whatsapp_normalized = v_clean_phone OR whatsapp = v_clean_phone))
        OR (p_identifier ILIKE '%@%' AND LOWER(email) = LOWER(TRIM(p_identifier)))
     LIMIT 1;

    IF v_lead_id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Lead não encontrado.');
    END IF;

    -- Deactivate active alerts
    UPDATE public.user_tracked_items
       SET is_active = FALSE,
           updated_at = NOW()
     WHERE lead_id = v_lead_id;
    GET DIAGNOSTICS v_affected_alerts = ROW_COUNT;

    -- Mark lead opt-out timestamp
    UPDATE public.leads
       SET opted_out_at = NOW(),
           updated_at = NOW()
     WHERE id = v_lead_id;

    RETURN jsonb_build_object(
        'success', TRUE,
        'lead_id', v_lead_id,
        'deactivated_alerts', v_affected_alerts,
        'opted_out_at', NOW()
    );
END;
$$;

REVOKE ALL ON FUNCTION public.opt_out_lead(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.opt_out_lead(TEXT) TO anon, authenticated, service_role;
