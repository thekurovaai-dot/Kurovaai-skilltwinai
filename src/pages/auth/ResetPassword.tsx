import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { AlertTriangle } from 'lucide-react';
import { db } from '@/lib/supabase';
import { fieldErrors, resetSchema } from '@/lib/validation';
import { errorMessage } from '@/lib/utils';
import { useUrlAuth } from '@/features/auth/useUrlAuth';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Notice, Spinner } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';

export default function ResetPassword() {
  usePageMeta({ title: 'Set a new password', noindex: true });
  const state = useUrlAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [pending, setPending] = useState(false);

  if (state.status === 'working') return <Spinner label="Checking your reset link" />;

  if (state.status === 'error') {
    return (
      <div>
        <AlertTriangle className="size-8 text-ember" aria-hidden />
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.02em]">This reset link has expired</h1>
        <p className="mt-3 leading-relaxed text-fog">{state.message}</p>
        <Link to="/skilltwin/forgot-password" className="mt-8 inline-block text-sm text-ink underline underline-offset-4 hover:text-ember">
          Request a new reset link
        </Link>
      </div>
    );
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = resetSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setFormError('');
    setPending(true);
    try {
      const { error } = await db().auth.updateUser({ password: parsed.data.password });
      if (error) throw error;
      toast({ tone: 'success', title: 'Password updated', body: 'You are signed in with your new password.' });
      navigate('/app', { replace: true });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">Set a new password</h1>
      <p className="mt-2 text-fog">Choose a password you have not used here before.</p>
      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <TextField
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters, with a letter and a number."
          value={form.password}
          error={errors.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <TextField
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          value={form.confirm}
          error={errors.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
        />
        {formError && <Notice tone="warn">{formError}</Notice>}
        <Button type="submit" className="w-full" loading={pending}>
          Update password
        </Button>
      </form>
    </div>
  );
}
