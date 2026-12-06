-- =====================================================================
-- Kurova AI · SkillTwin AI — core schema
-- Tables, constraints, triggers, helper functions and Row Level Security.
-- Every table in the public schema has RLS enabled. User-owned rows are
-- only visible to their owner; reference data is read-only to clients.
-- =====================================================================

set check_function_bodies = off;

-- ---------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
create table public.countries (
  code          char(2) primary key check (code ~ '^[A-Z]{2}$'),
  name          text not null unique check (char_length(name) between 2 and 100),
  currency_code char(3) check (currency_code ~ '^[A-Z]{3}$'),
  created_at    timestamptz not null default now()
);

create table public.subscription_plans (
  id               text primary key check (id ~ '^[a-z0-9_-]{2,32}$'),
  name             text not null check (char_length(name) between 2 and 60),
  description      text not null default '',
  price_minor      integer not null default 0 check (price_minor >= 0),
  currency         char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  billing_interval text not null default 'month' check (billing_interval in ('month', 'year', 'lifetime')),
  -- { "<feature>": { "period": "day" | "month", "limit": <int> } }
  limits           jsonb not null default '{}'::jsonb check (jsonb_typeof(limits) = 'object'),
  features         jsonb not null default '[]'::jsonb check (jsonb_typeof(features) = 'array'),
  is_default       boolean not null default false,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index subscription_plans_single_default on public.subscription_plans (is_default) where is_default;
create trigger subscription_plans_updated_at before update on public.subscription_plans
  for each row execute function public.set_updated_at();

create table public.skills (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9-]{2,64}$'),
  name       text not null unique check (char_length(name) between 1 and 80),
  category   text not null check (category in ('technical', 'data', 'ai', 'design', 'product', 'business', 'communication', 'leadership')),
  -- lower-case alternative spellings used for matching free-text skills
  aliases    text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.occupations (
  id                      uuid primary key default gen_random_uuid(),
  slug                    text not null unique check (slug ~ '^[a-z0-9-]{2,64}$'),
  title                   text not null check (char_length(title) between 2 and 100),
  category                text not null check (category in ('engineering', 'data-ai', 'design', 'product', 'business', 'marketing', 'security', 'infrastructure')),
  summary                 text not null check (char_length(summary) between 10 and 600),
  typical_entry_education text,
  is_active               boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create trigger occupations_updated_at before update on public.occupations
  for each row execute function public.set_updated_at();

create table public.occupation_skills (
  occupation_id  uuid not null references public.occupations (id) on delete cascade,
  skill_id       uuid not null references public.skills (id) on delete cascade,
  importance     text not null check (importance in ('core', 'supporting')),
  -- 1 aware · 2 beginner · 3 working · 4 advanced · 5 expert
  required_level smallint not null check (required_level between 1 and 5),
  primary key (occupation_id, skill_id)
);
create index occupation_skills_skill_idx on public.occupation_skills (skill_id);

-- Market data. Intentionally shipped empty: every row must cite a source.
create table public.salary_benchmarks (
  id              uuid primary key default gen_random_uuid(),
  occupation_id   uuid not null references public.occupations (id) on delete cascade,
  country_code    char(2) not null references public.countries (code) on update cascade,
  experience_band text not null check (experience_band in ('entry', 'mid', 'senior')),
  currency        char(3) not null check (currency ~ '^[A-Z]{3}$'),
  period          text not null default 'year' check (period in ('year', 'month', 'hour')),
  p25             numeric(14, 2) check (p25 >= 0),
  median          numeric(14, 2) not null check (median >= 0),
  p75             numeric(14, 2) check (p75 >= 0),
  source_name     text not null check (char_length(source_name) between 2 and 200),
  source_url      text check (source_url ~ '^https?://'),
  as_of           date not null,
  created_at      timestamptz not null default now(),
  check (p25 is null or p25 <= median),
  check (p75 is null or p75 >= median),
  unique (occupation_id, country_code, experience_band, as_of)
);
create index salary_benchmarks_country_idx on public.salary_benchmarks (country_code);

create table public.career_demand_metrics (
  id            uuid primary key default gen_random_uuid(),
  occupation_id uuid not null references public.occupations (id) on delete cascade,
  country_code  char(2) not null references public.countries (code) on update cascade,
  metric        text not null check (metric in ('job_postings', 'employment_growth_pct', 'projected_openings', 'median_time_to_hire_days')),
  value         numeric not null,
  unit          text,
  period_label  text,
  source_name   text not null check (char_length(source_name) between 2 and 200),
  source_url    text check (source_url ~ '^https?://'),
  as_of         date not null,
  created_at    timestamptz not null default now(),
  unique (occupation_id, country_code, metric, as_of)
);
create index career_demand_metrics_country_idx on public.career_demand_metrics (country_code);

-- ---------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------
create table public.profiles (
  id                      uuid primary key references auth.users (id) on delete cascade,
  email                   text,
  full_name               text check (char_length(full_name) <= 120),
  headline                text check (char_length(headline) <= 160),
  country_code            char(2) references public.countries (code) on update cascade on delete set null,
  role                    text not null default 'user' check (role in ('user', 'admin')),
  onboarding_completed_at timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

create table public.career_profiles (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null unique references public.profiles (id) on delete cascade,
  education_level       text not null check (education_level in ('high_school', 'diploma', 'bachelors', 'masters', 'doctorate', 'bootcamp', 'self_taught', 'other')),
  field_of_study        text check (char_length(field_of_study) <= 120),
  institution           text check (char_length(institution) <= 160),
  graduation_year       smallint check (graduation_year between 1950 and 2100),
  experience_level      text not null check (experience_level in ('student', 'entry', 'junior', 'mid', 'senior', 'lead')),
  years_experience      numeric(4, 1) not null default 0 check (years_experience between 0 and 60),
  job_title          text check (char_length(job_title) <= 120),
  interests             text[] not null default '{}' check (cardinality(interests) <= 20),
  career_goals          text check (char_length(career_goals) <= 2000),
  -- occupation slugs or free-text paths the user is drawn to
  preferred_paths       text[] not null default '{}' check (cardinality(preferred_paths) <= 10),
  target_occupation_id  uuid references public.occupations (id) on delete set null,
  weekly_learning_hours smallint check (weekly_learning_hours between 1 and 80),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index career_profiles_target_idx on public.career_profiles (target_occupation_id);
create trigger career_profiles_updated_at before update on public.career_profiles
  for each row execute function public.set_updated_at();

create table public.user_skills (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  skill_id        uuid references public.skills (id) on delete set null,
  name            text not null check (char_length(btrim(name)) between 1 and 80),
  normalized_name text generated always as (lower(btrim(name))) stored,
  proficiency     smallint not null check (proficiency between 1 and 5),
  years_used      numeric(4, 1) check (years_used between 0 and 60),
  source          text not null default 'self' check (source in ('self', 'resume', 'assessment')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, normalized_name)
);
create index user_skills_skill_idx on public.user_skills (skill_id);
create trigger user_skills_updated_at before update on public.user_skills
  for each row execute function public.set_updated_at();

-- Link free-text skills to the catalog by name or alias.
create or replace function public.user_skills_link_catalog()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_key text := lower(btrim(new.name));
begin
  if new.skill_id is null then
    select s.id into new.skill_id
    from public.skills s
    where lower(s.name) = v_key or v_key = any (s.aliases)
    limit 1;
  end if;
  return new;
end;
$$;
create trigger user_skills_link_catalog before insert or update of name, skill_id on public.user_skills
  for each row execute function public.user_skills_link_catalog();

create table public.skill_assessments (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  summary           text not null check (char_length(summary) <= 4000),
  readiness_score   smallint check (readiness_score between 0 and 100),
  strengths         jsonb not null default '[]'::jsonb check (jsonb_typeof(strengths) = 'array'),
  improvement_areas jsonb not null default '[]'::jsonb check (jsonb_typeof(improvement_areas) = 'array'),
  skill_gaps        jsonb not null default '[]'::jsonb check (jsonb_typeof(skill_gaps) = 'array'),
  recommended_paths jsonb not null default '[]'::jsonb check (jsonb_typeof(recommended_paths) = 'array'),
  next_steps        jsonb not null default '[]'::jsonb check (jsonb_typeof(next_steps) = 'array'),
  input_snapshot    jsonb not null default '{}'::jsonb,
  model             text not null,
  created_at        timestamptz not null default now()
);
create index skill_assessments_user_idx on public.skill_assessments (user_id, created_at desc);

create table public.career_simulations (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  occupation_ids uuid[] not null check (cardinality(occupation_ids) between 1 and 3),
  readiness      jsonb not null default '[]'::jsonb check (jsonb_typeof(readiness) = 'array'),
  insight        jsonb,
  model          text,
  created_at     timestamptz not null default now()
);
create index career_simulations_user_idx on public.career_simulations (user_id, created_at desc);

create table public.learning_roadmaps (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  occupation_id   uuid references public.occupations (id) on delete set null,
  title           text not null check (char_length(title) between 2 and 160),
  target_role     text not null check (char_length(target_role) between 2 and 120),
  summary         text not null default '' check (char_length(summary) <= 2000),
  status          text not null default 'active' check (status in ('active', 'archived', 'completed')),
  weekly_hours    smallint check (weekly_hours between 1 and 80),
  estimated_weeks smallint check (estimated_weeks between 1 and 260),
  model           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create unique index learning_roadmaps_one_active on public.learning_roadmaps (user_id) where status = 'active';
create index learning_roadmaps_user_idx on public.learning_roadmaps (user_id, created_at desc);
create trigger learning_roadmaps_updated_at before update on public.learning_roadmaps
  for each row execute function public.set_updated_at();

create table public.roadmap_milestones (
  id              uuid primary key default gen_random_uuid(),
  roadmap_id      uuid not null references public.learning_roadmaps (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  position        smallint not null check (position >= 0),
  title           text not null check (char_length(title) between 2 and 160),
  description     text not null default '' check (char_length(description) <= 2000),
  skills          text[] not null default '{}',
  -- [{ "title": text, "type": text, "provider": text, "search_query": text }]
  resources       jsonb not null default '[]'::jsonb check (jsonb_typeof(resources) = 'array'),
  estimated_hours smallint check (estimated_hours between 0 and 1000),
  status          text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (roadmap_id, position)
);
create index roadmap_milestones_user_idx on public.roadmap_milestones (user_id);
create trigger roadmap_milestones_updated_at before update on public.roadmap_milestones
  for each row execute function public.set_updated_at();

create or replace function public.roadmap_milestones_completion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    new.completed_at := now();
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;
create trigger roadmap_milestones_completion before insert or update of status on public.roadmap_milestones
  for each row execute function public.roadmap_milestones_completion();

create table public.ai_conversations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  title           text not null default 'New conversation' check (char_length(title) between 1 and 120),
  last_message_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index ai_conversations_user_idx on public.ai_conversations (user_id, last_message_at desc);
create trigger ai_conversations_updated_at before update on public.ai_conversations
  for each row execute function public.set_updated_at();

create table public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  role            text not null check (role in ('user', 'assistant')),
  content         text not null check (char_length(content) between 1 and 20000),
  tool_calls      jsonb,
  model           text,
  created_at      timestamptz not null default now()
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);
create index ai_messages_user_idx on public.ai_messages (user_id);

create or replace function public.ai_messages_touch_conversation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.ai_conversations
     set last_message_at = new.created_at
   where id = new.conversation_id;
  return new;
end;
$$;
create trigger ai_messages_touch_conversation after insert on public.ai_messages
  for each row execute function public.ai_messages_touch_conversation();

create table public.resumes (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  storage_path     text not null unique,
  file_name        text not null check (char_length(file_name) between 1 and 255),
  mime_type        text not null check (mime_type in (
                     'application/pdf',
                     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                     'text/plain')),
  size_bytes       integer not null check (size_bytes between 1 and 5242880),
  status           text not null default 'uploaded' check (status in ('uploaded', 'processing', 'analyzed', 'failed')),
  parsed_text      text,
  extracted_skills jsonb not null default '[]'::jsonb check (jsonb_typeof(extracted_skills) = 'array'),
  analysis         jsonb,
  score            smallint check (score between 0 and 100),
  error            text,
  model            text,
  analyzed_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- files must live in the owner's folder: <user_id>/<file>
  check (split_part(storage_path, '/', 1) = user_id::text)
);
create index resumes_user_idx on public.resumes (user_id, created_at desc);
create trigger resumes_updated_at before update on public.resumes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Billing (provider-agnostic; written only by trusted server code)
-- ---------------------------------------------------------------------
create table public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references public.profiles (id) on delete cascade,
  plan_id                  text not null references public.subscription_plans (id) on update cascade,
  status                   text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'canceled', 'expired')),
  provider                 text not null default 'internal' check (char_length(provider) between 2 and 40),
  provider_customer_id     text,
  provider_subscription_id text unique,
  current_period_start     timestamptz not null default now(),
  current_period_end       timestamptz,
  cancel_at_period_end     boolean not null default false,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);
create unique index subscriptions_one_live on public.subscriptions (user_id) where status in ('active', 'trialing', 'past_due');
create index subscriptions_plan_idx on public.subscriptions (plan_id);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table public.payment_transactions (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.profiles (id) on delete cascade,
  subscription_id     uuid references public.subscriptions (id) on delete set null,
  provider            text not null check (char_length(provider) between 2 and 40),
  provider_payment_id text not null,
  amount_minor        integer not null check (amount_minor >= 0),
  currency            char(3) not null check (currency ~ '^[A-Z]{3}$'),
  status              text not null check (status in ('pending', 'succeeded', 'failed', 'refunded')),
  description         text,
  metadata            jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now(),
  unique (provider, provider_payment_id)
);
create index payment_transactions_user_idx on public.payment_transactions (user_id, created_at desc);
create index payment_transactions_subscription_idx on public.payment_transactions (subscription_id);

create table public.usage_limits (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  feature      text not null check (feature in ('ai_assessment', 'ai_roadmap', 'ai_assistant_message', 'ai_resume_analysis', 'ai_simulation_insight')),
  period       text not null check (period in ('day', 'month')),
  period_start date not null,
  used         integer not null default 0 check (used >= 0),
  quota        integer not null check (quota >= 0),
  updated_at   timestamptz not null default now(),
  unique (user_id, feature, period, period_start)
);

-- ---------------------------------------------------------------------
-- Activity and audit
-- ---------------------------------------------------------------------
create table public.user_activity (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  event_type text not null check (event_type in (
               'signed_up', 'onboarding_completed', 'profile_updated', 'skills_updated',
               'assessment_completed', 'simulation_run', 'roadmap_generated', 'milestone_completed',
               'resume_uploaded', 'resume_analyzed', 'assistant_conversation_started')),
  metadata   jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);
create index user_activity_user_idx on public.user_activity (user_id, created_at desc);

create table public.admin_audit_logs (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null check (char_length(action) between 2 and 80),
  target_table text,
  target_id    text,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);

-- Role changes are always audited, whoever makes them.
create or replace function public.audit_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    insert into public.admin_audit_logs (actor_id, action, target_table, target_id, metadata)
    values ((select auth.uid()), 'profile.role_changed', 'profiles', new.id::text,
            jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  return new;
end;
$$;
create trigger profiles_audit_role after update of role on public.profiles
  for each row execute function public.audit_profile_role_change();

create or replace function public.audit_plan_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit_logs (actor_id, action, target_table, target_id, metadata)
  values ((select auth.uid()), 'subscription_plan.' || lower(tg_op), 'subscription_plans',
          coalesce(new.id, old.id),
          case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  return coalesce(new, old);
end;
$$;
create trigger subscription_plans_audit after insert or update or delete on public.subscription_plans
  for each row execute function public.audit_plan_change();

-- ---------------------------------------------------------------------
-- Public website: contact form
-- ---------------------------------------------------------------------
create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  email      text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company    text check (char_length(company) <= 160),
  topic      text not null default 'general' check (topic in ('general', 'skilltwin', 'partnership', 'careers', 'press')),
  message    text not null check (char_length(btrim(message)) between 10 and 5000),
  user_id    uuid references public.profiles (id) on delete set null,
  status     text not null default 'new' check (status in ('new', 'read', 'archived')),
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

-- ---------------------------------------------------------------------
-- New-user bootstrap: profile, default subscription, first activity
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), '')
  )
  on conflict (id) do nothing;

  select id into v_plan from public.subscription_plans where is_default and is_active limit 1;
  if v_plan is not null then
    insert into public.subscriptions (user_id, plan_id, status, provider)
    values (new.id, v_plan, 'active', 'internal');
  end if;

  insert into public.user_activity (user_id, event_type) values (new.id, 'signed_up');
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------
-- Career intelligence functions (security invoker: RLS still applies)
-- ---------------------------------------------------------------------

-- Skill-by-skill comparison of the signed-in user against one occupation.
create or replace function public.occupation_readiness(p_occupation_id uuid)
returns table (
  skill_id       uuid,
  skill_name     text,
  skill_category text,
  importance     text,
  required_level smallint,
  user_level     smallint,
  gap            smallint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id,
         s.name,
         s.category,
         os.importance,
         os.required_level,
         coalesce(m.level, 0)::smallint,
         greatest(os.required_level - coalesce(m.level, 0), 0)::smallint
    from public.occupation_skills os
    join public.skills s on s.id = os.skill_id
    left join lateral (
      select max(us.proficiency) as level
        from public.user_skills us
       where us.user_id = (select auth.uid())
         and (us.skill_id = s.id or us.normalized_name = lower(s.name) or us.normalized_name = any (s.aliases))
    ) m on true
   where os.occupation_id = p_occupation_id
   order by case os.importance when 'core' then 0 else 1 end, s.name;
$$;

-- Weighted readiness (core skills count double) for up to 20 occupations.
create or replace function public.occupation_readiness_scores(p_occupation_ids uuid[])
returns table (
  occupation_id uuid,
  score         smallint,
  skills_met    integer,
  skills_total  integer,
  core_met      integer,
  core_total    integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with req as (
    select os.occupation_id,
           os.importance,
           os.required_level,
           coalesce(m.level, 0) as level,
           case os.importance when 'core' then 2 else 1 end as w
      from public.occupation_skills os
      join public.skills s on s.id = os.skill_id
      left join lateral (
        select max(us.proficiency) as level
          from public.user_skills us
         where us.user_id = (select auth.uid())
           and (us.skill_id = s.id or us.normalized_name = lower(s.name) or us.normalized_name = any (s.aliases))
      ) m on true
     where os.occupation_id = any (p_occupation_ids[1:20])
  )
  select r.occupation_id,
         round(100.0 * sum(r.w * least(r.level, r.required_level)::numeric / r.required_level) / nullif(sum(r.w), 0))::smallint,
         count(*) filter (where r.level >= r.required_level)::integer,
         count(*)::integer,
         count(*) filter (where r.importance = 'core' and r.level >= r.required_level)::integer,
         count(*) filter (where r.importance = 'core')::integer
    from req r
   group by r.occupation_id;
$$;

-- Onboarding in one transaction: career profile, skills, profile flag, activity.
create or replace function public.complete_onboarding(p_payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_skill jsonb;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  insert into public.career_profiles (
    user_id, education_level, field_of_study, institution, graduation_year,
    experience_level, years_experience, job_title, interests, career_goals,
    preferred_paths, target_occupation_id, weekly_learning_hours
  ) values (
    v_uid,
    p_payload ->> 'education_level',
    nullif(p_payload ->> 'field_of_study', ''),
    nullif(p_payload ->> 'institution', ''),
    nullif(p_payload ->> 'graduation_year', '')::smallint,
    p_payload ->> 'experience_level',
    coalesce(nullif(p_payload ->> 'years_experience', '')::numeric, 0),
    nullif(p_payload ->> 'job_title', ''),
    coalesce(array(select jsonb_array_elements_text(p_payload -> 'interests')), '{}'),
    nullif(p_payload ->> 'career_goals', ''),
    coalesce(array(select jsonb_array_elements_text(p_payload -> 'preferred_paths')), '{}'),
    nullif(p_payload ->> 'target_occupation_id', '')::uuid,
    nullif(p_payload ->> 'weekly_learning_hours', '')::smallint
  )
  on conflict (user_id) do update set
    education_level       = excluded.education_level,
    field_of_study        = excluded.field_of_study,
    institution           = excluded.institution,
    graduation_year       = excluded.graduation_year,
    experience_level      = excluded.experience_level,
    years_experience      = excluded.years_experience,
    job_title          = excluded.job_title,
    interests             = excluded.interests,
    career_goals          = excluded.career_goals,
    preferred_paths       = excluded.preferred_paths,
    target_occupation_id  = excluded.target_occupation_id,
    weekly_learning_hours = excluded.weekly_learning_hours;

  -- When editing, the submitted list is the complete set of skills.
  if coalesce((p_payload ->> 'replace_skills')::boolean, false) then
    delete from public.user_skills us
     where us.user_id = v_uid
       and us.normalized_name not in (
         select lower(btrim(s ->> 'name')) from jsonb_array_elements(coalesce(p_payload -> 'skills', '[]'::jsonb)) s
       );
  end if;

  for v_skill in select * from jsonb_array_elements(coalesce(p_payload -> 'skills', '[]'::jsonb)) loop
    insert into public.user_skills (user_id, skill_id, name, proficiency, years_used, source)
    values (
      v_uid,
      nullif(v_skill ->> 'skill_id', '')::uuid,
      v_skill ->> 'name',
      (v_skill ->> 'proficiency')::smallint,
      nullif(v_skill ->> 'years_used', '')::numeric,
      'self'
    )
    on conflict (user_id, normalized_name) do update set
      proficiency = excluded.proficiency,
      years_used  = excluded.years_used,
      skill_id    = coalesce(excluded.skill_id, public.user_skills.skill_id);
  end loop;

  update public.profiles
     set full_name = coalesce(nullif(p_payload ->> 'full_name', ''), full_name),
         country_code = coalesce(nullif(p_payload ->> 'country_code', ''), country_code),
         onboarding_completed_at = coalesce(onboarding_completed_at, now())
   where id = v_uid;

  insert into public.user_activity (user_id, event_type, metadata)
  values (v_uid, 'onboarding_completed', jsonb_build_object('skills', jsonb_array_length(coalesce(p_payload -> 'skills', '[]'::jsonb))));
end;
$$;

-- ---------------------------------------------------------------------
-- Usage metering (service role only — called from Edge Functions)
-- ---------------------------------------------------------------------
create or replace function public.consume_usage(p_user_id uuid, p_feature text)
returns table (allowed boolean, used integer, quota integer, resets_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limits jsonb;
  v_rule   jsonb;
  v_period text;
  v_quota  integer;
  v_start  date;
  v_used   integer;
  v_resets timestamptz;
begin
  select p.limits into v_limits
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

-- Give back one unit when the AI call that consumed it failed.
create or replace function public.refund_usage(p_user_id uuid, p_feature text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.usage_limits ul
     set used = greatest(ul.used - 1, 0), updated_at = now()
   where ul.id = (
     select u2.id from public.usage_limits u2
      where u2.user_id = p_user_id and u2.feature = p_feature
      order by u2.period_start desc, u2.updated_at desc
      limit 1
   );
$$;

-- =====================================================================
-- Privileges
-- =====================================================================
revoke execute on function public.consume_usage(uuid, text) from public, anon, authenticated;
revoke execute on function public.refund_usage(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, text) to service_role;
grant execute on function public.refund_usage(uuid, text) to service_role;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;
revoke execute on function public.audit_profile_role_change() from public, anon, authenticated;
revoke execute on function public.audit_plan_change() from public, anon, authenticated;

revoke execute on function public.complete_onboarding(jsonb) from public, anon;
grant execute on function public.complete_onboarding(jsonb) to authenticated;
revoke execute on function public.occupation_readiness(uuid) from public, anon;
grant execute on function public.occupation_readiness(uuid) to authenticated;
revoke execute on function public.occupation_readiness_scores(uuid[]) from public, anon;
grant execute on function public.occupation_readiness_scores(uuid[]) to authenticated;

-- Users may edit only these profile columns; role and timestamps are protected.
revoke insert, update on public.profiles from anon, authenticated;
grant update (full_name, headline, country_code, onboarding_completed_at) on public.profiles to authenticated;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.countries             enable row level security;
alter table public.subscription_plans    enable row level security;
alter table public.skills                enable row level security;
alter table public.occupations           enable row level security;
alter table public.occupation_skills     enable row level security;
alter table public.salary_benchmarks     enable row level security;
alter table public.career_demand_metrics enable row level security;
alter table public.profiles              enable row level security;
alter table public.career_profiles       enable row level security;
alter table public.user_skills           enable row level security;
alter table public.skill_assessments     enable row level security;
alter table public.career_simulations    enable row level security;
alter table public.learning_roadmaps     enable row level security;
alter table public.roadmap_milestones    enable row level security;
alter table public.ai_conversations      enable row level security;
alter table public.ai_messages           enable row level security;
alter table public.resumes               enable row level security;
alter table public.subscriptions         enable row level security;
alter table public.payment_transactions  enable row level security;
alter table public.usage_limits          enable row level security;
alter table public.user_activity         enable row level security;
alter table public.admin_audit_logs      enable row level security;
alter table public.contact_messages      enable row level security;

-- Reference data: readable by everyone, writable only by the service role.
create policy countries_read on public.countries for select to anon, authenticated using (true);
create policy plans_read on public.subscription_plans for select to anon, authenticated using (is_active);
create policy skills_read on public.skills for select to anon, authenticated using (true);
create policy occupations_read on public.occupations for select to anon, authenticated using (is_active);
create policy occupation_skills_read on public.occupation_skills for select to anon, authenticated using (true);
create policy salary_benchmarks_read on public.salary_benchmarks for select to anon, authenticated using (true);
create policy career_demand_metrics_read on public.career_demand_metrics for select to anon, authenticated using (true);

-- Profiles
create policy profiles_select_own on public.profiles for select to authenticated
  using ((select auth.uid()) = id or (select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Owner-only CRUD for user data tables
do $$
declare
  t text;
begin
  foreach t in array array[
    'career_profiles', 'user_skills', 'skill_assessments', 'career_simulations',
    'learning_roadmaps', 'ai_conversations', 'resumes'
  ] loop
    execute format('create policy %1$s_select_own on public.%1$s for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy %1$s_insert_own on public.%1$s for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy %1$s_update_own on public.%1$s for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy %1$s_delete_own on public.%1$s for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- Milestones: the owner of the parent roadmap only
create policy roadmap_milestones_select_own on public.roadmap_milestones for select to authenticated
  using ((select auth.uid()) = user_id);
create policy roadmap_milestones_insert_own on public.roadmap_milestones for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.learning_roadmaps r where r.id = roadmap_id and r.user_id = (select auth.uid()))
  );
create policy roadmap_milestones_update_own on public.roadmap_milestones for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.learning_roadmaps r where r.id = roadmap_id and r.user_id = (select auth.uid()))
  );
create policy roadmap_milestones_delete_own on public.roadmap_milestones for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Messages: the owner of the parent conversation only
create policy ai_messages_select_own on public.ai_messages for select to authenticated
  using ((select auth.uid()) = user_id);
create policy ai_messages_insert_own on public.ai_messages for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = (select auth.uid()))
  );
create policy ai_messages_delete_own on public.ai_messages for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Billing and usage: owners can read, only the service role writes
create policy subscriptions_select_own on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy payment_transactions_select_own on public.payment_transactions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy usage_limits_select_own on public.usage_limits for select to authenticated
  using ((select auth.uid()) = user_id);

-- Activity: owners read and append (events are validated by a check constraint)
create policy user_activity_select_own on public.user_activity for select to authenticated
  using ((select auth.uid()) = user_id);
create policy user_activity_insert_own on public.user_activity for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Audit log: admins read; rows are written by security-definer triggers only
create policy admin_audit_logs_admin_read on public.admin_audit_logs for select to authenticated
  using ((select public.is_admin()));

-- Contact form: anyone may submit; only admins can read
create policy contact_messages_insert on public.contact_messages for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = (select auth.uid())));
create policy contact_messages_admin_read on public.contact_messages for select to authenticated
  using ((select public.is_admin()));
create policy contact_messages_admin_update on public.contact_messages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
