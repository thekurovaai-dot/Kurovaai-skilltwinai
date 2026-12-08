-- Pricing strategy (doc "SkillTwin AI — Pricing Strategy", 8 Dec 2026):
--   * Pro ₹399/month or ₹3,999/year, Premium ₹999/month or ₹9,999/year (yearly = 2 months free).
--   * Monthly AI credits per feature instead of daily limits, so the most a user can cost is capped.
--   * During the 7-day free trial a paid plan gives 25% of its monthly credits.
--   * Every metered AI request logs its tokens, so the assumed AI cost can be replaced with measured cost.
-- Prices are in paise and include applicable taxes.

update public.subscription_plans set
  description = 'Every SkillTwin AI feature with monthly AI credits.',
  limits = '{"ai_assessment": {"period": "month", "limit": 2}, "ai_simulation_insight": {"period": "month", "limit": 5}, "ai_roadmap": {"period": "month", "limit": 1}, "ai_assistant_message": {"period": "month", "limit": 30}, "ai_resume_analysis": {"period": "month", "limit": 1}}'::jsonb,
  features = '["AI career assessment", "Career simulator", "Personalized learning roadmaps", "AI career assistant", "Résumé intelligence"]'::jsonb
where id = 'free';

update public.subscription_plans set
  price_minor = case id when 'pro-monthly' then 39900 else 399900 end,
  description = case id when 'pro-monthly' then 'For placement prep and career decisions, billed monthly.' else 'For placement prep and career decisions, billed yearly.' end,
  limits = '{"ai_assessment": {"period": "month", "limit": 8}, "ai_simulation_insight": {"period": "month", "limit": 25}, "ai_roadmap": {"period": "month", "limit": 4}, "ai_assistant_message": {"period": "month", "limit": 200}, "ai_resume_analysis": {"period": "month", "limit": 8}}'::jsonb,
  features = '["Everything in Free", "4x the monthly AI credits", "200 assistant messages a month", "8 résumé analyses a month"]'::jsonb,
  razorpay_plan_ids = '{}'::jsonb
where id in ('pro-monthly', 'pro-yearly');

update public.subscription_plans set
  price_minor = case id when 'premium-monthly' then 99900 else 999900 end,
  description = case id when 'premium-monthly' then 'For job switches and daily assistant use, billed monthly.' else 'For job switches and daily assistant use, billed yearly.' end,
  limits = '{"ai_assessment": {"period": "month", "limit": 20}, "ai_simulation_insight": {"period": "month", "limit": 60}, "ai_roadmap": {"period": "month", "limit": 10}, "ai_assistant_message": {"period": "month", "limit": 500}, "ai_resume_analysis": {"period": "month", "limit": 20}}'::jsonb,
  features = '["Everything in Pro", "10x the monthly AI credits", "500 assistant messages a month", "20 résumé analyses a month"]'::jsonb,
  razorpay_plan_ids = '{}'::jsonb
where id in ('premium-monthly', 'premium-yearly');
-- razorpay_plan_ids is cleared because a Razorpay plan's price cannot change: billing-checkout
-- creates new Razorpay plans at the new prices on first use. Existing subscriptions keep the
-- price they signed up at (grandfathered).

-- ---------------------------------------------------------------- trial credits = 25%

create or replace function public.consume_usage(p_user_id uuid, p_feature text)
returns table (allowed boolean, used integer, quota integer, resets_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limits jsonb;
  v_status text;
  v_rule   jsonb;
  v_period text;
  v_quota  integer;
  v_start  date;
  v_used   integer;
  v_resets timestamptz;
begin
  select p.limits, s.status into v_limits, v_status
    from public.subscriptions s
    join public.subscription_plans p on p.id = s.plan_id
   where s.user_id = p_user_id and s.status in ('active', 'trialing')
   order by s.created_at desc
   limit 1;

  if v_limits is null then
    select p.limits into v_limits from public.subscription_plans p where p.is_default and p.is_active limit 1;
  end if;

  v_rule := v_limits -> p_feature;
  if v_rule is null then
    return query select false, 0, 0, null::timestamptz;
    return;
  end if;

  v_period := coalesce(v_rule ->> 'period', 'day');
  v_quota := coalesce((v_rule ->> 'limit')::integer, 0);
  if v_status = 'trialing' then
    v_quota := greatest(1, ceil(v_quota * 0.25)::integer);
  end if;

  if v_period = 'month' then
    v_start := date_trunc('month', timezone('utc', now()))::date;
    v_resets := (v_start + interval '1 month') at time zone 'utc';
  else
    v_period := 'day';
    v_start := timezone('utc', now())::date;
    v_resets := (v_start + interval '1 day') at time zone 'utc';
  end if;

  insert into public.usage_limits as ul (user_id, feature, period, period_start, used, quota)
  values (p_user_id, p_feature, v_period, v_start, 0, v_quota)
  on conflict (user_id, feature, period, period_start) do update set quota = excluded.quota;

  update public.usage_limits ul
     set used = ul.used + 1, updated_at = now()
   where ul.user_id = p_user_id and ul.feature = p_feature and ul.period = v_period
     and ul.period_start = v_start and ul.used < ul.quota
  returning ul.used into v_used;

  if found then
    return query select true, v_used, v_quota, v_resets;
  else
    select ul.used into v_used from public.usage_limits ul
     where ul.user_id = p_user_id and ul.feature = p_feature and ul.period = v_period and ul.period_start = v_start;
    return query select false, coalesce(v_used, 0), v_quota, v_resets;
  end if;
end;
$$;

revoke execute on function public.consume_usage(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, text) to service_role;

-- ---------------------------------------------------------------- token log

create table if not exists public.ai_usage_log (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users (id) on delete cascade,
  feature       text not null,
  model         text,
  calls         integer not null default 1,
  input_tokens  integer not null default 0,
  output_tokens integer not null default 0,
  succeeded     boolean not null default true,
  created_at    timestamptz not null default now()
);
create index if not exists ai_usage_log_feature_created_idx on public.ai_usage_log (feature, created_at desc);
create index if not exists ai_usage_log_user_idx on public.ai_usage_log (user_id);

-- Written and read only by the service role (Edge Functions, dashboard SQL).
alter table public.ai_usage_log enable row level security;
revoke all on public.ai_usage_log from anon, authenticated;
