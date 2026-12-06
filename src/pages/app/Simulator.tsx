import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Check, Compass, Plus, Search, Sparkles, Target, X } from 'lucide-react';
import {
  useCareerProfile,
  useMarketData,
  useOccupations,
  useReadinessBreakdown,
  useReadinessScores,
  useRunSimulation,
  useSetTarget,
  useSimulations,
  type ApiError,
} from '@/features/skilltwin/api';
import type { SimulationInsight } from '@/features/skilltwin/types';
import type { OccupationCategory, OccupationRow } from '@/types/database';
import { cn, errorMessage, formatDate, formatRelative } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Notice, PanelSkeleton, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { AiBadge, Chip, LevelBar, PageHeader, Panel, ReadinessRing, levelText } from '@/components/skilltwin/Kit';

const categoryNames: Record<OccupationCategory, string> = {
  engineering: 'Engineering',
  'data-ai': 'Data & AI',
  design: 'Design',
  product: 'Product',
  business: 'Business',
  marketing: 'Marketing',
  security: 'Security',
  infrastructure: 'Infrastructure',
};

export default function Simulator() {
  const occupations = useOccupations();
  const career = useCareerProfile();
  const simulations = useSimulations();
  const runSim = useRunSimulation();
  const setTarget = useSetTarget();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();

  const initial = useMemo(() => {
    const fromUrl = params.get('compare')?.split(',').filter(Boolean) ?? [];
    return fromUrl.slice(0, 3);
  }, [params]);
  const [picked, setPicked] = useState<string[]>(initial);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<OccupationCategory | 'all'>('all');
  const [insightId, setInsightId] = useState<string | null>(null);

  // Default comparison: target role + first preferred catalog paths
  const effective = useMemo(() => {
    if (picked.length) return picked;
    const ids: string[] = [];
    if (career.data?.target_occupation_id) ids.push(career.data.target_occupation_id);
    for (const slug of career.data?.preferred_paths ?? []) {
      const o = occupations.data?.find((x) => x.slug === slug);
      if (o && !ids.includes(o.id)) ids.push(o.id);
    }
    return ids.slice(0, 3);
  }, [picked, career.data, occupations.data]);

  const scores = useReadinessScores(effective);
  const byId = useMemo(() => new Map((occupations.data ?? []).map((o) => [o.id, o])), [occupations.data]);
  const comparing = effective.map((id) => byId.get(id)).filter(Boolean) as OccupationRow[];

  const filtered = (occupations.data ?? []).filter(
    (o) => (category === 'all' || o.category === category) && (!query || o.title.toLowerCase().includes(query.toLowerCase())),
  );

  const toggle = (id: string) => {
    const base = picked.length ? picked : effective;
    if (base.includes(id)) setPicked(base.filter((x) => x !== id));
    else if (base.length < 3) setPicked([...base, id]);
    else toast({ tone: 'info', title: 'Compare up to three careers', body: 'Remove one to add another.' });
  };

  const insightSim = (simulations.data ?? []).find((s) => s.id === insightId) ?? null;
  const latestMatching = (simulations.data ?? []).find((s) => s.occupation_ids.length === effective.length && s.occupation_ids.every((id) => effective.includes(id)));
  const shownSim = insightSim ?? latestMatching ?? null;
  const insight = shownSim?.insight as SimulationInsight | null;

  const onInsight = () =>
    runSim.mutate(effective, {
      onSuccess: (res) => {
        setInsightId(res.simulation.id);
        toast({ tone: 'success', title: 'AI comparison ready' });
      },
    });

  if (occupations.isPending || career.isPending) return <Spinner label="Loading careers" />;
  if (occupations.isError) return <ErrorState error={occupations.error} onRetry={() => occupations.refetch()} />;

  return (
    <>
      <PageHeader
        title="Career simulator"
        description="Pick up to three careers. Readiness is calculated from your skills against what each role needs; the AI then explains the trade-offs."
      />

      <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          {comparing.length === 0 ? (
            <EmptyState icon={<Compass className="size-6" />} title="Choose careers to compare" body="Select up to three roles from the list." />
          ) : (
            <div className={cn('grid gap-4', comparing.length === 1 ? '' : comparing.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3')}>
              {comparing.map((o) => (
                <CareerColumn
                  key={o.id}
                  occupation={o}
                  score={scores.data?.find((s) => s.occupation_id === o.id)}
                  loading={scores.isLoading}
                  isTarget={career.data?.target_occupation_id === o.id}
                  onRemove={() => toggle(o.id)}
                  onTarget={() =>
                    setTarget.mutate(o.id, {
                      onSuccess: () => toast({ tone: 'success', title: `${o.title} is now your target role` }),
                      onError: (e) => toast({ tone: 'error', title: 'Could not set the target role', body: errorMessage(e) }),
                    })
                  }
                  onRoadmap={() => navigate(`/app/roadmap?occupation=${o.id}`)}
                />
              ))}
            </div>
          )}

          {comparing.length > 0 && (
            <Panel
              ai
              title="AI comparison"
              action={insight ? <AiBadge model={shownSim?.model} /> : undefined}
            >
              {runSim.isPending ? (
                <Notice tone="ai">Comparing these careers against your profile…</Notice>
              ) : insight ? (
                <div className="space-y-5">
                  <p className="font-display text-lg leading-snug text-ink">{insight.headline}</p>
                  <div className="grid gap-4 md:grid-cols-3">
                    {insight.careers.map((c) => {
                      const o = occupations.data?.find((x) => x.slug === c.occupation_slug);
                      return (
                        <div key={c.occupation_slug} className="rounded-md border border-line bg-void/60 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-display text-base">{o?.title ?? c.occupation_slug}</p>
                            <Chip tone={c.effort === 'low' ? 'lumen' : c.effort === 'high' ? 'ember' : 'neutral'} className="shrink-0">
                              {c.effort} effort
                            </Chip>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-fog">{c.summary}</p>
                          <p className="mt-3 text-xs font-medium text-white/80">To get there</p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-fog">
                            {c.learning_requirements.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                          <p className="mt-3 text-xs leading-relaxed text-mist">{c.effort_reason}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="rounded-md border border-lumen/25 bg-lumen/[0.06] p-4">
                    <p className="text-xs font-medium text-lumen-soft">Recommendation</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/85">{insight.recommendation}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs text-mist">
                    <span>Generated {formatRelative(shownSim!.created_at)}</span>
                    <Button size="sm" variant="ghost" onClick={onInsight} loading={runSim.isPending}>
                      Regenerate
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-start gap-3">
                  <p className="text-sm text-fog">Get a written comparison of these careers for you: effort, what to learn and which to prioritise.</p>
                  <Button variant="ai" onClick={onInsight} loading={runSim.isPending} icon={<Sparkles className="size-4" />}>
                    Generate AI comparison
                  </Button>
                </div>
              )}
              {runSim.isError && (
                <Notice tone="warn" className="mt-4">
                  {(runSim.error as ApiError).code === 'limit_reached' ? errorMessage(runSim.error) : `The comparison did not run: ${errorMessage(runSim.error)}`}
                </Notice>
              )}
            </Panel>
          )}

          {(simulations.data ?? []).length > 0 && (
            <Panel title="Previous comparisons">
              <ul className="divide-y divide-line">
                {(simulations.data ?? []).map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="text-sm text-white/85">{s.occupation_ids.map((id) => byId.get(id)?.title ?? 'Removed role').join(' vs ')}</span>
                    <span className="flex items-center gap-3">
                      <span className="text-xs text-mist">{formatDate(s.created_at)}</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setPicked(s.occupation_ids);
                          setInsightId(s.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Open
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <aside className="order-first 2xl:sticky 2xl:top-8 2xl:order-none 2xl:self-start">
          <Panel title="Careers">
            <label className="relative block">
              <span className="sr-only">Search careers</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mist" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search careers"
                className="h-10 w-full rounded-md border border-line-strong bg-white/[0.03] pl-9 pr-3 text-sm placeholder:text-mist focus:border-ember/70 focus:outline-none"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(['all', ...Object.keys(categoryNames)] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => setCategory(c as OccupationCategory | 'all')}
                  className={cn('rounded-full border px-2.5 py-1 text-xs', category === c ? 'border-ember/60 bg-ember/10 text-ember-soft' : 'border-line-strong text-fog hover:text-ink')}
                >
                  {c === 'all' ? 'All' : categoryNames[c as OccupationCategory]}
                </button>
              ))}
            </div>
            <ul className="mt-4 flex flex-wrap gap-1.5 2xl:block 2xl:max-h-[28rem] 2xl:space-y-1 2xl:overflow-y-auto 2xl:pr-1 scrollbar-thin">
              {filtered.map((o) => {
                const on = effective.includes(o.id);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(o.id)}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors 2xl:w-full 2xl:border-transparent',
                        on ? 'border-ember/40 bg-ember/10 text-ink' : 'border-line-strong text-fog hover:bg-white/[0.04] hover:text-ink',
                      )}
                    >
                      <span>{o.title}</span>
                      {on ? <Check className="size-4 text-ember" aria-hidden /> : <Plus className="size-4 opacity-50" aria-hidden />}
                    </button>
                  </li>
                );
              })}
              {filtered.length === 0 && <li className="px-3 py-2 text-sm text-mist">No careers match.</li>}
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}

function CareerColumn({
  occupation,
  score,
  loading,
  isTarget,
  onRemove,
  onTarget,
  onRoadmap,
}: {
  occupation: OccupationRow;
  score?: { score: number | null; skills_met: number; skills_total: number; core_met: number; core_total: number };
  loading: boolean;
  isTarget: boolean;
  onRemove: () => void;
  onTarget: () => void;
  onRoadmap: () => void;
}) {
  const breakdown = useReadinessBreakdown(occupation.id);
  const market = useMarketData(occupation.id);
  const latestSalary = market.data?.salaries[0];

  return (
    <article className="flex flex-col rounded-lg border border-line bg-surface/70 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-medium">{occupation.title}</h2>
          {isTarget && (
            <Chip tone="ember" className="mt-1.5">
              Your target
            </Chip>
          )}
        </div>
        <button type="button" onClick={onRemove} className="rounded-sm p-1 text-mist hover:bg-white/5 hover:text-ink" aria-label={`Remove ${occupation.title} from comparison`}>
          <X className="size-4" />
        </button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-fog">{occupation.summary}</p>

      <div className="mt-5 flex items-center gap-4">
        {loading ? <Spinner label="" /> : <ReadinessRing value={score?.score ?? 0} size={84} label={`Readiness for ${occupation.title}`} />}
        <p className="text-xs leading-relaxed text-fog">
          {score?.core_met ?? 0}/{score?.core_total ?? 0} core skills ready
          <br />
          {score?.skills_met ?? 0}/{score?.skills_total ?? 0} skills overall
        </p>
      </div>

      <h3 className="mt-6 flex items-baseline justify-between text-xs font-medium text-white/80">
        Required skills
        <span className="font-normal text-mist">
          <span className="mr-1 inline-block size-1.5 rounded-full bg-ember align-middle" aria-hidden />
          core · you → needed (1–5)
        </span>
      </h3>
      {breakdown.isPending ? (
        <PanelSkeleton rows={4} />
      ) : breakdown.isError ? (
        <ErrorState error={breakdown.error} onRetry={() => breakdown.refetch()} />
      ) : (
        <ul className="mt-3 space-y-3">
          {(breakdown.data ?? []).map((b) => (
            <li key={b.skill_id}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className={cn('min-w-0 truncate', b.importance === 'core' ? 'text-ink' : 'text-fog')} title={b.skill_name}>
                  {b.importance === 'core' && <span className="mr-1.5 inline-block size-1.5 rounded-full bg-ember align-middle" aria-hidden />}
                  {b.skill_name}
                  {b.importance === 'core' && <span className="sr-only"> (core skill)</span>}
                </span>
                <span
                  className={cn('shrink-0 whitespace-nowrap', b.gap === 0 ? 'text-lumen-soft' : 'text-mist')}
                  title={b.gap === 0 ? undefined : `${levelText(b.user_level)} now, ${levelText(b.required_level)} needed`}
                >
                  {b.gap === 0 ? 'Ready' : `${b.user_level} → ${b.required_level}`}
                </span>
              </div>
              <div className="mt-1.5">
                <LevelBar have={b.user_level} need={b.required_level} compact />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 rounded-md border border-line p-3 text-xs leading-relaxed">
        {market.isPending ? (
          <span className="text-mist">Checking market data…</span>
        ) : latestSalary ? (
          <>
            <p className="text-white/80">
              Median pay: {new Intl.NumberFormat(undefined, { style: 'currency', currency: latestSalary.currency, maximumFractionDigits: 0 }).format(latestSalary.median)} per {latestSalary.period} ({latestSalary.country_code}, {latestSalary.experience_band})
            </p>
            <p className="mt-1 text-mist">
              Source:{' '}
              {latestSalary.source_url ? (
                <a href={latestSalary.source_url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
                  {latestSalary.source_name}
                </a>
              ) : (
                latestSalary.source_name
              )}
              , {formatDate(latestSalary.as_of)}
            </p>
          </>
        ) : (
          <span className="text-mist">No verified salary or demand data for this role yet. SkillTwin only shows market figures that come from a cited source.</span>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2 pt-1">
        {!isTarget && (
          <Button size="sm" variant="secondary" onClick={onTarget} icon={<Target className="size-3.5" />}>
            Set as target
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={onRoadmap}>
          Build roadmap
        </Button>
      </div>
    </article>
  );
}
