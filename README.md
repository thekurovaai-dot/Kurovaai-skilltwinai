# Kurova AI · SkillTwin AI

The Kurova AI company website and **SkillTwin AI**, an AI-powered career operating system: assessment, skill intelligence, career simulation, learning roadmaps, an AI career assistant and résumé intelligence.

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 8, TanStack Query |
| 3D and motion | Three.js, React Three Fiber, Drei, GSAP + ScrollTrigger, Motion |
| Backend | Supabase: Postgres with Row Level Security, Auth, Storage, Edge Functions (Deno) |
| AI | OpenAI Responses API (structured outputs and tool calling), called only from Edge Functions |
| Hosting | Netlify (static SPA) |

---

## Quick start

```bash
npm install
cp .env.example .env.local      # add your Supabase URL and publishable key
npm run dev                     # http://localhost:5173
```

The marketing site works with no configuration. SkillTwin screens show a clear "needs its backend" message until `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set.

## Set up Supabase

You need the [Supabase CLI](https://supabase.com/docs/guides/cli) and a Supabase project.

```bash
supabase login
supabase link --project-ref YOUR-PROJECT-REF

# 1. Database: schema, RLS, functions, storage bucket and reference data
supabase db push

# 2. AI secrets (server-side only)
supabase secrets set OPENAI_API_KEY=sk-...
supabase secrets set OPENAI_MODEL=gpt-6.2-sol            # optional
supabase secrets set ALLOWED_ORIGINS=https://your-domain  # optional CORS allow-list

# 3. Edge Functions
supabase functions deploy career-assessment career-simulation generate-roadmap career-assistant analyze-resume
```

Then in the Supabase dashboard:

1. **Authentication → URL Configuration.** Set the Site URL to your domain and add these redirect URLs:
   - `https://your-domain/skilltwin/auth/callback`
   - `https://your-domain/skilltwin/reset-password`
2. **Authentication → Providers → Email.** Keep "Confirm email" on.
3. **Optional, for e-mail links that work on any device.** In the *Confirm signup* template, change the link to `{{ .SiteURL }}/skilltwin/auth/callback?token_hash={{ .TokenHash }}&type=email`. In *Reset password*, use `{{ .SiteURL }}/skilltwin/reset-password?token_hash={{ .TokenHash }}&type=recovery`. The app supports both these links and the default PKCE links.
4. **Production e-mail.** Configure custom SMTP (Authentication → SMTP Settings); the built-in sender is rate-limited.

To make someone an admin, so they can read contact-form messages and audit logs, run `update profiles set role = 'admin' where email = '...'` in the SQL editor. Every role change is written to `admin_audit_logs`.

## Deploy to Netlify

`netlify.toml` already sets the build, SPA redirects, security headers (including a CSP that allows `*.supabase.co`) and asset caching.

1. Connect the repository in Netlify.
2. Add environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_FUNCTIONS_REGION` (your project region, e.g. `ap-south-1`) and `VITE_SITE_URL` (your domain, used for canonical links, `sitemap.xml` and the social image). Optionally add `VITE_CONTACT_EMAIL` and `VITE_SOCIAL_LINKEDIN`, `VITE_SOCIAL_X`, `VITE_SOCIAL_GITHUB`, `VITE_SOCIAL_INSTAGRAM`. Footer links appear only for the values you set.
3. Add your custom domain in Netlify, then use it as the Supabase Site URL.

Never put `OPENAI_API_KEY` or the Supabase service-role key in Netlify or any `VITE_` variable.

## Environment variables

`.env.example` lists every variable with comments.

**Frontend build (public, bundled into the browser):** set these in `.env.local` and in Netlify.

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes, for SkillTwin | Project URL from Supabase → Project Settings → API |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes, for SkillTwin | The publishable key (`sb_publishable_…`). Never the secret or service-role key. `VITE_SUPABASE_ANON_KEY` (legacy anon key) is still accepted. |
| `VITE_SUPABASE_FUNCTIONS_REGION` | Recommended | Runs Edge Functions in the database's region, e.g. `ap-south-1` for Mumbai |
| `VITE_SITE_URL` | Recommended | Your domain. Used for canonical links, `sitemap.xml`, `robots.txt` and the social image URL. |
| `VITE_CONTACT_EMAIL` | Optional | Shown in the footer and contact section when set |
| `VITE_SOCIAL_LINKEDIN`, `VITE_SOCIAL_X`, `VITE_SOCIAL_GITHUB`, `VITE_SOCIAL_INSTAGRAM` | Optional | Footer social links; each one appears only when set |

**Edge Function secrets (server only):** set these with `supabase secrets set NAME=value`. Never put them in Netlify, in `.env.local`, or in a `VITE_` variable.

| Secret | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | Yes, for AI features | OpenAI API key. Without it, AI features return a clear "AI is not configured" error. |
| `OPENAI_MODEL` | Optional | Defaults to `gpt-6.2-sol` |
| `OPENAI_REASONING_EFFORT` | Optional | `low` (default), `medium` or `high` |
| `ALLOWED_ORIGINS` | Optional | Comma-separated CORS allow-list, e.g. `https://kurova.ai`. Defaults to `*`. |

Supabase injects `SUPABASE_URL` and the API keys into Edge Functions automatically: `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS` on new projects, or the legacy `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. The functions read the new keys first and fall back to the legacy ones.

---

## Architecture

```
Browser (React SPA)
 ├─ supabase-js ──► Postgres (PostgREST) ── RLS: each user sees only their own rows
 │                 └─ RPCs: complete_onboarding, occupation_readiness, occupation_readiness_scores
 ├─ supabase-js ──► Storage bucket "resumes" (private, <user_id>/<file>)
 └─ functions.invoke ──► Edge Functions (Deno)
                          ├─ verify the caller's session
                          ├─ meter usage against the plan (service role, consume_usage/refund_usage)
                          ├─ load career context with the user's own client (RLS applies)
                          ├─ call the OpenAI Responses API (strict JSON schema / tools)
                          └─ write results back with the user's client
```

### The About experience

`src/components/about/` is the homepage's cinematic About section. A pinned WebGL stage (React Three Fiber) sits under six scroll-driven scenes: the intelligence, the connection, the innovation, our vision, our ecosystem and our team. Scene anchors are `#about`, `#connection`, `#innovation`, `#vision`, `#ecosystem` and `#team`.

- `formations.ts` builds the six particle shapes once, deterministically: a folded brain, a neural network, an intelligence engine, linked systems, the Kurova mark linked to SkillTwin AI, and three interlocked rings. Every shape uses the same particle count, so particle *n* morphs between them.
- `shaders.ts` draws the particles as instanced triangles and handles morphing, mid-morph scatter, depth of field, rim light, flowing light pulses and pointer repulsion on the GPU.
- `AboutCanvas.tsx` holds the camera and composition keyframes (`scenes.ts`), floating wireframe solids and the dust field. It loads lazily, renders only while the section is on screen, and lowers particle count and resolution on slow devices.
- `AboutExperience.tsx` maps scroll position to scenes, animates the typography with GSAP, and provides the scene rail, ecosystem labels and team cards.
- Reduced-motion visitors get static scenes with crossfades. Without WebGL, or if the 3D stage fails, a static backdrop is shown and all text remains.

### Brand

The official logo is traced to vectors in `src/components/brand/logoPaths.ts` and rendered by `src/components/layout/Logo.tsx` (`Logo`, `LogoMark`, `Wordmark`, `LogoStacked`). On the dark site the navy chevron is reversed to a light tone (`tone="dark"`); `tone="light"` reproduces the original colours. The favicon switches the chevron colour with the browser's light or dark theme.

### Edge Functions

| Function | What it does | Stores to |
| --- | --- | --- |
| `career-assessment` | Strengths, improvement areas, skill gaps, recommended paths and next steps. Readiness is computed in SQL, not by the model. | `skill_assessments` |
| `career-simulation` | Compares 1–3 careers: readiness and gaps from SQL, plus a written AI comparison. | `career_simulations` |
| `generate-roadmap` | Ordered milestones with skills, hours and resources (search queries, never invented URLs). Weeks are computed from hours ÷ weekly time. Archives the previous roadmap. | `learning_roadmaps`, `roadmap_milestones` |
| `career-assistant` | Context-aware chat with read-only tools: `get_skill_gaps`, `search_occupations`, `get_roadmap_progress`, `get_latest_assessment`. | `ai_conversations`, `ai_messages` |
| `analyze-resume` | Extracts text (PDF, DOCX, TXT), pulls out evidenced skills, suggests improvements and rates 5 rubric criteria; the score is the rubric mean. | `resumes` |

All AI calls use `store: false`. System prompts go in a `developer` message, as GPT-6.2 models expect. The model is set by `OPENAI_MODEL` (default `gpt-6.2-sol`).

### Database

The migrations in `supabase/migrations/` create 23 tables: the 20 in the brief plus `skills` (a skills catalog), `career_simulations` and `contact_messages`. Highlights:

- **RLS on every table.** User data is owner-only. Reference tables are read-only. Billing and usage tables can be read by their owner and written only by the service role.
- **Column privileges.** Users cannot change their own `role`.
- **Triggers.** New users get a profile, a Free subscription and a first activity event. Free-text skills are linked to the catalog through aliases. Milestones get a `completed_at` stamp. Conversations bump `last_message_at`. Role and plan changes are audited.
- **Usage metering.** `consume_usage` and `refund_usage` are callable only by the service role, so clients cannot reset their quotas.
- **Reference data** is generated by `scripts/generate_reference_data.py`: 249 ISO countries, 66 skills with aliases, 17 occupations with their skill requirements, and the Free plan.

### No invented data

- `salary_benchmarks` and `career_demand_metrics` ship **empty**, and every row must include a `source_name`. The simulator shows market figures only when sourced data exists, together with the source and date. Otherwise it says no verified data is available.
- Readiness scores are calculated deterministically. Core skills count double:
  `score = Σ w·min(have, need)/need ÷ Σ w`.
- Required skill levels for occupations are editorial judgments on a 1–5 scale, documented in the generator script.
- Team cards show only names and roles.
- There is no payment checkout. The `subscription_plans`, `subscriptions` and `payment_transactions` tables are provider-agnostic and ready for a Stripe or Razorpay webhook that writes with the service role.

---

## Testing

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | TypeScript, strict |
| `npm test` | Unit tests: validation schemas, utilities |
| `npm run test:db` | Applies every migration to a real PostgreSQL 17 (embedded) with Supabase-style roles, then runs 58 checks: triggers, readiness maths, onboarding RPC, RLS isolation between users, role escalation, quotas, storage policies, audit log |
| `npm run check:functions` / `npm run test:functions` | Deno type-check and tests for the Edge Functions: PDF/DOCX/TXT extraction, strict schemas, the Responses API client and tool loop (stubbed `fetch`), error mapping |
| `npm run test:e2e` | Browser flow tests against an in-memory Supabase stand-in: sign-in, dashboard, assessment, simulator, roadmap, skills, assistant, résumé, profile, onboarding and contact form (see the script header for setup) |

## Project structure

```
src/
  app/            router, providers
  components/
    layout/       navbar, footer, logo, scroll manager
    sections/     homepage sections
    three/        intelligence core (R3F + GLSL), SVG fallback, scroll store
    skilltwin/    shared SkillTwin UI (panels, readiness ring, skill input)
    ui/           buttons, fields, states, toasts
  features/
    auth/         auth provider, e-mail link handling
    skilltwin/    typed queries/mutations, JSON column types
  hooks/          scroll story (GSAP), reduced motion, page meta
  lib/            env, supabase client, validation (zod), site config
  pages/          marketing pages, auth pages, app/ (SkillTwin screens)
supabase/
  migrations/     schema + RLS, storage, reference data
  functions/      five Edge Functions + _shared + tests
scripts/          reference-data generator, DB tests, UI flow tests
```

### Adding a product

Products are listed in `src/lib/site.ts` (`products`). The homepage showcase and footer render from that list, so a new product is one new entry with `status: 'live'` plus its own route. Only add products that work.

### Before launch

- Have counsel review `src/pages/Legal.tsx`. The Privacy Policy and Terms describe this system's actual data flows but are not legal advice, and the Terms do not yet name a governing law.
- Fill in the social links and contact e-mail environment variables.
- Load salary and demand data only from a cited source.
