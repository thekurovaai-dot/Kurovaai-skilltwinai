const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.9 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/**
 * The film stock over the whole homepage: moving grain and a soft lens
 * vignette. Purely visual, never intercepts the pointer.
 */
export function FilmGrain() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[45]" aria-hidden>
      <div
        className="film-grain absolute -inset-[50%] opacity-[0.07] mix-blend-overlay"
        style={{ backgroundImage: NOISE, backgroundSize: '220px 220px' }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgb(0_0_0/0.45)_100%)]" />
    </div>
  );
}
