-- Passo 1 — Instrumentação de funil sem PII
-- Tabela privada em schema `analytics` (não exposta via PostgREST).
-- Escrita exclusivamente via RPC fortunato.track_events (security definer, lote).

create schema if not exists analytics;
revoke all on schema analytics from anon, authenticated;

create table if not exists analytics.funnel_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  client_ts timestamptz,
  anon_id uuid not null,
  event text not null check (event in (
    'pill_view','pill_expand','alert_submit','email_optin','email_confirmed','ml_click'
  )),
  product_external_id text check (char_length(product_external_id) <= 40),
  utm_source text check (char_length(utm_source) <= 40),
  utm_medium text check (char_length(utm_medium) <= 40),
  utm_campaign text check (char_length(utm_campaign) <= 80),
  utm_content text check (char_length(utm_content) <= 80),
  email_hash char(64) check (email_hash ~ '^[0-9a-f]{64}$'),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 2048)
);

create index if not exists funnel_events_event_time_idx
  on analytics.funnel_events (event, occurred_at);
create index if not exists funnel_events_anon_time_idx
  on analytics.funnel_events (anon_id, occurred_at);

alter table analytics.funnel_events enable row level security;
-- Sem policies: nenhum acesso direto para anon/authenticated.

create or replace function fortunato.track_events(p_events jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 50 then
    raise exception 'p_events deve ser array com no máximo 50 itens';
  end if;

  -- Guarda anti-PII: rejeita qualquer lote contendo algo parecido com e-mail em texto puro.
  if p_events::text ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' then
    raise exception 'PII detectada: envie apenas email_hash';
  end if;

  insert into analytics.funnel_events (
    client_ts, anon_id, event, product_external_id,
    utm_source, utm_medium, utm_campaign, utm_content, email_hash, props
  )
  select
    nullif(e->>'ts','')::timestamptz,
    (e->>'anon_id')::uuid,
    e->>'event',
    nullif(e->>'product_external_id',''),
    nullif(e->>'utm_source',''),
    nullif(e->>'utm_medium',''),
    nullif(e->>'utm_campaign',''),
    nullif(e->>'utm_content',''),
    nullif(e->>'email_hash',''),
    coalesce(e->'props','{}'::jsonb)
  from jsonb_array_elements(p_events) as e;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function fortunato.track_events(jsonb) from public;
grant execute on function fortunato.track_events(jsonb) to anon, authenticated;

-- Painel diário: usuários distintos por etapa e campanha
create or replace view analytics.funnel_daily as
select
  date_trunc('day', occurred_at)::date as day,
  coalesce(utm_campaign, '(none)') as utm_campaign,
  count(distinct anon_id) filter (where event = 'pill_view')    as pill_view,
  count(distinct anon_id) filter (where event = 'pill_expand')  as pill_expand,
  count(distinct anon_id) filter (where event = 'alert_submit') as alert_submit,
  count(distinct anon_id) filter (where event = 'email_optin')  as email_optin,
  count(distinct anon_id) filter (where event = 'ml_click')     as ml_click,
  round(100.0 * count(distinct anon_id) filter (where event = 'pill_expand')
    / nullif(count(distinct anon_id) filter (where event = 'pill_view'), 0), 2) as expand_rate_pct,
  round(100.0 * count(distinct anon_id) filter (where event = 'alert_submit')
    / nullif(count(distinct anon_id) filter (where event = 'pill_expand'), 0), 2) as alert_rate_pct,
  round(100.0 * count(distinct anon_id) filter (where event = 'ml_click')
    / nullif(count(distinct anon_id) filter (where event = 'pill_view'), 0), 2) as click_through_pct
from analytics.funnel_events
group by 1, 2;

revoke all on analytics.funnel_daily from anon, authenticated;
