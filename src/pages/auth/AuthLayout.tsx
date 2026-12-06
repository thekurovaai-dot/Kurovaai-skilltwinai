import { Link, Outlet } from 'react-router';
import { Logo } from '@/components/layout/Logo';
import { CoreFallback } from '@/components/three/CoreFallback';
import { SkipLink } from '@/components/layout/SiteLayout';
import { Notice } from '@/components/ui/States';
import { configurationMessage, supabase } from '@/lib/supabase';

export default function AuthLayout() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <SkipLink />
      <aside className="relative hidden overflow-hidden border-r border-line bg-abyss lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link to="/" aria-label="Kurova AI home">
          <Logo product="SkillTwin" />
        </Link>
        <CoreFallback className="absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 opacity-70" />
        <div className="relative">
          <p className="max-w-md font-display text-3xl font-medium leading-tight tracking-[-0.02em]">
            Discover your potential, understand your skills and build your future with intelligent AI.
          </p>
          <p className="mt-4 text-sm text-mist">SkillTwin AI by Kurova AI</p>
        </div>
      </aside>

      <main id="main" className="flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="lg:hidden" aria-label="Kurova AI home">
            <Logo product="SkillTwin" />
          </Link>
          <Link to="/skilltwin" className="text-sm text-fog hover:text-ink">
            About SkillTwin AI
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          {!supabase && (
            <Notice tone="warn" className="mb-6">
              {configurationMessage}
            </Notice>
          )}
          <Outlet />
        </div>
      </main>
    </div>
  );
}
