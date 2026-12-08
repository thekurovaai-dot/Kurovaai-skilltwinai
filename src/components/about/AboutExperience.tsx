import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight } from 'lucide-react';
import { LinkButton } from '@/components/ui/Button';
import { LogoMark } from '@/components/layout/Logo';
import { hasWebGL } from '@/lib/webgl';
import { cn } from '@/lib/utils';
import { useMediaQuery, useReducedMotion } from '@/hooks/useReducedMotion';
import { setCorePaused } from '@/components/three/storyStore';
import { aboutStore } from './aboutStore';
import { EcosystemLabels } from './EcosystemLabels';
import { TeamShowcase } from './TeamShowcase';
import { SCENES } from './scenes';
import { StageBoundary } from './StageBoundary';

gsap.registerPlugin(ScrollTrigger);

const AboutCanvas = lazy(() => import('./AboutCanvas'));

/** Words wrapped for the blur-to-sharp reveal. Screen readers get the sentence. */
function Words({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn('block', className)}>
      {text.split(' ').map((w, i, all) => (
        <span key={i}>
          <span data-cw className="inline-block will-change-[transform,filter,opacity]">
            {w}
          </span>
          {i < all.length - 1 && ' '}
        </span>
      ))}
    </span>
  );
}

function Scene({
  index,
  align,
  children,
  tall,
}: {
  index: number;
  align: 'left' | 'right' | 'center';
  children: ReactNode;
  tall?: boolean;
}) {
  const anchor = SCENES[index]!.anchor;
  return (
    <article
      data-scene={index}
      aria-label={SCENES[index]!.name}
      className={cn('pointer-events-none relative md:flex md:items-center', tall ? 'min-h-[175svh]' : 'min-h-[150svh]')}
    >
      {/* Hash links land with this scene centred on screen, fully formed. */}
      {index > 0 && <span id={anchor} className="absolute left-0 top-[calc(50%-50svh)] h-px w-px" aria-hidden />}
      {/* Phones: the text starts just below the 3D structure once it has formed. */}
      <div className={cn('container-k w-full md:pt-0', tall ? 'pt-[81.5svh]' : 'pt-[69svh]')}>
        <div
          data-cine-content
          className={cn(
            'pointer-events-auto [text-shadow:0_2px_28px_rgb(0_0_0/0.85)]',
            align === 'left' && 'max-w-[34rem]',
            align === 'right' && 'max-w-[34rem] md:ml-auto',
            align === 'center' && 'mx-auto max-w-6xl',
          )}
        >
          {children}
        </div>
      </div>
    </article>
  );
}

const headline = 'font-display font-medium tracking-[-0.035em] text-ink';

const vision = [
  {
    term: 'Vision',
    body: 'A world where everyone has an intelligent partner for their growth: one that understands what they know, sees where they could go, and helps them get there.',
  },
  {
    term: 'Mission',
    body: 'Build AI products that turn a person’s own context into practical guidance, and make that guidance available to anyone with a browser.',
  },
  {
    term: 'Approach to innovation',
    body: 'Start from a real decision someone has to make. Build the smallest system that genuinely helps, check that it did, then expand. Privacy and security are designed in from the first line of code.',
  },
];

/**
 * KUROVA AI — the cinematic About experience. A pinned WebGL stage morphs a
 * particle brain through six scenes while the story scrolls over it.
 */
export function AboutExperience() {
  const section = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const compact = useMediaQuery('(max-width: 767px)');
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [near, setNear] = useState(false);
  const [active, setActive] = useState(false);
  const [scene, setScene] = useState(0);

  useEffect(() => {
    let forced = false;
    try {
      forced = new URLSearchParams(window.location.search).has('webgl');
    } catch {
      /* ignore */
    }
    setWebgl(forced || hasWebGL());
  }, []);

  // Load the stage ahead of time; render it only while the section is on screen.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const nearObs = new IntersectionObserver(([e]) => e?.isIntersecting && setNear(true), { rootMargin: '150% 0px' });
    const activeObs = new IntersectionObserver(([e]) => setActive(!!e?.isIntersecting), { rootMargin: '0px' });
    nearObs.observe(el);
    activeObs.observe(el);
    return () => {
      nearObs.disconnect();
      activeObs.disconnect();
    };
  }, []);

  // The homepage's own core rests while this section fills the screen.
  useEffect(() => {
    setCorePaused(active);
    return () => setCorePaused(false);
  }, [active]);

  // Scroll → scene position: scene i is fully formed when its block is centred.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const blocks = Array.from(el.querySelectorAll<HTMLElement>('[data-scene]'));
    let centres: number[] = [];
    const measure = () => {
      centres = blocks.map((b) => {
        const r = b.getBoundingClientRect();
        return r.top + window.scrollY + r.height / 2;
      });
    };
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!centres.length) return;
      const v = window.scrollY + window.innerHeight / 2;
      let s = 0;
      if (v >= centres[centres.length - 1]!) s = centres.length - 1;
      else
        for (let i = 0; i < centres.length - 1; i++) {
          if (v < centres[i + 1]!) {
            s = i + Math.max(0, (v - centres[i]!) / (centres[i + 1]! - centres[i]!));
            break;
          }
        }
      aboutStore.target = s;
      setScene(Math.min(SCENES.length - 1, Math.round(s)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };
    const onMove = (e: PointerEvent) => {
      aboutStore.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      aboutStore.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      aboutStore.pointer.movedAt = performance.now();
    };
    measure();
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onMove, { passive: true });
    ScrollTrigger.addEventListener('refresh', onResize);
    document.fonts?.ready.then(onResize).catch(() => {});
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      ScrollTrigger.removeEventListener('refresh', onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Typography: words sharpen out of a blur as each scene arrives, and the
  // whole block lifts away as it leaves.
  useLayoutEffect(() => {
    const el = section.current;
    if (!el || reduced) return;
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>('[data-cine-words]').forEach((h) => {
        gsap.fromTo(
          h.querySelectorAll('[data-cw]'),
          { opacity: 0, yPercent: 65, filter: 'blur(14px)' },
          {
            opacity: 1,
            yPercent: 0,
            filter: 'blur(0px)',
            ease: 'none',
            stagger: 0.07,
            scrollTrigger: { trigger: h, start: 'top 94%', end: 'top 52%', scrub: 0.8 },
          },
        );
      });
      el.querySelectorAll<HTMLElement>('[data-cine-fade]').forEach((p) => {
        gsap.fromTo(
          p,
          { opacity: 0, y: 34, filter: 'blur(8px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'top 86%', scrub: 0.8 } },
        );
      });
      el.querySelectorAll<HTMLElement>('[data-cine-content]').forEach((c) => {
        gsap.to(c, {
          opacity: 0,
          y: -70,
          filter: 'blur(10px)',
          ease: 'none',
          scrollTrigger: { trigger: c, start: 'bottom 32%', end: 'bottom -2%', scrub: 0.8 },
        });
      });
      const cards = el.querySelectorAll<HTMLElement>('[data-team-card]');
      gsap.fromTo(
        cards,
        { opacity: 0, y: 80, rotateY: (i: number) => (i - 1) * 24, z: -240, filter: 'blur(12px)' },
        {
          opacity: 1,
          y: 0,
          rotateY: 0,
          z: 0,
          filter: 'blur(0px)',
          ease: 'none',
          stagger: 0.14,
          scrollTrigger: { trigger: cards[0]?.parentElement ?? el, start: 'top 95%', end: 'top 45%', scrub: 0.9 },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [reduced]);

  const jumpTo = (i: number) => {
    const block = section.current?.querySelectorAll<HTMLElement>('[data-scene]')[i];
    if (!block) return;
    const r = block.getBoundingClientRect();
    window.scrollTo({ top: r.top + window.scrollY + r.height / 2 - window.innerHeight / 2, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <section id="about" ref={section} className="relative z-10 bg-[#020304]" aria-label="About Kurova AI">
      {/* Pinned stage: the 3D scene, cinematic framing, labels and scene navigation */}
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="absolute inset-0" aria-hidden>
          {webgl && near ? (
            <StageBoundary fallback={<StaticBackdrop scene={scene} />}>
              <Suspense fallback={<StaticBackdrop scene={scene} />}>
                <AboutCanvas compact={compact} still={reduced} active={active} />
              </Suspense>
            </StageBoundary>
          ) : (
            <StaticBackdrop scene={scene} />
          )}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgb(2_3_4/0.78)_100%)]" />
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#020304] to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#020304] to-transparent" />
          {/* Phones: darken the lower half, where the text passes over the scene */}
          <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-b from-transparent via-[#020304]/55 to-[#020304]/80 md:hidden" />
        </div>
        {webgl && <EcosystemLabels running={active && !compact} />}

        {/* Scene caption, like a film's chapter card */}
        <div className="pointer-events-none absolute inset-x-0 top-[4.6rem] md:bottom-7 md:top-auto" aria-hidden>
          <div className="container-k flex items-center gap-4 text-xs text-white/55">
            <span className="font-display tabular-nums text-white/80">
              {String(scene + 1).padStart(2, '0')} / {String(SCENES.length).padStart(2, '0')}
            </span>
            <span className="relative h-px w-24 bg-white/15">
              <span
                className="absolute inset-y-0 left-0 bg-teal-300 transition-[width] duration-500"
                style={{ width: `${((scene + 1) / SCENES.length) * 100}%` }}
              />
            </span>
            <span>{SCENES[scene]!.name}</span>
          </div>
        </div>

        {/* Scene rail */}
        <nav aria-label="About Kurova AI scenes" className="absolute right-4 top-1/2 z-10 hidden -translate-y-1/2 lg:block">
          <ol className="flex flex-col items-end gap-2.5">
            {SCENES.map((s, i) => (
              <li key={s.name}>
                <button
                  type="button"
                  onClick={() => jumpTo(i)}
                  aria-label={s.name}
                  aria-current={scene === i ? 'step' : undefined}
                  className="group relative flex h-4 items-center justify-end"
                >
                  <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded bg-black/70 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    {s.name}
                  </span>
                  <span
                    className={cn(
                      'h-px transition-all duration-500',
                      scene === i ? 'w-8 bg-teal-300' : 'w-3.5 bg-white/35 group-hover:w-6 group-hover:bg-white/70',
                    )}
                  />
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      {/* The story, scrolling over the pinned stage */}
      <div className="relative -mt-[100svh]">
        <Scene index={0} align="left">
          <h2 data-cine-words className={cn(headline, 'text-[clamp(2.4rem,4.7vw,4.5rem)] leading-[1]')}>
            <Words text="Beyond Artificial Intelligence." />
            <Words text="Toward Infinite Possibilities." className="md:pl-[0.9em]" />
          </h2>
          <p data-cine-fade className="mt-8 max-w-md text-lg leading-relaxed text-white/72">
            Kurova AI is the parent company behind SkillTwin AI. We design, build and run AI products end to end, models, data and
            software together, and we only ship what does real work for the people using it.
          </p>
        </Scene>

        <Scene index={1} align="right">
          <h2 data-cine-words className={cn(headline, 'text-[clamp(2.4rem,4.7vw,4.5rem)] leading-[1]')}>
            <Words text="Connecting Intelligence." />
            <Words text="Engineering Possibilities." className="md:pl-[0.9em]" />
          </h2>
          <p data-cine-fade className="mt-8 max-w-md text-lg leading-relaxed text-white/72">
            Reasoning models grounded in structured data. We pair large language models with databases of skills, roles and progress,
            so every answer is tied to facts about you rather than generic advice.
          </p>
        </Scene>

        <Scene index={2} align="left">
          <h2 data-cine-words className={cn(headline, 'text-[clamp(2.1rem,4.4vw,3.9rem)] leading-[1.03]')}>
            <Words text="We engineer intelligent systems that empower people, businesses and industries." />
          </h2>
          <p data-cine-fade className="mt-8 max-w-md text-lg leading-relaxed text-white/72">
            Kurova AI builds intelligent AI systems that help people and businesses learn, work and grow.
          </p>
        </Scene>

        <Scene index={3} align="left">
          <h2 data-cine-words className={cn(headline, 'text-[clamp(2.1rem,4.2vw,3.6rem)] leading-[1.04]')}>
            <Words text="Everyone deserves an intelligent partner for their growth." />
          </h2>
          <dl className="relative mt-10 space-y-7 pl-7">
            <span className="absolute bottom-2 left-[3px] top-2 w-px bg-gradient-to-b from-teal-300/70 via-violet-300/40 to-transparent" aria-hidden />
            {vision.map((v) => (
              <div key={v.term} data-cine-fade className="relative">
                <span className="absolute -left-7 top-[0.45rem] size-[7px] rounded-full bg-teal-300 shadow-[0_0_14px_3px_rgb(45_212_191/0.6)]" aria-hidden />
                <dt className="font-display text-lg font-medium text-ink">{v.term}</dt>
                <dd className="mt-1.5 text-[0.98rem] leading-relaxed text-white/70">{v.body}</dd>
              </div>
            ))}
          </dl>
        </Scene>

        <Scene index={4} align="left">
          <h2 data-cine-words className={cn(headline, 'text-[clamp(2.1rem,4.3vw,3.7rem)] leading-[1.04]')}>
            <Words text="Kurova AI builds the intelligence." />
            <Words text="SkillTwin AI puts it to work." />
          </h2>
          <p data-cine-fade className="mt-8 max-w-md text-lg leading-relaxed text-white/72">
            SkillTwin AI is our first product: an AI-powered career operating system that helps people discover their potential,
            understand their skills, simulate career possibilities and build their future.
          </p>
          <div data-cine-fade className="mt-8 flex flex-wrap items-center gap-4">
            <LinkButton to="/skilltwin" iconRight={<ArrowRight className="size-4" />}>
              Explore SkillTwin AI
            </LinkButton>
            <span className="inline-flex items-center gap-2 text-sm text-white/60">
              <LogoMark className="h-4" /> A Kurova AI product
            </span>
          </div>
        </Scene>

        <Scene index={5} align="center" tall>
          <h2 data-cine-words className={cn(headline, 'mb-12 text-center text-[clamp(2.2rem,4.6vw,4rem)] leading-[1.02]')}>
            <Words text="The people building Kurova" />
          </h2>
          <TeamShowcase />
        </Scene>
      </div>
    </section>
  );
}

/** Shown before the 3D stage loads, and instead of it without WebGL. */
/** Glow colours for the still backdrop, one pair per scene (matches the 3D backdrop). */
const STATIC_TINTS: [string, string][] = [
  ['rgb(45 212 191 / 0.18)', 'rgb(167 139 250 / 0.14)'],
  ['rgb(56 189 248 / 0.2)', 'rgb(45 212 191 / 0.12)'],
  ['rgb(139 92 246 / 0.22)', 'rgb(34 211 238 / 0.12)'],
  ['rgb(99 102 241 / 0.2)', 'rgb(251 146 60 / 0.16)'],
  ['rgb(52 211 153 / 0.2)', 'rgb(167 139 250 / 0.14)'],
  ['rgb(251 146 60 / 0.18)', 'rgb(167 139 250 / 0.12)'],
];

function StaticBackdrop({ scene = 0 }: { scene?: number }) {
  const [a, b] = STATIC_TINTS[scene] ?? STATIC_TINTS[0]!;
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#020304]">
      <div
        className="absolute right-[-10vw] top-[10vh] h-[80vh] w-[70vw] rounded-full transition-[background] duration-1000"
        style={{ background: `radial-gradient(closest-side, ${a}, transparent)` }}
      />
      <div
        className="absolute bottom-[-20vh] left-[-10vw] h-[70vh] w-[60vw] rounded-full transition-[background] duration-1000"
        style={{ background: `radial-gradient(closest-side, ${b}, transparent)` }}
      />
      <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(rgb(255_255_255/0.35)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(ellipse_at_70%_45%,black,transparent_70%)]" />
      <LogoMark className="absolute right-[12vw] top-1/2 h-[38vh] -translate-y-1/2 opacity-[0.12]" />
    </div>
  );
}
