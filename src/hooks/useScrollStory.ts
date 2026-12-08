import { useLayoutEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { storyStore } from '@/components/three/storyStore';
import { prefersReducedMotion } from './useReducedMotion';
import { afterIntro } from '@/components/cinema/introState';

gsap.registerPlugin(ScrollTrigger);

/**
 * Wires the homepage scroll story:
 *  - global progress + velocity → the WebGL scene (particles react after 20%)
 *  - [data-stage]          → which pose the intelligence core eases to
 *  - [data-hero]           → the one orchestrated page-load sequence
 *  - [data-reveal]         → fade/rise once when entering the viewport
 *  - [data-reveal-group]   → staggered children
 *  - [data-split]          → word-by-word heading reveal (words pre-split in JSX)
 *  - [data-parallax]       → scrubbed vertical drift
 *  - [data-scrub-words]    → pinned statement whose words light up with scroll
 */
export function useScrollStory(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const html = document.documentElement;
    const reduced = prefersReducedMotion();
    let cancelIntroWait = () => {};
    storyStore.stage = 0;
    storyStore.progress = 0;

    const ctx = gsap.context(() => {
      // Progress and stages run even with reduced motion: the scene just doesn't animate.
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate(self) {
          storyStore.progress = self.progress;
          storyStore.velocity = gsap.utils.clamp(-1, 1, self.getVelocity() / 2500);
          html.style.setProperty('--story', self.progress.toFixed(3));
        },
      });

      el.querySelectorAll<HTMLElement>('[data-stage]').forEach((section) => {
        const stage = Number(section.dataset.stage ?? 0);
        ScrollTrigger.create({
          trigger: section,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle(self) {
            if (self.isActive) storyStore.stage = stage;
          },
        });
      });

      // The film frame's slate follows the scene on screen.
      el.querySelectorAll<HTMLElement>('[data-scene-name]').forEach((section) => {
        ScrollTrigger.create({
          trigger: section,
          start: 'top 50%',
          end: 'bottom 50%',
          onToggle(self) {
            if (self.isActive)
              window.dispatchEvent(
                new CustomEvent('kurova:scene', { detail: { name: section.dataset.sceneName, tone: section.dataset.sceneTone ?? '242 166 90' } }),
              );
          },
        });
      });

      if (reduced) return;
      html.classList.add('motion-ready');

      // Every scene is a camera move: it arrives from depth, sharpens, and
      // passes the lens on the way out.
      el.querySelectorAll<HTMLElement>('[data-shot]').forEach((shot) => {
        const section = shot.closest('section') ?? shot;
        gsap.fromTo(
          shot,
          { scale: 0.9, opacity: 0.25, filter: 'blur(8px)', transformOrigin: '50% 30%' },
          {
            scale: 1,
            opacity: 1,
            filter: 'blur(0px)',
            ease: 'power2.out',
            scrollTrigger: { trigger: section, start: 'top bottom', end: 'top 30%', scrub: 0.5 },
          },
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

      // Steps take the spotlight one at a time.
      el.querySelectorAll<HTMLElement>('[data-spotlight]').forEach((list) => {
        Array.from(list.children).forEach((item) => {
          item.classList.add('spot-dim');
          ScrollTrigger.create({
            trigger: item,
            start: 'top 65%',
            end: 'bottom 35%',
            toggleClass: { targets: item, className: 'spot-lit' },
          });
        });
      });

      // Columns track in from the right, one after another.
      el.querySelectorAll<HTMLElement>('[data-track]').forEach((row) => {
        gsap.fromTo(
          Array.from(row.children),
          { xPercent: 35, opacity: 0, filter: 'blur(6px)' },
          {
            xPercent: 0,
            opacity: 1,
            filter: 'blur(0px)',
            stagger: 0.18,
            ease: 'power2.out',
            scrollTrigger: { trigger: row, start: 'top 90%', end: 'top 35%', scrub: 0.6 },
          },
        );
      });

      // Hero: the single orchestrated load sequence. It waits for the opening
      // film, if one is playing, so the title lands as the film hands over.
      const heroWords = el.querySelectorAll('[data-hero] [data-word]');
      const heroRest = el.querySelectorAll('[data-hero] [data-hero-rest]');
      const heroIn = gsap
        .timeline({ paused: true, delay: 0.1 })
        .from(heroWords, { yPercent: 115, opacity: 0, filter: 'blur(14px)', duration: 1.4, ease: 'expo.out', stagger: 0.11 })
        .from(heroRest, { opacity: 0, y: 18, filter: 'blur(6px)', duration: 1, ease: 'expo.out', stagger: 0.1 }, '-=0.8');
      cancelIntroWait = afterIntro(() => heroIn.play());

      // Leaving the hero, the camera dollies back: the title grows, softens and fades.
      const heroTitle = el.querySelector<HTMLElement>('[data-hero] h1');
      const heroSection = el.querySelector<HTMLElement>('[data-hero]');
      if (heroTitle && heroSection) {
        gsap.to(heroTitle, {
          scale: 1.14,
          yPercent: -12,
          opacity: 0.08,
          filter: 'blur(8px)',
          transformOrigin: '30% 60%',
          ease: 'none',
          scrollTrigger: { trigger: heroSection, start: 'top top', end: 'bottom 15%', scrub: 0.4 },
        });
      }

      el.querySelectorAll<HTMLElement>('[data-reveal]').forEach((node) => {
        gsap.to(node, {
          opacity: 1,
          y: 0,
          duration: 1.1,
          ease: 'expo.out',
          scrollTrigger: { trigger: node, start: 'top 88%', once: true },
        });
      });

      el.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach((group) => {
        const children = Array.from(group.children);
        gsap.from(children, {
          opacity: 0,
          y: 24,
          duration: 0.9,
          ease: 'expo.out',
          stagger: 0.08,
          scrollTrigger: { trigger: group, start: 'top 85%', once: true },
        });
      });

      // Section titles arrive like title cards: out of a blur, with a lens flare.
      el.querySelectorAll<HTMLElement>('[data-split]').forEach((heading) => {
        const words = heading.querySelectorAll('[data-word]');
        if (getComputedStyle(heading).position === 'static') heading.style.position = 'relative';
        const flare = document.createElement('span');
        flare.setAttribute('aria-hidden', 'true');
        flare.className =
          'pointer-events-none absolute left-[-10%] top-1/2 h-[2px] w-[120%] origin-left bg-gradient-to-r from-transparent via-cyan-100 to-transparent opacity-0 shadow-[0_0_26px_5px_rgb(103_232_249/0.4)]';
        heading.appendChild(flare);
        gsap
          .timeline({ scrollTrigger: { trigger: heading, start: 'top 86%', once: true } })
          .from(words, { yPercent: 110, opacity: 0, filter: 'blur(12px)', duration: 1.2, ease: 'expo.out', stagger: 0.05 })
          .fromTo(flare, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 0.7, ease: 'power2.out' }, 0.15)
          .to(flare, { opacity: 0, duration: 0.9, ease: 'power2.in' }, 0.75);
      });

      // Panels open like a shutter from the centre line.
      el.querySelectorAll<HTMLElement>('[data-wipe]').forEach((node) => {
        gsap.fromTo(
          node,
          { clipPath: 'inset(50% 0% 50% 0%)', scale: 1.04, filter: 'brightness(1.8)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            scale: 1,
            filter: 'brightness(1)',
            duration: 1.5,
            ease: 'expo.inOut',
            clearProps: 'clipPath,filter,scale',
            scrollTrigger: { trigger: node, start: 'top 82%', once: true },
          },
        );
      });

      el.querySelectorAll<HTMLElement>('[data-parallax]').forEach((node) => {
        const speed = Number(node.dataset.parallax ?? 0.15);
        gsap.to(node, {
          yPercent: -speed * 100,
          ease: 'none',
          scrollTrigger: { trigger: node, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });

      const mm = gsap.matchMedia();
      el.querySelectorAll<HTMLElement>('[data-scrub-words]').forEach((block) => {
        const words = block.querySelectorAll('[data-word]');
        const section = block.closest('section') ?? block;
        mm.add('(min-width: 768px)', () => {
          gsap.fromTo(
            words,
            { opacity: 0.14 },
            {
              opacity: 1,
              ease: 'none',
              stagger: 0.12,
              scrollTrigger: { trigger: section, start: 'top top', end: '+=140%', scrub: 0.6, pin: true },
            },
          );
        });
        mm.add('(max-width: 767px)', () => {
          gsap.fromTo(
            words,
            { opacity: 0.14 },
            { opacity: 1, ease: 'none', stagger: 0.12, scrollTrigger: { trigger: block, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 } },
          );
        });
      });
    }, el);

    // Fonts and lazy content change layout; recalculate once they settle.
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh).catch(() => {});
    window.addEventListener('load', refresh);

    return () => {
      window.removeEventListener('load', refresh);
      cancelIntroWait();
      ctx.revert();
      html.classList.remove('motion-ready');
      html.style.removeProperty('--story');
      storyStore.stage = 0;
      storyStore.progress = 0;
    };
  }, [root]);
}
