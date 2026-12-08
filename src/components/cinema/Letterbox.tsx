import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';

/**
 * A page's opening shot: black bars that part like a widescreen frame
 * opening, with a thin light line at the seam. About a second; never blocks
 * the pointer.
 */
export function LetterboxOpen() {
  const root = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(() => prefersReducedMotion());

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || done) return;
    const q = gsap.utils.selector(el);
    const tl = gsap
      .timeline({ onComplete: () => setDone(true) })
      .fromTo(q('[data-seam]'), { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.45, ease: 'expo.out' })
      .to(q('[data-top]'), { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 0.3)
      .to(q('[data-bottom]'), { yPercent: 100, duration: 1.1, ease: 'expo.inOut' }, 0.3)
      .to(q('[data-seam]'), { opacity: 0, scaleY: 30, duration: 0.6, ease: 'power2.in' }, 0.35);
    return () => {
      tl.kill();
    };
  }, [done]);

  if (done) return null;
  return (
    <div ref={root} className="pointer-events-none fixed inset-0 z-[900]" aria-hidden>
      <div data-top className="absolute inset-x-0 top-0 h-1/2 bg-black" />
      <div data-bottom className="absolute inset-x-0 bottom-0 h-1/2 bg-black" />
      <div
        data-seam
        className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-teal-200 to-transparent shadow-[0_0_24px_4px_rgb(94_234_212/0.55)]"
      />
    </div>
  );
}
