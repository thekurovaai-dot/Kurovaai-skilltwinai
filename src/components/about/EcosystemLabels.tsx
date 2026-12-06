import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { LogoMark } from '@/components/layout/Logo';
import { aboutStore } from './aboutStore';

/**
 * Labels pinned to the 3D ecosystem: one on the Kurova mark, one on the
 * SkillTwin AI orbs. Positions come from the WebGL scene every frame and are
 * applied directly to the DOM, so they track the camera without re-rendering.
 */
export function EcosystemLabels({ running }: { running: boolean }) {
  const kurova = useRef<HTMLDivElement>(null);
  const skilltwin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const tick = () => {
      const w = aboutStore.ecoWeight;
      const place = (el: HTMLDivElement | null, p: { x: number; y: number }) => {
        if (!el) return;
        el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
        el.style.opacity = String(Math.min(1, w * 1.4));
        el.style.visibility = w > 0.04 ? 'visible' : 'hidden';
      };
      place(kurova.current, aboutStore.anchors.kurova);
      place(skilltwin.current, aboutStore.anchors.skilltwin);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  return (
    <div className="pointer-events-none absolute inset-0 hidden md:block" aria-hidden={!running}>
      <div ref={kurova} className="invisible absolute left-0 top-0 will-change-transform" style={{ opacity: 0 }}>
        <div className="-translate-x-1/2 -translate-y-full pb-3">
          <div className="flex items-center gap-3 rounded-full border border-white/12 bg-black/55 py-2 pl-2.5 pr-4 backdrop-blur-md">
            <LogoMark className="h-6" />
            <div className="leading-tight">
              <p className="font-display text-sm font-medium text-ink">Kurova AI</p>
              <p className="text-xs text-white/60">Designs, builds and runs AI products</p>
            </div>
          </div>
          <span className="mx-auto mt-1 block h-6 w-px bg-gradient-to-b from-white/40 to-transparent" />
        </div>
      </div>

      <div ref={skilltwin} className="invisible absolute left-0 top-0 will-change-transform" style={{ opacity: 0 }}>
        <div className="-translate-x-1/2 -translate-y-full pb-3">
          <Link
            to="/skilltwin"
            tabIndex={-1}
            className="group pointer-events-auto flex items-center gap-3 rounded-full border border-cyan-300/25 bg-black/55 py-2 pl-3 pr-3.5 backdrop-blur-md transition-colors hover:border-cyan-200/60"
          >
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-300/60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-300" />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-sm font-medium text-ink">SkillTwin AI</span>
              <span className="block text-xs text-white/60">Live · career operating system</span>
            </span>
            <ArrowUpRight className="size-4 text-white/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
          </Link>
          <span className="mx-auto mt-1 block h-6 w-px bg-gradient-to-b from-cyan-200/50 to-transparent" />
        </div>
      </div>
    </div>
  );
}
