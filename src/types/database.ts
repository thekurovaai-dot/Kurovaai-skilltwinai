/**
 * Database types for supabase-js, matching supabase/migrations.
 * Regenerate after schema changes with:
 *   npx supabase gen types typescript --project-id <ref> > src/types/database.ts
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = { created_at: string; updated_at: string };

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type EducationLevel = 'high_school' | 'diploma' | 'bachelors' | 'masters' | 'doctorate' | 'bootcamp' | 'self_taught' | 'other';
export type ExperienceLevel = 'student' | 'entry' | 'junior' | 'mid' | 'senior' | 'lead';
export type SkillCategory = 'technical' | 'data' | 'ai' | 'design' | 'product' | 'business' | 'communication' | 'leadership';
export type OccupationCategory = 'engineering' | 'data-ai' | 'design' | 'product' | 'business' | 'marketing' | 'security' | 'infrastructure';
export type MilestoneStatus = 'not_started' | 'in_progress' | 'completed';
export type RoadmapStatus = 'active' | 'archived' | 'completed';
export type ResumeStatus = 'uploaded' | 'processing' | 'analyzed' | 'failed';
export type UsageFeature = 'ai_assessment' | 'ai_roadmap' | 'ai_assistant_message' | 'ai_resume_analysis' | 'ai_simulation_insight';
export type ActivityEvent =
  | 'signed_up'
  | 'onboarding_completed'
  | 'profile_updated'
  | 'skills_updated'
  | 'assessment_completed'
  | 'simulation_run'
  | 'roadmap_generated'
  | 'milestone_completed'
  | 'resume_uploaded'
  | 'resume_analyzed'
  | 'assistant_conversation_started'
  | 'subscription_started'
  | 'subscription_canceled';
export type ContactTopic = 'general' | 'skilltwin' | 'partnership' | 'careers' | 'press';

export type CountryRow = { code: string; name: string; currency_code: string | null; created_at: string };

export type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  headline: string | null;
  country_code: string | null;
  role: 'user' | 'admin';
  onboarding_completed_at: string | null;
} & Timestamps;

export type SkillRow = { id: string; slug: string; name: string; category: SkillCategory; aliases: string[]; created_at: string };

export type OccupationRow = {
  id: string;
  slug: string;
  title: string;
  category: OccupationCategory;
  summary: string;
  typical_entry_education: string | null;
  is_active: boolean;
} & Timestamps;

export type OccupationSkillRow = {
  occupation_id: string;
  skill_id: string;
  importance: 'core' | 'supporting';
  required_level: number;
};

export type SalaryBenchmarkRow = {
  id: string;
  occupation_id: string;
  country_code: string;
  experience_band: 'entry' | 'mid' | 'senior';
  currency: string;
  period: 'year' | 'month' | 'hour';
  p25: number | null;
  median: number;
  p75: number | null;
  source_name: string;
  source_url: string | null;
  as_of: string;
  created_at: string;
};

export type CareerDemandMetricRow = {
  id: string;
  occupation_id: string;
  country_code: string;
  metric: 'job_postings' | 'employment_growth_pct' | 'projected_openings' | 'median_time_to_hire_days';
  value: number;
  unit: string | null;
  period_label: string | null;
  source_name: string;
  source_url: string | null;
  as_of: string;
  created_at: string;
};

export type CareerProfileRow = {
  id: string;
  user_id: string;
  education_level: EducationLevel;
  field_of_study: string | null;
  institution: string | null;
  graduation_year: number | null;
  experience_level: ExperienceLevel;
  years_experience: number;
  job_title: string | null;
  interests: string[];
  career_goals: string | null;
  preferred_paths: string[];
  target_occupation_id: string | null;
  weekly_learning_hours: number | null;
} & Timestamps;

export type UserSkillRow = {
  id: string;
  user_id: string;
  skill_id: string | null;
  name: string;
  normalized_name: string;
  proficiency: number;
  years_used: number | null;
  source: 'self' | 'resume' | 'assessment';
} & Timestamps;

export type SkillAssessmentRow = {
  id: string;
  user_id: string;
  summary: string;
  readiness_score: number | null;
  strengths: Json;
  improvement_areas: Json;
  skill_gaps: Json;
  recommended_paths: Json;
  next_steps: Json;
  input_snapshot: Json;
  model: string;
  created_at: string;
};

export type CareerSimulationRow = {
  id: string;
  user_id: string;
  occupation_ids: string[];
  readiness: Json;
  insight: Json | null;
  model: string | null;
  created_at: string;
};

export type LearningRoadmapRow = {
  id: string;
  user_id: string;
  occupation_id: string | null;
  title: string;
  target_role: string;
  summary: string;
  status: RoadmapStatus;
  weekly_hours: number | null;
  estimated_weeks: number | null;
  model: string | null;
} & Timestamps;

export type RoadmapMilestoneRow = {
  id: string;
  roadmap_id: string;
  user_id: string;
  position: number;
  title: string;
  description: string;
  skills: string[];
  resources: Json;
  estimated_hours: number | null;
  status: MilestoneStatus;
  completed_at: string | null;
} & Timestamps;

export type AiConversationRow = { id: string; user_id: string; title: string; last_message_at: string } & Timestamps;

export type AiMessageRow = {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  tool_calls: Json | null;
  model: string | null;
  created_at: string;
};

export type ResumeRow = {
  id: string;
  user_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  status: ResumeStatus;
  parsed_text: string | null;
  extracted_skills: Json;
  analysis: Json | null;
  score: number | null;
  error: string | null;
  model: string | null;
  analyzed_at: string | null;
} & Timestamps;

export type SubscriptionPlanRow = {
  id: string;
  name: string;
  description: string;
  price_minor: number;
  currency: string;
  billing_interval: 'month' | 'year' | 'lifetime';
  limits: Json;
  features: Json;
  is_default: boolean;
  is_active: boolean;
  tier: 'free' | 'pro' | 'premium';
  trial_days: number;
  sort_order: number;
} & Timestamps;

export type SubscriptionRow = {
  id: string;
  user_id: string;
  plan_id: string;
  status: 'incomplete' | 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired';
  provider: string;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  current_period_start: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  trial_end: string | null;
} & Timestamps;

export type PaymentTransactionRow = {
  id: string;
  user_id: string;
  subscription_id: string | null;
  provider: string;
  provider_payment_id: string;
  amount_minor: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | 'refunded';
  description: string | null;
  metadata: Json;
  created_at: string;
};

export type UsageLimitRow = {
  id: string;
  user_id: string;
  feature: UsageFeature;
  period: 'day' | 'month';
  period_start: string;
  used: number;
  quota: number;
  updated_at: string;
};

export type UserActivityRow = { id: string; user_id: string; event_type: ActivityEvent; metadata: Json; created_at: string };

export type AdminAuditLogRow = {
  id: string;
  actor_id: string | null;
  action: string;
  target_table: string | null;
  target_id: string | null;
  metadata: Json;
  created_at: string;
};

export type ContactMessageRow = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  topic: ContactTopic;
  message: string;
  user_id: string | null;
  status: 'new' | 'read' | 'archived';
  created_at: string;
};

export type ReadinessBreakdownRow = {
  skill_id: string;
  skill_name: string;
  skill_category: SkillCategory;
  importance: 'core' | 'supporting';
  required_level: number;
  user_level: number;
  gap: number;
};

export type ReadinessScoreRow = {
  occupation_id: string;
  score: number | null;
  skills_met: number;
  skills_total: number;
  core_met: number;
  core_total: number;
};

type Opt<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type Database = {
  public: {
    Tables: {
      countries: Table<CountryRow, Opt<CountryRow, 'created_at' | 'currency_code'>>;
      profiles: Table<ProfileRow, Opt<ProfileRow, 'email' | 'full_name' | 'headline' | 'country_code' | 'role' | 'onboarding_completed_at' | 'created_at' | 'updated_at'>>;
      skills: Table<SkillRow, Opt<SkillRow, 'id' | 'aliases' | 'created_at'>>;
      occupations: Table<OccupationRow, Opt<OccupationRow, 'id' | 'typical_entry_education' | 'is_active' | 'created_at' | 'updated_at'>>;
      occupation_skills: Table<OccupationSkillRow, OccupationSkillRow>;
      salary_benchmarks: Table<SalaryBenchmarkRow, Opt<SalaryBenchmarkRow, 'id' | 'p25' | 'p75' | 'period' | 'source_url' | 'created_at'>>;
      career_demand_metrics: Table<CareerDemandMetricRow, Opt<CareerDemandMetricRow, 'id' | 'unit' | 'period_label' | 'source_url' | 'created_at'>>;
      career_profiles: Table<
        CareerProfileRow,
        Opt<
          CareerProfileRow,
          | 'id'
          | 'field_of_study'
          | 'institution'
          | 'graduation_year'
          | 'years_experience'
          | 'job_title'
          | 'interests'
          | 'career_goals'
          | 'preferred_paths'
          | 'target_occupation_id'
          | 'weekly_learning_hours'
          | 'created_at'
          | 'updated_at'
        >
      >;
      user_skills: Table<
        UserSkillRow,
        Omit<Opt<UserSkillRow, 'id' | 'skill_id' | 'years_used' | 'source' | 'created_at' | 'updated_at'>, 'normalized_name'>
      >;
      skill_assessments: Table<
        SkillAssessmentRow,
        Opt<SkillAssessmentRow, 'id' | 'readiness_score' | 'strengths' | 'improvement_areas' | 'skill_gaps' | 'recommended_paths' | 'next_steps' | 'input_snapshot' | 'created_at'>
      >;
      career_simulations: Table<CareerSimulationRow, Opt<CareerSimulationRow, 'id' | 'readiness' | 'insight' | 'model' | 'created_at'>>;
      learning_roadmaps: Table<
        LearningRoadmapRow,
        Opt<LearningRoadmapRow, 'id' | 'occupation_id' | 'summary' | 'status' | 'weekly_hours' | 'estimated_weeks' | 'model' | 'created_at' | 'updated_at'>
      >;
      roadmap_milestones: Table<
        RoadmapMilestoneRow,
        Opt<RoadmapMilestoneRow, 'id' | 'description' | 'skills' | 'resources' | 'estimated_hours' | 'status' | 'completed_at' | 'created_at' | 'updated_at'>
      >;
      ai_conversations: Table<AiConversationRow, Opt<AiConversationRow, 'id' | 'title' | 'last_message_at' | 'created_at' | 'updated_at'>>;
      ai_messages: Table<AiMessageRow, Opt<AiMessageRow, 'id' | 'tool_calls' | 'model' | 'created_at'>>;
      resumes: Table<
        ResumeRow,
        Opt<ResumeRow, 'id' | 'status' | 'parsed_text' | 'extracted_skills' | 'analysis' | 'score' | 'error' | 'model' | 'analyzed_at' | 'created_at' | 'updated_at'>
      >;
      subscription_plans: Table<SubscriptionPlanRow, Opt<SubscriptionPlanRow, 'description' | 'price_minor' | 'currency' | 'billing_interval' | 'limits' | 'features' | 'is_default' | 'is_active' | 'tier' | 'trial_days' | 'sort_order' | 'created_at' | 'updated_at'>>;
      subscriptions: Table<
        SubscriptionRow,
        Opt<SubscriptionRow, 'id' | 'status' | 'provider' | 'provider_customer_id' | 'provider_subscription_id' | 'current_period_start' | 'current_period_end' | 'cancel_at_period_end' | 'trial_end' | 'created_at' | 'updated_at'>
      >;
      payment_transactions: Table<PaymentTransactionRow, Opt<PaymentTransactionRow, 'id' | 'subscription_id' | 'description' | 'metadata' | 'created_at'>>;
      usage_limits: Table<UsageLimitRow, Opt<UsageLimitRow, 'id' | 'used' | 'updated_at'>>;
      user_activity: Table<UserActivityRow, Opt<UserActivityRow, 'id' | 'metadata' | 'created_at'>>;
      admin_audit_logs: Table<AdminAuditLogRow, Opt<AdminAuditLogRow, 'id' | 'actor_id' | 'target_table' | 'target_id' | 'metadata' | 'created_at'>>;
      contact_messages: Table<ContactMessageRow, Opt<ContactMessageRow, 'id' | 'company' | 'topic' | 'user_id' | 'status' | 'created_at'>>;
    };
    Views: { [_ in never]: never };
    Functions: {
      occupation_readiness: { Args: { p_occupation_id: string }; Returns: ReadinessBreakdownRow[] };
      occupation_readiness_scores: { Args: { p_occupation_ids: string[] }; Returns: ReadinessScoreRow[] };
      complete_onboarding: { Args: { p_payload: Json }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
