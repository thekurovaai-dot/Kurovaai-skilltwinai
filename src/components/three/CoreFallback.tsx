import { cn } from '@/lib/utils';

/**
 * SVG/CSS rendition of the intelligence core for browsers without WebGL.
 * It keeps the same composition (core, lattice, two orbits) so the page
 * reads the same either way.
 */
export function CoreFallback({ className }: { className?: string }) {
  const nodes = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const r = 120 + ((i * 37) % 5) * 9;
    return { x: 250 + Math.cos(a) * r, y: 250 + Math.sin(a) * r * 0.92 };
  });

  return (
    <div className={cn('pointer-events-none select-none', className)} aria-hidden>
      <svg viewBox="0 0 500 500" className="h-full w-full">
        <defs>
          <radialGradient id="kf-core" cx="42%" cy="38%" r="60%">
            <stop offset="0%" stopColor="#F7C48F" />
            <stop offset="45%" stopColor="#F2A65A" />
            <stop offset="80%" stopColor="#7C5CE6" />
            <stop offset="100%" stopColor="#0B0C10" />
          </radialGradient>
          <radialGradient id="kf-halo" cx="50%" cy="50%" r="50%">
            <stop offset="55%" stopColor="#A78BFA" stopOpacity="0" />
            <stop offset="75%" stopColor="#A78BFA" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#A78BFA" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="250" cy="250" r="200" fill="url(#kf-halo)" />

        <g className="origin-center animate-orbit" style={{ transformBox: 'view-box' }}>
          {nodes.map((n, i) => {
            const m = nodes[(i + 3) % nodes.length]!;
            return <line key={`l${i}`} x1={n.x} y1={n.y} x2={m.x} y2={m.y} stroke="#A78BFA" strokeOpacity="0.22" strokeWidth="0.8" />;
          })}
          {nodes.map((n, i) => (
            <circle key={`n${i}`} cx={n.x} cy={n.y} r="2.2" fill="#fff" fillOpacity="0.8" />
          ))}
        </g>

        <circle cx="250" cy="250" r="92" fill="url(#kf-core)" className="animate-pulse-soft" />

        <g className="origin-center animate-orbit-reverse" style={{ transformBox: 'view-box' }}>
          <ellipse cx="250" cy="250" rx="215" ry="70" fill="none" stroke="#F2A65A" strokeOpacity="0.45" strokeWidth="1" transform="rotate(-18 250 250)" />
          <circle cx="455" cy="184" r="5" fill="#F2A65A" />
        </g>
        <g className="origin-center animate-orbit" style={{ transformBox: 'view-box' }}>
          <ellipse cx="250" cy="250" rx="235" ry="96" fill="none" stroke="#A78BFA" strokeOpacity="0.3" strokeWidth="1" transform="rotate(32 250 250)" />
        </g>
      </svg>
    </div>
  );
}
