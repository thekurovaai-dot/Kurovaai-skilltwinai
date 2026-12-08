import { useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { founder } from '@/lib/site';
import { LogoMark } from '@/components/layout/Logo';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';

/**
 * The founder's profile, opened from his team card. It plays as its own short
 * scene: the frame closes in, the portrait arrives out of depth and turns in
 * 3D with the pointer, the name sharpens, and the story follows as you scroll.
 */
export function FounderProfile({ onClose }: { onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const portrait = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);

  // Lock the page behind, focus the dialog, close on Escape, return focus after.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    closeBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab' && root.current) {
        const f = root.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0]!;
        const last = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      html.style.overflow = prev;
      before?.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opening scene
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const q = gsap.utils.selector(el);
    const ctx = gsap.context(() => {
      gsap
        .timeline({ defaults: { ease: 'expo.out' } })
        .fromTo(q('[data-f-bg]'), { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0)
        .fromTo(q('[data-f-bar="top"]'), { yPercent: -100 }, { yPercent: 0, duration: 0.55, ease: 'expo.inOut' }, 0)
        .fromTo(q('[data-f-bar="bottom"]'), { yPercent: 100 }, { yPercent: 0, duration: 0.55, ease: 'expo.inOut' }, 0)
        .to(q('[data-f-bar]'), { height: '4vh', duration: 0.9, ease: 'expo.inOut' }, 0.6)
        .fromTo(q('[data-f-glow]'), { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 1.6 }, 0.4)
        .fromTo(
          q('[data-f-portrait]'),
          { opacity: 0, z: -600, rotateY: -38, rotateX: 10, filter: 'blur(14px)' },
          { opacity: 1, z: 0, rotateY: -10, rotateX: 3, filter: 'blur(0px)', duration: 1.8 },
          0.55,
        )
        .fromTo(q('[data-f-sweep]'), { xPercent: -180 }, { xPercent: 180, duration: 1.2, ease: 'power2.inOut' }, 1.5)
        .fromTo(q('[data-f-kicker]'), { opacity: 0, letterSpacing: '0.8em' }, { opacity: 1, letterSpacing: '0.32em', duration: 1.2 }, 1.0)
        .fromTo(q('[data-f-name] span'), { opacity: 0, yPercent: 60, filter: 'blur(12px)' }, { opacity: 1, yPercent: 0, filter: 'blur(0px)', duration: 1.2, stagger: 0.12 }, 1.15)
        .fromTo(q('[data-f-flare]'), { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 0.7, ease: 'power2.out' }, 1.35)
        .to(q('[data-f-flare]'), { opacity: 0, duration: 1 }, 2.0)
        .fromTo(q('[data-f-title], [data-f-cue]'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1, stagger: 0.12 }, 1.6);

      // The story reveals as it scrolls into view inside the dialog
      q('[data-f-reveal]').forEach((node) => {
        gsap.set(node, { opacity: 0, y: 30, filter: 'blur(8px)' });
      });
      const io = new IntersectionObserver(
        (entries) =>
          entries.forEach((e) => {
            if (!e.isIntersecting) return;
            gsap.to(e.target, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.1, ease: 'expo.out' });
            io.unobserve(e.target);
          }),
        { root: scroller.current, threshold: 0.2 },
      );
      q('[data-f-reveal]').forEach((n) => io.observe(n));
      return () => io.disconnect();
    }, el);
    return () => ctx.revert();
  }, []);

  // The portrait turns with the pointer and sways gently on its own.
  useEffect(() => {
    const el = portrait.current;
    if (!el || prefersReducedMotion()) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      el.style.setProperty('--sway-y', `${Math.sin(t * 0.6) * 6}deg`);
      el.style.setProperty('--sway-x', `${Math.cos(t * 0.45) * 3}deg`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = portrait.current;
    if (!el || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--px', `${x * 22}deg`);
    el.style.setProperty('--py', `${-y * 16}deg`);
    el.style.setProperty('--lx', `${(x + 0.5) * 100}%`);
    el.style.setProperty('--ly', `${(y + 0.5) * 100}%`);
  };

  function close() {
    if (closing.current) return;
    closing.current = true;
    const el = root.current;
    if (!el || prefersReducedMotion()) return onClose();
    const q = gsap.utils.selector(el);
    gsap
      .timeline({ onComplete: onClose })
      .to(q('[data-f-content]'), { opacity: 0, scale: 0.96, filter: 'blur(10px)', duration: 0.45, ease: 'power2.in' }, 0)
      .to(q('[data-f-bar]'), { height: '50vh', duration: 0.5, ease: 'expo.in' }, 0.1)
      .to(q('[data-f-bg]'), { opacity: 0, duration: 0.3 }, 0.5)
      .to(q('[data-f-bar="top"]'), { yPercent: -100, duration: 0.4, ease: 'expo.out' }, 0.62)
      .to(q('[data-f-bar="bottom"]'), { yPercent: 100, duration: 0.4, ease: 'expo.out' }, 0.62);
  }

  const [first, ...restName] = founder.name.split(' ');

  return createPortal(
    <div ref={root} role="dialog" aria-modal="true" aria-labelledby="founder-name" className="fixed inset-0 z-[950]">
      <div data-f-bg className="absolute inset-0 bg-[#030507]" aria-hidden />

      <div ref={scroller} data-f-content className="absolute inset-0 overflow-y-auto overscroll-contain" onPointerMove={onMove}>
        {/* Opening shot: the portrait in 3D beside the name */}
        <section className="relative flex min-h-svh items-center">
          <div
            data-f-glow
            className="pointer-events-none absolute left-[8%] top-1/2 size-[90vmin] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(45_212_191/0.2),rgb(124_92_230/0.1)_55%,transparent)]"
            aria-hidden
          />
          <div className="container-k relative grid items-center gap-12 py-24 lg:grid-cols-12 lg:gap-16">
            <div className="flex justify-center [perspective:1400px] lg:col-span-5">
              <div
                ref={portrait}
                data-f-portrait
                className="relative w-[min(78vw,400px)] [transform-style:preserve-3d] [transform:rotateY(calc(var(--py,0deg)*0+var(--px,0deg)+var(--sway-y,0deg)))_rotateX(calc(var(--py,0deg)+var(--sway-x,0deg)))] transition-transform duration-300 ease-out"
              >
                {/* Depth layers behind the photo */}
                <div className="absolute -inset-6 rounded-[34px] border border-teal-200/15 [transform:translateZ(-80px)]" aria-hidden />
                <div className="absolute -inset-3 rounded-[30px] bg-gradient-to-br from-teal-300/25 via-transparent to-violet-400/25 blur-xl [transform:translateZ(-40px)]" aria-hidden />
                <div className="relative overflow-hidden rounded-[26px] border border-white/15 shadow-[0_40px_120px_-20px_rgb(0_0_0/0.8)]">
                  <picture>
                    <source srcSet={`${founder.photo}.webp`} type="image/webp" />
                    <img
                      src={`${founder.photo}.jpg`}
                      alt={`${founder.name}, ${founder.title}`}
                      width={800}
                      height={1000}
                      className="block aspect-[4/5] w-full object-cover object-[50%_18%]"
                    />
                  </picture>
                  <span
                    className="absolute inset-0 bg-[radial-gradient(circle_at_var(--lx,30%)_var(--ly,20%),rgb(255_255_255/0.18),transparent_55%)] mix-blend-soft-light"
                    aria-hidden
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" aria-hidden />
                  <span
                    data-f-sweep
                    className="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    aria-hidden
                  />
                </div>
                <LogoMark className="absolute right-5 top-5 h-6 [transform:translateZ(60px)]" />
                <p className="absolute bottom-5 left-5 font-display text-sm text-white/85 [transform:translateZ(50px)]">Founder & CEO</p>
              </div>
            </div>

            <div className="relative lg:col-span-7">
              <p data-f-kicker className="font-display text-xs text-teal-200/80 md:text-sm">
                ABOUT THE FOUNDER
              </p>
              <h2 id="founder-name" data-f-name className="relative mt-5 font-display text-[clamp(2.8rem,7vw,6rem)] font-semibold leading-[0.95] tracking-[-0.04em] text-white">
                <span className="block">{first}</span>
                <span className="block">{restName.join(' ')}</span>
                <span
                  data-f-flare
                  className="pointer-events-none absolute left-[-6%] top-1/2 h-[2px] w-[112%] origin-left bg-gradient-to-r from-transparent via-cyan-100 to-transparent opacity-0 shadow-[0_0_26px_5px_rgb(103_232_249/0.4)]"
                  aria-hidden
                />
              </h2>
              <p data-f-title className="mt-6 text-lg text-white/75 md:text-xl">
                {founder.title}
              </p>
              <p data-f-cue className="mt-12 text-sm text-white/40">
                Scroll for the story
              </p>
            </div>
          </div>
        </section>

        {/* The story */}
        <section className="relative pb-28">
          <div className="container-k grid gap-16 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              {founder.about.map((para, i) => (
                <p
                  key={i}
                  data-f-reveal
                  className={i === 0 ? 'font-display text-2xl leading-snug text-white md:text-3xl' : 'text-lg leading-relaxed text-white/70'}
                >
                  {para}
                </p>
              ))}
            </div>

            <div className="space-y-12 lg:col-span-4 lg:col-start-9">
              <div data-f-reveal>
                <h3 className="font-display text-sm text-teal-200/80">Core Focus</h3>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {founder.focus.map((f) => (
                    <li key={f} className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-white/85">
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <div data-f-reveal>
                <h3 className="font-display text-sm text-teal-200/80">Education</h3>
                <p className="mt-4 font-display text-lg text-white">{founder.education.degree}</p>
                <p className="mt-1 text-white/60">{founder.education.school}</p>
              </div>
              <div data-f-reveal>
                <h3 className="font-display text-sm text-teal-200/80">Based in</h3>
                <p className="mt-4 text-lg text-white">{founder.basedIn}</p>
              </div>
            </div>
          </div>

          <figure data-f-reveal className="container-k mt-28 text-center">
            <figcaption className="font-display text-sm text-teal-200/80">Our Vision</figcaption>
            <blockquote className="mx-auto mt-6 max-w-4xl font-display text-[clamp(1.8rem,4.5vw,3.6rem)] font-medium leading-[1.1] tracking-[-0.03em] text-white">
              “{founder.vision}”
            </blockquote>
          </figure>
        </section>
      </div>

      {/* Widescreen frame and the way out */}
      <div data-f-bar="top" className="pointer-events-none absolute inset-x-0 top-0 h-[14vh] bg-black" aria-hidden />
      <div data-f-bar="bottom" className="pointer-events-none absolute inset-x-0 bottom-0 h-[14vh] bg-black" aria-hidden />
      <button
        ref={closeBtn}
        type="button"
        onClick={close}
        className="absolute right-4 top-[calc(4vh+12px)] z-10 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/50 px-4 py-2 text-sm text-white/85 backdrop-blur transition-colors hover:border-white/50 hover:text-white md:right-8"
      >
        <X className="size-4" aria-hidden />
        Close
      </button>
    </div>,
    document.body,
  );
}
