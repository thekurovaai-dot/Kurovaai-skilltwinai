import { useLayoutEffect, type DependencyList, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './useReducedMotion';
import { afterIntro } from '@/components/cinema/introState';

gsap.registerPlugin(ScrollTrigger);

/**
 * The film language used across the site's other pages (the homepage has its
 * own fuller scroll story):
 *  - [data-cine-title] titles arrive out of a blur with an anamorphic flare
 *  - [data-cine]       elements rise out of a soft blur, in document order
 *  - [data-wipe]       panels open like a shutter from the centre line
 * Elements already on screen play as one opening sequence; the rest play as
 * they scroll in. Reduced motion shows everything as is.
 */
export function useCinema(root: RefObject<HTMLElement | null>, deps: DependencyList = [], opts: { delay?: number; light?: boolean } = {}) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const sceneTriggers = Array.from(el.querySelectorAll<HTMLElement>('[data-scene-name]')).map((section) =>
      ScrollTrigger.create({
        trigger: section,
        start: 'top 50%',
        end: 'bottom 50%',
        onToggle(self) {
          if (self.isActive)
            window.dispatchEvent(new CustomEvent('kurova:scene', { detail: { name: section.dataset.sceneName, tone: section.dataset.sceneTone ?? '167 139 250' } }));
        },
      }),
    );
    if (prefersReducedMotion()) return () => sceneTriggers.forEach((t) => t.kill());
    const light = opts.light ?? false;
    const blur = light ? 6 : 14;

    const opening: gsap.core.Animation[] = [];
    let cancelWait = () => {};
    const ctx = gsap.context(() => {
      const inView = (node: Element) => node.getBoundingClientRect().top < window.innerHeight * 0.92;
      let order = 0;
      const nextDelay = () => (opts.delay ?? 0.15) + order++ * (light ? 0.05 : 0.11);

      el.querySelectorAll<HTMLElement>('[data-cine-title]').forEach((title) => {
        if (!light) {
          if (getComputedStyle(title).position === 'static') title.style.position = 'relative';
          const flare = document.createElement('span');
          flare.setAttribute('aria-hidden', 'true');
          flare.className =
            'pointer-events-none absolute left-[-8%] top-1/2 h-[2px] w-[116%] origin-left bg-gradient-to-r from-transparent via-cyan-100 to-transparent opacity-0 shadow-[0_0_26px_5px_rgb(103_232_249/0.4)]';
          title.appendChild(flare);
        }
        const flare = title.querySelector(':scope > span[aria-hidden="true"].origin-left');
        const now = inView(title);
        const tl = gsap.timeline(now ? { delay: nextDelay(), paused: true } : { scrollTrigger: { trigger: title, start: 'top 88%', once: true } });
        if (now) opening.push(tl);
        tl.from(title, { opacity: 0, y: light ? 10 : 34, filter: `blur(${blur}px)`, letterSpacing: light ? undefined : '0.04em', duration: light ? 0.6 : 1.3, ease: 'expo.out', clearProps: 'filter,letterSpacing' });
        if (flare) {
          tl.fromTo(flare, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 0.7, ease: 'power2.out' }, 0.15).to(
            flare,
            { opacity: 0, duration: 0.9, ease: 'power2.in' },
            0.75,
          );
        }
      });

      el.querySelectorAll<HTMLElement>('[data-cine]').forEach((node) => {
        const vars = { opacity: 0, y: light ? 8 : 22, filter: `blur(${light ? 4 : 8}px)`, duration: light ? 0.5 : 1.1, ease: 'expo.out', clearProps: 'filter,transform' };
        if (inView(node)) opening.push(gsap.from(node, { ...vars, delay: nextDelay(), paused: true }));
        else gsap.from(node, { ...vars, scrollTrigger: { trigger: node, start: 'top 90%', once: true } });
      });

      el.querySelectorAll<HTMLElement>('[data-wipe]').forEach((node) => {
        const vars = {
          clipPath: 'inset(0% 0% 0% 0%)',
          scale: 1,
          filter: 'brightness(1)',
          duration: light ? 0.8 : 1.5,
          ease: 'expo.inOut',
          clearProps: 'clipPath,filter,scale',
        };
        const from = { clipPath: 'inset(50% 0% 50% 0%)', scale: 1.04, filter: 'brightness(1.8)' };
        if (inView(node)) opening.push(gsap.fromTo(node, from, { ...vars, delay: nextDelay(), paused: true }));
        else gsap.fromTo(node, from, { ...vars, scrollTrigger: { trigger: node, start: 'top 85%', once: true } });
      });
      // Camera moves: each shot arrives from depth and passes the lens on the way out.
      el.querySelectorAll<HTMLElement>('[data-shot]').forEach((shot) => {
        const section = shot.closest('section') ?? shot;
        gsap.fromTo(
          shot,
          { scale: 0.9, opacity: 0.25, filter: 'blur(8px)', transformOrigin: '50% 30%' },
          { scale: 1, opacity: 1, filter: 'blur(0px)', ease: 'power2.out', scrollTrigger: { trigger: section, start: 'top bottom', end: 'top 30%', scrub: 0.5 } },
        );
        gsap.fromTo(
          shot,
          { scale: 1, opacity: 1, filter: 'blur(0px)' },
          {
            scale: 1.05,
            opacity: 0.2,
            filter: 'blur(6px)',
            ease: 'power2.in',
            immediateRender: false,
            scrollTrigger: { trigger: section, start: 'bottom 40%', end: 'bottom top', scrub: 0.5 },
          },
        );
      });

      // Shots already on screen play together, after any opening film.
      cancelWait = afterIntro(() => opening.forEach((a) => a.play()));
    }, el);

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh).catch(() => {});
    return () => {
      cancelWait();
      sceneTriggers.forEach((t) => t.kill());
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
