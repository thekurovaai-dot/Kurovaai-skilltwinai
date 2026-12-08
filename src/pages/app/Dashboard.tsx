import { useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, BrainCircuit, CircleCheck, CircleDashed, CircleDot, MessageSquare, Route as RouteIcon } from 'lucide-react';
import {
  useActiveRoadmap,
  useActivity,
  useAssessments,
  useCareerProfile,
  useConversations,
  useProfile,
  useReadinessScores,
  useRunAssessment,
  useSkillCatalog,
  useSkills,
  useUsage,
} from '@/features/skilltwin/api';
import { asArray, usageLabels, type PlanLimits, type RecommendedPath } from '@/features/skilltwin/types';
import type { ActivityEvent, SkillCategory } from '@/types/database';
import { cn, errorMessage, formatRelative } from '@/lib/utils';
import { Button, LinkButton } from '@/components/ui/Button';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { AiBadge, Chip, PageHeader, Panel, ReadinessRing } from '@/components/skilltwin/Kit';

const categoryLabels: Record<SkillCategory, string> = {
  technical: 'Technical',
  data: 'Data',
  ai: 'AI',
  design: 'Design',
  product: 'Product',
  business: 'Business',
  communication: 'Communication',
  leadership: 'Leadership',
};

const activityText: Record<ActivityEvent, string> = {
  signed_up: 'Created your account',
  onboarding_completed: 'Completed your career profile',
  profile_updated: 'Updated your profile',
  skills_updated: 'Updated your skills',
  assessment_completed: 'Ran an AI career assessment',
  simulation_run: 'Compared careers in the simulator',
  roadmap_generated: 'Generated a learning roadmap',
  milestone_completed: 'Completed a milestone',
  resume_uploaded: 'Uploaded a résumé',
  resume_analyzed: 'Analysed a résumé',
  assistant_conversation_started: 'Started a conversation with the assistant',
  subscription_started: 'Started a paid plan',
  subscription_canceled: 'Cancelled the paid plan',
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const profile = useProfile();
  const career = useCareerProfile();
  const skills = useSkills();
  const skillCatalog = useSkillCatalog();
  const assessments = useAssessments();
  const roadmap = useActiveRoadmap();
  const conversations = useConversations();
  const activity = useActivity(8);
  const usage = useUsage();
  const runAssessment = useRunAssessment();
  const { toast } = useToast();

  const target = career.data?.target ?? null;
  const readiness = useReadinessScores(target ? [target.id] : []);
  const score = readiness.data?.[0];
  const latest = assessments.data?.[0];
  const firstName = profile.data?.full_name?.split(/\s+/)[0];

  const skillStats = useMemo(() => {
    const list = skills.data ?? [];
    const catOf = new Map((skillCatalog.data ?? []).map((c) => [c.id, c.category]));
    const byCat = new Map<string, number>();
    for (const s of list) {
      const cat = (s.skill_id && catOf.get(s.skill_id)) || 'other';
      byCat.set(cat, (byCat.get(cat) ?? 0) + 1);
    }
    const avg = list.length ? list.reduce((n, s) => n + s.proficiency, 0) / list.length : 0;
    const advanced = list.filter((s) => s.proficiency >= 4).length;
    const categories = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
    return { count: list.length, avg, advanced, top: list.slice(0, 5), categories };
  }, [skills.data, skillCatalog.data]);

  const milestones = roadmap.data?.milestones ?? [];
  const done = milestones.filter((m) => m.status === 'completed').length;
  const progress = milestones.length ? Math.round((done / milestones.length) * 100) : 0;
  const upcoming = milestones.filter((m) => m.status !== 'completed').slice(0, 3);

  const limits = (usage.data?.plan?.limits ?? {}) as PlanLimits;
  const rowFor = (feature: string) => usage.data?.usage.find((u) => u.feature === feature && u.period === (limits[feature]?.period ?? 'day'));
  const usedFor = (feature: string) => rowFor(feature)?.used ?? 0;
  // The server's quota wins (it already applies the trial's 25%); before the first use, work it out the same way.
  const quotaFor = (feature: string) =>
    rowFor(feature)?.quota ?? (usage.data?.subscription?.status === 'trialing' ? Math.max(1, Math.ceil((limits[feature]?.limit ?? 0) * 0.25)) : (limits[feature]?.limit ?? 0));

  const onRun = () =>
    runAssessment.mutate(undefined, {
      onSuccess: () => toast({ tone: 'success', title: 'Assessment ready', body: 'Your strengths, gaps and recommended paths are updated.' }),
      onError: (e) => toast({ tone: 'error', title: 'The assessment did not run', body: errorMessage(e) }),
    });

  return (
    <>
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description={target ? `Working toward ${target.title}.` : 'Set a target role to measure your readiness.'}
        actions={
          <Button variant="ai" onClick={onRun} loading={runAssessment.isPending} icon={<BrainCircuit className="size-4" />}>
            {latest ? 'Re-run assessment' : 'Run AI assessment'}
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Career readiness */}
        <Panel title="Career readiness" action={<Link to="/app/simulator" className="text-xs text-fog hover:text-ink">Compare roles</Link>}>
          {career.isPending || readiness.isLoading ? (
            <PanelSkeleton />
          ) : readiness.isError ? (
            <ErrorState error={readiness.error} onRetry={() => readiness.refetch()} />
          ) : target ? (
            <div className="flex items-center gap-5">
              <ReadinessRing value={score?.score ?? 0} label={`Readiness for ${target.title}`} />
              <div>
                <p className="font-display text-lg text-ink">{target.title}</p>
                <p className="mt-1 text-sm text-fog">
                  {score?.core_met ?? 0} of {score?.core_total ?? 0} core skills and {score?.skills_met ?? 0} of {score?.skills_total ?? 0} skills overall at the level the role needs.
                </p>
              </div>
            </div>
          ) : (
            <EmptyState title="No target role yet" body="Pick the role you are aiming for and SkillTwin will measure how ready you are." action={<LinkButton to="/app/simulator" size="sm">Choose a role</LinkButton>} />
          )}
        </Panel>

        {/* Skill intelligence */}
        <Panel title="Skill intelligence" action={<Link to="/app/skills" className="text-xs text-fog hover:text-ink">Manage skills</Link>}>
          {skills.isPending ? (
            <PanelSkeleton />
          ) : skills.isError ? (
            <ErrorState error={skills.error} onRetry={() => skills.refetch()} />
          ) : skillStats.count === 0 ? (
            <EmptyState title="No skills yet" body="Add your skills so SkillTwin can map your strengths." action={<LinkButton to="/app/skills" size="sm">Add skills</LinkButton>} />
          ) : (
            <>
              <dl className="grid grid-cols-3 gap-3">
                <div>
                  <dt className="text-xs text-mist">Skills</dt>
                  <dd className="font-display text-2xl text-ink">{skillStats.count}</dd>
                </div>
                <div>
                  <dt className="text-xs text-mist">Advanced+</dt>
                  <dd className="font-display text-2xl text-ink">{skillStats.advanced}</dd>
                </div>
                <div>
                  <dt className="text-xs text-mist">Average</dt>
                  <dd className="font-display text-2xl text-ink">{skillStats.avg.toFixed(1)}<span className="text-sm text-mist">/5</span></dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Skills by category">
                {skillStats.categories.map(([cat, n]) => (
                  <Chip key={cat}>
                    {categoryLabels[cat as SkillCategory] ?? 'Other'} · {n}
                  </Chip>
                ))}
              </div>
              <ul className="mt-5 space-y-2.5">
                {skillStats.top.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 text-sm">
                    <span className="w-32 shrink-0 truncate text-white/85">{s.name}</span>
                    <span className="h-1.5 flex-1 rounded-full bg-white/[0.07]">
                      <span className="block h-full rounded-full bg-ember" style={{ width: `${(s.proficiency / 5) * 100}%` }} />
                    </span>
                    <span className="w-6 text-right text-xs text-mist">{s.proficiency}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        {/* Learning progress */}
        <Panel title="Learning progress" action={<Link to="/app/roadmap" className="text-xs text-fog hover:text-ink">Open roadmap</Link>}>
          {roadmap.isPending ? (
            <PanelSkeleton />
          ) : roadmap.isError ? (
            <ErrorState error={roadmap.error} onRetry={() => roadmap.refetch()} />
          ) : !roadmap.data ? (
            <EmptyState
              title="No roadmap yet"
              body="Generate a learning plan sized to the hours you have each week."
              action={<LinkButton to="/app/roadmap" size="sm" icon={<RouteIcon className="size-4" />}>Build a roadmap</LinkButton>}
            />
          ) : (
            <>
              <p className="truncate text-sm text-white/85">{roadmap.data.title}</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-2 flex-1 rounded-full bg-white/[0.07]" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Roadmap progress">
                  <div className="h-full rounded-full bg-ember transition-[width] duration-700" style={{ width: `${progress}%` }} />
                </div>
                <span className="font-display text-lg">{progress}%</span>
              </div>
              <p className="mt-1 text-xs text-mist">
                {done} of {milestones.length} milestones completed
              </p>
              {upcoming.length > 0 ? (
                <ul className="mt-5 space-y-2.5">
                  {upcoming.map((m) => (
                    <li key={m.id} className="flex items-start gap-2.5 text-sm">
                      {m.status === 'in_progress' ? <CircleDot className="mt-0.5 size-4 shrink-0 text-ember" aria-label="In progress" /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-mist" aria-label="Not started" />}
                      <span className="text-white/85">{m.title}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-5 flex items-center gap-2 text-sm text-success">
                  <CircleCheck className="size-4" aria-hidden /> Every milestone is complete.
                </p>
              )}
            </>
          )}
        </Panel>

        {/* Career recommendations */}
        <Panel ai className="lg:col-span-2" title="Career recommendations" action={latest ? <AiBadge model={latest.model} /> : undefined}>
          {assessments.isPending ? (
            <PanelSkeleton rows={4} />
          ) : assessments.isError ? (
            <ErrorState error={assessments.error} onRetry={() => assessments.refetch()} />
          ) : !latest ? (
            <EmptyState
              title="No assessment yet"
              body="Run an AI career assessment to see your strengths, gaps and the paths that suit you."
              action={
                <Button variant="ai" size="sm" onClick={onRun} loading={runAssessment.isPending}>
                  Run AI assessment
                </Button>
              }
            />
          ) : (
            <>
              <p className="text-sm leading-relaxed text-white/85">{latest.summary}</p>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {asArray<RecommendedPath>(latest.recommended_paths).map((p) => (
                  <li key={p.title} className="rounded-md border border-line bg-void/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-display text-base text-ink">{p.title}</p>
                      <Chip tone={p.fit_level === 'strong' ? 'lumen' : p.fit_level === 'good' ? 'neutral' : 'ember'}>{p.fit_level} fit</Chip>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-fog">{p.fit_reason}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between text-xs text-mist">
                <span>Assessed {formatRelative(latest.created_at)}</span>
                <Link to="/app/assessment" className="inline-flex items-center gap-1 text-fog hover:text-ink">
                  Full assessment <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </>
          )}
        </Panel>

        {/* Recent conversations */}
        <Panel title="Recent AI conversations" action={<Link to="/app/assistant" className="text-xs text-fog hover:text-ink">Open assistant</Link>}>
          {conversations.isPending ? (
            <PanelSkeleton />
          ) : conversations.isError ? (
            <ErrorState error={conversations.error} onRetry={() => conversations.refetch()} />
          ) : (conversations.data ?? []).length === 0 ? (
            <EmptyState title="No conversations yet" body="Ask the assistant anything about your career." action={<LinkButton to="/app/assistant" size="sm" variant="ai" icon={<MessageSquare className="size-4" />}>Ask the assistant</LinkButton>} />
          ) : (
            <ul className="space-y-1">
              {(conversations.data ?? []).slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link to={`/app/assistant/${c.id}`} className="flex items-center justify-between gap-3 rounded-md px-2 py-2 text-sm hover:bg-white/[0.04]">
                    <span className="truncate text-white/85">{c.title}</span>
                    <span className="shrink-0 text-xs text-mist">{formatRelative(c.last_message_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Activity */}
        <Panel title="Recent activity" className="lg:col-span-2">
          {activity.isPending ? (
            <PanelSkeleton />
          ) : activity.isError ? (
            <ErrorState error={activity.error} onRetry={() => activity.refetch()} />
          ) : (
            <ol className="space-y-3">
              {(activity.data ?? []).map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="text-white/85">{activityText[a.event_type] ?? a.event_type}</span>
                  <span className="shrink-0 text-xs text-mist">{formatRelative(a.created_at)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        {/* Usage */}
        <Panel title={usage.data?.plan ? `${usage.data.plan.name} plan · this month` : 'Plan usage'}>
          {usage.isPending ? (
            <PanelSkeleton />
          ) : usage.isError ? (
            <ErrorState error={usage.error} onRetry={() => usage.refetch()} />
          ) : (
            <ul className="space-y-3.5">
              {Object.keys(limits).map((feature) => {
                const used = usedFor(feature);
                const quota = quotaFor(feature);
                const pct = quota ? Math.min(100, (used / quota) * 100) : 0;
                return (
                  <li key={feature}>
                    <div className="flex justify-between text-xs">
                      <span className="text-fog">{usageLabels[feature] ?? feature}</span>
                      <span className={cn(used >= quota ? 'text-ember' : 'text-mist')}>
                        {used} / {quota}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 rounded-full bg-white/[0.07]">
                      <div className={cn('h-full rounded-full', used >= quota ? 'bg-ember' : 'bg-white/40')} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
              <li className="pt-1 text-xs text-mist">Credits reset on the 1st of each month.</li>
            </ul>
          )}
        </Panel>
      </div>

    </>
  );
}
