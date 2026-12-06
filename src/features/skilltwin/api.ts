import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FunctionRegion, FunctionsHttpError } from '@supabase/supabase-js';
import { env } from '@/lib/env';
import { db } from '@/lib/supabase';
import { useAuth } from '@/features/auth/AuthProvider';
import type {
  ActivityEvent,
  AiConversationRow,
  AiMessageRow,
  CareerDemandMetricRow,
  CareerProfileRow,
  CareerSimulationRow,
  CountryRow,
  Json,
  LearningRoadmapRow,
  MilestoneStatus,
  OccupationRow,
  ProfileRow,
  ReadinessBreakdownRow,
  ReadinessScoreRow,
  ResumeRow,
  RoadmapMilestoneRow,
  SalaryBenchmarkRow,
  SkillAssessmentRow,
  SkillRow,
  SubscriptionPlanRow,
  SubscriptionRow,
  UsageLimitRow,
  UserActivityRow,
  UserSkillRow,
} from '@/types/database';

// ---------------------------------------------------------------------------
// Edge Function calls
// ---------------------------------------------------------------------------
export class ApiError extends Error {
  code: string;
  status: number;
  details: Record<string, unknown>;
  constructor(message: string, code = 'error', status = 500, details: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function callFunction<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const region = env.functionsRegion ? (env.functionsRegion as FunctionRegion) : undefined;
  const { data, error } = await db().functions.invoke(name, { body, ...(region ? { region } : {}) });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const res = error.context as Response;
      let payload: { error?: { code?: string; message?: string } & Record<string, unknown> } = {};
      try {
        payload = await res.json();
      } catch {
        /* non-JSON error body */
      }
      const e = payload.error ?? {};
      throw new ApiError(e.message ?? `Request failed (${res.status}).`, e.code ?? 'http_error', res.status, e);
    }
    throw new ApiError(
      /Failed to send|fetch/i.test(error.message)
        ? `Could not reach the "${name}" function. Check that Edge Functions are deployed.`
        : error.message,
      'network_error',
      0,
    );
  }
  return data as T;
}

// ---------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------
export const qk = {
  profile: (uid: string) => ['profile', uid] as const,
  career: (uid: string) => ['career', uid] as const,
  skills: (uid: string) => ['skills', uid] as const,
  catalog: ['skill-catalog'] as const,
  occupations: ['occupations'] as const,
  countries: ['countries'] as const,
  assessments: (uid: string) => ['assessments', uid] as const,
  readiness: (ids: string[]) => ['readiness', ...[...ids].sort()] as const,
  breakdown: (id: string) => ['breakdown', id] as const,
  roadmap: (uid: string) => ['roadmap', uid] as const,
  roadmapHistory: (uid: string) => ['roadmap-history', uid] as const,
  conversations: (uid: string) => ['conversations', uid] as const,
  messages: (cid: string) => ['messages', cid] as const,
  resumes: (uid: string) => ['resumes', uid] as const,
  usage: (uid: string) => ['usage', uid] as const,
  activity: (uid: string) => ['activity', uid] as const,
  simulations: (uid: string) => ['simulations', uid] as const,
  market: (occId: string) => ['market', occId] as const,
};

function useUid(): string {
  const { user } = useAuth();
  return user?.id ?? '';
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------
export function useOccupations() {
  return useQuery({
    queryKey: qk.occupations,
    staleTime: 60 * 60_000,
    queryFn: async () => check(await db().from('occupations').select('*').eq('is_active', true).order('title')) as OccupationRow[],
  });
}

export function useSkillCatalog() {
  return useQuery({
    queryKey: qk.catalog,
    staleTime: 60 * 60_000,
    queryFn: async () => check(await db().from('skills').select('*').order('name')) as SkillRow[],
  });
}

export function useCountries() {
  return useQuery({
    queryKey: qk.countries,
    staleTime: 24 * 60 * 60_000,
    queryFn: async () => check(await db().from('countries').select('*').order('name')) as CountryRow[],
  });
}

/** Sourced market data for an occupation. Empty until verified data is loaded. */
export function useMarketData(occupationId: string | undefined) {
  return useQuery({
    queryKey: qk.market(occupationId ?? ''),
    enabled: !!occupationId,
    staleTime: 60 * 60_000,
    queryFn: async () => {
      const [salaries, demand] = await Promise.all([
        db().from('salary_benchmarks').select('*').eq('occupation_id', occupationId!).order('as_of', { ascending: false }).limit(12),
        db().from('career_demand_metrics').select('*').eq('occupation_id', occupationId!).order('as_of', { ascending: false }).limit(12),
      ]);
      return { salaries: check(salaries) as SalaryBenchmarkRow[], demand: check(demand) as CareerDemandMetricRow[] };
    },
  });
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
export function useProfile() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.profile(uid),
    enabled: !!uid,
    queryFn: async () => check(await db().from('profiles').select('*').eq('id', uid).single()) as ProfileRow,
  });
}

export type CareerProfileWithTarget = CareerProfileRow & { target: Pick<OccupationRow, 'id' | 'slug' | 'title'> | null };

export function useCareerProfile() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.career(uid),
    enabled: !!uid,
    queryFn: async () => {
      const row = check(
        await db().from('career_profiles').select('*, target:occupations!target_occupation_id(id, slug, title)').eq('user_id', uid).maybeSingle(),
      );
      return (row as CareerProfileWithTarget | null) ?? null;
    },
  });
}

export function useUpdateProfile() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: { full_name: string; headline: string | null; country_code: string | null }) => {
      check(await db().from('profiles').update(patch).eq('id', uid));
      await logActivity(uid, 'profile_updated');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.profile(uid) });
      qc.invalidateQueries({ queryKey: qk.activity(uid) });
    },
  });
}

export function useSetTarget() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (occupationId: string | null) => {
      check(await db().from('career_profiles').update({ target_occupation_id: occupationId }).eq('user_id', uid));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.career(uid) }),
  });
}

export function useCompleteOnboarding() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Json) => {
      check(await db().rpc('complete_onboarding', { p_payload: payload }));
    },
    onSuccess: () => {
      for (const key of [qk.profile(uid), qk.career(uid), qk.skills(uid), qk.activity(uid)]) qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ['readiness'] });
      qc.invalidateQueries({ queryKey: ['breakdown'] });
    },
  });
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------
export function useSkills() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.skills(uid),
    enabled: !!uid,
    queryFn: async () =>
      check(await db().from('user_skills').select('*').eq('user_id', uid).order('proficiency', { ascending: false }).order('name')) as UserSkillRow[],
  });
}

function invalidateSkillDerived(qc: ReturnType<typeof useQueryClient>, uid: string) {
  qc.invalidateQueries({ queryKey: qk.skills(uid) });
  qc.invalidateQueries({ queryKey: ['readiness'] });
  qc.invalidateQueries({ queryKey: ['breakdown'] });
  qc.invalidateQueries({ queryKey: qk.activity(uid) });
}

export function useSaveSkill() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: { id?: string; name: string; skill_id?: string | null; proficiency: number; years_used?: number | null }) => {
      if (s.id) {
        check(await db().from('user_skills').update({ proficiency: s.proficiency, years_used: s.years_used ?? null }).eq('id', s.id));
      } else {
        check(
          await db()
            .from('user_skills')
            .upsert(
              { user_id: uid, name: s.name.trim(), skill_id: s.skill_id ?? null, proficiency: s.proficiency, years_used: s.years_used ?? null, source: 'self' },
              { onConflict: 'user_id,normalized_name' },
            ),
        );
      }
      await logActivity(uid, 'skills_updated', { skill: s.name });
    },
    onSuccess: () => invalidateSkillDerived(qc, uid),
  });
}

export function useDeleteSkill() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      check(await db().from('user_skills').delete().eq('id', id));
    },
    onSuccess: () => invalidateSkillDerived(qc, uid),
  });
}

/** Adds résumé-extracted skills without overwriting ones the user rated. */
export function useAddExtractedSkills() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (skills: { name: string; proficiency: number }[]) => {
      if (!skills.length) return 0;
      const rows = skills.map((s) => ({ user_id: uid, name: s.name.trim().slice(0, 80), proficiency: Math.min(5, Math.max(1, s.proficiency)), source: 'resume' as const }));
      check(await db().from('user_skills').upsert(rows, { onConflict: 'user_id,normalized_name', ignoreDuplicates: true }));
      await logActivity(uid, 'skills_updated', { from: 'resume', count: rows.length });
      return rows.length;
    },
    onSuccess: () => invalidateSkillDerived(qc, uid),
  });
}

// ---------------------------------------------------------------------------
// Readiness (computed in the database)
// ---------------------------------------------------------------------------
export function useReadinessScores(occupationIds: string[]) {
  const uid = useUid();
  return useQuery({
    queryKey: [...qk.readiness(occupationIds), uid],
    enabled: !!uid && occupationIds.length > 0,
    queryFn: async () => check(await db().rpc('occupation_readiness_scores', { p_occupation_ids: occupationIds })) as ReadinessScoreRow[],
  });
}

export function useReadinessBreakdown(occupationId: string | undefined) {
  const uid = useUid();
  return useQuery({
    queryKey: [...qk.breakdown(occupationId ?? ''), uid],
    enabled: !!uid && !!occupationId,
    queryFn: async () => check(await db().rpc('occupation_readiness', { p_occupation_id: occupationId! })) as ReadinessBreakdownRow[],
  });
}

// ---------------------------------------------------------------------------
// Assessments
// ---------------------------------------------------------------------------
export function useAssessments() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.assessments(uid),
    enabled: !!uid,
    queryFn: async () =>
      check(await db().from('skill_assessments').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(20)) as SkillAssessmentRow[],
  });
}

export function useRunAssessment() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => callFunction<{ assessment: SkillAssessmentRow }>('career-assessment'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.assessments(uid) });
      qc.invalidateQueries({ queryKey: qk.usage(uid) });
      qc.invalidateQueries({ queryKey: qk.activity(uid) });
    },
  });
}

// ---------------------------------------------------------------------------
// Simulations
// ---------------------------------------------------------------------------
export function useSimulations() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.simulations(uid),
    enabled: !!uid,
    queryFn: async () =>
      check(await db().from('career_simulations').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(10)) as CareerSimulationRow[],
  });
}

export function useRunSimulation() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (occupationIds: string[]) => callFunction<{ simulation: CareerSimulationRow }>('career-simulation', { occupation_ids: occupationIds }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.simulations(uid) });
      qc.invalidateQueries({ queryKey: qk.usage(uid) });
      qc.invalidateQueries({ queryKey: qk.activity(uid) });
    },
  });
}

// ---------------------------------------------------------------------------
// Roadmaps
// ---------------------------------------------------------------------------
export type RoadmapWithMilestones = LearningRoadmapRow & { milestones: RoadmapMilestoneRow[] };

export function useActiveRoadmap() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.roadmap(uid),
    enabled: !!uid,
    queryFn: async () => {
      const row = check(
        await db().from('learning_roadmaps').select('*, milestones:roadmap_milestones(*)').eq('user_id', uid).eq('status', 'active').maybeSingle(),
      ) as RoadmapWithMilestones | null;
      if (row) row.milestones = [...(row.milestones ?? [])].sort((a, b) => a.position - b.position);
      return row;
    },
  });
}

export function useRoadmapHistory() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.roadmapHistory(uid),
    enabled: !!uid,
    queryFn: async () =>
      check(
        await db().from('learning_roadmaps').select('*').eq('user_id', uid).neq('status', 'active').order('created_at', { ascending: false }).limit(10),
      ) as LearningRoadmapRow[],
  });
}

export function useGenerateRoadmap() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (opts: { occupation_id?: string; target_role?: string; weekly_hours?: number }) =>
      callFunction<{ roadmap_id: string }>('generate-roadmap', opts),
    onSuccess: () => {
      for (const key of [qk.roadmap(uid), qk.roadmapHistory(uid), qk.usage(uid), qk.activity(uid)]) qc.invalidateQueries({ queryKey: key });
    },
  });
}

export function useRestoreRoadmap() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (roadmapId: string) => {
      check(await db().from('learning_roadmaps').update({ status: 'archived' }).eq('user_id', uid).eq('status', 'active'));
      check(await db().from('learning_roadmaps').update({ status: 'active' }).eq('id', roadmapId));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.roadmap(uid) });
      qc.invalidateQueries({ queryKey: qk.roadmapHistory(uid) });
    },
  });
}

export function useUpdateMilestone() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, title }: { id: string; status: MilestoneStatus; title: string }) => {
      check(await db().from('roadmap_milestones').update({ status }).eq('id', id));
      if (status === 'completed') await logActivity(uid, 'milestone_completed', { milestone: title });
    },
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: qk.roadmap(uid) });
      const prev = qc.getQueryData<RoadmapWithMilestones | null>(qk.roadmap(uid));
      if (prev) {
        qc.setQueryData<RoadmapWithMilestones>(qk.roadmap(uid), {
          ...prev,
          milestones: prev.milestones.map((m) => (m.id === id ? { ...m, status } : m)),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev !== undefined) qc.setQueryData(qk.roadmap(uid), ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.roadmap(uid) });
      qc.invalidateQueries({ queryKey: qk.activity(uid) });
    },
  });
}

// ---------------------------------------------------------------------------
// Assistant
// ---------------------------------------------------------------------------
export function useConversations() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.conversations(uid),
    enabled: !!uid,
    queryFn: async () =>
      check(await db().from('ai_conversations').select('*').eq('user_id', uid).order('last_message_at', { ascending: false }).limit(50)) as AiConversationRow[],
  });
}

export function useMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: qk.messages(conversationId ?? ''),
    enabled: !!conversationId,
    queryFn: async () =>
      check(await db().from('ai_messages').select('*').eq('conversation_id', conversationId!).order('created_at', { ascending: true })) as AiMessageRow[],
  });
}

export function useSendMessage() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { conversation_id?: string; message: string }) =>
      callFunction<{ conversation_id: string; message: AiMessageRow }>('career-assistant', input),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: qk.messages(res.conversation_id) });
      qc.invalidateQueries({ queryKey: qk.conversations(uid) });
      qc.invalidateQueries({ queryKey: qk.usage(uid) });
    },
  });
}

export function useDeleteConversation() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      check(await db().from('ai_conversations').delete().eq('id', id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.conversations(uid) }),
  });
}

// ---------------------------------------------------------------------------
// Résumés
// ---------------------------------------------------------------------------
export const RESUME_TYPES: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'text/plain': 'Text',
};
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;

export function useResumes() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.resumes(uid),
    enabled: !!uid,
    queryFn: async () =>
      check(
        await db()
          .from('resumes')
          .select('id, user_id, storage_path, file_name, mime_type, size_bytes, status, extracted_skills, analysis, score, error, model, analyzed_at, created_at, updated_at')
          .eq('user_id', uid)
          .order('created_at', { ascending: false }),
      ) as Omit<ResumeRow, 'parsed_text'>[],
  });
}

export function useUploadResume() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      if (!RESUME_TYPES[file.type]) throw new Error('Upload a PDF, Word (.docx) or plain-text file.');
      if (file.size > RESUME_MAX_BYTES) throw new Error('The file is larger than 5 MB.');
      if (file.size === 0) throw new Error('The file is empty.');
      const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-80) || 'resume';
      const path = `${uid}/${crypto.randomUUID()}-${safe}`;
      const up = await db().storage.from('resumes').upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) throw new Error(up.error.message);
      const row = check(
        await db()
          .from('resumes')
          .insert({ user_id: uid, storage_path: path, file_name: file.name.slice(0, 255), mime_type: file.type, size_bytes: file.size })
          .select('id')
          .single(),
      );
      if (!row) {
        await db().storage.from('resumes').remove([path]);
        throw new Error('Could not save the résumé.');
      }
      await logActivity(uid, 'resume_uploaded', { file: file.name });
      return row.id as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.resumes(uid) }),
  });
}

export function useAnalyzeResume() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (resumeId: string) => callFunction<{ resume: ResumeRow }>('analyze-resume', { resume_id: resumeId }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: qk.resumes(uid) });
      qc.invalidateQueries({ queryKey: qk.usage(uid) });
      qc.invalidateQueries({ queryKey: qk.activity(uid) });
    },
  });
}

export function useDeleteResume() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (r: { id: string; storage_path: string }) => {
      const rm = await db().storage.from('resumes').remove([r.storage_path]);
      if (rm.error) throw new Error(rm.error.message);
      check(await db().from('resumes').delete().eq('id', r.id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.resumes(uid) }),
  });
}

// ---------------------------------------------------------------------------
// Plan, usage, activity
// ---------------------------------------------------------------------------
export type UsageSummary = {
  plan: Pick<SubscriptionPlanRow, 'id' | 'name' | 'limits'> | null;
  subscription: Pick<SubscriptionRow, 'status' | 'current_period_end'> | null;
  usage: UsageLimitRow[];
};

export function useUsage() {
  const uid = useUid();
  return useQuery({
    queryKey: qk.usage(uid),
    enabled: !!uid,
    queryFn: async (): Promise<UsageSummary> => {
      const today = new Date().toISOString().slice(0, 10);
      const monthStart = `${today.slice(0, 7)}-01`;
      const [sub, usage] = await Promise.all([
        db()
          .from('subscriptions')
          .select('status, current_period_end, plan:subscription_plans(id, name, limits)')
          .eq('user_id', uid)
          .in('status', ['active', 'trialing', 'past_due'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        db().from('usage_limits').select('*').eq('user_id', uid).in('period_start', [today, monthStart]),
      ]);
      const s = check(sub) as (Pick<SubscriptionRow, 'status' | 'current_period_end'> & { plan: UsageSummary['plan'] }) | null;
      return {
        plan: s?.plan ?? null,
        subscription: s ? { status: s.status, current_period_end: s.current_period_end } : null,
        usage: (check(usage) as UsageLimitRow[]) ?? [],
      };
    },
  });
}

export function useActivity(limit = 12) {
  const uid = useUid();
  return useQuery({
    queryKey: [...qk.activity(uid), limit],
    enabled: !!uid,
    queryFn: async () =>
      check(await db().from('user_activity').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(limit)) as UserActivityRow[],
  });
}

async function logActivity(uid: string, event: ActivityEvent, metadata: Record<string, Json> = {}) {
  const { error } = await db().from('user_activity').insert({ user_id: uid, event_type: event, metadata });
  if (error) console.warn('Activity not recorded:', error.message);
}
