import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { products } from '@/lib/site';
import { LinkButton } from '@/components/ui/Button';
import { SplitWords } from '@/components/ui/SplitWords';
import { cn } from '@/lib/utils';
import { FeatureGlyph } from './FeatureGlyph';

export function Products() {
  const live = products.filter((p) => p.status === 'live');

  return (
    <section id="products" data-stage="2" data-scene-name="What we build" data-scene-tone="167 139 250" className="relative py-28 md:py-40">
      <div data-shot className="container-k">
        <div className="max-w-3xl">
          <h2 data-split className="font-display text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
            <SplitWords text="Our products" />
          </h2>
          <p data-reveal className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">
            Every Kurova product is a working system with its own data, AI and accounts. The first is live today.
          </p>
        </div>

        <div className="mt-16 space-y-10">
          {live.map((product) => (
            <ProductShowcase key={product.slug} product={product} />
          ))}
        </div>

        <p data-reveal className="mt-10 max-w-xl text-sm leading-relaxed text-mist">
          More products for learning and work are in research. We will name them here when they are ready for people to use.
        </p>
      </div>
    </section>
  );
}

function ProductShowcase({ product }: { product: (typeof products)[number] }) {
  const [active, setActive] = useState(0);
  const panelId = useId();
  const feature = product.features[active]!;

  return (
    <article
      data-reveal
      data-wipe
      className="relative overflow-hidden rounded-xl border border-line bg-surface/70 backdrop-blur-md"
      aria-labelledby={`${panelId}-title`}
    >
      <div className="pointer-events-none absolute -right-40 -top-40 size-[30rem] rounded-full bg-[radial-gradient(closest-side,rgb(167_139_250/0.18),transparent)]" />
      <div className="relative grid lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-10 border-b border-line p-7 sm:p-10 lg:col-span-5 lg:border-b-0 lg:border-r">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
              <span className="size-1.5 rounded-full bg-success" aria-hidden />
              Live
            </p>
            <h3 id={`${panelId}-title`} className="mt-6 font-display text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
              {product.name}
            </h3>
            <p className="mt-3 font-display text-xl text-lumen-soft">{product.positioning}</p>
            <p className="mt-6 max-w-md leading-relaxed text-fog">{product.description}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <LinkButton to={product.href}>Explore {product.name}</LinkButton>
            <LinkButton to="/skilltwin/signup" variant="secondary">
              Create a free account
            </LinkButton>
          </div>
        </div>

        <div className="grid gap-0 lg:col-span-7 md:grid-cols-2">
          <div role="tablist" aria-label={`${product.name} features`} aria-orientation="vertical" className="flex flex-col p-3 sm:p-4">
            {product.features.map((f, i) => {
              const selected = i === active;
              return (
                <button
                  key={f.title}
                  role="tab"
                  id={`${panelId}-tab-${i}`}
                  aria-selected={selected}
                  aria-controls={`${panelId}-panel`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  onMouseEnter={() => setActive(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                      e.preventDefault();
                      const n = (i + 1) % product.features.length;
                      setActive(n);
                      document.getElementById(`${panelId}-tab-${n}`)?.focus();
                    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      const n = (i - 1 + product.features.length) % product.features.length;
                      setActive(n);
                      document.getElementById(`${panelId}-tab-${n}`)?.focus();
                    }
                  }}
                  className={cn(
                    'relative rounded-md px-4 py-3 text-left text-[0.95rem] transition-colors',
                    selected ? 'text-ink' : 'text-fog hover:text-white/85',
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${panelId}-indicator`}
                      className="absolute inset-0 rounded-md border border-lumen/30 bg-lumen/10"
                      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                    />
                  )}
                  <span className="relative">{f.title}</span>
                </button>
              );
            })}
          </div>

          <div
            id={`${panelId}-panel`}
            role="tabpanel"
            aria-labelledby={`${panelId}-tab-${active}`}
            className="relative flex min-h-72 flex-col justify-between gap-8 border-t border-line p-7 sm:p-8 md:border-l md:border-t-0"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="flex h-full flex-col justify-between gap-8"
              >
                <FeatureGlyph index={active} className="h-28 w-full max-w-60" />
                <div>
                  <h4 className="font-display text-2xl font-medium">{feature.title}</h4>
                  <p className="mt-3 leading-relaxed text-fog">{feature.detail}</p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </article>
  );
}
