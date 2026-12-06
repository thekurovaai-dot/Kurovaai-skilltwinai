#!/usr/bin/env node
/**
 * UI flow tests for SkillTwin AI. Drives the built app in Chromium against an
 * in-memory Supabase stand-in (Playwright request interception), checks the
 * requests each screen sends, and saves a screenshot of every screen.
 *
 *   VITE_SUPABASE_URL=https://kurova-test.supabase.co VITE_SUPABASE_ANON_KEY=test \
 *     npx vite build --outDir dist-e2e
 *   npx vite preview --outDir dist-e2e --port 4174 &
 *   npx playwright install chromium   # once
 *   node scripts/e2e-flows.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:4174';
const SUPA = 'https://kurova-test.supabase.co';
const OUT_DIR = process.env.E2E_SCREENSHOTS ?? 'e2e-screenshots';
mkdirSync(OUT_DIR, { recursive: true });
const OUT = `${OUT_DIR}/`;
const uid = '6d7b1e1a-5e1b-4a55-9a43-1f3f2a8f0001';
const now = Date.now();
const iso = (minsAgo = 0) => new Date(now - minsAgo * 60000).toISOString();

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', aud: 'authenticated', exp: Math.floor(now / 1000) + 7200, email: 'ananya@example.com' })}.sig`;
const user = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'ananya@example.com', email_confirmed_at: iso(5000), app_metadata: { provider: 'email' }, user_metadata: { full_name: 'Ananya Rao' }, created_at: iso(9000) };
const session = { access_token: jwt, token_type: 'bearer', expires_in: 7200, expires_at: Math.floor(now / 1000) + 7200, refresh_token: 'refresh-1', user };

// ---------------------------------------------------------------- fixtures
const occ = (slug, title, category, summary) => ({ id: randomUUID(), slug, title, category, summary, typical_entry_education: null, is_active: true, created_at: iso(), updated_at: iso() });
const occupations = [
  occ('data-analyst', 'Data Analyst', 'data-ai', 'Turns raw data into answers: cleans and queries datasets, finds patterns and explains them clearly to decision-makers.'),
  occ('data-scientist', 'Data Scientist', 'data-ai', 'Uses statistics and machine learning to model problems, run experiments and build predictive systems from data.'),
  occ('business-analyst', 'Business Analyst', 'business', 'Bridges business and technology teams: maps processes, captures requirements and recommends improvements backed by data.'),
  occ('product-manager', 'Product Manager', 'product', 'Decides what a product team builds and why: understands users, sets priorities, aligns stakeholders and measures outcomes.'),
  occ('frontend-developer', 'Frontend Developer', 'engineering', 'Builds the parts of web products people see and use: interfaces, interactions and client-side logic.'),
  occ('ux-ui-designer', 'UX/UI Designer', 'design', 'Researches how people use products and designs interfaces that are clear, usable and consistent.'),
];
const O = Object.fromEntries(occupations.map((o) => [o.slug, o]));
const skill = (slug, name, category, aliases = []) => ({ id: randomUUID(), slug, name, category, aliases, created_at: iso() });
const catalog = [
  skill('sql', 'SQL', 'technical', ['postgresql', 'mysql']), skill('python', 'Python', 'technical'), skill('spreadsheets', 'Spreadsheets', 'data', ['excel']),
  skill('statistics', 'Statistics', 'data'), skill('data-visualization', 'Data visualization', 'data', ['tableau', 'power bi']), skill('data-analysis', 'Data analysis', 'data'),
  skill('communication', 'Communication', 'communication'), skill('business-analysis', 'Business analysis', 'business'), skill('machine-learning', 'Machine learning', 'ai'),
  skill('figma', 'Figma', 'design'), skill('react', 'React', 'technical'), skill('javascript', 'JavaScript', 'technical'),
];
const C = Object.fromEntries(catalog.map((s) => [s.slug, s]));
const requirements = {
  'data-analyst': [['sql', 'core', 4], ['spreadsheets', 'core', 4], ['data-analysis', 'core', 4], ['data-visualization', 'core', 4], ['statistics', 'core', 3], ['communication', 'core', 4], ['python', 'supporting', 3], ['business-analysis', 'supporting', 3]],
  'data-scientist': [['python', 'core', 4], ['statistics', 'core', 4], ['machine-learning', 'core', 4], ['sql', 'core', 3], ['data-analysis', 'core', 4], ['data-visualization', 'supporting', 3]],
  'business-analyst': [['business-analysis', 'core', 4], ['spreadsheets', 'core', 4], ['communication', 'core', 4], ['sql', 'supporting', 3], ['data-visualization', 'supporting', 3]],
  'product-manager': [['communication', 'core', 4], ['business-analysis', 'supporting', 3], ['sql', 'supporting', 2]],
  'frontend-developer': [['javascript', 'core', 4], ['react', 'core', 4], ['communication', 'supporting', 3]],
  'ux-ui-designer': [['figma', 'core', 4], ['communication', 'supporting', 3]],
};
const us = (name, prof, catSlug, source = 'self') => ({ id: randomUUID(), user_id: uid, skill_id: catSlug ? C[catSlug].id : null, name, normalized_name: name.toLowerCase(), proficiency: prof, years_used: null, source, created_at: iso(3000), updated_at: iso(3000) });

const state = {
  profiles: [{ id: uid, email: user.email, full_name: 'Ananya Rao', headline: 'Aspiring data analyst', country_code: 'IN', role: 'user', onboarding_completed_at: iso(4000), created_at: iso(9000), updated_at: iso(4000) }],
  countries: [{ code: 'IN', name: 'India', currency_code: null }, { code: 'GB', name: 'United Kingdom', currency_code: null }, { code: 'US', name: 'United States', currency_code: null }],
  skills: catalog,
  occupations,
  career_profiles: [{ id: randomUUID(), user_id: uid, education_level: 'bachelors', field_of_study: 'Mathematics', institution: 'Delhi University', graduation_year: 2025, experience_level: 'entry', years_experience: 1, job_title: 'Analytics intern', interests: ['Data and numbers', 'Helping people'], career_goals: 'Become a data analyst at a product company within a year, then grow toward data science.', preferred_paths: ['data-analyst', 'data-scientist', 'business-analyst'], target_occupation_id: O['data-analyst'].id, weekly_learning_hours: 8, created_at: iso(4000), updated_at: iso(4000) }],
  user_skills: [us('SQL', 4, 'sql'), us('Excel', 3, 'spreadsheets'), us('Python', 2, 'python'), us('Statistics', 2, 'statistics'), us('Communication', 3, 'communication'), us('Tableau', 2, 'data-visualization'), us('Public speaking', 3, null)],
  skill_assessments: [],
  career_simulations: [],
  learning_roadmaps: [],
  roadmap_milestones: [],
  ai_conversations: [],
  ai_messages: [],
  resumes: [],
  subscriptions: [{ id: randomUUID(), user_id: uid, plan_id: 'free', status: 'active', current_period_end: null, created_at: iso(9000), plan: { id: 'free', name: 'Free', limits: { ai_assessment: { period: 'day', limit: 5 }, ai_simulation_insight: { period: 'day', limit: 20 }, ai_roadmap: { period: 'day', limit: 5 }, ai_assistant_message: { period: 'day', limit: 60 }, ai_resume_analysis: { period: 'day', limit: 5 } } } }],
  usage_limits: [],
  user_activity: [
    { id: randomUUID(), user_id: uid, event_type: 'onboarding_completed', metadata: {}, created_at: iso(4000) },
    { id: randomUUID(), user_id: uid, event_type: 'signed_up', metadata: {}, created_at: iso(4100) },
  ],
  salary_benchmarks: [],
  career_demand_metrics: [],
  contact_messages: [],
};

// Seed: one assessment, one roadmap, one conversation, one analysed résumé
state.skill_assessments.push({
  id: randomUUID(), user_id: uid, model: 'gpt-6.2-sol', created_at: iso(1500), readiness_score: 0, input_snapshot: {},
  summary: 'You already query data confidently, which is the hardest habit to build for an analyst role. The gap is in turning results into decisions: visualization and statistics are the two skills holding back your readiness. Eight focused hours a week is enough to close them in a few months.',
  strengths: [{ title: 'Strong SQL foundation', detail: 'Rated advanced and used in your internship, which covers the most-tested skill for analyst roles.' }, { title: 'Quantitative education', detail: 'A mathematics degree gives you the statistical intuition most career-switchers lack.' }, { title: 'Clear goal', detail: 'A specific target role and timeline make it easy to prioritise learning.' }],
  improvement_areas: [{ title: 'Data visualization', detail: 'Build two dashboards that tell a story to a non-technical audience.', priority: 'high' }, { title: 'Applied statistics', detail: 'Practise hypothesis testing and A/B test analysis on real datasets.', priority: 'high' }, { title: 'Python for analysis', detail: 'Move repetitive spreadsheet work into pandas.', priority: 'medium' }],
  skill_gaps: [{ skill: 'Data visualization', current_level: 2, target_level: 4, why_it_matters: 'Analysts are judged on how clearly they communicate findings.' }, { skill: 'Statistics', current_level: 2, target_level: 3, why_it_matters: 'Needed to tell real effects from noise.' }, { skill: 'Spreadsheets', current_level: 3, target_level: 4, why_it_matters: 'Still the most common tool in business teams.' }],
  recommended_paths: [{ occupation_slug: 'data-analyst', title: 'Data Analyst', fit_level: 'strong', fit_reason: 'Your SQL and maths background match the core of the role; two skills stand between you and it.' }, { occupation_slug: 'business-analyst', title: 'Business Analyst', fit_level: 'good', fit_reason: 'Your communication and data skills transfer well; you would need more process-modeling practice.' }, { occupation_slug: 'data-scientist', title: 'Data Scientist', fit_level: 'stretch', fit_reason: 'A natural next step after analyst work, once Python and machine learning are stronger.' }],
  next_steps: ['Rebuild one internship report as an interactive dashboard.', 'Complete a short course on hypothesis testing.', 'Ask the assistant for a practice SQL case study.'],
});
const roadmapId = randomUUID();
state.learning_roadmaps.push({ id: roadmapId, user_id: uid, occupation_id: O['data-analyst'].id, title: 'Path to Data Analyst', target_role: 'Data Analyst', summary: 'Six milestones that close your visualization and statistics gaps first, then strengthen Python and portfolio evidence.', status: 'active', weekly_hours: 8, estimated_weeks: 11, model: 'gpt-6.2-sol', created_at: iso(1400), updated_at: iso(1400) });
const ms = (pos, title, desc, skills, hours, status, resources) => ({ id: randomUUID(), roadmap_id: roadmapId, user_id: uid, position: pos, title, description: desc, skills, estimated_hours: hours, status, completed_at: status === 'completed' ? iso(600) : null, resources, created_at: iso(1400), updated_at: iso(1400) });
state.roadmap_milestones.push(
  ms(0, 'Dashboard fundamentals', 'Learn chart selection and build a one-page dashboard from your internship data. Done when a non-analyst can explain the main finding.', ['Data visualization'], 12, 'completed', [{ title: 'Storytelling with Data', type: 'book', provider: 'Cole Nussbaumer Knaflic', search_query: 'Storytelling with Data book' }]),
  ms(1, 'Applied statistics for analysts', 'Hypothesis tests, confidence intervals and A/B test reading, practised on two public datasets.', ['Statistics'], 16, 'in_progress', [{ title: 'Statistics and probability', type: 'course', provider: 'Khan Academy', search_query: 'Khan Academy statistics probability' }]),
  ms(2, 'Python for analysis', 'Move a spreadsheet workflow into pandas: load, clean, aggregate and chart.', ['Python', 'Data analysis'], 14, 'not_started', [{ title: 'pandas getting started tutorials', type: 'documentation', provider: 'pandas', search_query: 'pandas getting started tutorial' }]),
  ms(3, 'Portfolio case study', 'Publish an end-to-end analysis with a clear recommendation and a short write-up.', ['Communication', 'Data analysis'], 20, 'not_started', [{ title: 'Public datasets for practice', type: 'project', provider: 'Various', search_query: 'public datasets for data analysis portfolio' }]),
);
const convId = randomUUID();
state.ai_conversations.push({ id: convId, user_id: uid, title: 'Should I learn Power BI or Tableau first?', last_message_at: iso(300), created_at: iso(320), updated_at: iso(300) });
state.ai_messages.push(
  { id: randomUUID(), conversation_id: convId, user_id: uid, role: 'user', content: 'Should I learn Power BI or Tableau first?', tool_calls: null, model: null, created_at: iso(320) },
  { id: randomUUID(), conversation_id: convId, user_id: uid, role: 'assistant', content: 'Start with **the one you already touched**: you listed Tableau at level 2, so build on it.\n\n- Your target role needs data visualization at level 4, and the tool matters less than chart choice and storytelling.\n- Finish milestone 2 of your roadmap, then rebuild one dashboard in Power BI to show range.', tool_calls: [{ name: 'get_skill_gaps', arguments: { occupation_slug: 'data-analyst' } }], model: 'gpt-6.2-sol', created_at: iso(300) },
);
state.resumes.push({
  id: randomUUID(), user_id: uid, storage_path: `${uid}/a-resume.pdf`, file_name: 'Ananya-Rao-Resume.pdf', mime_type: 'application/pdf', size_bytes: 184320, status: 'analyzed', model: 'gpt-6.2-sol', score: 60, error: null, analyzed_at: iso(200), created_at: iso(210), updated_at: iso(200),
  extracted_skills: [{ name: 'SQL', category: 'technical', evidence: 'Wrote SQL queries to track weekly sales across 40 stores', estimated_level: 4 }, { name: 'Power BI', category: 'data', evidence: 'Built Power BI dashboards for the regional team', estimated_level: 2 }, { name: 'Stakeholder management', category: 'business', evidence: 'Presented findings to store managers every week', estimated_level: 2 }],
  analysis: { summary: 'A clear, one-page résumé with real analytics experience. The biggest improvement is to quantify outcomes: say what changed because of your dashboards, not only that you built them.', strengths: ['Relevant internship near the top', 'Skills section matches analyst job ads'], improvements: [{ section: 'Experience', issue: 'Bullets describe tasks, not results.', suggestion: 'Rewrite as: "Built a Power BI sales dashboard used by 40 store managers, cutting weekly reporting time by 6 hours."', priority: 'high' }, { section: 'Summary', issue: 'No target role stated.', suggestion: 'Open with one line naming the data analyst role and your strongest tools.', priority: 'medium' }], rubric: [{ criterion: 'clarity', rating: 4, comment: 'Easy to scan.' }, { criterion: 'impact', rating: 2, comment: 'Few measurable outcomes.' }, { criterion: 'relevance', rating: 4, comment: 'Well aligned with analyst roles.' }, { criterion: 'structure', rating: 3, comment: 'Education could move below experience.' }, { criterion: 'skills_evidence', rating: 3, comment: 'SQL is well evidenced; statistics is not.' }] },
});
state.usage_limits.push({ id: randomUUID(), user_id: uid, feature: 'ai_assistant_message', period: 'day', period_start: new Date().toISOString().slice(0, 10), used: 4, quota: 60, updated_at: iso() });

// ---------------------------------------------------------------- engine
const log = [];
function readiness(occId) {
  const o = occupations.find((x) => x.id === occId);
  return (requirements[o.slug] ?? []).map(([s, importance, req]) => {
    const sk = C[s];
    const have = Math.max(0, ...state.user_skills.filter((u) => u.skill_id === sk.id || u.normalized_name === sk.name.toLowerCase() || sk.aliases.includes(u.normalized_name)).map((u) => u.proficiency));
    return { skill_id: sk.id, skill_name: sk.name, skill_category: sk.category, importance, required_level: req, user_level: have, gap: Math.max(0, req - have) };
  });
}
function score(occId) {
  const rows = readiness(occId);
  let n = 0, d = 0;
  for (const r of rows) { const w = r.importance === 'core' ? 2 : 1; n += (w * Math.min(r.user_level, r.required_level)) / r.required_level; d += w; }
  return { occupation_id: occId, score: Math.round((100 * n) / d), skills_met: rows.filter((r) => r.gap === 0).length, skills_total: rows.length, core_met: rows.filter((r) => r.importance === 'core' && r.gap === 0).length, core_total: rows.filter((r) => r.importance === 'core').length };
}
state.skill_assessments[0].readiness_score = score(O['data-analyst'].id).score;

function filterRows(rows, params) {
  let out = rows;
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    if (v.startsWith('eq.')) out = out.filter((r) => String(r[k]) === decodeURIComponent(v.slice(3)));
    else if (v.startsWith('neq.')) out = out.filter((r) => String(r[k]) !== decodeURIComponent(v.slice(4)));
    else if (v.startsWith('in.(')) {
      const set = v.slice(4, -1).split(',').map((x) => x.replace(/^"|"$/g, ''));
      out = out.filter((r) => set.includes(String(r[k])));
    }
  }
  return out;
}
function embed(table, row) {
  if (table === 'career_profiles') { const t = occupations.find((o) => o.id === row.target_occupation_id); return { ...row, target: t ? { id: t.id, slug: t.slug, title: t.title } : null }; }
  if (table === 'learning_roadmaps') return { ...row, milestones: state.roadmap_milestones.filter((m) => m.roadmap_id === row.id) };
  return row;
}
function sortRows(rows, params) {
  const order = params.get('order');
  if (!order) return rows;
  const [col, dir] = order.split(',')[0].split('.');
  return [...rows].sort((a, b) => (a[col] > b[col] ? 1 : -1) * (dir === 'desc' ? -1 : 1));
}

const fn = {
  'career-assessment': () => {
    const row = { ...state.skill_assessments[0], id: randomUUID(), created_at: iso(), summary: 'Fresh assessment: ' + state.skill_assessments[0].summary };
    state.skill_assessments.unshift(row);
    return { assessment: row };
  },
  'career-simulation': (body) => {
    const ids = body.occupation_ids;
    const sim = {
      id: randomUUID(), user_id: uid, occupation_ids: ids, model: 'gpt-6.2-sol', created_at: iso(),
      readiness: ids.map((id) => ({ ...score(id), slug: occupations.find((o) => o.id === id).slug, title: occupations.find((o) => o.id === id).title, gaps: [] })),
      insight: {
        headline: 'Data Analyst is your fastest route; Data Scientist is the stronger long-term stretch.',
        careers: ids.map((id) => { const o = occupations.find((x) => x.id === id); return { occupation_slug: o.slug, summary: `${o.title} fits your SQL strength and mathematics background.`, biggest_gaps: ['Data visualization'], learning_requirements: ['Two portfolio dashboards', 'Applied statistics', 'A written case study'], effort: o.slug === 'data-analyst' ? 'low' : o.slug === 'data-scientist' ? 'high' : 'moderate', effort_reason: 'Based on your current skill levels and 8 hours a week.' }; }),
        recommendation: 'Prioritise Data Analyst now. The same statistics and Python work moves you toward Data Scientist later, so nothing is wasted.',
      },
    };
    state.career_simulations.unshift(sim);
    return { simulation: sim };
  },
  'generate-roadmap': () => ({ roadmap_id: roadmapId }),
  'career-assistant': (body) => {
    let cid = body.conversation_id;
    if (!cid) { cid = randomUUID(); state.ai_conversations.unshift({ id: cid, user_id: uid, title: body.message.slice(0, 80), last_message_at: iso(), created_at: iso(), updated_at: iso() }); }
    state.ai_messages.push({ id: randomUUID(), conversation_id: cid, user_id: uid, role: 'user', content: body.message, tool_calls: null, model: null, created_at: iso() });
    const reply = { id: randomUUID(), conversation_id: cid, user_id: uid, role: 'assistant', content: 'Focus on **data visualization** first. It is a core skill for Data Analyst and you are two levels short.\n\n1. Finish your statistics milestone this week.\n2. Then rebuild one internship report as a dashboard.', tool_calls: [{ name: 'get_roadmap_progress', arguments: {} }, { name: 'get_skill_gaps', arguments: { occupation_slug: 'data-analyst' } }], model: 'gpt-6.2-sol', created_at: new Date(Date.now() + 1000).toISOString() };
    state.ai_messages.push(reply);
    return { conversation_id: cid, message: reply };
  },
  'analyze-resume': (body) => ({ resume: state.resumes.find((r) => r.id === body.resume_id) }),
};

async function handle(route) {
  const req = route.request();
  const url = new URL(req.url());
  const method = req.method();
  const path = url.pathname;
  const body = req.postData() ? (() => { try { return JSON.parse(req.postData()); } catch { return req.postData(); } })() : null;
  log.push({ method, path, search: url.search, body, headers: req.headers() });
  const json = (data, status = 200, extra = {}) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', ...extra }, body: data === undefined ? '' : JSON.stringify(data) });
  if (method === 'OPTIONS') return json(undefined, 204);

  if (path.startsWith('/auth/v1/')) {
    if (path === '/auth/v1/user') return method === 'PUT' ? json(user) : json(user);
    if (path === '/auth/v1/token') return json(session);
    if (path === '/auth/v1/logout') return json(undefined, 204);
    return json({});
  }
  if (path.startsWith('/functions/v1/')) {
    const name = path.split('/')[3];
    return json(fn[name] ? fn[name](body ?? {}) : { error: { message: 'unknown function' } }, fn[name] ? 200 : 404);
  }
  if (path.startsWith('/storage/v1/')) return json({ Key: path.split('/object/')[1], Id: randomUUID() });
  if (path.startsWith('/rest/v1/rpc/')) {
    const name = path.split('/').pop();
    if (name === 'occupation_readiness_scores') return json(body.p_occupation_ids.map(score));
    if (name === 'occupation_readiness') return json(readiness(body.p_occupation_id));
    if (name === 'complete_onboarding') return json(null, 204);
    return json(null);
  }
  if (path.startsWith('/rest/v1/')) {
    const table = path.split('/')[3];
    const rows = state[table] ?? [];
    const params = url.searchParams;
    const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    if (method === 'GET' || method === 'HEAD') {
      let out = sortRows(filterRows(rows, params), params).map((r) => embed(table, r));
      if (params.get('limit')) out = out.slice(0, Number(params.get('limit')));
      return wantsObject ? (out[0] ? json(out[0]) : json({ message: 'no rows' }, 406)) : json(out);
    }
    if (method === 'POST') {
      const items = (Array.isArray(body) ? body : [body]).map((b) => ({ id: randomUUID(), created_at: iso(), updated_at: iso(), ...b, ...(b.name ? { normalized_name: b.name.toLowerCase() } : {}) }));
      for (const it of items) {
        const dup = table === 'user_skills' && rows.find((r) => r.normalized_name === it.normalized_name);
        if (dup) Object.assign(dup, it, { id: dup.id }); else rows.push(it);
      }
      state[table] = rows;
      return wantsObject ? json(items[0], 201) : json(items, 201);
    }
    if (method === 'PATCH') {
      const matched = filterRows(rows, params);
      for (const r of matched) Object.assign(r, body, { updated_at: iso() });
      return wantsObject ? json(matched[0]) : json(matched);
    }
    if (method === 'DELETE') {
      const matched = new Set(filterRows(rows, params));
      state[table] = rows.filter((r) => !matched.has(r));
      return json(undefined, 204);
    }
  }
  return json({});
}

// ---------------------------------------------------------------- run
const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`); };
const find = (pred) => log.find(pred);

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
async function newPage(width = 1440, signedIn = true) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 860 : 1100 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  if (signedIn) await ctx.addInitScript((s) => localStorage.setItem('sb-kurova-test-auth-token', JSON.stringify(s)), session);
  await ctx.route(`${SUPA}/**`, handle);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && console.log('[console]', m.text().slice(0, 200)));
  return page;
}
const shot = (page, name, full = false) => page.screenshot({ path: `${OUT}${name}.png`, fullPage: full });
const settle = (page, ms = 900) => page.waitForTimeout(ms);

// Signed out → protected route redirects to sign in
{
  const page = await newPage(1440, false);
  await page.goto(`${BASE}/app/roadmap`);
  await page.waitForURL(/skilltwin\/signin/);
  check('protected route redirects signed-out users to sign in', page.url().includes('next=%2Fapp%2Froadmap'));
  await settle(page);
  await shot(page, 'signin');
  await page.getByLabel('E-mail').fill('not-an-email');
  await page.getByRole('button', { name: 'Sign in' }).click();
  check('sign-in form validates e-mail', await page.getByText('Enter a valid e-mail address.').isVisible());
  await page.getByLabel('E-mail').fill('ananya@example.com');
  await page.getByLabel('Password').fill('secret123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(/\/app\/roadmap/);
  check('sign-in posts credentials and returns to the requested page', !!find((r) => r.path === '/auth/v1/token' && r.body?.email === 'ananya@example.com'));
  await page.context().close();
}

const page = await newPage(1440);
await page.goto(`${BASE}/app`);
await page.getByRole('heading', { name: /Good (morning|afternoon|evening), Ananya/ }).waitFor();
await settle(page, 1200);
await shot(page, 'dashboard');
check('dashboard shows readiness for target role', await page.getByText('Data Analyst').first().isVisible());
check('dashboard requests readiness via RPC', !!find((r) => r.path === '/rest/v1/rpc/occupation_readiness_scores'));

// Assessment: run a new one
await page.getByRole('link', { name: 'Assessment', exact: true }).click();
await page.getByRole('heading', { name: 'AI career assessment' }).waitFor();
await page.getByRole('button', { name: 'Run a new assessment' }).click();
await page.getByText(/^Fresh assessment:/).waitFor();
check('assessment calls the career-assessment function with the user token', !!find((r) => r.path === '/functions/v1/career-assessment' && r.headers.authorization === `Bearer ${jwt}`));
await settle(page);
await shot(page, 'assessment');

// Simulator: compare and generate insight
await page.getByRole('link', { name: 'Career simulator', exact: true }).click();
await page.getByRole('heading', { name: 'Career simulator' }).waitFor();
await settle(page, 1200);
await page.getByRole('button', { name: 'Generate AI comparison' }).click();
await page.getByText('Data Analyst is your fastest route').waitFor();
const sim = find((r) => r.path === '/functions/v1/career-simulation');
check('simulator sends up to three occupation ids', sim && sim.body.occupation_ids.length === 3);
await settle(page);
await shot(page, 'simulator');

// Roadmap: complete a milestone
await page.getByRole('link', { name: 'Roadmap', exact: true }).click();
await page.getByRole('heading', { name: 'Path to Data Analyst' }).waitFor();
await page.getByRole('radiogroup', { name: 'Status of Applied statistics for analysts' }).getByRole('radio', { name: 'Completed' }).click();
await page.getByText('Milestone completed').waitFor();
const patch = find((r) => r.method === 'PATCH' && r.path === '/rest/v1/roadmap_milestones');
check('milestone status is saved', patch && patch.body.status === 'completed');
check('milestone completion is logged as activity', !!find((r) => r.method === 'POST' && r.path === '/rest/v1/user_activity' && r.body.event_type === 'milestone_completed'));
await settle(page);
await shot(page, 'roadmap');

// Skills: add one
await page.getByRole('link', { name: 'Skills', exact: true }).click();
await page.getByRole('heading', { name: 'Skills', exact: true }).waitFor();
await page.getByRole('combobox', { name: 'Add a skill' }).fill('mach');
await page.getByRole('option', { name: /Machine learning/ }).click();
await page.getByText('Machine learning added').waitFor();
const up = find((r) => r.method === 'POST' && r.path === '/rest/v1/user_skills');
check('adding a skill upserts with catalog link', up && up.body.name === 'Machine learning' && up.body.skill_id === C['machine-learning'].id && up.search.includes('on_conflict=user_id%2Cnormalized_name'));
await settle(page);
await shot(page, 'skills');

// Assistant: new conversation
await page.getByRole('link', { name: 'Assistant', exact: true }).click();
await page.getByRole('button', { name: 'New conversation' }).click();
await page.getByRole('button', { name: 'Which of my skills should I improve first for my target role?' }).click();
await page.waitForURL(/\/app\/assistant\/[0-9a-f-]{36}/);
await page.getByText('Focus on').waitFor();
const asst = find((r) => r.path === '/functions/v1/career-assistant');
check('assistant sends the message without a conversation id for a new chat', asst && !asst.body.conversation_id && asst.body.message.startsWith('Which of my skills'));
await settle(page, 1200);
await shot(page, 'assistant');

// Résumé
await page.getByRole('link', { name: 'Résumé', exact: true }).click();
await page.getByRole('heading', { name: 'Résumé intelligence' }).waitFor();
await page.getByRole('button', { name: /Add 2 new to my skills/ }).click();
await page.getByText('2 skills added to your profile').waitFor();
const addRes = log.filter((r) => r.method === 'POST' && r.path === '/rest/v1/user_skills').pop();
check('résumé skills are added without overwriting existing ratings', Array.isArray(addRes.body) && addRes.body.length === 2 && (addRes.headers.prefer ?? '').includes('ignore-duplicates'));
await settle(page);
await shot(page, 'resume');

// Profile
await page.getByRole('link', { name: 'Profile', exact: true }).click();
await page.getByRole('heading', { name: 'Profile', exact: true }).waitFor();
await page.getByLabel('Headline').fill('Data analyst in training');
await page.getByRole('button', { name: 'Save details' }).click();
await page.getByText('Profile saved').waitFor();
check('profile update writes only allowed columns', (() => { const p = find((r) => r.method === 'PATCH' && r.path === '/rest/v1/profiles'); return p && !('role' in p.body) && p.body.headline === 'Data analyst in training'; })());
await settle(page);
await shot(page, 'profile');

// Onboarding edit → submit
await page.goto(`${BASE}/app/onboarding`);
await page.getByRole('heading', { name: 'About you' }).waitFor();
await page.getByRole('button', { name: 'Continue' }).click();
await page.getByRole('heading', { name: 'Education and experience' }).waitFor();
await page.getByRole('button', { name: 'Continue' }).click();
await page.getByRole('heading', { name: 'Your skills' }).waitFor();
await settle(page);
await shot(page, 'onboarding_skills');
await page.getByRole('button', { name: 'Continue' }).click();
await page.getByRole('heading', { name: 'Goals and paths' }).waitFor();
await page.getByRole('button', { name: 'Save career profile' }).click();
await page.waitForURL(`${BASE}/app`);
const rpc = find((r) => r.path === '/rest/v1/rpc/complete_onboarding');
check('onboarding submits one transactional RPC with all fields', rpc && rpc.body.p_payload.education_level === 'bachelors' && rpc.body.p_payload.replace_skills === true && rpc.body.p_payload.skills.length >= 7);

// Mobile dashboard
const mobile = await newPage(390);
await mobile.goto(`${BASE}/app`);
await mobile.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).waitFor();
await settle(mobile, 1200);
await shot(mobile, 'dashboard_mobile');
await mobile.getByRole('button', { name: 'Open navigation' }).click();
await settle(mobile, 500);
await shot(mobile, 'nav_mobile');

// Contact form on the homepage
const home = await newPage(1440, false);
await home.goto(`${BASE}/#contact`);
await home.getByRole('heading', { name: 'Talk to us' }).waitFor();
await home.getByLabel('Name').fill('Sam Lee');
await home.getByLabel('E-mail').fill('sam@example.org');
await home.getByLabel('Message').fill('We run a bootcamp and would like to talk about SkillTwin AI.');
await home.getByRole('button', { name: 'Send message' }).click();
await home.getByRole('heading', { name: 'Message sent' }).waitFor();
check('contact form inserts into contact_messages', !!find((r) => r.method === 'POST' && r.path === '/rest/v1/contact_messages' && r.body.email === 'sam@example.org'));

await browser.close();
const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
