-- ============================================================================
-- Migration: 20261208000001_pano_limpo_ops_mcp_rpc.sql
-- Purpose: Operational RPCs and token table for Pano Limpo Ops MCP App
-- Schema: fortunato (Project: vkqzbedbobqaregtdcbz)
-- ============================================================================

CREATE TABLE IF NOT EXISTS fortunato.ops_api_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL UNIQUE,
  token_sha256 text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE fortunato.ops_api_tokens ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'fortunato'
      AND tablename = 'ops_api_tokens'
      AND policyname = 'service_role_full_access_ops_tokens'
  ) THEN
    CREATE POLICY "service_role_full_access_ops_tokens"
      ON fortunato.ops_api_tokens
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION fortunato.mask_email_lgpd(p_email text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN coalesce(trim(p_email), '') = '' THEN ''
    WHEN position('@' in p_email) = 0 THEN left(p_email, 2) || '***'
    ELSE left(split_part(p_email, '@', 1), 2) || '***@' || split_part(p_email, '@', 2)
  END;
$$;

CREATE OR REPLACE FUNCTION fortunato.ops_verify_token(p_ops_token text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = fortunato, public
AS $$
DECLARE
  v_hash text;
BEGIN
  v_hash := encode(sha256(convert_to(coalesce(p_ops_token, ''), 'UTF8')), 'hex');
  RETURN EXISTS (
    SELECT 1
    FROM fortunato.ops_api_tokens
    WHERE is_active = true
      AND token_sha256 = v_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION fortunato.ops_get_dashboard_snapshot(
  p_ops_token text,
  p_reveal_pii boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = fortunato, public
AS $$
DECLARE
  v_reveal boolean := coalesce(p_reveal_pii, false);
  v_kpis jsonb;
  v_products jsonb;
  v_coupons jsonb;
  v_top_watched jsonb;
  v_alerts jsonb;
  v_subscribers jsonb;
BEGIN
  IF NOT fortunato.ops_verify_token(p_ops_token) THEN
    RAISE EXCEPTION 'Token operacional inválido' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'products', jsonb_build_object(
      'total', (SELECT count(*) FROM fortunato.products),
      'active', (SELECT count(*) FROM fortunato.products WHERE is_active = true)
    ),
    'coupons', jsonb_build_object(
      'total', (SELECT count(*) FROM fortunato.coupons),
      'verified', (SELECT count(*) FROM fortunato.coupons WHERE is_verified = true)
    ),
    'price_alerts', jsonb_build_object(
      'total', (SELECT count(*) FROM fortunato.price_alerts),
      'active', (SELECT count(*) FROM fortunato.price_alerts WHERE status = 'active'),
      'reached', (SELECT count(*) FROM fortunato.price_alerts WHERE status = 'reached'),
      'notified', (SELECT count(*) FROM fortunato.price_alerts WHERE status = 'notified'),
      'expired', (SELECT count(*) FROM fortunato.price_alerts WHERE status = 'expired'),
      'canceled', (SELECT count(*) FROM fortunato.price_alerts WHERE status = 'canceled')
    ),
    'newsletter_subscribers', jsonb_build_object(
      'total', (SELECT count(*) FROM fortunato.newsletter_subscribers),
      'active', (SELECT count(*) FROM fortunato.newsletter_subscribers WHERE status = 'active'),
      'unsubscribed', (SELECT count(*) FROM fortunato.newsletter_subscribers WHERE status = 'unsubscribed'),
      'bounced', (SELECT count(*) FROM fortunato.newsletter_subscribers WHERE status = 'bounced')
    ),
    'affiliate_clicks', jsonb_build_object(
      'total', (SELECT count(*) FROM fortunato.affiliate_clicks)
    )
  ) INTO v_kpis;

  SELECT coalesce(jsonb_agg(row_to_json(p)), '[]'::jsonb)
  FROM (
    SELECT
      id,
      title,
      name,
      category,
      pillar,
      current_price,
      lowest_price_90d,
      original_price,
      coupon,
      is_active,
      is_essential_checklist,
      seller_name,
      rating_average,
      clean_url,
      updated_at
    FROM fortunato.products
    ORDER BY updated_at DESC NULLS LAST
  ) p INTO v_products;

  SELECT coalesce(jsonb_agg(row_to_json(c)), '[]'::jsonb)
  FROM (
    SELECT
      id,
      store,
      code,
      discount_label,
      is_verified,
      success_count,
      last_tested_at,
      created_at
    FROM fortunato.coupons
    ORDER BY created_at DESC NULLS LAST
  ) c INTO v_coupons;

  SELECT coalesce(jsonb_agg(row_to_json(w)), '[]'::jsonb)
  FROM (
    SELECT
      product_id,
      max(product_name) AS product_name,
      count(*) AS alerts_total,
      count(*) FILTER (WHERE status = 'active') AS alerts_active,
      min(target_price) AS min_target_price,
      round(avg(current_price), 2) AS avg_current_price
    FROM fortunato.price_alerts
    GROUP BY product_id
    ORDER BY count(*) DESC
    LIMIT 8
  ) w INTO v_top_watched;

  SELECT coalesce(jsonb_agg(row_to_json(a)), '[]'::jsonb)
  FROM (
    SELECT
      id,
      product_id,
      product_name,
      category_name,
      store_name,
      current_price,
      target_price,
      lowest_price_90d,
      coupon,
      CASE WHEN v_reveal THEN coalesce(email, '') ELSE fortunato.mask_email_lgpd(email) END AS email,
      status,
      created_at,
      updated_at
    FROM fortunato.price_alerts
    ORDER BY created_at DESC NULLS LAST
    LIMIT 120
  ) a INTO v_alerts;

  SELECT coalesce(jsonb_agg(row_to_json(s)), '[]'::jsonb)
  FROM (
    SELECT
      id,
      CASE WHEN v_reveal THEN coalesce(email, '') ELSE fortunato.mask_email_lgpd(email) END AS email,
      status,
      archetype,
      preferred_pillar,
      source,
      welcome_sent_at,
      last_weekly_sent_at,
      consent_lgpd_at,
      unsubscribed_at,
      created_at
    FROM fortunato.newsletter_subscribers
    ORDER BY created_at DESC NULLS LAST
    LIMIT 120
  ) s INTO v_subscribers;

  RETURN jsonb_build_object(
    'generated_at', now(),
    'pii_revealed', v_reveal,
    'kpis', v_kpis,
    'products', v_products,
    'coupons', v_coupons,
    'top_watched_products', v_top_watched,
    'price_alerts', v_alerts,
    'newsletter_subscribers', v_subscribers
  );
END;
$$;

CREATE OR REPLACE FUNCTION fortunato.ops_mutate_entity(
  p_ops_token text,
  p_action text,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = fortunato, public
AS $$
DECLARE
  v_id_text text;
  v_status text;
  v_code text;
  v_discount text;
  v_store text;
  v_verified boolean;
BEGIN
  IF NOT fortunato.ops_verify_token(p_ops_token) THEN
    RAISE EXCEPTION 'Token operacional inválido' USING ERRCODE = '42501';
  END IF;

  IF p_action = 'toggle_product_active' THEN
    v_id_text := p_payload->>'id';
    UPDATE fortunato.products
    SET is_active = NOT is_active,
        updated_at = now()
    WHERE id = v_id_text;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produto não encontrado: %', v_id_text;
    END IF;

  ELSIF p_action = 'toggle_coupon_verified' THEN
    UPDATE fortunato.coupons
    SET is_verified = NOT is_verified,
        last_tested_at = now()
    WHERE id = (p_payload->>'id')::uuid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Cupom não encontrado';
    END IF;

  ELSIF p_action = 'upsert_coupon' THEN
    v_code := upper(trim(coalesce(p_payload->>'code', '')));
    v_discount := trim(coalesce(p_payload->>'discount_label', ''));
    v_store := coalesce(nullif(trim(p_payload->>'store'), ''), 'Mercado Livre');
    v_verified := coalesce((p_payload->>'is_verified')::boolean, true);

    IF v_code = '' OR v_discount = '' THEN
      RAISE EXCEPTION 'Código e desconto do cupom são obrigatórios';
    END IF;

    IF EXISTS (SELECT 1 FROM fortunato.coupons WHERE upper(code) = v_code AND store = v_store) THEN
      UPDATE fortunato.coupons
      SET discount_label = v_discount,
          is_verified = v_verified,
          last_tested_at = now()
      WHERE upper(code) = v_code AND store = v_store;
    ELSE
      INSERT INTO fortunato.coupons (store, code, discount_label, is_verified, last_tested_at)
      VALUES (v_store, v_code, v_discount, v_verified, now());
    END IF;

  ELSIF p_action = 'update_alert_status' THEN
    v_status := trim(coalesce(p_payload->>'status', ''));
    IF v_status NOT IN ('active', 'reached', 'notified', 'expired', 'canceled') THEN
      RAISE EXCEPTION 'Status inválido: %', v_status;
    END IF;

    UPDATE fortunato.price_alerts
    SET status = v_status,
        updated_at = now()
    WHERE id = (p_payload->>'id')::uuid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Alerta não encontrado';
    END IF;

  ELSE
    RAISE EXCEPTION 'Ação operacional desconhecida: %', p_action;
  END IF;

  RETURN jsonb_build_object('ok', true, 'action', p_action);
END;
$$;

GRANT USAGE ON SCHEMA fortunato TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION fortunato.ops_get_dashboard_snapshot(text, boolean) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION fortunato.ops_mutate_entity(text, text, jsonb) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
