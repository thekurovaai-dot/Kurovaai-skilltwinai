import { useEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * Scrolls to `#hash` targets after navigation (including cross-page links
 * like /#products) and to the top on plain page changes.
 */
export function ScrollManager() {
  const { pathname, hash, key } = useLocation();

  useEffect(() => {
    if (hash && hash !== '#top') {
      const id = decodeURIComponent(hash.slice(1));
      let tries = 0;
      // Target may render after lazy content; retry briefly.
      const attempt = () => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (tries++ < 20) window.setTimeout(attempt, 50);
      };
      attempt();
      return;
    }
    window.scrollTo({ top: 0, behavior: hash === '#top' ? 'smooth' : 'auto' });
  }, [pathname, hash, key]);

  return null;
}
