import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { AlertTriangle } from 'lucide-react';
import { useUrlAuth } from '@/features/auth/useUrlAuth';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Spinner } from '@/components/ui/States';

export default function AuthCallback() {
  usePageMeta({ title: 'Verifying your e-mail', noindex: true });
  const state = useUrlAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (state.status === 'ready') navigate('/app', { replace: true });
  }, [state.status, navigate]);

  if (state.status === 'error') {
    return (
      <div>
        <AlertTriangle className="size-8 text-ember" aria-hidden />
        <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.02em]">That link did not work</h1>
        <p className="mt-3 leading-relaxed text-fog">{state.message}</p>
        <div className="mt-8 flex flex-col gap-2 text-sm">
          <Link to="/skilltwin/signin" className="text-ink underline underline-offset-4 hover:text-ember">
            Sign in, or resend the verification e-mail
          </Link>
          <Link to="/skilltwin/signup" className="text-fog hover:text-ink">
            Create an account
          </Link>
        </div>
      </div>
    );
  }

  return <Spinner label="Verifying your e-mail" />;
}
