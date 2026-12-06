import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { MailCheck } from 'lucide-react';
import { db, supabase } from '@/lib/supabase';
import { appUrl } from '@/lib/env';
import { fieldErrors, signUpSchema } from '@/lib/validation';
import { errorMessage } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Notice } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';

export default function SignUp() {
  usePageMeta({ title: 'Create your SkillTwin AI account', description: 'Create a free SkillTwin AI account.' });
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({ fullName: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [resending, setResending] = useState(false);

  if (user && !sentTo) return <Navigate to="/app" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = signUpSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setFormError('');
    setPending(true);
    try {
      const { data, error } = await db().auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: { data: { full_name: parsed.data.fullName }, emailRedirectTo: appUrl('/skilltwin/auth/callback') },
      });
      if (error) throw error;
      if (data.session) {
        navigate('/app/onboarding', { replace: true });
      } else if (data.user && data.user.identities?.length === 0) {
        setFormError('An account with this e-mail already exists. Sign in instead, or reset your password.');
      } else {
        setSentTo(parsed.data.email);
      }
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      const { error } = await db().auth.resend({ type: 'signup', email: sentTo, options: { emailRedirectTo: appUrl('/skilltwin/auth/callback') } });
      if (error) throw error;
      toast({ tone: 'success', title: 'Verification e-mail sent', body: `Check ${sentTo}.` });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not resend the e-mail', body: errorMessage(err) });
    } finally {
      setResending(false);
    }
  };

  if (sentTo) {
    return (
      <div>
        <MailCheck className="size-8 text-ember" aria-hidden />
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.02em]">Verify your e-mail</h1>
        <p className="mt-3 leading-relaxed text-fog">
          We sent a verification link to <span className="text-ink">{sentTo}</span>. Open it on this device to activate your account and start onboarding.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={resend} loading={resending}>
            Resend the e-mail
          </Button>
          <Button variant="ghost" onClick={() => setSentTo('')}>
            Use a different e-mail
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">Create your account</h1>
      <p className="mt-2 text-fog">Free, with every SkillTwin AI feature included.</p>
      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <TextField label="Full name" autoComplete="name" required value={form.fullName} error={errors.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <TextField label="E-mail" type="email" autoComplete="email" required value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters, with a letter and a number."
          value={form.password}
          error={errors.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        {formError && <Notice tone="warn">{formError}</Notice>}
        <Button type="submit" className="w-full" loading={pending} disabled={!supabase}>
          Create account
        </Button>
        <p className="text-xs leading-relaxed text-mist">
          By creating an account you agree to the{' '}
          <Link to="/terms" className="underline underline-offset-2 hover:text-ink">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-ink">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
      <p className="mt-8 text-sm text-fog">
        Already have an account?{' '}
        <Link to="/skilltwin/signin" className="text-ink underline underline-offset-4 hover:text-ember">
          Sign in
        </Link>
      </p>
    </div>
  );
}
