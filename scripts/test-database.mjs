#!/usr/bin/env node
/**
 * Applies every migration in supabase/migrations to a throwaway PostgreSQL 17
 * instance that mimics Supabase's roles, auth.uid() and storage schema, then
 * exercises triggers, functions and Row Level Security as real users would.
 *
 *   npm run test:db
 */
import EmbeddedPostgres from 'embedded-postgres';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join('/tmp', `kurova-pg-${process.pid}`);
const port = 54000 + Math.floor(Math.random() * 900);

const SUPABASE_PRELUDE = `
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema storage;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid default auth.uid()
);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

let passed = 0;
const failures = [];
function check(name, condition, detail = '') {
  if (condition) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(name);
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const pg = new EmbeddedPostgres({ databaseDir: dataDir, user: 'postgres', password: 'postgres', port, persistent: false, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog: () => {} });

async function main() {
  await pg.initialise();
  await pg.start();
  const db = pg.getPgClient();
  await db.connect();

  // Run a block as a given role/user inside a transaction that is rolled back on error.
  async function as(role, userId, fn) {
    await db.query('begin');
    try {
      await db.query(`set local role ${role}`);
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
      const out = await fn();
      await db.query('commit');
      return out;
    } catch (e) {
      await db.query('rollback');
      throw e;
    }
  }
  async function fails(role, userId, sql, params = []) {
    try {
      await as(role, userId, () => db.query(sql, params));
      return null;
    } catch (e) {
      return e.message;
    }
  }

  console.log('Applying migrations');
  await db.query(SUPABASE_PRELUDE);
  const files = readdirSync(join(root, 'supabase', 'migrations')).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    try {
      await db.query(readFileSync(join(root, 'supabase', 'migrations', f), 'utf8'));
      check(`migration ${f}`, true);
    } catch (e) {
      check(`migration ${f}`, false, e.message);
      throw e;
    }
  }

  console.log('Reference data');
  const counts = (await db.query(`select
      (select count(*) from countries)::int as countries,
      (select count(*) from skills)::int as skills,
      (select count(*) from occupations)::int as occupations,
      (select count(*) from occupation_skills)::int as occ_skills,
      (select count(*) from salary_benchmarks)::int as salaries,
      (select count(*) from career_demand_metrics)::int as demand,
      (select count(*) from subscription_plans where is_default)::int as default_plans`)).rows[0];
  check('countries loaded', counts.countries > 240);
  check('skills loaded', counts.skills >= 60);
  check('occupations loaded', counts.occupations >= 15);
  check('occupation skills loaded', counts.occ_skills > 100);
  check('no unsourced market data shipped', counts.salaries === 0 && counts.demand === 0);
  check('one default plan', counts.default_plans === 1);

  console.log('New-user bootstrap');
  const userA = randomUUID();
  const userB = randomUUID();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'a@example.com', '{"full_name":"Ada Lovelace"}'), ($2, 'b@example.com', '{}')`, [userA, userB]);
  const prof = (await db.query('select * from profiles where id = $1', [userA])).rows[0];
  check('profile created from auth user', prof?.full_name === 'Ada Lovelace' && prof?.email === 'a@example.com');
  const sub = (await db.query('select * from subscriptions where user_id = $1', [userA])).rows[0];
  check('free subscription created', sub?.plan_id === 'free' && sub?.status === 'active');
  const act = (await db.query(`select count(*)::int as n from user_activity where user_id = $1 and event_type = 'signed_up'`, [userA])).rows[0];
  check('signed_up activity logged', act.n === 1);

  console.log('Onboarding (complete_onboarding)');
  const analyst = (await db.query(`select id from occupations where slug = 'data-analyst'`)).rows[0].id;
  const payload = {
    full_name: 'Ada L.',
    country_code: 'IN',
    education_level: 'bachelors',
    field_of_study: 'Mathematics',
    experience_level: 'entry',
    years_experience: 1,
    job_title: 'Analyst intern',
    interests: ['data', 'finance'],
    career_goals: 'Become a data analyst at a product company.',
    preferred_paths: ['data-analyst', 'Quant research'],
    target_occupation_id: analyst,
    weekly_learning_hours: 8,
    skills: [
      { name: 'SQL', proficiency: 4 },
      { name: 'excel', proficiency: 3 },
      { name: 'Python', proficiency: 2, years_used: 1 },
      { name: 'Origami', proficiency: 5 },
    ],
  };
  await as('authenticated', userA, () => db.query('select complete_onboarding($1::jsonb)', [JSON.stringify(payload)]));
  const cp = (await db.query('select * from career_profiles where user_id = $1', [userA])).rows[0];
  check('career profile stored', cp?.education_level === 'bachelors' && cp?.target_occupation_id === analyst && cp?.interests.length === 2);
  const skills = (await db.query('select name, skill_id, proficiency from user_skills where user_id = $1 order by name', [userA])).rows;
  const byName = Object.fromEntries(skills.map((s) => [s.name, s]));
  check('four skills stored', skills.length === 4);
  check('alias "excel" linked to catalog', !!byName.excel?.skill_id);
  check('unknown skill kept as free text', byName.Origami && byName.Origami.skill_id === null);
  const p2 = (await db.query('select full_name, country_code, onboarding_completed_at from profiles where id = $1', [userA])).rows[0];
  check('profile marked onboarded', !!p2.onboarding_completed_at && p2.country_code === 'IN' && p2.full_name === 'Ada L.');
  // Re-running onboarding updates in place
  await as('authenticated', userA, () => db.query('select complete_onboarding($1::jsonb)', [JSON.stringify({ ...payload, skills: [{ name: 'sql', proficiency: 5 }] })]));
  const sqlRow = (await db.query(`select proficiency from user_skills where user_id = $1 and normalized_name = 'sql'`, [userA])).rows;
  check('onboarding is idempotent (upsert by normalized name)', sqlRow.length === 1 && sqlRow[0].proficiency === 5);
  const before = (await db.query('select count(*)::int as n from user_skills where user_id = $1', [userA])).rows[0].n;
  check('re-running onboarding keeps other skills by default', before === 4);
  await as('authenticated', userA, () =>
    db.query('select complete_onboarding($1::jsonb)', [JSON.stringify({ ...payload, replace_skills: true, skills: payload.skills.filter((s) => s.name !== 'Origami') })]),
  );
  const after = (await db.query(`select name from user_skills where user_id = $1`, [userA])).rows.map((r) => r.name);
  check('replace_skills removes skills that were taken out', after.length === 3 && !after.includes('Origami'));

  console.log('Career intelligence');
  const readiness = await as('authenticated', userA, () => db.query('select * from occupation_readiness($1)', [analyst]));
  const sqlReq = readiness.rows.find((r) => r.skill_name === 'SQL');
  check('readiness lists required skills', readiness.rows.length >= 6);
  check('readiness matches user level', sqlReq?.user_level === 4 && sqlReq?.gap === 0);
  const spreadsheet = readiness.rows.find((r) => r.skill_name === 'Spreadsheets');
  check('alias match counts toward readiness', spreadsheet?.user_level === 3 && spreadsheet?.gap === 1);
  const scores = await as('authenticated', userA, () => db.query('select * from occupation_readiness_scores($1::uuid[])', [[analyst]]));
  const s = scores.rows[0];
  // Expected: recompute weighted coverage in JS from the breakdown
  let num = 0, den = 0;
  for (const r of readiness.rows) {
    const w = r.importance === 'core' ? 2 : 1;
    num += (w * Math.min(r.user_level, r.required_level)) / r.required_level;
    den += w;
  }
  check('readiness score matches weighted formula', s && s.score === Math.round((100 * num) / den), `${s?.score} vs ${Math.round((100 * num) / den)}`);
  const otherUserScore = await as('authenticated', userB, () => db.query('select * from occupation_readiness_scores($1::uuid[])', [[analyst]]));
  check('another user sees their own (zero) readiness', otherUserScore.rows[0]?.score === 0);
  const anonReadiness = await fails('anon', null, 'select * from occupation_readiness($1)', [analyst]);
  check('anonymous users cannot call readiness', !!anonReadiness);

  console.log('Row Level Security');
  const bSeesA = await as('authenticated', userB, () => db.query('select count(*)::int as n from career_profiles'));
  check('user B cannot read user A career profile', bSeesA.rows[0].n === 0);
  const bSeesSkills = await as('authenticated', userB, () => db.query('select count(*)::int as n from user_skills'));
  check('user B cannot read user A skills', bSeesSkills.rows[0].n === 0);
  const bProfiles = await as('authenticated', userB, () => db.query('select id from profiles'));
  check('user B sees only their own profile', bProfiles.rows.length === 1 && bProfiles.rows[0].id === userB);
  const roleEscalation = await fails('authenticated', userA, `update profiles set role = 'admin' where id = $1`, [userA]);
  check('users cannot change their own role', !!roleEscalation, roleEscalation ?? 'update succeeded');
  const nameUpdate = await as('authenticated', userA, () => db.query(`update profiles set headline = 'Aspiring analyst' where id = $1`, [userA]));
  check('users can edit allowed profile fields', nameUpdate.rowCount === 1);
  const crossUpdate = await as('authenticated', userB, () => db.query(`update profiles set headline = 'hacked' where id = $1`, [userA]));
  check('users cannot edit another profile', crossUpdate.rowCount === 0);
  const insertForOther = await fails('authenticated', userB, `insert into user_skills (user_id, name, proficiency) values ($1, 'Go', 3)`, [userA]);
  check('users cannot write rows for someone else', !!insertForOther);
  const subWrite = await fails('authenticated', userA, `update subscriptions set plan_id = 'free', status = 'active' where user_id = $1 returning id`, [userA]);
  const subRows = subWrite ? 0 : 1;
  const subCheck = await as('authenticated', userA, () => db.query(`update subscriptions set status = 'canceled' where user_id = $1`, [userA]));
  check('users cannot modify subscriptions', subCheck.rowCount === 0 || subRows === 0);
  const payInsert = await fails('authenticated', userA, `insert into payment_transactions (user_id, provider, provider_payment_id, amount_minor, currency, status) values ($1, 'x', 'y', 0, 'USD', 'succeeded')`, [userA]);
  check('users cannot insert payment transactions', !!payInsert);
  const auditRead = await as('authenticated', userA, () => db.query('select count(*)::int as n from admin_audit_logs'));
  check('non-admins cannot read audit logs', auditRead.rows[0].n === 0);
  const badActivity = await fails('authenticated', userA, `insert into user_activity (user_id, event_type) values ($1, 'became_admin')`, [userA]);
  check('activity events are validated', !!badActivity);

  console.log('Roadmaps and milestones');
  const roadmapId = (await as('authenticated', userA, () =>
    db.query(`insert into learning_roadmaps (user_id, occupation_id, title, target_role, summary, weekly_hours, estimated_weeks, model)
              values ($1, $2, 'Path to Data Analyst', 'Data Analyst', 'Six milestones', 8, 12, 'test') returning id`, [userA, analyst]))).rows[0].id;
  await as('authenticated', userA, () =>
    db.query(`insert into roadmap_milestones (roadmap_id, user_id, position, title, skills, resources, estimated_hours)
              values ($1, $2, 0, 'SQL joins and aggregation', '{SQL}', '[{"title":"SQL course","type":"course","provider":"Any","search_query":"sql joins tutorial"}]', 10),
                     ($1, $2, 1, 'Dashboards', '{Data visualization}', '[]', 12)`, [roadmapId, userA]));
  const upd = await as('authenticated', userA, () => db.query(`update roadmap_milestones set status = 'completed' where roadmap_id = $1 and position = 0 returning completed_at`, [roadmapId]));
  check('completing a milestone stamps completed_at', !!upd.rows[0]?.completed_at);
  const undo = await as('authenticated', userA, () => db.query(`update roadmap_milestones set status = 'in_progress' where roadmap_id = $1 and position = 0 returning completed_at`, [roadmapId]));
  check('reopening a milestone clears completed_at', undo.rows[0]?.completed_at === null);
  const hijack = await fails('authenticated', userB, `insert into roadmap_milestones (roadmap_id, user_id, position, title) values ($1, $2, 5, 'Injected')`, [roadmapId, userB]);
  check("users cannot add milestones to another user's roadmap", !!hijack);
  const secondActive = await fails('authenticated', userA, `insert into learning_roadmaps (user_id, title, target_role) values ($1, 'Another', 'Data Scientist')`, [userA]);
  check('only one active roadmap per user', !!secondActive);

  console.log('AI conversations');
  const convId = (await as('authenticated', userA, () => db.query(`insert into ai_conversations (user_id, title) values ($1, 'Careers in data') returning id, last_message_at`, [userA]))).rows[0].id;
  await new Promise((r) => setTimeout(r, 20));
  await as('authenticated', userA, () => db.query(`insert into ai_messages (conversation_id, user_id, role, content) values ($1, $2, 'user', 'Hello')`, [convId, userA]));
  const conv = (await db.query('select last_message_at, created_at from ai_conversations where id = $1', [convId])).rows[0];
  check('new message bumps conversation last_message_at', conv.last_message_at > conv.created_at);
  const msgHijack = await fails('authenticated', userB, `insert into ai_messages (conversation_id, user_id, role, content) values ($1, $2, 'user', 'hi')`, [convId, userB]);
  check("users cannot post into another user's conversation", !!msgHijack);

  console.log('Usage metering');
  const userCall = await fails('authenticated', userA, `select * from consume_usage($1, 'ai_assessment')`, [userA]);
  check('clients cannot call consume_usage', !!userCall);
  const results = [];
  for (let i = 0; i < 6; i++) {
    const r = await as('service_role', null, () => db.query(`select * from consume_usage($1, 'ai_assessment')`, [userA]));
    results.push(r.rows[0]);
  }
  check('free plan allows 5 assessments a day', results.slice(0, 5).every((r) => r.allowed) && results[4].used === 5);
  check('sixth assessment is refused', results[5].allowed === false && results[5].quota === 5);
  await as('service_role', null, () => db.query(`select refund_usage($1, 'ai_assessment')`, [userA]));
  const afterRefund = await as('service_role', null, () => db.query(`select * from consume_usage($1, 'ai_assessment')`, [userA]));
  check('refund returns one unit', afterRefund.rows[0].allowed === true);
  const unknownFeature = await as('service_role', null, () => db.query(`select * from consume_usage($1, 'not_a_feature')`, [userA]));
  check('unknown features are denied', unknownFeature.rows[0].allowed === false);
  const usageVisible = await as('authenticated', userA, () => db.query('select count(*)::int as n from usage_limits'));
  check('users can read their own usage', usageVisible.rows[0].n === 1);

  console.log('Contact form');
  const contactOk = await as('anon', null, () => db.query(`insert into contact_messages (name, email, topic, message) values ('Sam', 'sam@example.org', 'general', 'Hello Kurova team, keen to learn more.')`));
  check('anonymous visitors can submit the contact form', contactOk.rowCount === 1);
  const contactRead = await fails('anon', null, 'select * from contact_messages');
  const contactReadAuth = await as('authenticated', userA, () => db.query('select count(*)::int as n from contact_messages'));
  check('contact messages are not readable by visitors', !!contactRead || contactReadAuth.rows[0].n === 0);
  const badEmail = await fails('anon', null, `insert into contact_messages (name, email, message) values ('X', 'not-an-email', 'Long enough message here')`);
  check('contact form validates e-mail', !!badEmail);

  console.log('Storage policies');
  const ownUpload = await as('authenticated', userA, () => db.query(`insert into storage.objects (bucket_id, name) values ('resumes', $1)`, [`${userA}/cv.pdf`]));
  check('users can upload into their own folder', ownUpload.rowCount === 1);
  const foreignUpload = await fails('authenticated', userB, `insert into storage.objects (bucket_id, name) values ('resumes', $1)`, [`${userA}/evil.pdf`]);
  check("users cannot upload into another user's folder", !!foreignUpload);
  const foreignRead = await as('authenticated', userB, () => db.query(`select count(*)::int as n from storage.objects where bucket_id = 'resumes'`));
  check("users cannot list another user's files", foreignRead.rows[0].n === 0);
  const resumeRow = await fails('authenticated', userA, `insert into resumes (user_id, storage_path, file_name, mime_type, size_bytes) values ($1, $2, 'cv.pdf', 'application/pdf', 1000)`, [userA, `${userB}/cv.pdf`]);
  check('resume rows must point into the owner folder', !!resumeRow);

  console.log('Audit');
  await db.query(`update profiles set role = 'admin' where id = $1`, [userB]);
  const audit = (await db.query(`select * from admin_audit_logs where action = 'profile.role_changed' and target_id = $1`, [userB])).rows;
  check('role changes are audited', audit.length === 1 && audit[0].metadata.to === 'admin');
  const adminRead = await as('authenticated', userB, () => db.query('select count(*)::int as n from contact_messages'));
  check('admins can read contact messages', adminRead.rows[0].n === 1);
  const rpcIsAdmin = await fails('anon', null, 'select public.is_admin()');
  check('is_admin is not exposed in the public API schema', !!rpcIsAdmin);
  const anonPrivate = await fails('anon', null, 'select private.is_admin()');
  check('anonymous users cannot call private.is_admin', !!anonPrivate);
  const fkIdx = (await db.query(`select count(*)::int as n from pg_indexes where schemaname = 'public' and indexname in ('admin_audit_logs_actor_idx','contact_messages_user_idx','learning_roadmaps_occupation_idx','profiles_country_idx')`)).rows[0].n;
  check('foreign-key indexes exist', fkIdx === 4);

  await db.end();
}

try {
  await main();
} catch (e) {
  console.error('\nFatal:', e.message);
  failures.push('fatal');
} finally {
  await pg.stop().catch(() => {});
  rmSync(dataDir, { recursive: true, force: true });
}

console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
