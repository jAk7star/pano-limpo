-- ============================================================================
-- Migration: 20261201000001_postgres_best_practices_hardening.sql
-- Purpose: Hardening & performance alignment with supabase-postgres-best-practices
--   1. Fix mutable search_path on functions (Lint 0011)
--   2. Revoke EXECUTE from PUBLIC/anon/authenticated on trigger SECURITY DEFINER fns (Lints 0028/0029)
--   3. Wrap auth.uid() in (select auth.uid()) across RLS policies (Lint 0003)
--   4. Eliminate overlapping permissive RLS policies on fortunato.coupons & fortunato.price_alerts (Lint 0006)
--   5. Drop duplicate index on public.subscriptions (Lint 0009)
--   6. Add covering indexes for unindexed foreign keys (Lint 0001)
-- ============================================================================

-- 1. Lock search_path on functions (Lint 0011)
ALTER FUNCTION public.set_updated_at() SET search_path = '';
ALTER FUNCTION public.handle_new_user_trigger() SET search_path = '';
ALTER FUNCTION public.sync_user_plan_on_subscription_change() SET search_path = '';

-- 2. Revoke direct RPC execution on internal trigger/event-trigger SECURITY DEFINER functions (Lints 0028/0029)
REVOKE EXECUTE ON FUNCTION public.handle_new_user_trigger() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_user_plan_on_subscription_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- 3. Optimize RLS InitPlan: replace auth.uid() with (select auth.uid()) (Lint 0003)

-- public.profiles
DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
CREATE POLICY "Users view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = (select auth.uid()));

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

-- public.companies
DROP POLICY IF EXISTS "Users view own company" ON public.companies;
CREATE POLICY "Users view own company"
  ON public.companies
  FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT profiles.company_id
      FROM public.profiles
      WHERE profiles.id = (select auth.uid())
    )
  );

-- public.subscriptions
DROP POLICY IF EXISTS "Users view own subscriptions" ON public.subscriptions;
CREATE POLICY "Users view own subscriptions"
  ON public.subscriptions
  FOR SELECT
  TO authenticated
  USING (
    company_id IN (
      SELECT profiles.company_id
      FROM public.profiles
      WHERE profiles.id = (select auth.uid())
    )
  );

-- public.licenses
DROP POLICY IF EXISTS "Users view own company licenses" ON public.licenses;
CREATE POLICY "Users view own company licenses"
  ON public.licenses
  FOR SELECT
  TO authenticated
  USING (
    company_id IN (
      SELECT profiles.company_id
      FROM public.profiles
      WHERE profiles.id = (select auth.uid())
    )
  );

-- licitacoes.pregao_stop_loss
DROP POLICY IF EXISTS "Stop-loss isolado por usuario autenticado" ON licitacoes.pregao_stop_loss;
CREATE POLICY "Stop-loss isolado por usuario autenticado"
  ON licitacoes.pregao_stop_loss
  FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- 4. Eliminate multiple permissive policies + optimize InitPlan (Lints 0003 & 0006)

-- fortunato.coupons: drop redundant duplicate SELECT policy
DROP POLICY IF EXISTS "Permitir leitura de cupons ativos por qualquer usuario" ON fortunato.coupons;

-- fortunato.price_alerts: split FOR ALL into SELECT/UPDATE/DELETE so INSERT has a single permissive policy
DROP POLICY IF EXISTS "Leitura e gestao apenas pelo proprietario autenticado" ON fortunato.price_alerts;
DROP POLICY IF EXISTS "Criacao de alerta anonimo ou autenticado" ON fortunato.price_alerts;

CREATE POLICY "Leitura de alertas pelo proprietario autenticado"
  ON fortunato.price_alerts
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Atualizacao de alertas pelo proprietario autenticado"
  ON fortunato.price_alerts
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Exclusao de alertas pelo proprietario autenticado"
  ON fortunato.price_alerts
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Criacao de alerta anonimo ou autenticado"
  ON fortunato.price_alerts
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    ((select auth.uid()) = user_id)
    OR ((user_id IS NULL) AND (email IS NOT NULL))
  );

-- 5. Drop duplicate index on public.subscriptions (Lint 0009)
-- Kept: constraint-backed subscriptions_company_product_unique
DROP INDEX IF EXISTS public.idx_subscriptions_company_product;

-- 6. Add covering indexes on unindexed foreign keys (Lint 0001)
CREATE INDEX IF NOT EXISTS idx_licenses_subscription_id
  ON public.licenses (subscription_id);

CREATE INDEX IF NOT EXISTS idx_licitacoes_pregao_company_id
  ON licitacoes.pregao_stop_loss (company_id);
