// POST /functions/v1/career-assessment
// Runs an AI career assessment on the user's profile and stores it.
// Readiness is computed in the database from skills; the AI explains it.
import { serve } from '../_shared/http.ts';
import { adminClient, dbError, userClient } from '../_shared/supabase.ts';
import { metered } from '../_shared/usage.ts';
import { generateStructured } from '../_shared/openai.ts';
import { assessmentSchema, clampInt, type AssessmentOutput } from '../_shared/schemas.ts';
import { describeContext, loadCareerContext, logActivity, occupationCatalog, readinessBreakdown, readinessScores } from '../_shared/context.ts';

const INSTRUCTIONS = `You are SkillTwin AI, a careful and encouraging career advisor.
Assess the user's career position using only the profile provided. Do not invent experience, credentials or skills they did not list.
Be specific: reference their actual skills, goals and interests. Plain, warm, direct language. No hype.
Skill levels use a 1-5 scale (1 aware, 2 beginner, 3 working, 4 advanced, 5 expert).
When recommending paths, prefer occupations from the catalog and return their exact slug; use null for paths outside the catalog.
The readiness data was computed from the user's skills against each role's requirements. Use it; do not contradict it.`;

serve(async (req) => {
  const { client, user } = await userClient(req);
  const admin = adminClient();

  return await metered(admin, user.id, 'ai_assessment', async (meter) => {
    const ctx = await loadCareerContext(client, user.id);
    const catalog = await occupationCatalog(client);

    // Candidate roles: target + preferred paths that match catalog slugs
    const candidateIds = new Set<string>();
    if (ctx.career.target_occupation) candidateIds.add(ctx.career.target_occupation.id);
    for (const p of ctx.career.preferred_paths) {
      const match = catalog.find((o) => o.slug === p);
      if (match) candidateIds.add(match.id);
    }
    const scores = await readinessScores(client, [...candidateIds]);
    const scoreText = scores
      .map((s) => {
        const o = catalog.find((c) => c.id === s.occupation_id);
        return `${o?.title ?? s.occupation_id}: ${s.score ?? 0}% ready (${s.core_met}/${s.core_total} core skills at the required level)`;
      })
      .join('\n');

    let gapText = '';
    if (ctx.career.target_occupation) {
      const gaps = await readinessBreakdown(client, ctx.career.target_occupation.id);
      gapText = gaps
        .map((g) => `${g.skill_name} (${g.importance}): needs ${g.required_level}, has ${g.user_level}`)
        .join('\n');
    }

    const prompt = [
      `USER PROFILE\n${describeContext(ctx)}`,
      scoreText ? `COMPUTED READINESS\n${scoreText}` : null,
      gapText ? `TARGET ROLE REQUIREMENTS VS USER\n${gapText}` : null,
      `OCCUPATION CATALOG (slug: title)\n${catalog.map((o) => `${o.slug}: ${o.title}`).join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const { data, model } = await generateStructured<AssessmentOutput>({
      meter,
      instructions: INSTRUCTIONS,
      input: [{ role: 'user', content: prompt }],
      name: 'career_assessment',
      schema: assessmentSchema,
    });

    const slugs = new Set(catalog.map((c) => c.slug));
    const recommended = data.recommended_paths.slice(0, 4).map((p) => ({
      ...p,
      occupation_slug: p.occupation_slug && slugs.has(p.occupation_slug) ? p.occupation_slug : null,
    }));
    const gaps = data.skill_gaps.slice(0, 8).map((g) => ({
      ...g,
      current_level: clampInt(g.current_level, 0, 5),
      target_level: clampInt(g.target_level, 1, 5),
    }));

    // Headline readiness: the target role if set, otherwise the best candidate.
    const targetScore = ctx.career.target_occupation ? scores.find((s) => s.occupation_id === ctx.career.target_occupation!.id) : null;
    const best = scores.reduce<number | null>((m, s) => (s.score !== null && (m === null || s.score > m) ? s.score : m), null);
    const readiness = targetScore?.score ?? best;

    const { data: row, error } = await client
      .from('skill_assessments')
      .insert({
        user_id: user.id,
        summary: data.summary,
        readiness_score: readiness,
        strengths: data.strengths.slice(0, 6),
        improvement_areas: data.improvement_areas.slice(0, 6),
        skill_gaps: gaps,
        recommended_paths: recommended,
        next_steps: data.next_steps.slice(0, 6),
        input_snapshot: {
          skills: ctx.skills.length,
          target: ctx.career.target_occupation?.slug ?? null,
          readiness: scores,
        },
        model,
      })
      .select()
      .single();
    dbError('Could not save the assessment', error);

    await logActivity(client, user.id, 'assessment_completed', { readiness });
    return { assessment: row };
  });
});
