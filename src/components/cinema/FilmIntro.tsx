import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { BRAND, MARK_CHEVRON, MARK_FACET, MARK_STROKE, MARK_VIEWBOX } from '@/components/brand/logoPaths';
import { Wordmark } from '@/components/layout/Logo';
import { finishIntro, markIntroPlaying, shouldPlayIntro } from './introState';
import { IntroScore, type Beats } from './introSound';

/**
 * The opening title sequence, about nine seconds, shown on the first visit:
 * a projector line, "Kurova AI presents", the mark drawn in light and swept by
 * a flare, the wordmark and tagline, then the camera pushes through the mark
 * into the homepage. Skippable at any point (button, Escape, Enter).
 */
type Props = {
  /** 'full' is the ~9 s homepage film; 'short' (~4 s) and 'brief' (~2.6 s) open other pages. */
  length?: 'full' | 'short' | 'brief';
  /** Title under the mark; defaults to the Kurova wordmark. */
  title?: ReactNode;
  tagline?: string;
};

export function FilmIntro({ length = 'full', title, tagline = 'Intelligence beyond limits.' }: Props) {
  const [show] = useState(() => {
    const play = shouldPlayIntro();
    if (play) markIntroPlaying();
    return play;
  });
  const [gone, setGone] = useState(false);
  // Browsers allow sound only after a click on the page. When the visitor has
  // not clicked yet (they opened the link directly), the film waits behind an
  // Enter screen, so their click starts the picture and the sound together.
  const [waiting, setWaiting] = useState(() => {
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    return ua ? !ua.hasBeenActive : true;
  });
  const full = length === 'full';
  const root = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const score = useRef<IntroScore | null>(null);
  const beats = useRef<Beats | null>(null);
  const scored = useRef(false);

  useLayoutEffect(() => {
    const el = root.current;
    if (!show || !el) return;
    const html = document.documentElement;
    html.style.overflow = 'hidden';

    const q = gsap.utils.selector(el);
    const end = () => {
      score.current?.end();
      html.style.overflow = '';
      finishIntro();
      setGone(true);
    };

    // Seconds into the film for each beat; shorter films skip the "presents" card.
    const k = length === 'brief' ? 0.42 : length === 'short' ? 0.55 : 1;
    const at = (sec: number) => (full ? sec : Math.max(0.15, (sec - 2.4) * k + 0.25));
    const d = (sec: number) => (full ? sec : sec * Math.max(k, 0.6));

    const t = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: end, paused: waiting });
    tl.current = t;
    t.set(q('[data-stroke]'), { strokeDasharray: 1, strokeDashoffset: 1 }).set(q('[data-fill]'), { opacity: 0 });
    if (full) {
      t.fromTo(q('[data-line]'), { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 1.3, ease: 'expo.inOut' }, 0.3)
        .fromTo(
          q('[data-presents]'),
          { opacity: 0, filter: 'blur(10px)', letterSpacing: '0.6em' },
          { opacity: 1, filter: 'blur(0px)', letterSpacing: '0.32em', duration: 1.4 },
          1.0,
        )
        .to(q('[data-presents]'), { opacity: 0, filter: 'blur(8px)', duration: 0.7, ease: 'power2.in' }, 2.35)
        .to(q('[data-line]'), { scaleY: 40, opacity: 0, duration: 0.9, ease: 'power2.in' }, 2.4);
    } else {
      t.fromTo(q('[data-line]'), { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.5, ease: 'expo.out' }, 0)
        .to(q('[data-line]'), { scaleY: 40, opacity: 0, duration: 0.5, ease: 'power2.in' }, 0.35);
    }
    t
      // The mark is drawn in light, then filled
      .to(q('[data-stroke]'), { strokeDashoffset: 0, duration: d(1.7), ease: 'power2.inOut', stagger: d(0.22) }, at(2.6))
      .fromTo(q('[data-mark]'), { scale: 0.86, rotateY: -28 }, { scale: 1, rotateY: 0, duration: d(3.2), ease: 'power2.out' }, at(2.6))
      .to(q('[data-fill]'), { opacity: 1, duration: d(1.0), stagger: d(0.12) }, at(4.1))
      .to(q('[data-stroke]'), { opacity: 0, duration: d(0.8) }, at(4.5))
      .fromTo(q('[data-glow]'), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: d(1.6) }, at(4.0))
      // Anamorphic flare sweeps across
      .fromTo(q('[data-sweep]'), { xPercent: -160, opacity: 0 }, { xPercent: 160, opacity: 1, duration: d(1.1), ease: 'power2.inOut' }, at(5.0))
      .fromTo(q('[data-flare]'), { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: d(0.5), ease: 'power2.out' }, at(5.2))
      .to(q('[data-flare]'), { opacity: 0, duration: d(0.9) }, at(5.75))
      // Title and tagline
      .fromTo(q('[data-wordmark]'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: d(1.1), ease: 'expo.inOut' }, at(5.4))
      .fromTo(
        q('[data-tag] span'),
        { opacity: 0, y: 14, filter: 'blur(12px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: d(1.0), stagger: d(0.14) },
        at(6.4),
      )
      .addLabel('out', at(7.9))
      // Push through the mark into the page
      .to(q('[data-tag], [data-wordmark]'), { opacity: 0, y: -10, filter: 'blur(8px)', duration: 0.6, ease: 'power2.in' }, 'out')
      .to(q('[data-mark]'), { scale: 9, opacity: 0, filter: 'blur(6px)', duration: full ? 1.3 : 1, ease: 'expo.in' }, 'out+=0.1')
      .to(q('[data-glow]'), { scale: 3, opacity: 0, duration: 1.1, ease: 'power2.in' }, 'out+=0.1')
      .to(q('[data-bar="top"]'), { yPercent: -100, duration: 1.0, ease: 'expo.inOut' }, full ? 'out+=0.6' : 'out+=0.4')
      .to(q('[data-bar="bottom"]'), { yPercent: 100, duration: 1.0, ease: 'expo.inOut' }, full ? 'out+=0.6' : 'out+=0.4')
      .to(q('[data-backdrop]'), { opacity: 0, duration: 0.9, ease: 'power2.inOut' }, full ? 'out+=0.75' : 'out+=0.5')
      .to(q('[data-ui]'), { opacity: 0, duration: 0.4 }, 'out');

    beats.current = {
      line: full ? 0.3 : 0,
      presents: full ? 1.0 : null,
      draw: at(2.6),
      drawLength: d(1.7) + d(0.22),
      fill: at(4.1),
      flare: at(5.0),
      title: at(5.4),
      out: at(7.9),
    };
    startScore();

    const onKey = (e: KeyboardEvent) => {
      if (!tl.current?.isActive() && tl.current?.paused()) return; // the Enter screen handles its own keys
      if (e.key === 'Escape' || e.key === 'Enter') skip();
      else score.current?.resume();
    };
    // Any interaction lets the browser start the sound.
    const onPointer = () => score.current?.resume();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
      score.current?.silence();
      score.current?.end(0.2);
      t.kill();
      html.style.overflow = '';
      finishIntro();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  /** Creates the score and plays it from wherever the film is, once the browser allows audio. */
  function startScore() {
    const t = tl.current;
    if (!t || !beats.current) return;
    if (!score.current) score.current = IntroScore.create();
    const sc = score.current;
    if (!sc) return;
    const begin = () => {
      if (scored.current || !sc.running || !tl.current) return;
      scored.current = true;
      sc.play(beats.current!, tl.current.time());
    };
    // Plays at once where the browser allows it; otherwise from the first click or key press.
    sc.ctx.addEventListener('statechange', begin);
    void sc.resume().then(begin);
  }

  /** The visitor's click on the Enter screen: start the sound inside that click, then roll the film. */
  function enter() {
    if (!waiting) return;
    if (!score.current) score.current = IntroScore.create();
    void score.current?.resume();
    setWaiting(false);
    tl.current?.play();
  }

  function skip() {
    const t = tl.current;
    if (!t) return;
    const out = t.labels.out ?? 0;
    if (t.time() < out) {
      t.seek(out);
      if (scored.current) score.current?.skipToOut();
    }
    t.timeScale(1.8);
  }

  if (!show || gone) return null;

  // Portalled to <body> so it sits above the navigation and every stacking context.
  return createPortal(
    <div ref={root} className="fixed inset-0 z-[1000] overflow-hidden" role="presentation">
      <div data-backdrop className="absolute inset-0 bg-black" />
      {waiting && (
        <button
          type="button"
          autoFocus
          onClick={enter}
          className="group absolute inset-0 z-20 flex cursor-pointer flex-col items-center justify-center bg-black text-white focus-visible:outline-none"
        >
          <span className="relative flex size-24 items-center justify-center rounded-full border border-teal-200/40 transition-transform duration-500 group-hover:scale-110 group-focus-visible:scale-110">
            <span className="absolute inset-0 animate-ping rounded-full border border-teal-200/30" aria-hidden />
            <svg viewBox="0 0 24 24" className="ml-1 size-7 fill-teal-100" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <span className="mt-8 font-display text-lg tracking-[0.3em] text-white/85">ENTER</span>
          <span className="mt-3 text-sm text-white/45">Best with sound on</span>
        </button>
      )}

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
        {full ? 'Kurova AI presents' : ''}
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
          {title ?? <Wordmark />}
        </div>
        <p data-tag className="mt-5 flex gap-[0.35em] font-display text-[clamp(1rem,2.2vw,1.35rem)] text-white/75">
          {tagline.split(' ').map((w, i) => (
            <span key={`${w}-${i}`} className="opacity-0">
              {w}
            </span>
          ))}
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
      <span className="sr-only">{tagline}</span>
    </div>,
    document.body,
  );
}
