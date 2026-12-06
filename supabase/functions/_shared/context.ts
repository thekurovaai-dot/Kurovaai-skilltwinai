// Loads the signed-in user's career context. Every query runs through the
// user's own client, so RLS guarantees only their rows are returned.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

export type CareerContext = {
  profile: { full_name: string | null; country: string | null; headline: string | null };
  career: {
    education_level: string;
    field_of_study: string | null;
    institution: string | null;
    graduation_year: number | null;
    experience_level: string;
    years_experience: number;
    job_title: string | null;
    interests: string[];
    career_goals: string | null;
    preferred_paths: string[];
    weekly_learning_hours: number | null;
    target_occupation: { id: string; slug: string; title: string } | null;
  };
  skills: { name: string; proficiency: number; years_used: number | null; source: string }[];
  latestAssessment: { summary: string; created_at: string } | null;
  activeRoadmap: {
    id: string;
    title: string;
    target_role: string;
    milestones: { title: string; status: string; position: number }[];
  } | null;
};

export async function loadCareerContext(client: SupabaseClient, userId: string): Promise<CareerContext> {
  const [profileRes, careerRes, skillsRes, assessmentRes, roadmapRes] = await Promise.all([
    client.from('profiles').select('full_name, headline, country_code, countries(name)').eq('id', userId).maybeSingle(),
    client
      .from('career_profiles')
      .select('*, occupations:target_occupation_id(id, slug, title)')
      .eq('user_id', userId)
      .maybeSingle(),
    client.from('user_skills').select('name, proficiency, years_used, source').eq('user_id', userId).order('proficiency', { ascending: false }),
    client.from('skill_assessments').select('summary, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    client
      .from('learning_roadmaps')
      .select('id, title, target_role, roadmap_milestones(title, status, position)')
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle(),
  ]);

  for (const r of [profileRes, careerRes, skillsRes, assessmentRes, roadmapRes]) {
    if (r.error) throw new HttpError(500, 'database_error', `Could not load your profile: ${r.error.message}`);
  }
  if (!careerRes.data) {
    throw new HttpError(409, 'onboarding_required', 'Finish onboarding first so SkillTwin knows your background.');
  }

  const p = profileRes.data as Record<string, unknown> | null;
  const c = careerRes.data as Record<string, unknown>;
  const occ = c.occupations as { id: string; slug: string; title: string } | null;
  const country = (p?.countries as { name?: string } | null)?.name ?? null;
  const roadmap = roadmapRes.data as
    | { id: string; title: string; target_role: string; roadmap_milestones: { title: string; status: string; position: number }[] }
    | null;

  return {
    profile: { full_name: (p?.full_name as string) ?? null, headline: (p?.headline as string) ?? null, country },
    career: {
      education_level: c.education_level as string,
      field_of_study: (c.field_of_study as string) ?? null,
      institution: (c.institution as string) ?? null,
      graduation_year: (c.graduation_year as number) ?? null,
      experience_level: c.experience_level as string,
      years_experience: Number(c.years_experience ?? 0),
      job_title: (c.job_title as string) ?? null,
      interests: (c.interests as string[]) ?? [],
      career_goals: (c.career_goals as string) ?? null,
      preferred_paths: (c.preferred_paths as string[]) ?? [],
      weekly_learning_hours: (c.weekly_learning_hours as number) ?? null,
      target_occupation: occ,
    },
    skills: (skillsRes.data ?? []) as CareerContext['skills'],
    latestAssessment: assessmentRes.data as CareerContext['latestAssessment'],
    activeRoadmap: roadmap
      ? {
          id: roadmap.id,
          title: roadmap.title,
          target_role: roadmap.target_role,
          milestones: [...(roadmap.roadmap_milestones ?? [])].sort((a, b) => a.position - b.position),
        }
      : null,
  };
}

const LEVELS = ['', 'aware', 'beginner', 'working', 'advanced', 'expert'];

/** Compact, readable profile for prompts. Keeps PII to the first name. */
export function describeContext(ctx: CareerContext): string {
  const c = ctx.career;
  const firstName = ctx.profile.full_name?.split(/\s+/)[0] ?? null;
  const lines = [
    firstName ? `Name: ${firstName}` : null,
    ctx.profile.country ? `Country: ${ctx.profile.country}` : null,
    `Education: ${c.education_level.replace('_', ' ')}${c.field_of_study ? ` in ${c.field_of_study}` : ''}${c.graduation_year ? ` (${c.graduation_year})` : ''}`,
    `Experience: ${c.experience_level}, ${c.years_experience} years${c.job_title ? `, currently ${c.job_title}` : ''}`,
    c.interests.length ? `Interests: ${c.interests.join(', ')}` : null,
    c.career_goals ? `Goals: ${c.career_goals}` : null,
    c.preferred_paths.length ? `Preferred paths: ${c.preferred_paths.join(', ')}` : null,
    c.target_occupation ? `Target role: ${c.target_occupation.title} (${c.target_occupation.slug})` : null,
    c.weekly_learning_hours ? `Time for learning: ${c.weekly_learning_hours} hours per week` : null,
    `Skills (1-5 scale): ${ctx.skills.length ? ctx.skills.map((s) => `${s.name} ${s.proficiency}/5 ${LEVELS[s.proficiency]}`).join('; ') : 'none listed'}`,
  ];
  if (ctx.activeRoadmap) {
    const done = ctx.activeRoadmap.milestones.filter((m) => m.status === 'completed').length;
    lines.push(`Active roadmap: "${ctx.activeRoadmap.title}" — ${done}/${ctx.activeRoadmap.milestones.length} milestones completed`);
  }
  return lines.filter(Boolean).join('\n');
}

export type Readiness = { occupation_id: string; score: number | null; skills_met: number; skills_total: number; core_met: number; core_total: number };

export async function readinessScores(client: SupabaseClient, occupationIds: string[]): Promise<Readiness[]> {
  if (occupationIds.length === 0) return [];
  const { data, error } = await client.rpc('occupation_readiness_scores', { p_occupation_ids: occupationIds });
  if (error) throw new HttpError(500, 'database_error', `Could not compute readiness: ${error.message}`);
  return (data ?? []) as Readiness[];
}

export type ReadinessSkill = { skill_name: string; importance: string; required_level: number; user_level: number; gap: number };

export async function readinessBreakdown(client: SupabaseClient, occupationId: string): Promise<ReadinessSkill[]> {
  const { data, error } = await client.rpc('occupation_readiness', { p_occupation_id: occupationId });
  if (error) throw new HttpError(500, 'database_error', `Could not compute skill gaps: ${error.message}`);
  return (data ?? []) as ReadinessSkill[];
}

export async function occupationCatalog(client: SupabaseClient) {
  const { data, error } = await client.from('occupations').select('id, slug, title, category').eq('is_active', true).order('title');
  if (error) throw new HttpError(500, 'database_error', `Could not load occupations: ${error.message}`);
  return (data ?? []) as { id: string; slug: string; title: string; category: string }[];
}

export async function logActivity(client: SupabaseClient, userId: string, event: string, metadata: Record<string, unknown> = {}) {
  const { error } = await client.from('user_activity').insert({ user_id: userId, event_type: event, metadata });
  if (error) console.error('activity log failed', event, error.message);
}
