import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { MailCheck } from 'lucide-react';
import { db, supabase } from '@/lib/supabase';
import { appUrl } from '@/lib/env';
import { fieldErrors, forgotSchema } from '@/lib/validation';
import { errorMessage } from '@/lib/utils';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Notice } from '@/components/ui/States';

export default function ForgotPassword() {
  usePageMeta({ title: 'Reset your password', noindex: true });
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = forgotSchema.safeParse({ email });
    if (!parsed.success) return setError(fieldErrors(parsed.error).email ?? 'Enter a valid e-mail address.');
    setError('');
    setFormError('');
    setPending(true);
    try {
      const { error: err } = await db().auth.resetPasswordForEmail(parsed.data.email, { redirectTo: appUrl('/skilltwin/reset-password') });
      if (err) throw err;
      setSent(true);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPending(false);
    }
  };

  if (sent) {
    return (
      <div>
        <MailCheck className="size-8 text-ember" aria-hidden />
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.02em]">Check your inbox</h1>
        <p className="mt-3 leading-relaxed text-fog">
          If an account exists for <span className="text-ink">{email.trim()}</span>, it will receive a link to set a new password. The link works once.
        </p>
        <Link to="/skilltwin/signin" className="mt-8 inline-block text-sm text-ink underline underline-offset-4 hover:text-ember">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold tracking-[-0.02em]">Reset your password</h1>
      <p className="mt-2 text-fog">Enter the e-mail you signed up with and we will send you a reset link.</p>
      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
        <TextField label="E-mail" type="email" autoComplete="email" required value={email} error={error} onChange={(e) => setEmail(e.target.value)} />
        {formError && <Notice tone="warn">{formError}</Notice>}
        <Button type="submit" className="w-full" loading={pending} disabled={!supabase}>
          Send reset link
        </Button>
      </form>
      <Link to="/skilltwin/signin" className="mt-8 inline-block text-sm text-fog hover:text-ink">
        Back to sign in
      </Link>
    </div>
  );
}
