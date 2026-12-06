import { lazy, Suspense, useEffect, useState } from 'react';
import { hasWebGL } from '@/lib/webgl';
import { useMediaQuery, useReducedMotion } from '@/hooks/useReducedMotion';
import { StageBoundary } from '@/components/about/StageBoundary';
import { CoreFallback } from './CoreFallback';
import { onCorePausedChange, storyStore } from './storyStore';

const CoreCanvas = lazy(() => import('./CoreCanvas'));

function forceWebGL() {
  try {
    return new URLSearchParams(window.location.search).has('webgl');
  } catch {
    return false;
  }
}

/**
 * Fixed, full-viewport layer behind the homepage. Chooses between the WebGL
 * core and the SVG fallback, and feeds pointer position to the scene.
 */
export function CoreStage() {
  const reduced = useReducedMotion();
  const compact = useMediaQuery('(max-width: 767px)');
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => onCorePausedChange(setPaused), []);

  useEffect(() => {
    setWebgl(forceWebGL() || hasWebGL());
  }, []);

  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      storyStore.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      storyStore.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduced]);

  const fallback = (
    <div className="absolute inset-0 flex items-start justify-center pt-[12vh] md:items-center md:justify-end md:pt-0 md:pr-[6vw]">
      <CoreFallback className="h-[62vw] w-[62vw] max-h-[560px] max-w-[560px] opacity-90 md:h-[44vw] md:w-[44vw]" />
    </div>
  );

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-0 transition-opacity duration-700 ${paused ? 'opacity-0' : 'opacity-100'}`}
      aria-hidden
    >
      {/* Ambient light pools that sit behind the core in both modes */}
      <div className="absolute -right-[10vw] top-[8vh] h-[70vh] w-[60vw] rounded-full bg-[radial-gradient(closest-side,rgb(167_139_250/0.12),transparent)]" />
      <div className="absolute -left-[15vw] bottom-[-20vh] h-[70vh] w-[60vw] rounded-full bg-[radial-gradient(closest-side,rgb(242_166_90/0.07),transparent)]" />

      {webgl === false && fallback}
      {webgl && (
        <StageBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <CoreCanvas still={reduced} compact={compact} paused={paused} />
          </Suspense>
        </StageBoundary>
      )}
    </div>
  );
}
