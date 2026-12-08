// POST /functions/v1/generate-roadmap
//   { occupation_id?: uuid, target_role?: string, weekly_hours?: 1..80 }
// Generates a personalised learning roadmap, archives the previous active
// roadmap and stores the new one with its milestones.
import { z } from 'npm:zod@4';
import { badRequest, HttpError, serve } from '../_shared/http.ts';
import { adminClient, dbError, userClient } from '../_shared/supabase.ts';
import { metered } from '../_shared/usage.ts';
import { generateStructured } from '../_shared/openai.ts';
import { clampInt, RESOURCE_TYPES, roadmapSchema, type RoadmapOutput } from '../_shared/schemas.ts';
import { describeContext, loadCareerContext, logActivity, readinessBreakdown } from '../_shared/context.ts';

const Body = z.object({
  occupation_id: z.string().uuid().optional(),
  target_role: z.string().trim().min(2).max(120).optional(),
  weekly_hours: z.number().int().min(1).max(80).optional(),
});

const INSTRUCTIONS = `You are SkillTwin AI's learning planner. Build a practical, ordered learning roadmap for this user.
- Start from what they already know; do not re-teach skills they have at the required level.
- Close the listed gaps first, core skills before supporting ones.
- Each milestone should end in something they can show (a project, a certificate, a write-up).
- Size estimated_hours realistically for focused study.
- Resources: name well-known courses, books, documentation or project ideas. Never invent URLs; give a search query instead.
- 4 to 10 milestones.`;

serve(async (req, body) => {
  const parsed = Body.safeParse(body ?? {});
  if (!parsed.success) badRequest('Check the roadmap options and try again.');
  const input = parsed.data;

  const { client, user } = await userClient(req);
  const admin = adminClient();

  return await metered(admin, user.id, 'ai_roadmap', async (meter) => {
    const ctx = await loadCareerContext(client, user.id);

    let occupation: { id: string; slug: string; title: string; summary: string } | null = null;
    const occupationId = input.occupation_id ?? (input.target_role ? undefined : ctx.career.target_occupation?.id);
    if (occupationId) {
      const { data, error } = await client.from('occupations').select('id, slug, title, summary').eq('id', occupationId).maybeSingle();
      dbError('Could not load the target role', error);
      if (!data) throw new HttpError(404, 'not_found', 'That career is not in the catalog.');
      occupation = data;
    }
    const targetRole = occupation?.title ?? input.target_role;
    if (!targetRole) badRequest('Choose a target role for your roadmap.');

    const weeklyHours = input.weekly_hours ?? ctx.career.weekly_learning_hours ?? 6;
    const gaps = occupation ? await readinessBreakdown(client, occupation.id) : [];

    const prompt = [
      `USER PROFILE\n${describeContext(ctx)}`,
      `TARGET ROLE: ${targetRole}${occupation ? `\n${occupation.summary}` : ''}`,
      `AVAILABLE TIME: ${weeklyHours} hours per week`,
      gaps.length
        ? `SKILL REQUIREMENTS (need vs has, 1-5)\n${gaps.map((g) => `${g.skill_name} [${g.importance}]: needs ${g.required_level}, has ${g.user_level}`).join('\n')}`
        : 'This role is not in the catalog; infer the key skills it requires.',
    ].join('\n\n');

    const { data, model } = await generateStructured<RoadmapOutput>({
      meter,
      instructions: INSTRUCTIONS,
      input: [{ role: 'user', content: prompt }],
      name: 'learning_roadmap',
      schema: roadmapSchema,
      maxOutputTokens: 9000,
    });

    const milestones = data.milestones.slice(0, 10).map((m, i) => ({
      position: i,
      title: m.title.slice(0, 160),
      description: m.description.slice(0, 2000),
      skills: m.skills.slice(0, 8).map((s) => s.slice(0, 80)),
      estimated_hours: clampInt(m.estimated_hours, 1, 400, 8),
      resources: m.resources.slice(0, 4).map((r) => ({
        title: r.title.slice(0, 200),
        type: RESOURCE_TYPES.includes(r.type) ? r.type : 'course',
        provider: r.provider.slice(0, 120),
        search_query: r.search_query.slice(0, 200),
      })),
    }));
    if (milestones.length < 2) throw new HttpError(502, 'ai_bad_output', 'The AI returned too few milestones. Try again.');

    // Weeks follow from the hours and the user's available time, not from the model.
    const totalHours = milestones.reduce((n, m) => n + m.estimated_hours, 0);
    const estimatedWeeks = Math.min(260, Math.max(1, Math.ceil(totalHours / weeklyHours)));

    const { data: previous, error: archiveErr } = await client
      .from('learning_roadmaps')
      .update({ status: 'archived' })
      .eq('user_id', user.id)
      .eq('status', 'active')
      .select('id');
    dbError('Could not archive your previous roadmap', archiveErr);
    const restorePrevious = async () => {
      const prevId = previous?.[0]?.id;
      if (prevId) await client.from('learning_roadmaps').update({ status: 'active' }).eq('id', prevId);
    };

    const { data: roadmap, error: rErr } = await client
      .from('learning_roadmaps')
      .insert({
        user_id: user.id,
        occupation_id: occupation?.id ?? null,
        title: data.title.slice(0, 160) || `Path to ${targetRole}`,
        target_role: targetRole.slice(0, 120),
        summary: data.summary.slice(0, 2000),
        weekly_hours: weeklyHours,
        estimated_weeks: estimatedWeeks,
        model,
      })
      .select()
      .single();
    if (rErr || !roadmap) {
      await restorePrevious();
      dbError('Could not save the roadmap', rErr);
      throw new HttpError(500, 'database_error', 'Could not save the roadmap.');
    }

    const { error: mErr } = await client
      .from('roadmap_milestones')
      .insert(milestones.map((m) => ({ ...m, roadmap_id: roadmap.id, user_id: user.id })));
    if (mErr) {
      // Keep the data consistent: drop the half-written roadmap.
      await client.from('learning_roadmaps').delete().eq('id', roadmap.id);
      await restorePrevious();
      dbError('Could not save the milestones', mErr);
    }

    await logActivity(client, user.id, 'roadmap_generated', { target_role: targetRole, milestones: milestones.length });
    return { roadmap_id: roadmap.id };
  });
});
