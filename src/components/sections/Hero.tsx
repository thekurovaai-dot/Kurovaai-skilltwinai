import { Link } from 'react-router';
import { ArrowDown } from 'lucide-react';
import { LinkButton } from '@/components/ui/Button';
import { SplitWords } from '@/components/ui/SplitWords';

export function Hero() {
  return (
    <section id="top" data-stage="0" data-scene-name="Opening" data-scene-tone="242 166 90" data-hero className="relative flex min-h-[100svh] flex-col justify-end pb-14 pt-28 md:justify-center md:pb-24">
      <div className="container-k relative">
        <h1
          className="font-display text-[clamp(3.1rem,12.5vw,10.5rem)] font-semibold uppercase leading-[0.86] tracking-[-0.045em] text-ink"
          aria-label="Intelligence beyond limits."
        >
          <SplitWords text="Intelligence" className="block" />
          <SplitWords text="beyond" className="block md:pl-[0.9em]" />
          <SplitWords text="limits." className="block" />
        </h1>

        <div className="mt-10 grid gap-8 md:mt-14 md:grid-cols-12 md:items-end">
          <p data-hero-rest className="max-w-md text-lg leading-relaxed text-white/80 md:col-span-5 md:text-xl">
            We build intelligent AI systems that empower people and businesses to achieve more.
          </p>
          <div data-hero-rest className="flex flex-wrap gap-3 md:col-span-7 md:justify-end">
            <LinkButton to="/#products" size="lg">
              Explore Our Products
            </LinkButton>
            <LinkButton to="/#about" size="lg" variant="secondary">
              Discover Kurova
            </LinkButton>
          </div>
        </div>

        <div data-hero-rest className="mt-14 flex items-center justify-between gap-6 border-t border-line pt-5 text-sm">
          <Link to="/skilltwin" className="group inline-flex items-center gap-3 text-fog hover:text-ink">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-ember opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-ember" />
            </span>
            <span>
              Now live: <span className="text-ink underline-offset-4 group-hover:underline">SkillTwin AI</span>, the career operating system
            </span>
          </Link>
          <a href="#about" className="hidden items-center gap-2 text-mist hover:text-ink sm:inline-flex" aria-label="Scroll to About">
            Scroll
            <ArrowDown className="size-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
