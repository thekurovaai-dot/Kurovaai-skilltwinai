import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { BRAND, MARK_CHEVRON, MARK_FACET, MARK_STROKE, MARK_VIEWBOX } from '@/components/brand/logoPaths';
import { Wordmark } from '@/components/layout/Logo';
import { finishIntro, markIntroPlaying, shouldPlayIntro } from './introState';

/**
 * The opening title sequence, about nine seconds, shown on the first visit:
 * a projector line, "Kurova AI presents", the mark drawn in light and swept by
 * a flare, the wordmark and tagline, then the camera pushes through the mark
 * into the homepage. Skippable at any point (button, Escape, Enter).
 */
export function FilmIntro() {
  const [show] = useState(() => {
    const play = shouldPlayIntro();
    if (play) markIntroPlaying();
    return play;
  });
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!show || !el) return;
    const html = document.documentElement;
    html.style.overflow = 'hidden';

    const q = gsap.utils.selector(el);
    const end = () => {
      html.style.overflow = '';
      finishIntro();
      setGone(true);
    };

    const t = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: end });
    tl.current = t;
    t.set(q('[data-stroke]'), { strokeDasharray: 1, strokeDashoffset: 1 })
      .set(q('[data-fill]'), { opacity: 0 })
      // Projector line
      .fromTo(q('[data-line]'), { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 1.3, ease: 'expo.inOut' }, 0.3)
      .fromTo(
        q('[data-presents]'),
        { opacity: 0, filter: 'blur(10px)', letterSpacing: '0.6em' },
        { opacity: 1, filter: 'blur(0px)', letterSpacing: '0.32em', duration: 1.4 },
        1.0,
      )
      .to(q('[data-presents]'), { opacity: 0, filter: 'blur(8px)', duration: 0.7, ease: 'power2.in' }, 2.35)
      .to(q('[data-line]'), { scaleY: 40, opacity: 0, duration: 0.9, ease: 'power2.in' }, 2.4)
      // The mark is drawn in light, then filled
      .to(q('[data-stroke]'), { strokeDashoffset: 0, duration: 1.7, ease: 'power2.inOut', stagger: 0.22 }, 2.6)
      .fromTo(q('[data-mark]'), { scale: 0.86, rotateY: -28 }, { scale: 1, rotateY: 0, duration: 3.2, ease: 'power2.out' }, 2.6)
      .to(q('[data-fill]'), { opacity: 1, duration: 1.0, stagger: 0.12 }, 4.1)
      .to(q('[data-stroke]'), { opacity: 0, duration: 0.8 }, 4.5)
      .fromTo(q('[data-glow]'), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 1.6 }, 4.0)
      // Anamorphic flare sweeps across
      .fromTo(q('[data-sweep]'), { xPercent: -160, opacity: 0 }, { xPercent: 160, opacity: 1, duration: 1.1, ease: 'power2.inOut' }, 5.0)
      .fromTo(q('[data-flare]'), { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.5, ease: 'power2.out' }, 5.2)
      .to(q('[data-flare]'), { opacity: 0, duration: 0.9 }, 5.75)
      // Wordmark and tagline
      .fromTo(q('[data-wordmark]'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'expo.inOut' }, 5.4)
      .fromTo(
        q('[data-tag] span'),
        { opacity: 0, y: 14, filter: 'blur(12px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.0, stagger: 0.14 },
        6.4,
      )
      .addLabel('out', 7.9)
      // Push through the mark into the site
      .to(q('[data-tag], [data-wordmark]'), { opacity: 0, y: -10, filter: 'blur(8px)', duration: 0.6, ease: 'power2.in' }, 'out')
      .to(q('[data-mark]'), { scale: 9, opacity: 0, filter: 'blur(6px)', duration: 1.3, ease: 'expo.in' }, 'out+=0.1')
      .to(q('[data-glow]'), { scale: 3, opacity: 0, duration: 1.2, ease: 'power2.in' }, 'out+=0.1')
      .to(q('[data-bar="top"]'), { yPercent: -100, duration: 1.0, ease: 'expo.inOut' }, 'out+=0.6')
      .to(q('[data-bar="bottom"]'), { yPercent: 100, duration: 1.0, ease: 'expo.inOut' }, 'out+=0.6')
      .to(q('[data-backdrop]'), { opacity: 0, duration: 0.9, ease: 'power2.inOut' }, 'out+=0.75')
      .to(q('[data-ui]'), { opacity: 0, duration: 0.4 }, 'out');

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') skip();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      t.kill();
      html.style.overflow = '';
      finishIntro();
    };
  }, [show]);

  function skip() {
    const t = tl.current;
    if (!t) return;
    const out = t.labels.out ?? 0;
    if (t.time() < out) t.seek(out);
    t.timeScale(1.8);
  }

  if (!show || gone) return null;

  // Portalled to <body> so it sits above the navigation and every stacking context.
  return createPortal(
    <div ref={root} className="fixed inset-0 z-[1000] overflow-hidden" role="presentation">
      <div data-backdrop className="absolute inset-0 bg-black" />

      {/* Light pool behind the mark */}
      <div
        data-glow
        className="absolute left-1/2 top-1/2 size-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 bg-[radial-gradient(closest-side,rgb(37_203_181/0.32),rgb(124_92_230/0.12)_55%,transparent)]"
        aria-hidden
      />

      {/* Projector line */}
      <div
        data-line
        className="absolute inset-x-0 top-1/2 h-px origin-center scale-x-0 bg-gradient-to-r from-transparent via-teal-200 to-transparent shadow-[0_0_24px_4px_rgb(94_234_212/0.6)]"
        aria-hidden
      />
      <p
        data-presents
        className="absolute inset-x-0 top-[calc(50%-3rem)] text-center font-display text-sm text-white/80 opacity-0 md:text-base"
      >
        Kurova AI presents
      </p>

      {/* Mark, wordmark and tagline */}
      <div className="absolute inset-0 flex flex-col items-center justify-center [perspective:1200px]">
        <div data-mark className="relative w-[34vmin] max-w-[260px] [transform-style:preserve-3d]">
          <svg viewBox={MARK_VIEWBOX} className="relative w-full overflow-visible" aria-hidden>
            <defs>
              <linearGradient id="intro-teal" x1="330" y1="20" x2="0" y2="415" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor={BRAND.tealLight} />
                <stop offset="0.38" stopColor={BRAND.teal} />
                <stop offset="0.75" stopColor={BRAND.tealMid} />
                <stop offset="1" stopColor={BRAND.tealDeep} />
              </linearGradient>
              <clipPath id="intro-clip">
                <path d={MARK_STROKE} />
                <path d={MARK_CHEVRON} />
              </clipPath>
            </defs>
            <path data-fill d={MARK_STROKE} fill="url(#intro-teal)" />
            <path data-fill d={MARK_FACET} fill="#000" fillOpacity="0.14" />
            <path data-fill d={MARK_CHEVRON} fill="#EEF2F7" />
            <g fill="none" strokeWidth="3" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 6px rgb(107 247 198 / 0.9))' }}>
              <path data-stroke pathLength={1} d={MARK_STROKE} stroke={BRAND.tealLight} />
              <path data-stroke pathLength={1} d={MARK_CHEVRON} stroke="#ffffff" />
            </g>
            {/* The flare sweep, clipped to the mark */}
            <g clipPath="url(#intro-clip)">
              <rect data-sweep x="-80" y="-40" width="120" height="520" fill="url(#intro-sweep)" transform="skewX(-18)" opacity="0" />
            </g>
            <defs>
              <linearGradient id="intro-sweep" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
          {/* Horizontal anamorphic flare */}
          <div
            data-flare
            className="absolute left-1/2 top-[44%] h-[2px] w-[160vw] -translate-x-1/2 scale-x-0 bg-gradient-to-r from-transparent via-cyan-100 to-transparent opacity-0 shadow-[0_0_30px_6px_rgb(103_232_249/0.45)]"
            aria-hidden
          />
        </div>

        <div data-wordmark className="mt-10 text-[clamp(1.5rem,4.2vw,2.6rem)]" style={{ clipPath: 'inset(0 100% 0 0)' }}>
          <Wordmark />
        </div>
        <p data-tag className="mt-5 flex gap-[0.35em] font-display text-[clamp(1rem,2.2vw,1.35rem)] text-white/75">
          <span className="opacity-0">Intelligence</span>
          <span className="opacity-0">beyond</span>
          <span className="opacity-0">limits.</span>
        </p>
      </div>

      {/* Letterbox */}
      <div data-bar="top" className="absolute inset-x-0 top-0 h-[11vh] bg-black" aria-hidden />
      <div data-bar="bottom" className="absolute inset-x-0 bottom-0 h-[11vh] bg-black" aria-hidden />

      <div data-ui className="absolute bottom-[3.5vh] right-5 md:right-10">
        <button
          type="button"
          onClick={skip}
          className="rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm text-white/80 backdrop-blur transition-colors hover:border-white/50 hover:text-white"
        >
          Skip intro
        </button>
      </div>
      <span className="sr-only">Kurova AI. Intelligence beyond limits.</span>
    </div>,
    document.body,
  );
}
