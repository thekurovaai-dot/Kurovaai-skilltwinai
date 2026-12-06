// Shapes of the JSON columns written by the Edge Functions.

export type Strength = { title: string; detail: string };
export type ImprovementArea = { title: string; detail: string; priority: 'high' | 'medium' | 'low' };
export type SkillGap = { skill: string; current_level: number; target_level: number; why_it_matters: string };
export type RecommendedPath = { occupation_slug: string | null; title: string; fit_level: 'strong' | 'good' | 'stretch'; fit_reason: string };

export type MilestoneResource = { title: string; type: string; provider: string; search_query: string };

export type SimulationReadiness = {
  occupation_id: string;
  slug: string;
  title: string;
  score: number;
  skills_met: number;
  skills_total: number;
  gaps: { skill: string; importance: string; need: number; have: number }[];
};

export type SimulationInsight = {
  headline: string;
  careers: {
    occupation_slug: string;
    summary: string;
    biggest_gaps: string[];
    learning_requirements: string[];
    effort: 'low' | 'moderate' | 'high';
    effort_reason: string;
  }[];
  recommendation: string;
};

export type ExtractedSkill = { name: string; category: string; evidence: string; estimated_level: number };

export type ResumeAnalysis = {
  summary: string;
  strengths: string[];
  improvements: { section: string; issue: string; suggestion: string; priority: 'high' | 'medium' | 'low' }[];
  rubric: { criterion: 'clarity' | 'impact' | 'relevance' | 'structure' | 'skills_evidence'; rating: number; comment: string }[];
};

export type ToolTrace = { name: string; arguments: Record<string, unknown> };

export type PlanLimits = Record<string, { period: 'day' | 'month'; limit: number }>;

export const usageLabels: Record<string, string> = {
  ai_assessment: 'Career assessments',
  ai_simulation_insight: 'Simulator insights',
  ai_roadmap: 'Roadmap generations',
  ai_assistant_message: 'Assistant messages',
  ai_resume_analysis: 'Résumé analyses',
};

/** Treats a JSON column as an array of T, tolerating null or malformed data. */
export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}
