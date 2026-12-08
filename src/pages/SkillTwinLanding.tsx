import { Fragment, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { Database, FileLock2, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePageMeta } from '@/hooks/usePageMeta';
import { products } from '@/lib/site';
import { LinkButton } from '@/components/ui/Button';
import { CoreFallback } from '@/components/three/CoreFallback';
import { FeatureGlyph } from '@/components/sections/FeatureGlyph';
import { useCinema } from '@/hooks/useCinema';
import { FilmIntro } from '@/components/cinema/FilmIntro';
import { FilmFrame } from '@/components/cinema/FilmFrame';
import { WarpField } from '@/components/cinema/WarpField';
import { Portal } from '@/components/cinema/Portal';
import { Chapter } from '@/components/cinema/Chapter';
import { PricingTable } from '@/components/billing/PricingTable';
import { usePlans } from '@/features/billing/api';

const skilltwin = products.find((p) => p.slug === 'skilltwin')!;

// Anchor ids used by links elsewhere on the site
const anchors = ['assessment', 'skills', 'simulator', 'roadmaps', 'assistant', 'resume', 'gaps', 'progress'];

const groups = [
  {
    title: 'Understand where you stand',
    body: 'SkillTwin starts with you: your education, the skills you have and how well you know them, and what you want next.',
    features: [0, 1, 6],
  },
  {
    title: 'Choose where to go',
    body: 'Compare paths with real skill requirements instead of job-title guesswork.',
    features: [2],
  },
  {
    title: 'Get there, step by step',
    body: 'A plan sized to your week, an assistant that knows it, and progress you can see.',
    features: [3, 4, 7],
  },
  {
    title: 'Present yourself well',
    body: 'Your résumé, read the way a careful reviewer would.',
    features: [5],
  },
];

const limits = [
  { label: 'AI career assessments', value: '2 a month' },
  { label: 'Career simulator insights', value: '5 a month' },
  { label: 'Learning roadmaps generated', value: '1 a month' },
  { label: 'Assistant messages', value: '30 a month' },
  { label: 'Résumé analyses', value: '1 a month' },
];

export default function SkillTwinLanding() {
  const { user } = useAuth();
  const plans = usePlans();
  const navigate = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  useCinema(root, [], { delay: 0.1 });
  usePageMeta({
    title: 'SkillTwin AI — Your AI-powered career operating system',
    description: skilltwin.description,
  });

  return (
    <div ref={root}>
      <FilmFrame />
      <WarpField tint="200 190 255" />
      <FilmIntro
        length="short"
        tagline="Your AI-powered career operating system."
        title={<span className="font-display text-[1.35em] font-semibold tracking-[-0.03em] text-white">SkillTwin AI</span>}
      />
      <section className="relative overflow-hidden pb-24 pt-36 md:pb-32 md:pt-44" data-scene-name="Opening" data-scene-tone="167 139 250">
        <CoreFallback className="cine-drift pointer-events-none absolute -right-24 top-10 h-[520px] w-[520px] opacity-50 md:right-[4vw] md:top-24 md:opacity-80" />
        <div className="container-k relative">
          <p data-cine className="text-sm text-fog">
            <Link to="/#products" className="hover:text-ink">
              Kurova AI products
            </Link>
          </p>
          <h1 data-cine-title className="mt-5 max-w-4xl font-display text-[clamp(3rem,9vw,7rem)] font-semibold leading-[0.92] tracking-[-0.045em]">
            SkillTwin AI
          </h1>
          <p data-cine className="mt-5 max-w-2xl font-display text-[clamp(1.4rem,2.6vw,2rem)] leading-tight text-lumen-soft">{skilltwin.positioning}</p>
          <p data-cine className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">{skilltwin.description}</p>
          <div data-cine className="mt-10 flex flex-wrap gap-3">
            {user ? (
              <LinkButton to="/app" size="lg">
                Open your dashboard
              </LinkButton>
            ) : (
              <>
                <LinkButton to="/skilltwin/signup" size="lg">
                  Create a free account
                </LinkButton>
                <LinkButton to="/skilltwin/signin" size="lg" variant="secondary">
                  Sign in
                </LinkButton>
              </>
            )}
          </div>
        </div>
      </section>

      <Portal caption="Entering SkillTwin" tone="167 139 250" />

      {groups.map((g, n) => (
        <Fragment key={g.title}>
          <Chapter number={n + 1} scene={g.title} tone={CHAPTER_TONES[n % CHAPTER_TONES.length]!} title={g.title} line={g.body} />
          <section className="relative py-20 md:py-28" aria-label={g.title} data-scene-name={g.title} data-scene-tone={CHAPTER_TONES[n % CHAPTER_TONES.length]}>
            <div data-shot className="container-k grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 data-cine-title className="font-display text-3xl font-medium tracking-[-0.02em] md:text-4xl lg:sticky lg:top-28">{g.title}</h2>
                <p data-cine className="mt-4 max-w-sm leading-relaxed text-fog">{g.body}</p>
              </div>
              <div data-wipe className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:col-span-8">
                {g.features.map((i) => {
                  const f = skilltwin.features[i]!;
                  return (
                    <article
                      key={f.title}
                      id={anchors[i]}
                      className={`scroll-mt-28 bg-void p-7 md:p-8 ${g.features.length === 1 ? 'sm:col-span-2' : ''} ${g.features.length === 3 && i === g.features[2] ? 'sm:col-span-2' : ''}`}
                    >
                      <FeatureGlyph index={i} className="h-20 w-full max-w-44" />
                      <h3 className="mt-6 font-display text-xl font-medium">{f.title}</h3>
                      <p className="mt-2 max-w-prose leading-relaxed text-fog">{f.detail}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        </Fragment>
      ))}

      <section id="pricing" className="border-t border-line py-24 md:py-32" data-scene-name="Plans" data-scene-tone="242 166 90">
        <div data-shot className="container-k">
          <div className="mx-auto max-w-2xl text-center">
            <h2 data-cine-title className="font-display text-3xl font-medium tracking-[-0.02em] md:text-4xl">Start free. Go further when you need to.</h2>
            <p className="mt-4 leading-relaxed text-fog">
              Every plan includes every SkillTwin AI feature. Paid plans add more monthly AI credits and start with a 7-day free trial.
            </p>
          </div>
          <div className="mt-12">
            {plans.data?.length ? (
              <PricingTable plans={plans.data} signedIn={!!user} onChoose={(id) => navigate(`/app/billing?plan=${id}`)} />
            ) : (
              <dl className="mx-auto max-w-xl divide-y divide-line rounded-lg border border-line">
                {limits.map((l) => (
                  <div key={l.label} className="flex items-baseline justify-between gap-6 px-6 py-4">
                    <dt className="text-fog">{l.label}</dt>
                    <dd className="font-display text-lg text-ink">{l.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-line py-24 md:py-32" data-scene-name="Your data" data-scene-tone="52 211 153">
        <div data-shot className="container-k">
          <h2 data-cine-title className="max-w-2xl font-display text-3xl font-medium tracking-[-0.02em] md:text-4xl">Your career data stays yours</h2>
          <ul className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { Icon: ShieldCheck, title: 'Isolated by design', body: 'Row-level security means your account can read only your own records.' },
              { Icon: FileLock2, title: 'Private résumé storage', body: 'Files live in a private bucket, in a folder only you can access.' },
              { Icon: KeyRound, title: 'No keys in the browser', body: 'AI calls run on our servers. Provider keys never reach your device.' },
              { Icon: Database, title: 'Delete when you want', body: 'Remove résumés, conversations and skills from the app at any time.' },
            ].map(({ Icon, title, body }) => (
              <li key={title} data-cine>
                <Icon className="size-5 text-lumen" aria-hidden />
                <h3 className="mt-4 font-display text-lg font-medium">{title}</h3>
                <p className="mt-2 leading-relaxed text-fog">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-line py-24 md:py-32" data-scene-name="Begin" data-scene-tone="45 212 191">
        <div data-shot className="container-k flex flex-col items-start gap-8 md:flex-row md:items-end md:justify-between">
          <h2 data-cine-title className="max-w-2xl font-display text-[clamp(2rem,5vw,3.5rem)] font-medium leading-[1.02] tracking-[-0.03em]">
            Build your twin in five minutes.
          </h2>
          <LinkButton to={user ? '/app' : '/skilltwin/signup'} size="lg">
            {user ? 'Open your dashboard' : 'Create a free account'}
          </LinkButton>
        </div>
      </section>
    </div>
  );
}

const CHAPTER_TONES = ['45 212 191', '56 189 248', '242 166 90', '167 139 250'];
