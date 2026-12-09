-- ============================================================================
-- MIGRATION: Newsletter Subscribers, LGPD Consent, Auto-Sync & Weekly pg_cron
-- Schema: fortunato (Project: vkqzbedbobqaregtdcbz)
-- ============================================================================

-- 1. Habilita extensões para agendamento (pg_cron) e disparo HTTP assíncrono (pg_net)
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- 2. Tabela dedicada fortunato.newsletter_subscribers (Conformidade LGPD & Personalização Sartorial)
CREATE TABLE IF NOT EXISTS fortunato.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed', 'bounced')),
  archetype text,
  preferred_pillar text DEFAULT 'wardrobe_basics',
  source text NOT NULL DEFAULT 'extension_popup',
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  welcome_sent_at timestamptz,
  last_weekly_sent_at timestamptz,
  consent_lgpd_at timestamptz NOT NULL DEFAULT now(),
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE fortunato.newsletter_subscribers IS
  'Inscritos no Dossiê Semanal Fortunato com arquétipo/pilar de estilo, token de opt-out LGPD em 1 clique e controle de cadência.';

CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_status
  ON fortunato.newsletter_subscribers (status);

CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_token
  ON fortunato.newsletter_subscribers (unsubscribe_token);

-- 3. Row Level Security (RLS) estrita: anon não pode listar e-mails de terceiros (Proteção PII LGPD)
ALTER TABLE fortunato.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'fortunato'
      AND tablename = 'newsletter_subscribers'
      AND policyname = 'service_role_full_access_newsletter'
  ) THEN
    CREATE POLICY "service_role_full_access_newsletter"
      ON fortunato.newsletter_subscribers
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- 4. RPC Seguro (SECURITY DEFINER) para inscrição / atualização de perfil de estilo sem expor leitura da tabela
CREATE OR REPLACE FUNCTION fortunato.subscribe_newsletter(
  p_email text,
  p_archetype text DEFAULT NULL,
  p_preferred_pillar text DEFAULT NULL,
  p_source text DEFAULT 'extension_popup'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = fortunato, public
AS $$
DECLARE
  v_clean_email text;
  v_sub fortunato.newsletter_subscribers%ROWTYPE;
  v_is_new boolean := false;
BEGIN
  v_clean_email := lower(trim(coalesce(p_email, '')));

  IF v_clean_email = '' OR v_clean_email !~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Informe um endereço de e-mail válido.'
    );
  END IF;

  IF v_clean_email LIKE '%@fortunato.app' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'E-mail interno de sistema ignorado.'
    );
  END IF;

  SELECT * INTO v_sub
  FROM fortunato.newsletter_subscribers
  WHERE email = v_clean_email;

  IF NOT FOUND THEN
    v_is_new := true;
    INSERT INTO fortunato.newsletter_subscribers (
      email,
      status,
      archetype,
      preferred_pillar,
      source,
      consent_lgpd_at,
      updated_at
    )
    VALUES (
      v_clean_email,
      'active',
      p_archetype,
      coalesce(p_preferred_pillar, 'wardrobe_basics'),
      coalesce(p_source, 'extension_popup'),
      now(),
      now()
    )
    RETURNING * INTO v_sub;
  ELSE
    UPDATE fortunato.newsletter_subscribers
    SET
      status = CASE
        WHEN p_source IN ('newsletter_form', 'expanded_dashboard', 'landing_page') THEN 'active'
        ELSE fortunato.newsletter_subscribers.status
      END,
      archetype = coalesce(p_archetype, fortunato.newsletter_subscribers.archetype),
      preferred_pillar = coalesce(p_preferred_pillar, fortunato.newsletter_subscribers.preferred_pillar),
      updated_at = now()
    WHERE id = v_sub.id
    RETURNING * INTO v_sub;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'subscriber_id', v_sub.id,
    'email', v_sub.email,
    'status', v_sub.status,
    'archetype', v_sub.archetype,
    'preferred_pillar', v_sub.preferred_pillar,
    'is_new', v_is_new,
    'needs_welcome_email', (v_sub.welcome_sent_at IS NULL AND v_sub.status = 'active')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION fortunato.subscribe_newsletter(text, text, text, text) TO anon, authenticated, service_role;

-- 5. Trigger Automático: Sincroniza todo e-mail real cadastrado em fortunato.price_alerts para fortunato.newsletter_subscribers
CREATE OR REPLACE FUNCTION fortunato.fn_sync_price_alert_subscriber()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = fortunato, public
AS $$
DECLARE
  v_clean_email text;
  v_inferred_pillar text := 'wardrobe_basics';
BEGIN
  v_clean_email := lower(trim(coalesce(NEW.email, '')));

  IF v_clean_email = ''
     OR v_clean_email !~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
     OR v_clean_email LIKE '%@fortunato.app'
     OR v_clean_email LIKE '%@exemplo.com'
     OR v_clean_email LIKE '%@example.com'
  THEN
    RETURN NEW;
  END IF;

  IF coalesce(NEW.category_name, '') ILIKE '%perfum%' OR coalesce(NEW.product_name, '') ~* '(perfume|col[oô]nia|edp|parfum)' THEN
    v_inferred_pillar := 'fragrance';
  ELSIF coalesce(NEW.category_name, '') ILIKE '%calçad%' OR coalesce(NEW.product_name, '') ~* '(sapato|t[eê]nis|loafer|bota|chelsea|derby)' THEN
    v_inferred_pillar := 'footwear_accessories';
  END IF;

  INSERT INTO fortunato.newsletter_subscribers (
    email,
    status,
    preferred_pillar,
    source,
    consent_lgpd_at,
    updated_at
  )
  VALUES (
    v_clean_email,
    'active',
    v_inferred_pillar,
    'price_alert_sync',
    now(),
    now()
  )
  ON CONFLICT (email) DO UPDATE
  SET
    preferred_pillar = coalesce(fortunato.newsletter_subscribers.preferred_pillar, EXCLUDED.preferred_pillar),
    updated_at = now();

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_sync_price_alert_subscriber
  AFTER INSERT OR UPDATE OF email
  ON fortunato.price_alerts
  FOR EACH ROW
  EXECUTE FUNCTION fortunato.fn_sync_price_alert_subscriber();

-- Segurança: Função de trigger interna não deve ser invocável via RPC REST por anon/authenticated
REVOKE EXECUTE ON FUNCTION fortunato.fn_sync_price_alert_subscriber() FROM PUBLIC, anon, authenticated;

-- 6. Backfill dos e-mails reais já existentes em fortunato.price_alerts
INSERT INTO fortunato.newsletter_subscribers (email, status, preferred_pillar, source)
SELECT DISTINCT
  lower(trim(email)) AS clean_email,
  'active',
  'wardrobe_basics',
  'price_alert_backfill'
FROM fortunato.price_alerts
WHERE email IS NOT NULL
  AND trim(email) ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  AND lower(trim(email)) NOT LIKE '%@fortunato.app'
  AND lower(trim(email)) NOT LIKE '%@exemplo.com'
  AND lower(trim(email)) NOT LIKE '%@example.com'
  AND lower(trim(email)) NOT LIKE '%@test.com'
ON CONFLICT (email) DO NOTHING;

-- 7. Agendamento Semanal via pg_cron + pg_net: Quinta-feira às 09:00 BRT (12:00 UTC)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'fortunato-weekly-newsletter-dossier') THEN
    PERFORM cron.unschedule('fortunato-weekly-newsletter-dossier');
  END IF;

  PERFORM cron.schedule(
    'fortunato-weekly-newsletter-dossier',
    '0 12 * * 4',
    $cron$
    SELECT net.http_post(
      url := 'https://vkqzbedbobqaregtdcbz.supabase.co/functions/v1/send-newsletter',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{"mode": "weekly_batch", "trigger": "pg_cron_thursday_09h_brt"}'::jsonb
    );
    $cron$
  );
END $$;
