import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SplitWords } from '@/components/ui/SplitWords';
import { cn } from '@/lib/utils';

const disciplines = [
  {
    name: 'Artificial intelligence',
    body: 'Reasoning models that read your context and explain their conclusions in plain language instead of returning a score with no story.',
  },
  {
    name: 'Machine learning',
    body: 'Models that find patterns in data, such as how closely your skills match what a role needs and where the largest gaps are.',
  },
  {
    name: 'Intelligent automation',
    body: 'Work that runs on its own: parsing a résumé, drafting a learning plan, updating your progress, then handing you the result.',
  },
  {
    name: 'AI agents',
    body: 'Assistants that call tools, look up your profile and roadmap, and act within limits you control, so their help is specific.',
  },
  {
    name: 'Data intelligence',
    body: 'Structured data on skills, occupations and progress that grounds every AI answer in facts rather than guesses.',
  },
  {
    name: 'Advanced software engineering',
    body: 'Typed, tested systems with row-level data isolation, private file storage and no secrets in the browser.',
  },
];

const CENTER = { x: 300, y: 260 };
const RADIUS = 200;
const nodes = disciplines.map((d, i) => {
  const a = -Math.PI / 2 + (i / disciplines.length) * Math.PI * 2;
  return { ...d, x: CENTER.x + Math.cos(a) * RADIUS * 1.15, y: CENTER.y + Math.sin(a) * RADIUS };
});

export function Technology() {
  const [active, setActive] = useState(0);
  const current = disciplines[active]!;

  return (
    <section id="technology" data-stage="4" data-scene-name="How it works" data-scene-tone="124 92 230" className="relative py-28 md:py-36">
      <div data-shot className="container-k">
        <div className="max-w-3xl">
          <h2 data-split className="font-display text-[clamp(2.2rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
            <SplitWords text="How we build" />
          </h2>
          <p data-reveal className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">
            Six disciplines, one system. Each Kurova product draws on all of them, wired together the way the core above is.
          </p>
        </div>

        {/* Desktop: interactive node graph */}
        <div data-reveal data-wipe className="mt-14 hidden items-center gap-12 lg:grid lg:grid-cols-12">
          <svg viewBox="-150 0 900 520" className="w-full lg:col-span-7" role="group" aria-label="Kurova technology disciplines">
            <defs>
              <radialGradient id="tech-core" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F7C48F" />
                <stop offset="60%" stopColor="#F2A65A" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#F2A65A" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx={CENTER.x} cy={CENTER.y} rx={RADIUS * 1.15} ry={RADIUS} fill="none" stroke="rgb(255 255 255 / 0.06)" />
            {nodes.map((n, i) =>
              nodes.slice(i + 1).map((m, j) => (
                <line key={`${i}-${j}`} x1={n.x} y1={n.y} x2={m.x} y2={m.y} stroke="rgb(167 139 250 / 0.07)" />
              )),
            )}
            {nodes.map((n, i) => (
              <line
                key={`s${i}`}
                x1={CENTER.x}
                y1={CENTER.y}
                x2={n.x}
                y2={n.y}
                stroke={i === active ? '#A78BFA' : 'rgb(167 139 250 / 0.22)'}
                strokeWidth={i === active ? 1.5 : 1}
                className="transition-[stroke] duration-300"
              />
            ))}
            <circle cx={CENTER.x} cy={CENTER.y} r="46" fill="url(#tech-core)" />
            <circle cx={CENTER.x} cy={CENTER.y} r="16" fill="#F2A65A" />

            {nodes.map((n, i) => {
              const selected = i === active;
              const labelLeft = n.x < CENTER.x - 10;
              const labelCenter = Math.abs(n.x - CENTER.x) < 10;
              return (
                <g
                  key={n.name}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  aria-label={n.name}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setActive(i))}
                  className="cursor-pointer outline-none [&:focus-visible>circle:first-child]:stroke-ember"
                >
                  <circle cx={n.x} cy={n.y} r="26" fill="transparent" stroke="transparent" strokeWidth="2" />
                  <circle cx={n.x} cy={n.y} r={selected ? 9 : 6} fill={selected ? '#A78BFA' : '#fff'} fillOpacity={selected ? 1 : 0.75} className="transition-all duration-300" />
                  {selected && <circle cx={n.x} cy={n.y} r="18" fill="none" stroke="#A78BFA" strokeOpacity="0.5" />}
                  <text
                    x={labelCenter ? n.x : labelLeft ? n.x - 22 : n.x + 22}
                    y={labelCenter ? (n.y < CENTER.y ? n.y - 26 : n.y + 36) : n.y + 5}
                    textAnchor={labelCenter ? 'middle' : labelLeft ? 'end' : 'start'}
                    className={cn('font-display text-[19px] transition-colors', selected ? 'fill-white' : 'fill-[#9CA3AF]')}
                  >
                    {n.name}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="lg:col-span-5" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <h3 className="font-display text-3xl font-medium text-ink">{current.name}</h3>
                <p className="mt-4 text-lg leading-relaxed text-fog">{current.body}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Mobile and tablet: plain list */}
        <dl className="mt-12 grid gap-8 sm:grid-cols-2 lg:hidden" data-reveal-group>
          {disciplines.map((d) => (
            <div key={d.name} className="border-l border-lumen/40 pl-5">
              <dt className="font-display text-lg font-medium">{d.name}</dt>
              <dd className="mt-2 leading-relaxed text-fog">{d.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
