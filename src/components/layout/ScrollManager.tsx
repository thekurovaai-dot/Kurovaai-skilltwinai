import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Scrolls to `#hash` targets after navigation (including cross-page links
 * like /#products) and to the top on plain page changes.
 *
 * Two things used to cancel the scroll: the mobile menu's scroll lock (still
 * on when the link was tapped) and ScrollTrigger's refresh on load, which
 * resets the position. So the scroll waits for the lock to lift, and lands
 * again after any refresh that follows.
 */
export function ScrollManager() {
  const { pathname, hash, key } = useLocation();

  useEffect(() => {
    if (!hash || hash === '#top') {
      window.scrollTo({ top: 0, behavior: hash === '#top' ? 'smooth' : 'auto' });
      return;
    }
    const id = decodeURIComponent(hash.slice(1));
    let cancelled = false;
    let tries = 0;
    let landed = false;

    const go = (behavior: ScrollBehavior) => {
      const el = document.getElementById(id);
      if (!el) return false;
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, top), behavior });
      return true;
    };

    const attempt = () => {
      if (cancelled) return;
      const locked = document.body.style.overflow === 'hidden' || document.documentElement.style.overflow === 'hidden';
      if (!locked && go(landed ? 'auto' : 'smooth')) {
        landed = true;
        return;
      }
      if (tries++ < 60) window.setTimeout(attempt, 50);
    };
    attempt();

    // A layout refresh (fonts, lazy content, pinned sections) moves targets: land again.
    const onRefresh = () => {
      if (!cancelled && landed) window.setTimeout(() => !cancelled && go('auto'), 0);
    };
    ScrollTrigger.addEventListener('refresh', onRefresh);
    const stop = window.setTimeout(() => ScrollTrigger.removeEventListener('refresh', onRefresh), 3000);

    // Any scroll input from the visitor ends our involvement.
    const giveUp = () => {
      cancelled = true;
    };
    window.addEventListener('wheel', giveUp, { passive: true, once: true });
    window.addEventListener('touchmove', giveUp, { passive: true, once: true });

    return () => {
      cancelled = true;
      window.clearTimeout(stop);
      ScrollTrigger.removeEventListener('refresh', onRefresh);
      window.removeEventListener('wheel', giveUp);
      window.removeEventListener('touchmove', giveUp);
    };
  }, [pathname, hash, key]);

  return null;
}
