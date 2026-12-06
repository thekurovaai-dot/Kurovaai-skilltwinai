import { useLayoutEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { storyStore } from '@/components/three/storyStore';
import { prefersReducedMotion } from './useReducedMotion';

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

      if (reduced) return;
      html.classList.add('motion-ready');

      // Hero: the single orchestrated load sequence
      const heroWords = el.querySelectorAll('[data-hero] [data-word]');
      const heroRest = el.querySelectorAll('[data-hero] [data-hero-rest]');
      gsap
        .timeline({ delay: 0.15 })
        .from(heroWords, { yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: 0.09 })
        .from(heroRest, { opacity: 0, y: 18, duration: 0.9, ease: 'expo.out', stagger: 0.1 }, '-=0.7');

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

      el.querySelectorAll<HTMLElement>('[data-split]').forEach((heading) => {
        const words = heading.querySelectorAll('[data-word]');
        gsap.from(words, {
          yPercent: 110,
          duration: 1,
          ease: 'expo.out',
          stagger: 0.04,
          scrollTrigger: { trigger: heading, start: 'top 86%', once: true },
        });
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
      ctx.revert();
      html.classList.remove('motion-ready');
      html.style.removeProperty('--story');
      storyStore.stage = 0;
      storyStore.progress = 0;
    };
  }, [root]);
}
