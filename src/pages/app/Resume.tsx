import { useRef, useState, type DragEvent } from 'react';
import { FileText, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  RESUME_MAX_BYTES,
  RESUME_TYPES,
  useAddExtractedSkills,
  useAnalyzeResume,
  useDeleteResume,
  useResumes,
  useSkills,
  useUploadResume,
  type ApiError,
} from '@/features/skilltwin/api';
import { asArray, type ExtractedSkill, type ResumeAnalysis } from '@/features/skilltwin/types';
import { cn, errorMessage, formatBytes, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Notice, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { AiBadge, Chip, PageHeader, Panel, priorityTone, ReadinessRing } from '@/components/skilltwin/Kit';

const rubricNames: Record<string, string> = {
  clarity: 'Clarity',
  impact: 'Impact',
  relevance: 'Relevance to your target',
  structure: 'Structure',
  skills_evidence: 'Evidence for skills',
};

export default function Resume() {
  const resumes = useResumes();
  const skills = useSkills();
  const upload = useUploadResume();
  const analyze = useAnalyzeResume();
  const remove = useDeleteResume();
  const addSkills = useAddExtractedSkills();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const list = resumes.data ?? [];
  const current = list.find((r) => r.id === selectedId) ?? list[0];
  const analysis = current?.analysis as ResumeAnalysis | null | undefined;
  const extracted = asArray<ExtractedSkill>(current?.extracted_skills);
  const have = new Set((skills.data ?? []).map((s) => s.normalized_name));
  const newSkills = extracted.filter((s) => !have.has(s.name.trim().toLowerCase()));
  const busy = upload.isPending || analyze.isPending;

  const runAnalysis = (id: string) =>
    analyze.mutate(id, {
      onSuccess: () => toast({ tone: 'success', title: 'Résumé analysed' }),
      onError: (e) => toast({ tone: 'error', title: 'Analysis failed', body: errorMessage(e) }),
    });

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    upload.mutate(file, {
      onSuccess: (id) => {
        setSelectedId(id);
        runAnalysis(id);
      },
      onError: (e) => toast({ tone: 'error', title: 'Upload failed', body: errorMessage(e) }),
    });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <>
      <PageHeader title="Résumé intelligence" description="Upload your résumé to extract your skills and get specific, prioritised improvements for your target role." />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn('mb-6 flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors', dragging ? 'border-ember bg-ember/[0.06]' : 'border-line-strong')}
      >
        <Upload className="size-6 text-fog" aria-hidden />
        <p className="mt-3 text-sm text-white/85">Drop a file here, or choose one</p>
        <p className="mt-1 text-xs text-mist">PDF, Word (.docx) or plain text, up to {formatBytes(RESUME_MAX_BYTES)}. Stored privately; only you can access it.</p>
        <input
          ref={inputRef}
          type="file"
          accept={Object.keys(RESUME_TYPES).join(',') + ',.pdf,.docx,.txt'}
          className="sr-only"
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
          aria-label="Choose a résumé file"
        />
        <Button className="mt-5" onClick={() => inputRef.current?.click()} loading={busy}>
          {upload.isPending ? 'Uploading' : analyze.isPending ? 'Analysing' : 'Choose a file'}
        </Button>
      </div>

      {analyze.isPending && (
        <Notice tone="ai" className="mb-6">
          Reading your résumé and preparing feedback. This usually takes under a minute.
        </Notice>
      )}

      {resumes.isPending ? (
        <Panel>
          <PanelSkeleton rows={6} />
        </Panel>
      ) : resumes.isError ? (
        <ErrorState error={resumes.error} onRetry={() => resumes.refetch()} />
      ) : !current ? (
        <EmptyState icon={<FileText className="size-6" />} title="No résumé uploaded yet" body="Your first analysis takes under a minute." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <aside>
            <h2 className="mb-2 text-sm font-medium text-fog">Your files</h2>
            <ul className="space-y-1">
              {list.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    aria-pressed={r.id === current.id}
                    className={cn('w-full rounded-md px-3 py-2 text-left text-sm', r.id === current.id ? 'bg-white/[0.06] text-ink' : 'text-fog hover:bg-white/[0.03] hover:text-ink')}
                  >
                    <span className="block truncate">{r.file_name}</span>
                    <span className="text-xs text-mist">
                      {formatDate(r.created_at)} · {r.status === 'analyzed' ? `${r.score}/100` : r.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl font-medium">{current.file_name}</h2>
                <p className="text-xs text-mist">
                  {RESUME_TYPES[current.mime_type] ?? 'File'} · {formatBytes(current.size_bytes)} · uploaded {formatDate(current.created_at)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<RefreshCw className="size-3.5" />}
                  loading={analyze.isPending && analyze.variables === current.id}
                  disabled={busy || current.status === 'processing'}
                  onClick={() => runAnalysis(current.id)}
                >
                  {current.status === 'analyzed' ? 'Analyse again' : 'Analyse'}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  icon={<Trash2 className="size-3.5" />}
                  loading={remove.isPending}
                  onClick={() => {
                    if (!window.confirm(`Delete “${current.file_name}” and its analysis? This cannot be undone.`)) return;
                    remove.mutate(current, {
                      onSuccess: () => {
                        setSelectedId(null);
                        toast({ tone: 'info', title: 'Résumé deleted' });
                      },
                      onError: (e) => toast({ tone: 'error', title: 'Could not delete the résumé', body: errorMessage(e) }),
                    });
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>

            {current.status === 'failed' && <Notice tone="warn">The last analysis failed: {current.error ?? 'unknown error'}.</Notice>}
            {analyze.isError && (analyze.error as ApiError).code === 'limit_reached' && <Notice tone="warn">{errorMessage(analyze.error)}</Notice>}

            {current.status === 'analyzed' && analysis ? (
              <>
                <div className="grid gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
                  <Panel title="Review score">
                    <div className="flex flex-col items-center gap-2">
                      <ReadinessRing value={current.score} size={110} label="Résumé review score" />
                      <p className="max-w-40 text-center text-xs text-mist">Average of the five ratings below</p>
                    </div>
                  </Panel>
                  <Panel ai title="Summary" action={<AiBadge model={current.model} />}>
                    <p className="text-sm leading-relaxed text-white/85">{analysis.summary}</p>
                    {analysis.strengths.length > 0 && (
                      <>
                        <h3 className="mt-4 text-xs font-medium text-white/80">What works</h3>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-fog">
                          {analysis.strengths.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </Panel>
                </div>

                <Panel title="Ratings">
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {analysis.rubric.map((r) => (
                      <li key={r.criterion}>
                        <div className="flex justify-between text-sm">
                          <span className="text-white/85">{rubricNames[r.criterion] ?? r.criterion}</span>
                          <span className="text-mist">{r.rating}/5</span>
                        </div>
                        <div className="mt-1.5 flex gap-1" aria-hidden>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span key={n} className={cn('h-1.5 flex-1 rounded-full', n <= r.rating ? 'bg-ember' : 'bg-white/[0.07]')} />
                          ))}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-fog">{r.comment}</p>
                      </li>
                    ))}
                  </ul>
                </Panel>

                <Panel title="Improvements">
                  <ol className="space-y-4">
                    {analysis.improvements.map((imp, i) => (
                      <li key={`${imp.section}-${i}`} className="rounded-md border border-line p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Chip tone={priorityTone[imp.priority]} className="capitalize">
                            {imp.priority}
                          </Chip>
                          <span className="text-xs text-mist">{imp.section}</span>
                        </div>
                        <p className="mt-2 text-sm text-ink">{imp.issue}</p>
                        <p className="mt-1.5 text-sm leading-relaxed text-fog">{imp.suggestion}</p>
                      </li>
                    ))}
                  </ol>
                </Panel>

                <Panel
                  title={`Skills found (${extracted.length})`}
                  action={
                    newSkills.length > 0 ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={addSkills.isPending}
                        onClick={() =>
                          addSkills.mutate(
                            newSkills.map((s) => ({ name: s.name, proficiency: s.estimated_level })),
                            {
                              onSuccess: (n) => toast({ tone: 'success', title: `${n} skills added to your profile`, body: 'Adjust their ratings on the Skills page.' }),
                              onError: (e) => toast({ tone: 'error', title: 'Skills were not added', body: errorMessage(e) }),
                            },
                          )
                        }
                      >
                        Add {newSkills.length} new to my skills
                      </Button>
                    ) : undefined
                  }
                >
                  <ul className="divide-y divide-line">
                    {extracted.map((s) => (
                      <li key={s.name} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
                        <span className="text-sm text-ink">
                          {s.name}
                          {have.has(s.name.trim().toLowerCase()) && <span className="ml-2 text-xs text-mist">in your skills</span>}
                        </span>
                        <span className="text-xs text-mist">Level {s.estimated_level} · {s.category}</span>
                        <p className="w-full text-xs leading-relaxed text-fog">“{s.evidence}”</p>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </>
            ) : current.status === 'processing' ? (
              <Notice tone="ai">This résumé is being analysed.</Notice>
            ) : current.status !== 'failed' ? (
              <Notice>This résumé has not been analysed yet.</Notice>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
