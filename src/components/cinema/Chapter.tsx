import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';

gsap.registerPlugin(ScrollTrigger);

type Props = {
  number: number;
  title: string;
  line: string;
  /** Glow colour of the card, as an rgb() triple like "45 212 191". */
  tone: string;
  /** Scene name shown in the film frame while this chapter plays. */
  scene?: string;
};

/**
 * A full-screen title card between scenes. As it scrolls through, the
 * widescreen bars close in, a light line draws, the chapter title sharpens
 * out of a blur and drifts toward the camera, then everything clears for the
 * next scene. Decorative for screen readers: the sections keep their own headings.
 */
export function Chapter({ number, title, line, tone, scene }: Props) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const q = gsap.utils.selector(el);
    const ctx = gsap.context(() => {
      gsap
        .timeline({
          defaults: { ease: 'none' },
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.5 },
        })
        .fromTo(q('[data-ch-bar="top"]'), { yPercent: -100 }, { yPercent: 0, duration: 0.3 }, 0.1)
        .fromTo(q('[data-ch-bar="bottom"]'), { yPercent: 100 }, { yPercent: 0, duration: 0.3 }, 0.1)
        .fromTo(q('[data-ch-glow]'), { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1.1, duration: 0.5 }, 0.15)
        .fromTo(q('[data-ch-line]'), { scaleX: 0 }, { scaleX: 1, duration: 0.25 }, 0.25)
        .fromTo(q('[data-ch-num]'), { opacity: 0, letterSpacing: '0.8em', filter: 'blur(8px)' }, { opacity: 1, letterSpacing: '0.35em', filter: 'blur(0px)', duration: 0.2 }, 0.28)
        .fromTo(q('[data-ch-title]'), { opacity: 0, scale: 1.18, filter: 'blur(18px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.25 }, 0.3)
        .fromTo(q('[data-ch-sub]'), { opacity: 0, y: 16, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.15 }, 0.42)
        .to(q('[data-ch-title]'), { scale: 0.94, duration: 0.2 }, 0.55)
        .to(q('[data-ch-title], [data-ch-num], [data-ch-sub]'), { opacity: 0, filter: 'blur(14px)', duration: 0.15 }, 0.72)
        .to(q('[data-ch-line]'), { scaleX: 0, opacity: 0, duration: 0.15 }, 0.72)
        .to(q('[data-ch-glow]'), { opacity: 0, duration: 0.2 }, 0.75)
        .to(q('[data-ch-bar="top"]'), { yPercent: -100, duration: 0.2 }, 0.8)
        .to(q('[data-ch-bar="bottom"]'), { yPercent: 100, duration: 0.2 }, 0.8);

      if (scene) {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 50%',
          end: 'bottom 50%',
          onToggle: (self) => self.isActive && window.dispatchEvent(new CustomEvent('kurova:scene', { detail: { name: scene, tone } })),
        });
      }
    }, el);
    return () => ctx.revert();
  }, [scene, tone]);

  return (
    <div ref={root} className="relative h-[150svh]" aria-hidden>
      <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden">
        <div
          data-ch-glow
          className="absolute left-1/2 top-1/2 size-[110vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: `radial-gradient(closest-side, rgb(${tone} / 0.22), rgb(${tone} / 0.05) 55%, transparent)` }}
        />
        <div data-ch-bar="top" className="absolute inset-x-0 top-0 h-[16vh] bg-black" />
        <div data-ch-bar="bottom" className="absolute inset-x-0 bottom-0 h-[16vh] bg-black" />

        <div className="relative px-6 text-center">
          <p data-ch-num className="font-display text-xs text-white/60 md:text-sm">
            Chapter {number}
          </p>
          <div
            data-ch-line
            className="mx-auto my-6 h-px w-[min(70vw,560px)] origin-center"
            style={{ background: `linear-gradient(90deg, transparent, rgb(${tone}), transparent)`, boxShadow: `0 0 22px 3px rgb(${tone} / 0.45)` }}
          />
          <p data-ch-title className="font-display text-[clamp(2.6rem,9vw,7.5rem)] font-semibold leading-[0.95] tracking-[-0.04em] text-white">
            {title}
          </p>
          <p data-ch-sub className="mx-auto mt-6 max-w-xl text-base text-white/65 md:text-lg">
            {line}
          </p>
        </div>
      </div>
    </div>
  );
}
