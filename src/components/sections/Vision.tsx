import { SplitWords } from '@/components/ui/SplitWords';

export function Vision() {
  return (
    <section id="vision" data-stage="5" className="relative flex min-h-[100svh] items-center py-28">
      <div className="container-k">
        <h2 className="sr-only">Our vision</h2>
        <p
          data-scrub-words
          className="max-w-5xl font-display text-[clamp(1.9rem,4.6vw,4.2rem)] font-medium leading-[1.08] tracking-[-0.03em] text-ink"
        >
          <SplitWords
            clip={false}
            text="Everyone deserves an intelligent partner for their growth. One that knows what you can do today, sees what you could do next, and helps you close the distance, at any age, in any field, wherever you start."
          />
        </p>
        <p data-reveal className="mt-12 max-w-md text-lg leading-relaxed text-fog">
          That is the future Kurova AI is building, starting with careers and expanding to the way people learn and work.
        </p>
      </div>
    </section>
  );
}
