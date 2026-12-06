import { useMemo } from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import { useCareerProfile, useDeleteSkill, useReadinessBreakdown, useSaveSkill, useSkillCatalog, useSkills } from '@/features/skilltwin/api';
import type { SkillCategory, UserSkillRow } from '@/types/database';
import { errorMessage } from '@/lib/utils';
import { proficiencyLabels } from '@/lib/validation';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { Chip, PageHeader, Panel, ProficiencyPicker } from '@/components/skilltwin/Kit';
import { SkillInput } from '@/components/skilltwin/SkillInput';

const categoryOrder: (SkillCategory | 'other')[] = ['technical', 'data', 'ai', 'design', 'product', 'business', 'communication', 'leadership', 'other'];
const categoryNames: Record<string, string> = {
  technical: 'Technical',
  data: 'Data',
  ai: 'AI',
  design: 'Design',
  product: 'Product',
  business: 'Business',
  communication: 'Communication',
  leadership: 'Leadership',
  other: 'Not in the catalog',
};

export default function Skills() {
  const skills = useSkills();
  const catalog = useSkillCatalog();
  const career = useCareerProfile();
  const save = useSaveSkill();
  const remove = useDeleteSkill();
  const { toast } = useToast();
  const target = career.data?.target ?? null;
  const breakdown = useReadinessBreakdown(target?.id);

  const grouped = useMemo(() => {
    const catOf = new Map((catalog.data ?? []).map((c) => [c.id, c.category]));
    const groups = new Map<string, UserSkillRow[]>();
    for (const s of skills.data ?? []) {
      const cat = (s.skill_id && catOf.get(s.skill_id)) || 'other';
      groups.set(cat, [...(groups.get(cat) ?? []), s]);
    }
    return categoryOrder.filter((c) => groups.has(c)).map((c) => [c, groups.get(c)!] as const);
  }, [skills.data, catalog.data]);

  const missing = (breakdown.data ?? []).filter((b) => b.user_level === 0);

  const add = (name: string, skill_id: string | null, proficiency = 2) =>
    save.mutate(
      { name, skill_id, proficiency },
      {
        onSuccess: () => toast({ tone: 'success', title: `${name} added` }),
        onError: (e) => toast({ tone: 'error', title: 'The skill was not saved', body: errorMessage(e) }),
      },
    );

  return (
    <>
      <PageHeader title="Skills" description="Your skill map. Ratings drive readiness scores, assessments and roadmaps, so keep them honest and current." />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <Panel title="Add a skill">
            <SkillInput catalog={catalog.data} exclude={(skills.data ?? []).map((s) => s.name)} onAdd={(s) => add(s.name, s.skill_id, 3)} />
          </Panel>

          {skills.isPending ? (
            <Panel>
              <PanelSkeleton rows={6} />
            </Panel>
          ) : skills.isError ? (
            <ErrorState error={skills.error} onRetry={() => skills.refetch()} />
          ) : grouped.length === 0 ? (
            <EmptyState icon={<Layers className="size-6" />} title="No skills yet" body="Add the skills you have above. Each one sharpens your readiness score." />
          ) : (
            grouped.map(([cat, list]) => (
              <Panel key={cat} title={`${categoryNames[cat]} (${list.length})`}>
                <ul className="divide-y divide-line">
                  {list.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink">{s.name}</p>
                        <p className="text-xs text-mist">
                          {proficiencyLabels[s.proficiency]}
                          {s.source === 'resume' && ' · from your résumé'}
                        </p>
                      </div>
                      <ProficiencyPicker
                        label={`${s.name} proficiency`}
                        value={s.proficiency}
                        onChange={(v) =>
                          save.mutate(
                            { id: s.id, name: s.name, proficiency: v, years_used: s.years_used },
                            { onError: (e) => toast({ tone: 'error', title: 'The rating was not saved', body: errorMessage(e) }) },
                          )
                        }
                      />
                      <button
                        type="button"
                        onClick={() =>
                          remove.mutate(s.id, {
                            onSuccess: () => toast({ tone: 'info', title: `${s.name} removed` }),
                            onError: (e) => toast({ tone: 'error', title: 'The skill was not removed', body: errorMessage(e) }),
                          })
                        }
                        className="rounded-sm p-1.5 text-mist hover:bg-white/5 hover:text-danger"
                        aria-label={`Remove ${s.name}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            ))
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-8 lg:self-start">
          <Panel title={target ? `Missing for ${target.title}` : 'Skills your target needs'}>
            {!target ? (
              <p className="text-sm text-fog">Set a target role in the simulator to see which of its skills you have not added yet.</p>
            ) : breakdown.isPending ? (
              <PanelSkeleton />
            ) : missing.length === 0 ? (
              <p className="text-sm text-fog">You have listed every skill this role needs. Check the simulator to see which ones still need a higher level.</p>
            ) : (
              <ul className="space-y-2">
                {missing.map((m) => (
                  <li key={m.skill_id} className="flex items-center justify-between gap-2">
                    <span className="text-sm text-white/85">
                      {m.skill_name}
                      {m.importance === 'core' && (
                        <Chip tone="ember" className="ml-2">
                          core
                        </Chip>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => add(m.skill_name, m.skill_id, 1)}
                      className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs text-fog hover:bg-white/5 hover:text-ink"
                      aria-label={`Add ${m.skill_name} at level 1`}
                    >
                      <Plus className="size-3.5" aria-hidden /> I know a little
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Rating scale">
            <dl className="space-y-1.5 text-sm">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="flex gap-3">
                  <dt className="w-4 text-ember">{n}</dt>
                  <dd className="text-fog">
                    <span className="text-white/85">{proficiencyLabels[n]}</span>
                    {['', ' — know what it is', ' — can do simple tasks with help', ' — use it independently at work', ' — handle complex cases, teach others', ' — recognised authority'][n]}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
        </aside>
      </div>
    </>
  );
}
