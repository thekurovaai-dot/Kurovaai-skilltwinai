// Strict JSON Schemas for structured AI outputs. Strict mode requires every
// property to be listed in `required` and `additionalProperties: false`.
import type { JsonSchema } from './openai.ts';

const str = (description?: string): JsonSchema => ({ type: 'string', ...(description ? { description } : {}) });
const int = (description?: string): JsonSchema => ({ type: 'integer', ...(description ? { description } : {}) });
const arr = (items: JsonSchema, description?: string): JsonSchema => ({ type: 'array', items, ...(description ? { description } : {}) });
const obj = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const enm = (values: string[], description?: string): JsonSchema => ({ type: 'string', enum: values, ...(description ? { description } : {}) });

export const SKILL_CATEGORIES = ['technical', 'data', 'ai', 'design', 'product', 'business', 'communication', 'leadership'];

export const assessmentSchema = obj({
  summary: str('Three to five sentences addressed to the user: where they stand and what matters most next.'),
  strengths: arr(obj({ title: str(), detail: str('One or two sentences, grounded in their profile.') }), '3 to 5 strengths.'),
  improvement_areas: arr(
    obj({ title: str(), detail: str(), priority: enm(['high', 'medium', 'low']) }),
    '3 to 5 areas to improve, most important first.',
  ),
  skill_gaps: arr(
    obj({
      skill: str('Skill name, using catalog names where possible.'),
      current_level: int('0-5, from the user profile (0 = not listed).'),
      target_level: int('1-5, level needed for their target path.'),
      why_it_matters: str(),
    }),
    '3 to 8 most important gaps.',
  ),
  recommended_paths: arr(
    obj({
      occupation_slug: { type: ['string', 'null'], description: 'Slug from the provided catalog, or null if the path is not in the catalog.' },
      title: str(),
      fit_level: enm(['strong', 'good', 'stretch']),
      fit_reason: str('Why this path fits, referencing their skills, interests or goals.'),
    }),
    '2 to 4 paths.',
  ),
  next_steps: arr(str(), '3 to 5 concrete actions for the next two weeks.'),
});

export type AssessmentOutput = {
  summary: string;
  strengths: { title: string; detail: string }[];
  improvement_areas: { title: string; detail: string; priority: 'high' | 'medium' | 'low' }[];
  skill_gaps: { skill: string; current_level: number; target_level: number; why_it_matters: string }[];
  recommended_paths: { occupation_slug: string | null; title: string; fit_level: 'strong' | 'good' | 'stretch'; fit_reason: string }[];
  next_steps: string[];
};

export const simulationSchema = obj({
  headline: str('One sentence comparing the options for this user.'),
  careers: arr(
    obj({
      occupation_slug: str(),
      summary: str('Two or three sentences on how this career would suit the user.'),
      biggest_gaps: arr(str(), 'Up to 3 skills that stand between the user and this role.'),
      learning_requirements: arr(str(), '3 to 5 things they would need to learn or prove.'),
      effort: enm(['low', 'moderate', 'high'], 'Relative effort for this user to become job-ready.'),
      effort_reason: str(),
    }),
  ),
  recommendation: str('Which option to prioritise and why, in two or three sentences. Be honest about trade-offs.'),
});

export type SimulationOutput = {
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

export const RESOURCE_TYPES = ['course', 'book', 'documentation', 'project', 'practice', 'video', 'community'];

export const roadmapSchema = obj({
  title: str('Short roadmap title, e.g. "Path to Data Analyst".'),
  summary: str('Two or three sentences describing the plan.'),
  milestones: arr(
    obj({
      title: str(),
      description: str('What to do and what “done” looks like.'),
      skills: arr(str(), 'Skills this milestone builds.'),
      estimated_hours: int('Realistic hours of focused work, 2-80.'),
      resources: arr(
        obj({
          title: str('A well-known resource or a descriptive name for a type of resource.'),
          type: enm(RESOURCE_TYPES),
          provider: str('Publisher, platform or author if well known; otherwise "Various".'),
          search_query: str('A web search query that finds this resource.'),
        }),
        '1 to 3 resources.',
      ),
    }),
    '4 to 10 milestones in the order they should be done.',
  ),
});

export type RoadmapOutput = {
  title: string;
  summary: string;
  milestones: {
    title: string;
    description: string;
    skills: string[];
    estimated_hours: number;
    resources: { title: string; type: string; provider: string; search_query: string }[];
  }[];
};

export const RUBRIC = ['clarity', 'impact', 'relevance', 'structure', 'skills_evidence'] as const;

export const resumeSchema = obj({
  summary: str('Three or four sentences: overall impression and the single most valuable change.'),
  extracted_skills: arr(
    obj({
      name: str('Skill name, normalised (e.g. "SQL", "Project management").'),
      category: enm(SKILL_CATEGORIES),
      evidence: str('Short quote or paraphrase from the résumé that shows this skill.'),
      estimated_level: int('1-5 based only on the evidence in the résumé.'),
    }),
    'Up to 25 skills actually evidenced in the résumé.',
  ),
  strengths: arr(str(), '2 to 5 things the résumé does well.'),
  improvements: arr(
    obj({
      section: str('Résumé section, e.g. "Summary", "Experience", "Skills".'),
      issue: str(),
      suggestion: str('A concrete rewrite or action.'),
      priority: enm(['high', 'medium', 'low']),
    }),
    '3 to 8 improvements, most important first.',
  ),
  rubric: arr(
    obj({ criterion: enm([...RUBRIC]), rating: int('1-5'), comment: str() }),
    'Exactly one entry for each criterion: clarity, impact, relevance, structure, skills_evidence.',
  ),
});

export type ResumeOutput = {
  summary: string;
  extracted_skills: { name: string; category: string; evidence: string; estimated_level: number }[];
  strengths: string[];
  improvements: { section: string; issue: string; suggestion: string; priority: 'high' | 'medium' | 'low' }[];
  rubric: { criterion: (typeof RUBRIC)[number]; rating: number; comment: string }[];
};

export const clampInt = (n: unknown, min: number, max: number, fallback = min) => {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.min(max, Math.max(min, v));
};
