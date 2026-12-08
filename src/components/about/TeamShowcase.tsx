import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { team } from '@/lib/site';
import { initials } from '@/lib/utils';
import { LogoMark } from '@/components/layout/Logo';

const FounderProfile = lazy(() => import('./FounderProfile').then((m) => ({ default: m.FounderProfile })));

const HUES = [
  { glow: 'rgb(45 212 191 / 0.22)', ring: 'from-teal-300/70 via-white/10 to-violet-400/50' },
  { glow: 'rgb(167 139 250 / 0.24)', ring: 'from-violet-300/70 via-white/10 to-cyan-300/50' },
  { glow: 'rgb(34 211 238 / 0.22)', ring: 'from-cyan-300/70 via-white/10 to-emerald-300/50' },
];

function ProfileCard({ name, role, index, photo, onOpen }: { name: string; role: string; index: number; photo?: string; onOpen?: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const hue = HUES[index % HUES.length]!;

  // Tilt toward the pointer and move a soft light with it.
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = card.current;
    if (!el || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--rx', `${(x - 0.5) * 10}deg`);
    el.style.setProperty('--ry', `${(0.5 - y) * 10}deg`);
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  };
  const onLeave = () => {
    const el = card.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <div className="group [perspective:1100px]" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div
        ref={card}
        className="relative rounded-[22px] p-px transition-transform duration-500 ease-out [transform:rotateX(var(--ry,0deg))_rotateY(var(--rx,0deg))] [transform-style:preserve-3d] motion-reduce:transition-none"
      >
        <div className={`absolute inset-0 rounded-[22px] bg-gradient-to-br opacity-70 ${hue.ring}`} aria-hidden />
        <article className="relative flex aspect-[4/5] flex-col overflow-hidden rounded-[21px] bg-[#05070a]/72 backdrop-blur-xl">
          <div
            className="absolute inset-0"
            style={{ background: `radial-gradient(circle at var(--mx,50%) var(--my,30%), ${hue.glow}, transparent 62%)` }}
            aria-hidden
          />
          <div
            className="absolute inset-0 opacity-[0.22] [background-image:linear-gradient(rgb(255_255_255/0.07)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(circle_at_50%_40%,black,transparent_75%)]"
            aria-hidden
          />
          {photo && (
            <picture className="absolute inset-0" aria-hidden>
              <source srcSet={`${photo}.webp`} type="image/webp" />
              <img
                src={`${photo}.jpg`}
                alt=""
                width={800}
                height={1000}
                loading="lazy"
                decoding="async"
                className="size-full object-cover object-[50%_18%] [filter:saturate(0.9)_contrast(1.05)]"
              />
              {/* Grade the photo into the card: darken toward the name plate */}
              <span className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent via-50% to-[#05070a]/95" />
            </picture>
          )}
          <LogoMark className="absolute right-5 top-5 h-5 opacity-80" />
          <div className="relative flex flex-1 items-center justify-center [transform:translateZ(40px)]">
            {!photo && (
            <span
              className="bg-gradient-to-b from-white via-white/85 to-white/20 bg-clip-text font-display text-[clamp(4.5rem,9vw,7.25rem)] font-medium leading-none tracking-[-0.005em] text-transparent"
              aria-hidden
            >
              {initials(name)}
            </span>
            )}
          </div>
          <div className="relative border-t border-white/10 px-6 pb-6 pt-5">
            <h3 className="font-display text-[1.45rem] font-medium leading-tight tracking-[-0.02em] text-ink">{name}</h3>
            <p className="mt-1 text-sm text-teal-200/85">{role}</p>
            {onOpen && <p className="mt-3 text-xs text-white/55 transition-colors group-hover:text-white/85">View profile</p>}
          </div>
          {onOpen && (
            <button
              type="button"
              onClick={onOpen}
              aria-haspopup="dialog"
              aria-label={`About ${name}`}
              className="absolute inset-0 z-10 cursor-pointer rounded-[21px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-teal-200"
            />
          )}
        </article>
      </div>
    </div>
  );
}

/** Three cards in a row on wide screens; a swipeable carousel with arrows on phones. */
export function TeamShowcase() {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [founderOpen, setFounderOpen] = useState(false);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const card = el.firstElementChild as HTMLElement | null;
      if (!card) return;
      setIndex(Math.round(el.scrollLeft / (card.offsetWidth + 16)));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const go = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const next = Math.max(0, Math.min(team.length - 1, index + dir));
    el.scrollTo({ left: next * (card.offsetWidth + 16), behavior: 'smooth' });
  };

  return (
    <div>
      <ul
        ref={track}
        className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:[perspective:1400px] [&::-webkit-scrollbar]:hidden"
        aria-label="Kurova AI leadership"
      >
        {team.map((p, i) => (
          <li key={p.name} data-team-card className="w-[78%] shrink-0 snap-center md:w-auto">
            <ProfileCard
              name={p.name}
              role={p.role}
              index={i}
              photo={'photo' in p ? p.photo : undefined}
              onOpen={'photo' in p ? () => setFounderOpen(true) : undefined}
            />
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center justify-between md:hidden">
        <p className="text-sm text-white/60" aria-live="polite">
          {index + 1} / {team.length}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={index === 0}
            className="grid size-11 place-items-center rounded-full border border-white/15 text-white transition-colors hover:border-white/40 disabled:opacity-35"
            aria-label="Previous team member"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={index === team.length - 1}
            className="grid size-11 place-items-center rounded-full border border-white/15 text-white transition-colors hover:border-white/40 disabled:opacity-35"
            aria-label="Next team member"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
      {founderOpen && (
        <Suspense fallback={null}>
          <FounderProfile onClose={() => setFounderOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
