import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/hooks/useReducedMotion';

/**
 * The homepage's widescreen frame: thin bars top and bottom, and a small
 * slate in the corner with the current scene and a running timecode that
 * follows the scroll, like a film's reel counter.
 */
export function FilmFrame() {
  const [scene, setScene] = useState('Opening');
  const [tone, setTone] = useState('242 166 90');
  const code = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const onScene = (e: Event) => {
      const d = (e as CustomEvent<{ name: string; tone: string }>).detail;
      setScene(d.name);
      setTone(d.tone);
    };
    window.addEventListener('kurova:scene', onScene);
    return () => window.removeEventListener('kurova:scene', onScene);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0;
    const tick = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      // The whole page plays as about four minutes of film.
      const secs = (window.scrollY / max) * 240;
      const m = Math.floor(secs / 60);
      const s = Math.floor(secs % 60);
      const f = Math.floor((secs % 1) * 24);
      if (code.current) code.current.textContent = `00:0${m}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      {/* Colour grade: a wash that changes with each scene, under the content */}
      <div className="pointer-events-none fixed inset-0 z-0 mix-blend-screen" aria-hidden>
        <div
          className="absolute inset-0 transition-[background] duration-[1600ms]"
          style={{
            background: `radial-gradient(ellipse 80% 60% at 75% 35%, rgb(${tone} / 0.10), transparent 70%), radial-gradient(ellipse 70% 50% at 10% 90%, rgb(${tone} / 0.06), transparent 70%)`,
          }}
        />
      </div>
    <div className="pointer-events-none fixed inset-0 z-[44]" aria-hidden>
      <div className="absolute inset-x-0 top-0 h-[3.2vh] bg-black/90" />
      <div className="absolute inset-x-0 bottom-0 h-[3.2vh] bg-black/90" />
      <div className="absolute bottom-[calc(3.2vh+14px)] left-5 hidden items-center gap-3 font-mono text-[11px] text-white/45 md:left-8 md:flex">
        <span className="size-1.5 animate-pulse rounded-full bg-red-500/80" />
        <span className="text-white/65">{scene}</span>
        <span ref={code} className="tabular-nums">
          00:00:00:00
        </span>
      </div>
    </div>
    </>
  );
}
