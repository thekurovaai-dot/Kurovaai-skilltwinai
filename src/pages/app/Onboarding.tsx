import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { useCareerProfile, useCompleteOnboarding, useCountries, useOccupations, useProfile, useSkillCatalog, useSkills } from '@/features/skilltwin/api';
import { educationLevels, experienceLevels, fieldErrors, onboardingSchema, proficiencyLabels, type SkillEntry } from '@/lib/validation';
import { cn, errorMessage } from '@/lib/utils';
import type { Json } from '@/types/database';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Button } from '@/components/ui/Button';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { ErrorState, Notice, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { ProficiencyPicker } from '@/components/skilltwin/Kit';
import { SkillInput } from '@/components/skilltwin/SkillInput';

type Form = {
  full_name: string;
  country_code: string;
  education_level: string;
  field_of_study: string;
  institution: string;
  graduation_year: string;
  experience_level: string;
  years_experience: string;
  job_title: string;
  skills: SkillEntry[];
  interests: string[];
  career_goals: string;
  preferred_paths: string[];
  target_occupation_id: string;
  weekly_learning_hours: string;
};

const steps = [
  { title: 'About you', fields: ['full_name', 'country_code'] },
  { title: 'Education and experience', fields: ['education_level', 'field_of_study', 'institution', 'graduation_year', 'experience_level', 'years_experience', 'job_title'] },
  { title: 'Your skills', fields: ['skills'] },
  { title: 'Goals and paths', fields: ['career_goals', 'interests', 'preferred_paths', 'target_occupation_id', 'weekly_learning_hours'] },
] as const;

const interestIdeas = ['Building products', 'Data and numbers', 'Design and visuals', 'Helping people', 'Leading teams', 'Research', 'Security', 'Writing', 'AI and automation', 'Business strategy'];

export default function Onboarding() {
  usePageMeta({ title: 'Set up SkillTwin AI', noindex: true });
  const navigate = useNavigate();
  const { toast } = useToast();
  const profile = useProfile();
  const career = useCareerProfile();
  const existingSkills = useSkills();
  const countries = useCountries();
  const occupations = useOccupations();
  const catalog = useSkillCatalog();
  const save = useCompleteOnboarding();

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [interestDraft, setInterestDraft] = useState('');
  const [customPath, setCustomPath] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [form, setForm] = useState<Form>({
    full_name: '',
    country_code: '',
    education_level: '',
    field_of_study: '',
    institution: '',
    graduation_year: '',
    experience_level: '',
    years_experience: '0',
    job_title: '',
    skills: [],
    interests: [],
    career_goals: '',
    preferred_paths: [],
    target_occupation_id: '',
    weekly_learning_hours: '6',
  });

  const editing = !!profile.data?.onboarding_completed_at;

  // Prefill from existing data (editing) once everything has loaded.
  useEffect(() => {
    if (hydrated || profile.isPending || career.isPending || existingSkills.isPending) return;
    const c = career.data;
    setForm((f) => ({
      ...f,
      full_name: profile.data?.full_name ?? '',
      country_code: profile.data?.country_code ?? '',
      ...(c
        ? {
            education_level: c.education_level,
            field_of_study: c.field_of_study ?? '',
            institution: c.institution ?? '',
            graduation_year: c.graduation_year ? String(c.graduation_year) : '',
            experience_level: c.experience_level,
            years_experience: String(c.years_experience ?? 0),
            job_title: c.job_title ?? '',
            interests: c.interests ?? [],
            career_goals: c.career_goals ?? '',
            preferred_paths: c.preferred_paths ?? [],
            target_occupation_id: c.target_occupation_id ?? '',
            weekly_learning_hours: String(c.weekly_learning_hours ?? 6),
          }
        : {}),
      skills: (existingSkills.data ?? []).map((s) => ({ name: s.name, skill_id: s.skill_id, proficiency: s.proficiency, years_used: s.years_used })),
    }));
    setHydrated(true);
  }, [hydrated, profile.isPending, career.isPending, existingSkills.isPending, profile.data, career.data, existingSkills.data]);

  const occBySlug = useMemo(() => new Map((occupations.data ?? []).map((o) => [o.slug, o])), [occupations.data]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  const validate = (upTo: number) => {
    const parsed = onboardingSchema.safeParse(form);
    if (parsed.success) return { ok: true as const, data: parsed.data };
    const all = fieldErrors(parsed.error);
    const relevant = new Set<string>(steps.slice(0, upTo + 1).flatMap((s) => s.fields as readonly string[]));
    const scoped = Object.fromEntries(Object.entries(all).filter(([k]) => relevant.has(k.split('.')[0]!)));
    return Object.keys(scoped).length ? { ok: false as const, errors: scoped } : { ok: true as const, data: null };
  };

  const next = () => {
    const res = validate(step);
    if (!res.ok) return setErrors(res.errors);
    setErrors({});
    setStep((s) => Math.min(s + 1, steps.length - 1));
    window.scrollTo({ top: 0 });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step < steps.length - 1) return next();
    const res = validate(steps.length - 1);
    if (!res.ok || !res.data) return setErrors(res.ok ? {} : res.errors);
    const d = res.data;
    const payload = {
      ...d,
      replace_skills: true,
      graduation_year: d.graduation_year === '' || d.graduation_year === undefined ? '' : String(d.graduation_year),
      years_experience: String(d.years_experience),
      weekly_learning_hours: String(d.weekly_learning_hours),
      target_occupation_id: d.target_occupation_id || (d.preferred_paths.map((p) => occBySlug.get(p)?.id).find(Boolean) ?? ''),
    };
    save.mutate(payload as unknown as Json, {
      onSuccess: () => {
        toast({ tone: 'success', title: editing ? 'Career profile updated' : 'Your SkillTwin is ready', body: editing ? undefined : 'Run your first AI assessment from the dashboard.' });
        navigate('/app', { replace: true });
      },
    });
  };

  if (profile.isPending || career.isPending || existingSkills.isPending || !hydrated) return <Spinner label="Loading" />;
  if (career.isError) return <ErrorState error={career.error} onRetry={() => career.refetch()} />;

  const addInterest = (raw: string) => {
    const v = raw.trim().slice(0, 40);
    if (!v || form.interests.some((i) => i.toLowerCase() === v.toLowerCase()) || form.interests.length >= 20) return;
    set('interests', [...form.interests, v]);
  };
  const togglePath = (slug: string) => {
    const has = form.preferred_paths.includes(slug);
    if (!has && form.preferred_paths.length >= 10) return;
    set('preferred_paths', has ? form.preferred_paths.filter((p) => p !== slug) : [...form.preferred_paths, slug]);
  };

  const targetOptions = form.preferred_paths.map((p) => occBySlug.get(p)).filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl">
      <p className="text-sm text-fog">{editing ? 'Edit your career profile' : 'Set up SkillTwin AI'}</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] md:text-4xl">{steps[step]!.title}</h1>

      <ol className="mt-6 grid grid-cols-4 gap-2" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              onClick={() => (i < step ? setStep(i) : undefined)}
              disabled={i > step}
              aria-current={i === step ? 'step' : undefined}
              className="group w-full text-left disabled:cursor-default"
            >
              <span className={cn('block h-1 rounded-full transition-colors', i <= step ? 'bg-ember' : 'bg-white/10')} />
              <span className={cn('mt-2 hidden text-xs sm:block', i === step ? 'text-ink' : 'text-mist group-enabled:hover:text-fog')}>
                {i + 1}. {s.title}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <form onSubmit={submit} noValidate className="mt-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {step === 0 && (
              <>
                <TextField label="Your name" autoComplete="name" required value={form.full_name} error={errors.full_name} onChange={(e) => set('full_name', e.target.value)} />
                <SelectField label="Country" value={form.country_code} error={errors.country_code} onChange={(e) => set('country_code', e.target.value)} hint="Used to show region-specific data where we have it.">
                  <option value="">Prefer not to say</option>
                  {(countries.data ?? []).map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </SelectField>
              </>
            )}

            {step === 1 && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  <SelectField label="Highest education" required value={form.education_level} error={errors.education_level} onChange={(e) => set('education_level', e.target.value)}>
                    <option value="">Choose one</option>
                    {educationLevels.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </SelectField>
                  <TextField label="Field of study" value={form.field_of_study} error={errors.field_of_study} onChange={(e) => set('field_of_study', e.target.value)} placeholder="e.g. Computer science" />
                  <TextField label="Institution" value={form.institution} error={errors.institution} onChange={(e) => set('institution', e.target.value)} />
                  <TextField label="Graduation year" inputMode="numeric" value={form.graduation_year} error={errors.graduation_year} onChange={(e) => set('graduation_year', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="e.g. 2025" />
                </div>
                <fieldset>
                  <legend className="text-sm font-medium text-white/90">
                    Experience level<span className="ml-0.5 text-ember" aria-hidden>*</span>
                  </legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3" role="radiogroup">
                    {experienceLevels.map((l) => (
                      <label
                        key={l.value}
                        className={cn(
                          'flex cursor-pointer flex-col rounded-md border px-4 py-3 transition-colors',
                          form.experience_level === l.value ? 'border-ember/70 bg-ember/10' : 'border-line-strong hover:border-white/25',
                        )}
                      >
                        <input type="radio" name="experience_level" value={l.value} checked={form.experience_level === l.value} onChange={() => set('experience_level', l.value)} className="sr-only" />
                        <span className="text-sm text-ink">{l.label}</span>
                        <span className="text-xs text-mist">{l.hint}</span>
                      </label>
                    ))}
                  </div>
                  {errors.experience_level && <p className="mt-1.5 text-xs text-danger">{errors.experience_level}</p>}
                </fieldset>
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField label="Years of work experience" type="number" min={0} max={60} step={0.5} value={form.years_experience} error={errors.years_experience} onChange={(e) => set('years_experience', e.target.value)} />
                  <TextField label="Current role" value={form.job_title} error={errors.job_title} onChange={(e) => set('job_title', e.target.value)} placeholder="e.g. Final-year student" />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <p className="text-fog">
                  Add the skills you have and rate each one honestly: 1 aware, 2 beginner, 3 working, 4 advanced, 5 expert. SkillTwin compares these with what each career needs.
                </p>
                <SkillInput
                  catalog={catalog.data}
                  exclude={form.skills.map((s) => s.name)}
                  onAdd={(s) => form.skills.length < 40 && set('skills', [...form.skills, { ...s, proficiency: 3 }])}
                />
                {errors.skills && <p className="text-xs text-danger">{errors.skills}</p>}
                {form.skills.length > 0 ? (
                  <ul className="divide-y divide-line rounded-md border border-line">
                    {form.skills.map((s, i) => (
                      <li key={s.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-ink">{s.name}</p>
                          <p className="text-xs text-mist">{s.skill_id ? proficiencyLabels[s.proficiency] : `${proficiencyLabels[s.proficiency]} · not in the role catalog`}</p>
                        </div>
                        <ProficiencyPicker
                          label={`${s.name} proficiency`}
                          value={s.proficiency}
                          onChange={(v) => set('skills', form.skills.map((x, j) => (j === i ? { ...x, proficiency: v } : x)))}
                        />
                        <button
                          type="button"
                          onClick={() => set('skills', form.skills.filter((_, j) => j !== i))}
                          className="rounded-sm p-1.5 text-mist hover:bg-white/5 hover:text-ink"
                          aria-label={`Remove ${s.name}`}
                        >
                          <X className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Notice>Start typing above. Matching skills from our catalog appear as you type; anything else can be added as free text.</Notice>
                )}
              </>
            )}

            {step === 3 && (
              <>
                <TextArea
                  label="What do you want from your career?"
                  required
                  rows={4}
                  value={form.career_goals}
                  error={errors.career_goals}
                  onChange={(e) => set('career_goals', e.target.value)}
                  placeholder="e.g. Move from teaching into data analysis within a year, ideally at an education company."
                />

                <fieldset>
                  <legend className="text-sm font-medium text-white/90">What interests you?</legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[...new Set([...interestIdeas, ...form.interests])].map((i) => {
                      const on = form.interests.includes(i);
                      return (
                        <button
                          key={i}
                          type="button"
                          aria-pressed={on}
                          onClick={() => (on ? set('interests', form.interests.filter((x) => x !== i)) : addInterest(i))}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                            on ? 'border-ember/60 bg-ember/10 text-ember-soft' : 'border-line-strong text-fog hover:text-ink',
                          )}
                        >
                          {on && <Check className="size-3.5" aria-hidden />}
                          {i}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input
                      value={interestDraft}
                      onChange={(e) => setInterestDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addInterest(interestDraft);
                          setInterestDraft('');
                        }
                      }}
                      placeholder="Add your own"
                      aria-label="Add an interest"
                      className="h-10 w-full max-w-xs rounded-md border border-line-strong bg-white/[0.03] px-3 text-sm placeholder:text-mist focus:border-ember/70 focus:outline-none"
                    />
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-sm font-medium text-white/90">
                    Career paths you are drawn to<span className="ml-0.5 text-ember" aria-hidden>*</span>
                  </legend>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(occupations.data ?? []).map((o) => {
                      const on = form.preferred_paths.includes(o.slug);
                      return (
                        <button
                          key={o.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => togglePath(o.slug)}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors',
                            on ? 'border-ember/60 bg-ember/10 text-ember-soft' : 'border-line-strong text-fog hover:text-ink',
                          )}
                        >
                          {on && <Check className="size-3.5" aria-hidden />}
                          {o.title}
                        </button>
                      );
                    })}
                    {form.preferred_paths
                      .filter((p) => !occBySlug.has(p))
                      .map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => togglePath(p)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-ember/60 bg-ember/10 px-3 py-1.5 text-sm text-ember-soft"
                          aria-label={`Remove ${p}`}
                        >
                          {p}
                          <X className="size-3.5" aria-hidden />
                        </button>
                      ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input
                      value={customPath}
                      onChange={(e) => setCustomPath(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const v = customPath.trim().slice(0, 80);
                          if (v && !form.preferred_paths.includes(v)) togglePath(v);
                          setCustomPath('');
                        }
                      }}
                      placeholder="Another path, e.g. Game designer"
                      aria-label="Add another career path"
                      className="h-10 w-full max-w-xs rounded-md border border-line-strong bg-white/[0.03] px-3 text-sm placeholder:text-mist focus:border-ember/70 focus:outline-none"
                    />
                  </div>
                  {errors.preferred_paths && <p className="mt-1.5 text-xs text-danger">{errors.preferred_paths}</p>}
                </fieldset>

                <div className="grid gap-5 sm:grid-cols-2">
                  <SelectField
                    label="Main target role"
                    value={form.target_occupation_id}
                    onChange={(e) => set('target_occupation_id', e.target.value)}
                    hint="Readiness on your dashboard is measured against this role."
                  >
                    <option value="">{targetOptions.length ? 'First catalog path I picked' : 'Decide later'}</option>
                    {(targetOptions.length ? targetOptions : occupations.data ?? []).map((o) => (
                      <option key={o!.id} value={o!.id}>
                        {o!.title}
                      </option>
                    ))}
                  </SelectField>
                  <TextField
                    label="Hours per week for learning"
                    type="number"
                    min={1}
                    max={80}
                    value={form.weekly_learning_hours}
                    error={errors.weekly_learning_hours}
                    onChange={(e) => set('weekly_learning_hours', e.target.value)}
                  />
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {save.isError && (
          <Notice tone="warn" className="mt-6">
            Your profile was not saved: {errorMessage(save.error)}
          </Notice>
        )}

        <div className="mt-10 flex items-center justify-between border-t border-line pt-6">
          <Button type="button" variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            Back
          </Button>
          {step < steps.length - 1 ? (
            <Button type="submit">Continue</Button>
          ) : (
            <Button type="submit" loading={save.isPending}>
              {editing ? 'Save career profile' : 'Finish setup'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
