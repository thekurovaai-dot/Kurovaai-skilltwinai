import { Outlet } from 'react-router';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { FilmGrain } from '@/components/cinema/FilmGrain';

export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-md focus:bg-ember focus:px-4 focus:py-2 focus:text-void"
    >
      Skip to content
    </a>
  );
}

/** Public marketing pages: transparent nav, content, footer. */
export function SiteLayout() {
  return (
    <div className="grain relative min-h-dvh">
      <SkipLink />
      <FilmGrain />
      <Navbar />
      <main id="main" className="relative z-10">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
