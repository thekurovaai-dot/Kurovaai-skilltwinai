// POST /functions/v1/career-simulation  { occupation_ids: uuid[1..3] }
// Compares careers for the user. Readiness and gaps come from the database;
// the AI adds a written comparison. The result is saved to career_simulations.
import { z } from 'npm:zod@4';
import { badRequest, HttpError, serve } from '../_shared/http.ts';
import { adminClient, dbError, userClient } from '../_shared/supabase.ts';
import { metered } from '../_shared/usage.ts';
import { generateStructured } from '../_shared/openai.ts';
import { simulationSchema, type SimulationOutput } from '../_shared/schemas.ts';
import { describeContext, loadCareerContext, logActivity, readinessBreakdown, readinessScores } from '../_shared/context.ts';

const Body = z.object({ occupation_ids: z.array(z.string().uuid()).min(1).max(3) });

const INSTRUCTIONS = `You are SkillTwin AI's career simulator. Compare the given careers for this specific user.
Use the computed readiness and skill gaps exactly as provided; never invent numbers, salaries or market statistics.
Describe effort qualitatively (low, moderate, high) relative to this user's current skills and available time.
Be honest about trade-offs. Return one entry per career, using the slugs provided.`;

serve(async (req, body) => {
  const parsed = Body.safeParse(body);
  if (!parsed.success) badRequest('Choose between one and three careers to compare.');
  const ids = [...new Set(parsed.data.occupation_ids)];

  const { client, user } = await userClient(req);
  const admin = adminClient();

  const { data: occs, error: occErr } = await client.from('occupations').select('id, slug, title, summary').in('id', ids);
  dbError('Could not load careers', occErr);
  if (!occs || occs.length !== ids.length) throw new HttpError(404, 'not_found', 'One of those careers no longer exists.');

  return await metered(admin, user.id, 'ai_simulation_insight', async (meter) => {
    const ctx = await loadCareerContext(client, user.id);
    const scores = await readinessScores(client, ids);
    const breakdowns = await Promise.all(ids.map((id) => readinessBreakdown(client, id)));

    const readiness = occs.map((o) => {
      const s = scores.find((x) => x.occupation_id === o.id);
      const b = breakdowns[ids.indexOf(o.id)] ?? [];
      return {
        occupation_id: o.id,
        slug: o.slug,
        title: o.title,
        score: s?.score ?? 0,
        skills_met: s?.skills_met ?? 0,
        skills_total: s?.skills_total ?? b.length,
        gaps: b.filter((g) => g.gap > 0).map((g) => ({ skill: g.skill_name, importance: g.importance, need: g.required_level, have: g.user_level })),
      };
    });

    const prompt = [
      `USER PROFILE\n${describeContext(ctx)}`,
      `CAREERS TO COMPARE\n${readiness
        .map(
          (r) =>
            `${r.title} (slug ${r.slug}) — ${r.score}% ready, ${r.skills_met}/${r.skills_total} skills at level.\n` +
            `Summary: ${occs.find((o) => o.id === r.occupation_id)?.summary}\n` +
            `Gaps: ${r.gaps.length ? r.gaps.map((g) => `${g.skill} (${g.importance}, needs ${g.need}, has ${g.have})`).join('; ') : 'none'}`,
        )
        .join('\n\n')}`,
    ].join('\n\n');

    const { data, model } = await generateStructured<SimulationOutput>({
      meter,
      instructions: INSTRUCTIONS,
      input: [{ role: 'user', content: prompt }],
      name: 'career_simulation',
      schema: simulationSchema,
    });

    const valid = new Set(occs.map((o) => o.slug));
    const insight = { ...data, careers: data.careers.filter((c) => valid.has(c.occupation_slug)).slice(0, 3) };

    const { data: row, error } = await client
      .from('career_simulations')
      .insert({ user_id: user.id, occupation_ids: ids, readiness, insight, model })
      .select()
      .single();
    dbError('Could not save the simulation', error);

    await logActivity(client, user.id, 'simulation_run', { careers: occs.map((o) => o.slug) });
    return { simulation: row };
  });
});
