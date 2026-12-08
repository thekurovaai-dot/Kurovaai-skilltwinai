import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { useCinema } from '@/hooks/useCinema';
import { FilmIntro } from '@/components/cinema/FilmIntro';
import { afterIntro } from '@/components/cinema/introState';
import { FilmGrain } from '@/components/cinema/FilmGrain';
import { Logo } from '@/components/layout/Logo';
import { CoreFallback } from '@/components/three/CoreFallback';
import { SkipLink } from '@/components/layout/SiteLayout';
import { Notice } from '@/components/ui/States';
import { configurationMessage, supabase } from '@/lib/supabase';

export default function AuthLayout() {
  const aside = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  // The form waits for the opening film to hand over.
  const [ready, setReady] = useState(false);
  useEffect(() => afterIntro(() => setReady(true)), []);
  useCinema(aside, [], { delay: 0.1 });

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <SkipLink />
      <FilmIntro
        length="brief"
        tagline="Discover your potential."
        title={<span className="font-display text-[1.2em] font-semibold tracking-[-0.03em] text-white">SkillTwin AI</span>}
      />
      <FilmGrain />
      <aside ref={aside} className="relative hidden overflow-hidden border-r border-line bg-abyss lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link to="/" aria-label="Kurova AI home">
          <Logo product="SkillTwin" />
        </Link>
        <div className="absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2">
          <CoreFallback className="cine-drift h-full w-full opacity-70" />
        </div>
        <div className="relative">
          <p data-cine-title className="max-w-md font-display text-3xl font-medium leading-tight tracking-[-0.02em]">
            Discover your potential, understand your skills and build your future with intelligent AI.
          </p>
          <p data-cine className="mt-4 text-sm text-mist">SkillTwin AI by Kurova AI</p>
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
          <motion.div
            key={pathname}
            initial={reduced ? false : { opacity: 0, y: 24, filter: 'blur(10px)' }}
            animate={ready || reduced ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 24, filter: 'blur(10px)' }}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            <Outlet />
          </motion.div>
        </div>
      </main>
    </div>
  );
}
