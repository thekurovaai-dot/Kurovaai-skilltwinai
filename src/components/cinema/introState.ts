/**
 * Coordinates the opening film with the homepage: the hero's own load
 * sequence waits until the intro has handed over, so the two never overlap.
 */
const STORAGE_KEY = 'kurova:intro-seen';

let playing = false;
const doneListeners = new Set<() => void>();

/** Whether the intro should play on this visit. */
export function shouldPlayIntro(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has('intro')) return true; // force it, for review
    if (params.has('nointro')) return false;
    // Deep links (/#contact) go straight to their section.
    if (window.location.hash && window.location.hash !== '#top') return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return window.localStorage.getItem(STORAGE_KEY) !== '1';
  } catch {
    return false;
  }
}

export function markIntroPlaying() {
  playing = true;
}

export function isIntroPlaying() {
  return playing;
}

/** Called once the intro has finished or been skipped. */
export function finishIntro() {
  if (!playing) return;
  playing = false;
  try {
    window.localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // private mode: the intro may play again next visit, which is fine
  }
  doneListeners.forEach((fn) => fn());
  doneListeners.clear();
}

/** Runs `fn` now if no intro is playing, otherwise when it hands over. */
export function afterIntro(fn: () => void): () => void {
  if (!playing) {
    fn();
    return () => {};
  }
  doneListeners.add(fn);
  return () => {
    doneListeners.delete(fn);
  };
}
