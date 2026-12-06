import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { db, supabase } from '@/lib/supabase';
import { appUrl } from '@/lib/env';
import { fieldErrors, signInSchema } from '@/lib/validation';
import { errorMessage } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Notice } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';

function safeNext(next: string | null): string {
  // Only allow in-app paths, never external URLs.
  return next && next.startsWith('/app') && !next.startsWith('//') ? next : '/app';
}

export default function SignIn() {
  usePageMeta({ title: 'Sign in to SkillTwin AI', description: 'Sign in to your SkillTwin AI account.' });
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { toast } = useToast();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [pending, setPending] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = signInSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setFormError('');
    setUnconfirmed(false);
    setPending(true);
    try {
      const { error } = await db().auth.signInWithPassword(parsed.data);
      if (error) {
        if (/not confirmed/i.test(error.message)) {
          setUnconfirmed(true);
          setFormError('Verify your e-mail address before signing in.');
        } else if (/invalid login/i.test(error.message)) {
          setFormError('That e-mail and password do not match an account.');
        } else {
          throw error;
        }
        return;
      }
      navigate(next, { replace: true });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  const resend = async () => {
    const { error } = await db().auth.resend({ type: 'signup', email: form.email.trim(), options: { emailRedirectTo: appUrl('/skilltwin/auth/callback') } });
    if (error) toast({ tone: 'error', title: 'Could not resend the e-mail', body: error.message });
    else toast({ tone: 'success', title: 'Verification e-mail sent', body: `Check ${form.email.trim()}.` });
  };

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">Welcome back</h1>
      <p className="mt-2 text-fog">Sign in to continue with SkillTwin AI.</p>
      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <TextField label="E-mail" type="email" autoComplete="email" required value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div>
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            error={errors.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <Link to="/skilltwin/forgot-password" className="mt-2 inline-block text-sm text-fog hover:text-ink">
            Forgot your password?
          </Link>
        </div>
        {formError && (
          <Notice tone="warn">
            {formError}
            {unconfirmed && (
              <button type="button" onClick={resend} className="ml-1 underline underline-offset-2">
                Resend the verification e-mail
              </button>
            )}
          </Notice>
        )}
        <Button type="submit" className="w-full" loading={pending} disabled={!supabase}>
          Sign in
        </Button>
      </form>
      <p className="mt-8 text-sm text-fog">
        New to SkillTwin AI?{' '}
        <Link to="/skilltwin/signup" className="text-ink underline underline-offset-4 hover:text-ember">
          Create a free account
        </Link>
      </p>
    </div>
  );
}
