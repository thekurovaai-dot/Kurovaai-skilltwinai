import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCareerProfile, useCountries, useProfile, useUpdateProfile, useUsage } from '@/features/skilltwin/api';
import { usageLabels, type PlanLimits } from '@/features/skilltwin/types';
import { educationLevels, experienceLevels, fieldErrors, profileSchema, resetSchema } from '@/lib/validation';
import { db } from '@/lib/supabase';
import { errorMessage, formatDate } from '@/lib/utils';
import { Button, LinkButton } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { ErrorState, Notice, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';
import { Chip, PageHeader, Panel } from '@/components/skilltwin/Kit';

export default function Profile() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const profile = useProfile();
  const career = useCareerProfile();
  const countries = useCountries();
  const usage = useUsage();
  const update = useUpdateProfile();
  const { toast } = useToast();

  const [form, setForm] = useState({ full_name: '', headline: '', country_code: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pw, setPw] = useState({ password: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [pwPending, setPwPending] = useState(false);

  useEffect(() => {
    if (profile.data) setForm({ full_name: profile.data.full_name ?? '', headline: profile.data.headline ?? '', country_code: profile.data.country_code ?? '' });
  }, [profile.data]);

  const saveProfile = (e: FormEvent) => {
    e.preventDefault();
    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    update.mutate(
      { full_name: parsed.data.full_name, headline: parsed.data.headline || null, country_code: parsed.data.country_code || null },
      {
        onSuccess: () => toast({ tone: 'success', title: 'Profile saved' }),
        onError: (err) => toast({ tone: 'error', title: 'Profile not saved', body: errorMessage(err) }),
      },
    );
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = resetSchema.safeParse(pw);
    if (!parsed.success) return setPwErrors(fieldErrors(parsed.error));
    setPwErrors({});
    setPwPending(true);
    try {
      const { error } = await db().auth.updateUser({ password: parsed.data.password });
      if (error) throw error;
      setPw({ password: '', confirm: '' });
      toast({ tone: 'success', title: 'Password updated' });
    } catch (err) {
      toast({ tone: 'error', title: 'Password not updated', body: errorMessage(err) });
    } finally {
      setPwPending(false);
    }
  };

  const c = career.data;
  const limits = (usage.data?.plan?.limits ?? {}) as PlanLimits;

  return (
    <>
      <PageHeader title="Profile" description="Your account, career profile and plan." />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Personal details">
          {profile.isPending ? (
            <PanelSkeleton />
          ) : profile.isError ? (
            <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
          ) : (
            <form onSubmit={saveProfile} noValidate className="space-y-4">
              <TextField label="Full name" autoComplete="name" required value={form.full_name} error={errors.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              <TextField label="Headline" value={form.headline} error={errors.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="e.g. Aspiring data analyst" />
              <SelectField label="Country" value={form.country_code} onChange={(e) => setForm({ ...form, country_code: e.target.value })}>
                <option value="">Prefer not to say</option>
                {(countries.data ?? []).map((ct) => (
                  <option key={ct.code} value={ct.code}>
                    {ct.name}
                  </option>
                ))}
              </SelectField>
              <TextField label="E-mail" value={user?.email ?? ''} disabled hint="Your sign-in e-mail." readOnly />
              <Button type="submit" loading={update.isPending}>
                Save details
              </Button>
            </form>
          )}
        </Panel>

        <Panel title="Career profile" action={<LinkButton to="/app/onboarding" size="sm" variant="secondary">Edit</LinkButton>}>
          {career.isPending ? (
            <PanelSkeleton />
          ) : career.isError ? (
            <ErrorState error={career.error} onRetry={() => career.refetch()} />
          ) : !c ? (
            <Notice>No career profile yet.</Notice>
          ) : (
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-mist">Education</dt>
                <dd className="mt-0.5 text-white/85">
                  {educationLevels.find((l) => l.value === c.education_level)?.label}
                  {c.field_of_study ? `, ${c.field_of_study}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mist">Experience</dt>
                <dd className="mt-0.5 text-white/85">
                  {experienceLevels.find((l) => l.value === c.experience_level)?.label}, {c.years_experience} years
                </dd>
              </div>
              <div>
                <dt className="text-xs text-mist">Target role</dt>
                <dd className="mt-0.5 text-white/85">{c.target?.title ?? 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-xs text-mist">Learning time</dt>
                <dd className="mt-0.5 text-white/85">{c.weekly_learning_hours ? `${c.weekly_learning_hours} hours a week` : 'Not set'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-mist">Goals</dt>
                <dd className="mt-0.5 leading-relaxed text-white/85">{c.career_goals}</dd>
              </div>
              {c.interests.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-mist">Interests</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {c.interests.map((i) => (
                      <Chip key={i}>{i}</Chip>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </Panel>

        <Panel title="Plan and usage">
          {usage.isPending ? (
            <PanelSkeleton />
          ) : usage.isError ? (
            <ErrorState error={usage.error} onRetry={() => usage.refetch()} />
          ) : (
            <>
              <p className="font-display text-xl">{usage.data?.plan?.name ?? 'No plan'}</p>
              <p className="mt-1 text-sm text-fog">
                {usage.data?.subscription?.status === 'active' ? 'Active' : usage.data?.subscription?.status ?? 'Inactive'}
                {usage.data?.subscription?.current_period_end ? `, renews ${formatDate(usage.data.subscription.current_period_end)}` : ''}
              </p>
              <ul className="mt-5 space-y-2 text-sm">
                {Object.entries(limits).map(([feature, rule]) => (
                  <li key={feature} className="flex justify-between gap-4">
                    <span className="text-fog">{usageLabels[feature] ?? feature}</span>
                    <span className="text-white/85">
                      {usage.data?.usage.find((u) => u.feature === feature)?.used ?? 0} of {rule.limit} per {rule.period}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel title="Security">
          <form onSubmit={changePassword} noValidate className="space-y-4">
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              value={pw.password}
              error={pwErrors.password}
              hint="At least 8 characters, with a letter and a number."
              onChange={(e) => setPw({ ...pw, password: e.target.value })}
            />
            <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} error={pwErrors.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="secondary" loading={pwPending}>
                Change password
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={async () => {
                  await signOut();
                  navigate('/skilltwin/signin', { replace: true });
                }}
              >
                Sign out
              </Button>
            </div>
          </form>
          <p className="mt-6 border-t border-line pt-4 text-xs leading-relaxed text-mist">
            To delete your account and all of its data, send a request from the contact form using this account’s e-mail address.
          </p>
        </Panel>
      </div>
    </>
  );
}
