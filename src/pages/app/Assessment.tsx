import { useState } from 'react';
import { Link } from 'react-router';
import { BrainCircuit } from 'lucide-react';
import { useAssessments, useOccupations, useRunAssessment } from '@/features/skilltwin/api';
import { asArray, type ImprovementArea, type RecommendedPath, type SkillGap, type Strength } from '@/features/skilltwin/types';
import { cn, errorMessage, formatDate } from '@/lib/utils';
import { Button, LinkButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, Notice, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { AiBadge, Chip, LevelBar, PageHeader, Panel, priorityTone, ReadinessRing } from '@/components/skilltwin/Kit';
import type { ApiError } from '@/features/skilltwin/api';

export default function Assessment() {
  const assessments = useAssessments();
  const occupations = useOccupations();
  const run = useRunAssessment();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const list = assessments.data ?? [];
  const current = list.find((a) => a.id === selectedId) ?? list[0];
  const bySlug = new Map((occupations.data ?? []).map((o) => [o.slug, o]));

  const onRun = () =>
    run.mutate(undefined, {
      onSuccess: (res) => {
        setSelectedId(res.assessment.id);
        toast({ tone: 'success', title: 'Assessment ready' });
      },
    });

  const limitHit = run.isError && (run.error as ApiError).code === 'limit_reached';

  return (
    <>
      <PageHeader
        title="AI career assessment"
        description="SkillTwin reads your profile and skills, measures readiness against your target roles, then explains your strengths, gaps and best-fit paths."
        actions={
          <Button variant="ai" onClick={onRun} loading={run.isPending} icon={<BrainCircuit className="size-4" />}>
            {list.length ? 'Run a new assessment' : 'Run my assessment'}
          </Button>
        }
      />

      {run.isPending && (
        <Notice tone="ai" className="mb-6">
          Analysing your profile. This usually takes 10 to 30 seconds.
        </Notice>
      )}
      {run.isError && (
        <Notice tone="warn" className="mb-6">
          {limitHit ? errorMessage(run.error) : `The assessment did not run: ${errorMessage(run.error)}`}
          {(run.error as ApiError).code === 'onboarding_required' && (
            <Link to="/app/onboarding" className="ml-1 underline underline-offset-2">
              Finish your profile
            </Link>
          )}
        </Notice>
      )}

      {assessments.isPending ? (
        <Panel>
          <PanelSkeleton rows={6} />
        </Panel>
      ) : assessments.isError ? (
        <ErrorState error={assessments.error} onRetry={() => assessments.refetch()} />
      ) : !current ? (
        <EmptyState
          icon={<BrainCircuit className="size-6" />}
          title="You have not run an assessment yet"
          body="It takes under a minute. You can re-run it whenever your skills or goals change."
          action={
            <Button variant="ai" onClick={onRun} loading={run.isPending}>
              Run my assessment
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Panel ai className="lg:col-span-2" title="Summary" action={<AiBadge model={current.model} />}>
            <p className="leading-relaxed text-white/85">{current.summary}</p>
            <p className="mt-4 text-xs text-mist">Assessed {formatDate(current.created_at, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
          </Panel>

          <Panel title="Readiness">
            <div className="flex items-center gap-4">
              <ReadinessRing value={current.readiness_score} size={104} />
              <p className="text-sm leading-relaxed text-fog">
                {current.readiness_score === null
                  ? 'Set a target role from the catalog to get a readiness score.'
                  : 'Measured skill by skill against your target role at the time of this assessment.'}
              </p>
            </div>
          </Panel>

          <Panel title="Strengths">
            <ul className="space-y-4">
              {asArray<Strength>(current.strengths).map((s) => (
                <li key={s.title}>
                  <p className="text-sm font-medium text-ink">{s.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-fog">{s.detail}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Areas to improve" className="lg:col-span-2">
            <ul className="space-y-4">
              {asArray<ImprovementArea>(current.improvement_areas).map((a) => (
                <li key={a.title} className="flex gap-3">
                  <Chip tone={priorityTone[a.priority]} className="mt-0.5 h-fit shrink-0 capitalize">
                    {a.priority}
                  </Chip>
                  <div>
                    <p className="text-sm font-medium text-ink">{a.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-fog">{a.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Skill gaps" className="lg:col-span-2">
            <ul className="space-y-5">
              {asArray<SkillGap>(current.skill_gaps).map((g) => (
                <li key={g.skill}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-ink">{g.skill}</span>
                    <span className="text-xs text-mist">
                      {g.current_level} → {g.target_level}
                    </span>
                  </div>
                  <div className="mt-2">
                    <LevelBar have={g.current_level} need={g.target_level} />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-fog">{g.why_it_matters}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Next steps">
            <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-white/85 marker:text-ember">
              {asArray<string>(current.next_steps).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <LinkButton to="/app/roadmap" variant="secondary" size="sm" className="mt-5">
              Turn this into a roadmap
            </LinkButton>
          </Panel>

          <Panel ai title="Recommended paths" className="lg:col-span-3">
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {asArray<RecommendedPath>(current.recommended_paths).map((p) => {
                const occ = p.occupation_slug ? bySlug.get(p.occupation_slug) : undefined;
                return (
                  <li key={p.title} className="flex flex-col rounded-md border border-line bg-void/60 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-base text-ink">{p.title}</p>
                      <Chip tone={p.fit_level === 'strong' ? 'lumen' : p.fit_level === 'stretch' ? 'ember' : 'neutral'} className="shrink-0">
                        {p.fit_level} fit
                      </Chip>
                    </div>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-fog">{p.fit_reason}</p>
                    {occ && (
                      <Link to={`/app/simulator?compare=${occ.id}`} className="mt-4 text-sm text-lumen-soft underline decoration-lumen/30 underline-offset-4 hover:decoration-lumen">
                        Simulate this career
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>

          {list.length > 1 && (
            <Panel title="Assessment history" className="lg:col-span-3">
              <ul className="flex flex-wrap gap-2">
                {list.map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(a.id)}
                      aria-pressed={a.id === current.id}
                      className={cn(
                        'rounded-md border px-3 py-2 text-left text-sm transition-colors',
                        a.id === current.id ? 'border-lumen/50 bg-lumen/10 text-ink' : 'border-line-strong text-fog hover:text-ink',
                      )}
                    >
                      {formatDate(a.created_at)}
                      {a.readiness_score !== null && <span className="ml-2 text-xs text-mist">{a.readiness_score}% ready</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
