import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BRAND, MARK_CHEVRON, MARK_FACET, MARK_STROKE, MARK_VIEWBOX } from '@/components/brand/logoPaths';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';
import { setCorePaused } from '@/components/three/storyStore';

gsap.registerPlugin(ScrollTrigger);

type Props = {
  /** Words that appear as you pass through, e.g. "Entering Kurova". */
  caption: string;
  /** Light on the far side of the mark, as an rgb() triple. */
  tone?: string;
};

/**
 * The way in: scrolling flies the camera toward the Kurova mark and through
 * the gap between its arms. The screen goes dark inside the mark, then opens
 * into light on the other side, where the next scene begins.
 */
export function Portal({ caption, tone = '45 212 191' }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const q = gsap.utils.selector(el);
    const ctx = gsap.context(() => {
      // The homepage's 3D core steps aside while we fly through the mark.
      ScrollTrigger.create({ trigger: el, start: 'top 60%', end: 'bottom 40%', onToggle: (self) => setCorePaused(self.isActive) });
      gsap
        .timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.6 } })
        .fromTo(q('[data-p-dark]'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, 0)
        .fromTo(q('[data-p-mark]'), { scale: 0.35, opacity: 0, rotateX: 18 }, { scale: 1, opacity: 1, rotateX: 0, duration: 0.25, ease: 'power2.out' }, 0)
        .fromTo(q('[data-p-cap]'), { opacity: 0, letterSpacing: '0.9em', filter: 'blur(10px)' }, { opacity: 1, letterSpacing: '0.4em', filter: 'blur(0px)', duration: 0.2 }, 0.08)
        .to(q('[data-p-cap]'), { opacity: 0, filter: 'blur(10px)', duration: 0.12 }, 0.4)
        // Fly into the gap between the arms
        .to(q('[data-p-mark]'), { scale: 60, duration: 0.55, ease: 'power3.in' }, 0.3)
        .fromTo(q('[data-p-light]'), { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1.4, duration: 0.25, ease: 'power2.out' }, 0.72)
        .to(q('[data-p-mark]'), { opacity: 0, duration: 0.08 }, 0.8)
        .to(q('[data-p-light]'), { opacity: 0, duration: 0.15 }, 0.88)
        .to(q('[data-p-dark]'), { opacity: 0, duration: 0.12 }, 0.88);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} className="relative h-[220svh]" aria-hidden>
      <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden [perspective:1000px]">
        <div data-p-dark className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#05080a,#000)] opacity-0" />
        <div
          data-p-light
          className="absolute left-1/2 top-1/2 size-[140vmax] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0"
          style={{ background: `radial-gradient(closest-side, rgb(${tone} / 0.55), rgb(${tone} / 0.12) 45%, transparent)` }}
        />
        <div
          data-p-mark
          className="relative w-[38vmin] will-change-transform"
          // The gap between the K's arms, just above the chevron's peak.
          style={{ transformOrigin: '63% 50%' }}
        >
          <svg viewBox={MARK_VIEWBOX} className="w-full overflow-visible">
            <defs>
              <linearGradient id="portal-teal" x1="330" y1="20" x2="0" y2="415" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor={BRAND.tealLight} />
                <stop offset="0.38" stopColor={BRAND.teal} />
                <stop offset="0.75" stopColor={BRAND.tealMid} />
                <stop offset="1" stopColor={BRAND.tealDeep} />
              </linearGradient>
            </defs>
            <path d={MARK_STROKE} fill="url(#portal-teal)" />
            <path d={MARK_FACET} fill="#000" fillOpacity="0.14" />
            <path d={MARK_CHEVRON} fill="#EEF2F7" />
          </svg>
        </div>
        <p data-p-cap className="absolute bottom-[18vh] font-display text-sm text-white/80 opacity-0 md:text-base">
          {caption}
        </p>
      </div>
    </div>
  );
}
