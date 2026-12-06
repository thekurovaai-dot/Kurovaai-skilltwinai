import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { primaryNav } from '@/lib/site';
import { cn } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthProvider';
import { LinkButton } from '@/components/ui/Button';
import { Logo } from './Logo';

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const isActive = (to: string) => {
    const hash = to.split('#')[1];
    if (location.pathname !== '/') return false;
    if (hash === 'top') return !location.hash || location.hash === '#top';
    return location.hash === `#${hash}`;
  };

  const ctaTo = user ? '/app' : '/skilltwin/signup';
  const ctaLabel = user ? 'Open SkillTwin' : 'Get Started';

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled || open ? 'border-b border-line bg-void/75 backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <nav className="container-k flex h-18 items-center justify-between gap-6" aria-label="Primary">
        <Link to="/" className="shrink-0 rounded-sm" aria-label="Kurova AI home">
          <Logo />
        </Link>

        <ul className="hidden items-center gap-1 lg:flex">
          {primaryNav.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={isActive(item.to) ? 'page' : undefined}
                className="rounded-sm px-3 py-2 text-sm text-fog transition-colors hover:text-ink aria-[current=page]:text-ink"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <LinkButton to={ctaTo} size="sm" className="hidden sm:inline-flex">
            {ctaLabel}
          </LinkButton>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-md text-ink hover:bg-white/5 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-line lg:hidden"
          >
            <ul className="container-k flex flex-col py-4">
              {primaryNav.map((item, i) => (
                <motion.li key={item.to} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i }}>
                  <Link to={item.to} className="block py-3 font-display text-2xl font-medium text-ink">
                    {item.label}
                  </Link>
                </motion.li>
              ))}
              <li className="mt-4 sm:hidden">
                <LinkButton to={ctaTo} className="w-full">
                  {ctaLabel}
                </LinkButton>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
