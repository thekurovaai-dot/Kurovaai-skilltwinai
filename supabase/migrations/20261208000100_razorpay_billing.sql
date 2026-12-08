-- Paid plans for SkillTwin AI, billed through Razorpay Subscriptions.
--
-- Plans: Free (default), Pro and Premium, each paid tier monthly or yearly,
-- priced in INR. Razorpay plan ids are created on first use by the
-- billing-checkout function and stored per key mode (test / live), so test
-- and live accounts never mix.

-- ---------------------------------------------------------------- plans
alter table public.subscription_plans
  add column if not exists tier text not null default 'free' check (tier in ('free', 'pro', 'premium')),
  add column if not exists trial_days integer not null default 0 check (trial_days between 0 and 60),
  add column if not exists sort_order integer not null default 0,
  -- { "test": "plan_...", "live": "plan_..." }
  add column if not exists razorpay_plan_ids jsonb not null default '{}'::jsonb check (jsonb_typeof(razorpay_plan_ids) = 'object');

-- Prices are in paise. Limits: Free as before, Pro 5x, Premium fair-use.
insert into public.subscription_plans (id, name, description, price_minor, currency, billing_interval, tier, trial_days, sort_order, limits, features, is_default) values
  ('free', 'Free', 'Every SkillTwin AI feature with daily AI limits.', 0, 'INR', 'month', 'free', 0, 0,
   '{"ai_assessment": {"period": "day", "limit": 5}, "ai_simulation_insight": {"period": "day", "limit": 20}, "ai_roadmap": {"period": "day", "limit": 5}, "ai_assistant_message": {"period": "day", "limit": 60}, "ai_resume_analysis": {"period": "day", "limit": 5}}'::jsonb,
   '["AI career assessment", "Career simulator", "Personalized learning roadmaps", "AI career assistant", "Résumé intelligence"]'::jsonb, true),
  ('pro-monthly', 'Pro', 'Five times the daily AI limits, billed monthly.', 19900, 'INR', 'month', 'pro', 7, 10,
   '{"ai_assessment": {"period": "day", "limit": 25}, "ai_simulation_insight": {"period": "day", "limit": 100}, "ai_roadmap": {"period": "day", "limit": 25}, "ai_assistant_message": {"period": "day", "limit": 300}, "ai_resume_analysis": {"period": "day", "limit": 25}}'::jsonb,
   '["Everything in Free", "5x daily AI limits", "300 assistant messages a day"]'::jsonb, false),
  ('pro-yearly', 'Pro', 'Five times the daily AI limits, billed yearly.', 199900, 'INR', 'year', 'pro', 7, 11,
   '{"ai_assessment": {"period": "day", "limit": 25}, "ai_simulation_insight": {"period": "day", "limit": 100}, "ai_roadmap": {"period": "day", "limit": 25}, "ai_assistant_message": {"period": "day", "limit": 300}, "ai_resume_analysis": {"period": "day", "limit": 25}}'::jsonb,
   '["Everything in Free", "5x daily AI limits", "300 assistant messages a day"]'::jsonb, false),
  ('premium-monthly', 'Premium', 'The highest daily AI limits, billed monthly.', 119900, 'INR', 'month', 'premium', 7, 20,
   '{"ai_assessment": {"period": "day", "limit": 100}, "ai_simulation_insight": {"period": "day", "limit": 400}, "ai_roadmap": {"period": "day", "limit": 100}, "ai_assistant_message": {"period": "day", "limit": 1000}, "ai_resume_analysis": {"period": "day", "limit": 100}}'::jsonb,
   '["Everything in Pro", "20x daily AI limits", "1,000 assistant messages a day"]'::jsonb, false),
  ('premium-yearly', 'Premium', 'The highest daily AI limits, billed yearly.', 1199900, 'INR', 'year', 'premium', 7, 21,
   '{"ai_assessment": {"period": "day", "limit": 100}, "ai_simulation_insight": {"period": "day", "limit": 400}, "ai_roadmap": {"period": "day", "limit": 100}, "ai_assistant_message": {"period": "day", "limit": 1000}, "ai_resume_analysis": {"period": "day", "limit": 100}}'::jsonb,
   '["Everything in Pro", "20x daily AI limits", "1,000 assistant messages a day"]'::jsonb, false)
on conflict (id) do update set
  name = excluded.name, description = excluded.description, price_minor = excluded.price_minor, currency = excluded.currency,
  billing_interval = excluded.billing_interval, tier = excluded.tier, trial_days = excluded.trial_days, sort_order = excluded.sort_order,
  limits = excluded.limits, features = excluded.features;

-- Razorpay plan ids are not secret (they are useless without the API key).

-- ---------------------------------------------------------------- subscriptions
-- 'incomplete': checkout started, payment not authorised yet.
alter table public.subscriptions drop constraint if exists subscriptions_status_check;
alter table public.subscriptions add constraint subscriptions_status_check
  check (status in ('incomplete', 'active', 'trialing', 'past_due', 'canceled', 'expired'));
alter table public.subscriptions add column if not exists trial_end timestamptz;

-- ---------------------------------------------------------------- webhook idempotency
create table if not exists public.billing_events (
  id          text primary key,           -- x-razorpay-event-id
  event       text not null,
  provider    text not null default 'razorpay',
  received_at timestamptz not null default now()
);
alter table public.billing_events enable row level security;
-- No policies: only the service role (Edge Functions) reads or writes it.

-- ---------------------------------------------------------------- activity
alter table public.user_activity drop constraint if exists user_activity_event_type_check;
alter table public.user_activity add constraint user_activity_event_type_check check (event_type in (
  'signed_up', 'onboarding_completed', 'profile_updated', 'skills_updated',
  'assessment_completed', 'simulation_run', 'roadmap_generated', 'milestone_completed',
  'resume_uploaded', 'resume_analyzed', 'assistant_conversation_started',
  'subscription_started', 'subscription_canceled'));
