import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { ExternalLink, RefreshCw, Route as RouteIcon } from 'lucide-react';
import {
  useActiveRoadmap,
  useCareerProfile,
  useGenerateRoadmap,
  useOccupations,
  useRestoreRoadmap,
  useRoadmapHistory,
  useUpdateMilestone,
  type ApiError,
} from '@/features/skilltwin/api';
import { asArray, type MilestoneResource } from '@/features/skilltwin/types';
import type { MilestoneStatus, RoadmapMilestoneRow } from '@/types/database';
import { cn, errorMessage, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { ErrorState, Notice, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { AiBadge, Chip, PageHeader, Panel } from '@/components/skilltwin/Kit';

const statusLabel: Record<MilestoneStatus, string> = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed' };

export default function Roadmap() {
  const roadmap = useActiveRoadmap();
  const history = useRoadmapHistory();
  const generate = useGenerateRoadmap();
  const restore = useRestoreRoadmap();
  const { toast } = useToast();
  const [showGenerator, setShowGenerator] = useState(false);
  const [params] = useSearchParams();
  const requested = params.get('occupation') ?? undefined;

  useEffect(() => {
    if (requested && roadmap.data && roadmap.data.occupation_id !== requested) setShowGenerator(true);
  }, [requested, roadmap.data]);

  if (roadmap.isPending) {
    return (
      <>
        <PageHeader title="Learning roadmap" />
        <Panel>
          <PanelSkeleton rows={6} />
        </Panel>
      </>
    );
  }
  if (roadmap.isError) return <ErrorState error={roadmap.error} onRetry={() => roadmap.refetch()} />;

  const r = roadmap.data;
  const milestones = r?.milestones ?? [];
  const done = milestones.filter((m) => m.status === 'completed').length;
  const pct = milestones.length ? Math.round((done / milestones.length) * 100) : 0;
  const hoursLeft = milestones.filter((m) => m.status !== 'completed').reduce((n, m) => n + (m.estimated_hours ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Learning roadmap"
        description={r ? r.summary : 'A personalised plan of milestones, sized to the hours you have each week.'}
        actions={
          r && !showGenerator ? (
            <Button variant="secondary" onClick={() => setShowGenerator(true)} icon={<RefreshCw className="size-4" />}>
              New roadmap
            </Button>
          ) : undefined
        }
      />

      {(!r || showGenerator) && (
        <Generator
          defaultOccupation={requested}
          hasExisting={!!r}
          pending={generate.isPending}
          error={generate.isError ? (generate.error as ApiError) : null}
          onCancel={r ? () => setShowGenerator(false) : undefined}
          onSubmit={(opts) =>
            generate.mutate(opts, {
              onSuccess: () => {
                setShowGenerator(false);
                toast({ tone: 'success', title: 'Your roadmap is ready' });
              },
            })
          }
        />
      )}

      {r && !showGenerator && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2">
              <h2 className="font-display text-2xl font-medium">{r.title}</h2>
              <AiBadge model={r.model} />
            </div>
            <ol className="relative space-y-4">
              {milestones.map((m, i) => (
                <MilestoneCard key={m.id} milestone={m} index={i} />
              ))}
            </ol>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-8 lg:self-start">
            <Panel title="Progress">
              <p className="font-display text-4xl">{pct}%</p>
              <div className="mt-3 h-2 rounded-full bg-white/[0.07]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Roadmap progress">
                <div className="h-full rounded-full bg-ember transition-[width] duration-700" style={{ width: `${pct}%` }} />
              </div>
              <dl className="mt-5 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-fog">Milestones done</dt>
                  <dd>
                    {done} / {milestones.length}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fog">Hours remaining</dt>
                  <dd>{hoursLeft}</dd>
                </div>
                {r.weekly_hours && (
                  <div className="flex justify-between">
                    <dt className="text-fog">Your pace</dt>
                    <dd>{r.weekly_hours} h / week</dd>
                  </div>
                )}
                {r.weekly_hours && hoursLeft > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-fog">Weeks left at that pace</dt>
                    <dd>{Math.ceil(hoursLeft / r.weekly_hours)}</dd>
                  </div>
                )}
              </dl>
            </Panel>
            {(history.data ?? []).length > 0 && (
              <Panel title="Earlier roadmaps">
                <ul className="space-y-3">
                  {(history.data ?? []).map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate text-white/85">{h.target_role}</span>
                        <span className="text-xs text-mist">{formatDate(h.created_at)}</span>
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={restore.isPending && restore.variables === h.id}
                        onClick={() =>
                          restore.mutate(h.id, {
                            onSuccess: () => toast({ tone: 'success', title: 'Roadmap restored' }),
                            onError: (e) => toast({ tone: 'error', title: 'Could not restore the roadmap', body: errorMessage(e) }),
                          })
                        }
                      >
                        Restore
                      </Button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

function Generator({
  defaultOccupation,
  hasExisting,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  defaultOccupation?: string;
  hasExisting: boolean;
  pending: boolean;
  error: ApiError | null;
  onSubmit: (opts: { occupation_id?: string; target_role?: string; weekly_hours?: number }) => void;
  onCancel?: () => void;
}) {
  const occupations = useOccupations();
  const career = useCareerProfile();
  const [mode, setMode] = useState<'catalog' | 'custom'>('catalog');
  const [occupationId, setOccupationId] = useState(defaultOccupation ?? '');
  const [customRole, setCustomRole] = useState('');
  const [hours, setHours] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!occupationId && career.data?.target_occupation_id) setOccupationId(career.data.target_occupation_id);
    if (!hours && career.data?.weekly_learning_hours) setHours(String(career.data.weekly_learning_hours));
  }, [career.data, occupationId, hours]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const h = Number(hours || 6);
    if (!Number.isInteger(h) || h < 1 || h > 80) return setFormError('Enter between 1 and 80 hours a week.');
    if (mode === 'catalog' && !occupationId) return setFormError('Choose a target role.');
    if (mode === 'custom' && customRole.trim().length < 2) return setFormError('Describe the role you are aiming for.');
    setFormError('');
    onSubmit(mode === 'catalog' ? { occupation_id: occupationId, weekly_hours: h } : { target_role: customRole.trim(), weekly_hours: h });
  };

  return (
    <Panel ai title={hasExisting ? 'Generate a new roadmap' : 'Build your roadmap'} className="mb-6">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="inline-flex rounded-md border border-line-strong p-0.5" role="radiogroup" aria-label="Target type">
          {(['catalog', 'custom'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn('rounded-sm px-3 py-1.5 text-sm', mode === m ? 'bg-white/10 text-ink' : 'text-fog hover:text-ink')}
            >
              {m === 'catalog' ? 'From the role catalog' : 'Another role'}
            </button>
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_12rem]">
          {mode === 'catalog' ? (
            <SelectField label="Target role" value={occupationId} onChange={(e) => setOccupationId(e.target.value)} hint="Gaps are measured exactly against this role's requirements.">
              <option value="">Choose a role</option>
              {(occupations.data ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </SelectField>
          ) : (
            <TextField label="Target role" value={customRole} onChange={(e) => setCustomRole(e.target.value)} placeholder="e.g. Game designer" hint="The AI infers the skills this role needs." />
          )}
          <TextField label="Hours per week" type="number" min={1} max={80} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="6" />
        </div>
        {hasExisting && <p className="text-sm text-mist">Your current roadmap will be archived. You can restore it later.</p>}
        {formError && <p className="text-sm text-danger">{formError}</p>}
        {error && <Notice tone="warn">{error.code === 'limit_reached' ? error.message : `The roadmap was not generated: ${error.message}`}</Notice>}
        {pending && <Notice tone="ai">Planning your milestones. This can take up to a minute.</Notice>}
        <div className="flex gap-2">
          <Button type="submit" variant="ai" loading={pending} icon={<RouteIcon className="size-4" />}>
            Generate roadmap
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Panel>
  );
}

function MilestoneCard({ milestone: m, index }: { milestone: RoadmapMilestoneRow; index: number }) {
  const update = useUpdateMilestone();
  const { toast } = useToast();
  const resources = asArray<MilestoneResource>(m.resources);

  const setStatus = (status: MilestoneStatus) =>
    update.mutate(
      { id: m.id, status, title: m.title },
      {
        onSuccess: () => status === 'completed' && toast({ tone: 'success', title: 'Milestone completed', body: m.title }),
        onError: (e) => toast({ tone: 'error', title: 'The milestone was not updated', body: errorMessage(e) }),
      },
    );

  return (
    <li className={cn('rounded-lg border p-5 transition-colors', m.status === 'completed' ? 'border-line bg-surface/40' : m.status === 'in_progress' ? 'border-ember/40 bg-surface/80' : 'border-line bg-surface/70')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full border font-display text-xs',
              m.status === 'completed' ? 'border-ember bg-ember text-void' : m.status === 'in_progress' ? 'border-ember text-ember' : 'border-line-strong text-fog',
            )}
          >
            {index + 1}
          </span>
          <div className="min-w-0">
            <h3 className={cn('font-display text-lg font-medium', m.status === 'completed' && 'text-white/60 line-through decoration-white/30')}>{m.title}</h3>
            {m.estimated_hours !== null && <p className="text-xs text-mist">About {m.estimated_hours} hours</p>}
          </div>
        </div>
        <div className="inline-flex rounded-md border border-line-strong p-0.5" role="radiogroup" aria-label={`Status of ${m.title}`}>
          {(['not_started', 'in_progress', 'completed'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={m.status === s}
              onClick={() => m.status !== s && setStatus(s)}
              className={cn(
                'rounded-sm px-2.5 py-1 text-xs transition-colors',
                m.status === s ? (s === 'completed' ? 'bg-ember text-void' : s === 'in_progress' ? 'bg-ember/20 text-ember-soft' : 'bg-white/10 text-ink') : 'text-fog hover:text-ink',
              )}
            >
              {statusLabel[s]}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-fog">{m.description}</p>
      {m.skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {m.skills.map((s) => (
            <Chip key={s}>{s}</Chip>
          ))}
        </div>
      )}
      {resources.length > 0 && (
        <ul className="mt-4 space-y-1.5 border-t border-line pt-4">
          {resources.map((res) => (
            <li key={res.title} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="text-white/85">
                {res.title}
                <span className="ml-2 text-xs capitalize text-mist">
                  {res.type}
                  {res.provider && res.provider !== 'Various' ? `, ${res.provider}` : ''}
                </span>
              </span>
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(res.search_query || res.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-lumen-soft hover:underline"
              >
                Find it <ExternalLink className="size-3" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
