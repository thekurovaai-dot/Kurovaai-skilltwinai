import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BrainCircuit,
  Compass,
  FileText,
  Gauge,
  Layers,
  LogOut,
  Menu,
  MessageSquare,
  Route as RouteIcon,
  UserRound,
  X, CreditCard } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthProvider';
import { useProfile } from '@/features/skilltwin/api';
import { configurationMessage } from '@/lib/supabase';
import { cn, initials } from '@/lib/utils';
import { Logo } from '@/components/layout/Logo';
import { SkipLink } from '@/components/layout/SiteLayout';
import { ErrorState, Spinner } from '@/components/ui/States';
import { LinkButton } from '@/components/ui/Button';

const nav = [
  { to: '/app', label: 'Dashboard', Icon: Gauge, end: true },
  { to: '/app/assessment', label: 'Assessment', Icon: BrainCircuit },
  { to: '/app/simulator', label: 'Career simulator', Icon: Compass },
  { to: '/app/roadmap', label: 'Roadmap', Icon: RouteIcon },
  { to: '/app/skills', label: 'Skills', Icon: Layers },
  { to: '/app/assistant', label: 'Assistant', Icon: MessageSquare },
  { to: '/app/resume', label: 'Résumé', Icon: FileText },
  { to: '/app/profile', label: 'Profile', Icon: UserRound },
  { to: '/app/billing', label: 'Plan & billing', Icon: CreditCard },
];

function FullScreen({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center p-6">{children}</div>;
}

export default function AppLayout() {
  const { user, loading, configured, signOut } = useAuth();
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const profile = useProfile();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  if (!configured) {
    return (
      <FullScreen>
        <div className="max-w-lg rounded-lg border border-line bg-surface p-8">
          <Logo product="SkillTwin" />
          <h1 className="mt-8 font-display text-2xl font-medium">SkillTwin AI needs its backend</h1>
          <p className="mt-3 leading-relaxed text-fog">{configurationMessage}</p>
          <p className="mt-3 text-sm leading-relaxed text-mist">The README explains how to create the Supabase project, run the migrations and deploy the Edge Functions.</p>
          <LinkButton to="/skilltwin" variant="secondary" className="mt-6">
            Back to SkillTwin AI
          </LinkButton>
        </div>
      </FullScreen>
    );
  }

  if (loading) {
    return (
      <FullScreen>
        <Spinner label="Opening SkillTwin" />
      </FullScreen>
    );
  }

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/skilltwin/signin?next=${next}`} replace />;
  }

  if (profile.isPending) {
    return (
      <FullScreen>
        <Spinner label="Loading your profile" />
      </FullScreen>
    );
  }

  if (profile.isError) {
    return (
      <FullScreen>
        <div className="w-full max-w-md">
          <ErrorState error={profile.error} onRetry={() => profile.refetch()} title="Your profile could not be loaded" />
        </div>
      </FullScreen>
    );
  }

  const onboarded = !!profile.data?.onboarding_completed_at;
  if (!onboarded && location.pathname !== '/app/onboarding') return <Navigate to="/app/onboarding" replace />;

  const name = profile.data?.full_name || user.email || 'You';

  const handleSignOut = async () => {
    await signOut();
    navigate('/skilltwin/signin', { replace: true });
  };

  const sidebar = (
    <nav aria-label="SkillTwin" className="flex h-full flex-col">
      <Link to="/app" className="px-3 pt-1">
        <Logo product="SkillTwin" />
      </Link>
      <ul className="mt-8 flex-1 space-y-0.5">
        {nav.map(({ to, label, Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors',
                  isActive ? 'bg-white/[0.06] text-ink' : 'text-fog hover:bg-white/[0.03] hover:text-ink',
                  !onboarded && 'pointer-events-none opacity-40',
                )
              }
              aria-disabled={!onboarded || undefined}
              tabIndex={onboarded ? undefined : -1}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="border-t border-line pt-4">
        <div className="flex items-center gap-3 px-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ember/15 font-display text-sm font-semibold text-ember">
            {initials(profile.data?.full_name || user.email)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-ink">{name}</p>
            <p className="truncate text-xs text-mist">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-fog hover:bg-white/[0.03] hover:text-ink"
        >
          <LogOut className="size-4" aria-hidden />
          Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-dvh bg-void">
      <SkipLink />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-abyss px-3 py-5 lg:block">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-void/85 px-4 backdrop-blur-xl lg:hidden">
        <Link to="/app">
          <Logo product="SkillTwin" />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex size-10 items-center justify-center rounded-md hover:bg-white/5"
          aria-label="Open navigation"
          aria-expanded={open}
        >
          <Menu className="size-5" />
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-line bg-abyss px-3 py-5 lg:hidden"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-3 top-4 inline-flex size-9 items-center justify-center rounded-md hover:bg-white/5"
                aria-label="Close navigation"
              >
                <X className="size-5" />
              </button>
              {sidebar}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Ambient light: a soft pool whose colour follows the section you are in */}
      <div className="pointer-events-none fixed inset-0 z-0 lg:left-64" aria-hidden>
        <div
          className="absolute -right-[12vw] -top-[18vh] h-[70vh] w-[60vw] rounded-full opacity-70 blur-3xl transition-[background-color] duration-1000"
          style={{ backgroundColor: ambientFor(location.pathname) }}
        />
      </div>

      <main id="main" className="relative z-10 lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
          <motion.div
            key={location.pathname.split('/').slice(0, 3).join('/')}
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        </div>
      </main>
    </div>
  );
}

/** Very low-key colour per app section, behind the content. */
function ambientFor(pathname: string): string {
  const section = pathname.split('/')[2] ?? '';
  const tones: Record<string, string> = {
    '': 'rgb(45 212 191 / 0.07)',
    assessment: 'rgb(167 139 250 / 0.08)',
    simulator: 'rgb(56 189 248 / 0.07)',
    roadmap: 'rgb(242 166 90 / 0.06)',
    skills: 'rgb(52 211 153 / 0.07)',
    assistant: 'rgb(124 92 230 / 0.08)',
    resume: 'rgb(103 232 249 / 0.06)',
    profile: 'rgb(148 163 184 / 0.06)',
    onboarding: 'rgb(45 212 191 / 0.08)',
  };
  return tones[section] ?? tones['']!;
}
