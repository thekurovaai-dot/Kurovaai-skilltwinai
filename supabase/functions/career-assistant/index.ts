// POST /functions/v1/career-assistant  { conversation_id?: uuid, message: string }
// A context-aware career assistant. It knows the user's profile and can call
// read-only tools (skill gaps, roadmap progress, occupation search, latest
// assessment). Messages are stored in ai_conversations / ai_messages.
import { z } from 'npm:zod@4';
import { badRequest, HttpError, serve } from '../_shared/http.ts';
import { adminClient, dbError, userClient } from '../_shared/supabase.ts';
import { metered } from '../_shared/usage.ts';
import { runWithTools, type FunctionTool, type InputItem } from '../_shared/openai.ts';
import { describeContext, loadCareerContext, logActivity, occupationCatalog, readinessBreakdown, readinessScores } from '../_shared/context.ts';

const Body = z.object({
  conversation_id: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(4000),
});

const HISTORY_LIMIT = 20;

const INSTRUCTIONS = (profile: string) => `You are SkillTwin AI, a career assistant inside the SkillTwin AI app by Kurova AI.
You help one user with their career: skills, learning, job search, résumé, interviews and decisions.

What you know about the user:
${profile}

Guidelines:
- Ground advice in the user's actual profile. Use the tools to look up skill gaps, roadmap progress, occupations or their latest assessment when that would make the answer more specific.
- Never invent statistics, salaries, job-market numbers or URLs. If asked for them, explain that you do not have verified data and suggest where to look.
- Be concise and practical: short paragraphs or brief lists, concrete next steps.
- If the user asks to change their profile, skills or roadmap, explain where in SkillTwin to do it (Profile, Skills, Roadmap pages); you cannot change data yourself.
- Stay on careers, learning and work. Politely steer other topics back.
- Use Markdown for lists and emphasis. No headings larger than ###.`;

serve(async (req, body) => {
  const parsed = Body.safeParse(body);
  if (!parsed.success) badRequest('Write a message between 1 and 4,000 characters.');
  const { message } = parsed.data;

  const { client, user } = await userClient(req);
  const admin = adminClient();

  // Resolve or create the conversation before spending quota.
  let conversationId = parsed.data.conversation_id;
  let isNew = false;
  if (conversationId) {
    const { data, error } = await client.from('ai_conversations').select('id').eq('id', conversationId).maybeSingle();
    dbError('Could not open the conversation', error);
    if (!data) throw new HttpError(404, 'not_found', 'That conversation does not exist.');
  }

  return await metered(admin, user.id, 'ai_assistant_message', async (meter) => {
    const ctx = await loadCareerContext(client, user.id);
    const catalog = await occupationCatalog(client);

    if (!conversationId) {
      const title = message.replace(/\s+/g, ' ').slice(0, 80);
      const { data, error } = await client.from('ai_conversations').insert({ user_id: user.id, title }).select('id').single();
      dbError('Could not start a conversation', error);
      if (!data) throw new HttpError(500, 'database_error', 'Could not start a conversation.');
      conversationId = data.id as string;
      isNew = true;
    }

    const { data: history, error: hErr } = await client
      .from('ai_messages')
      .select('role, content')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(HISTORY_LIMIT);
    dbError('Could not load the conversation', hErr);

    const { error: uErr } = await client
      .from('ai_messages')
      .insert({ conversation_id: conversationId, user_id: user.id, role: 'user', content: message });
    dbError('Could not save your message', uErr);

    const findOccupation = (slug: string) => catalog.find((o) => o.slug === slug) ?? null;

    const tools: FunctionTool[] = [
      {
        name: 'get_skill_gaps',
        description: "Compare the user's skills with the requirements of one occupation from the catalog. Returns readiness and each skill's required vs current level.",
        parameters: {
          type: 'object',
          properties: { occupation_slug: { type: 'string', description: `One of: ${catalog.map((o) => o.slug).join(', ')}` } },
          required: ['occupation_slug'],
          additionalProperties: false,
        },
        handler: async (args) => {
          const occ = findOccupation(String(args.occupation_slug ?? ''));
          if (!occ) return { error: 'Unknown occupation slug' };
          const [score] = await readinessScores(client, [occ.id]);
          const gaps = await readinessBreakdown(client, occ.id);
          return { occupation: occ.title, readiness_percent: score?.score ?? 0, skills: gaps };
        },
      },
      {
        name: 'search_occupations',
        description: "Search the occupation catalog by keyword and return matching roles with the user's computed readiness for each.",
        parameters: {
          type: 'object',
          properties: { query: { type: 'string', description: 'Keyword such as "data", "design" or "security".' } },
          required: ['query'],
          additionalProperties: false,
        },
        handler: async (args) => {
          const q = String(args.query ?? '').toLowerCase();
          const matches = catalog.filter((o) => o.title.toLowerCase().includes(q) || o.slug.includes(q) || o.category.includes(q)).slice(0, 8);
          const list = matches.length ? matches : catalog.slice(0, 8);
          const scores = await readinessScores(client, list.map((o) => o.id));
          return list.map((o) => ({ slug: o.slug, title: o.title, readiness_percent: scores.find((s) => s.occupation_id === o.id)?.score ?? 0 }));
        },
      },
      {
        name: 'get_roadmap_progress',
        description: "Return the user's active learning roadmap with each milestone's status.",
        parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
        handler: async () => {
          const { data, error } = await client
            .from('learning_roadmaps')
            .select('title, target_role, weekly_hours, estimated_weeks, roadmap_milestones(position, title, status, estimated_hours, skills)')
            .eq('user_id', user.id)
            .eq('status', 'active')
            .maybeSingle();
          if (error) return { error: error.message };
          return data ?? { message: 'The user has no active roadmap yet.' };
        },
      },
      {
        name: 'get_latest_assessment',
        description: "Return the user's most recent AI career assessment.",
        parameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
        handler: async () => {
          const { data, error } = await client
            .from('skill_assessments')
            .select('summary, readiness_score, strengths, improvement_areas, skill_gaps, recommended_paths, next_steps, created_at')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (error) return { error: error.message };
          return data ?? { message: 'The user has not run an assessment yet.' };
        },
      },
    ];

    const past: InputItem[] = [...(history ?? [])]
      .reverse()
      .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content as string }) as InputItem);

    const { text, model, toolCalls } = await runWithTools({
      meter,
      instructions: INSTRUCTIONS(describeContext(ctx)),
      input: [...past, { role: 'user', content: message }],
      tools,
      maxOutputTokens: 4000,
    });

    const { data: reply, error: rErr } = await client
      .from('ai_messages')
      .insert({
        conversation_id: conversationId,
        user_id: user.id,
        role: 'assistant',
        content: text.slice(0, 20000),
        tool_calls: toolCalls.length ? toolCalls : null,
        model,
      })
      .select()
      .single();
    dbError('Could not save the reply', rErr);

    if (isNew) await logActivity(client, user.id, 'assistant_conversation_started', { conversation_id: conversationId });
    return { conversation_id: conversationId, message: reply };
  });
});
