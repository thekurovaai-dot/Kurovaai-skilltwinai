/**
 * A tiny mutable store shared between the DOM scroll story (GSAP) and the
 * WebGL scene (React Three Fiber). It is read every frame inside useFrame, so
 * it deliberately avoids React state to keep scrolling free of re-renders.
 */
export const storyStore = {
  /** 0 → 1 across the whole page */
  progress: 0,
  /** smoothed scroll velocity, roughly -1 → 1 */
  velocity: 0,
  /** index of the section currently in view (see STAGES) */
  stage: 0,
  /** pointer position in normalized device coordinates (-1 → 1) */
  pointer: { x: 0, y: 0 },
};

export type StagePose = {
  /** core position on wide screens */
  position: [number, number, number];
  /** core position on narrow screens */
  mobilePosition: [number, number, number];
  scale: number;
  /** 0 → 1, how far particles disperse */
  spread: number;
  /** 0 → 1, overall brightness of the core */
  intensity: number;
};

/**
 * One pose per section of the homepage, in scroll order:
 * hero, about, products, skilltwin, solutions/technology, vision/team, footer.
 */
export const STAGES: StagePose[] = [
  // hero: right of the headline
  { position: [2.05, 0.05, 0], mobilePosition: [0, 1.75, -2.2], scale: 1, spread: 0, intensity: 1 },
  // about: left, beside the statement
  { position: [-2.4, 0.1, -1.2], mobilePosition: [0, 2.1, -4], scale: 0.82, spread: 0.25, intensity: 0.75 },
  // products: high right, above the showcase card
  { position: [2.6, 0.4, -2.2], mobilePosition: [0, 2.3, -5], scale: 0.7, spread: 0.45, intensity: 0.6 },
  // skilltwin: distant, top right
  { position: [3.6, 1.5, -6], mobilePosition: [0, 2.6, -7], scale: 0.6, spread: 0.6, intensity: 0.4 },
  // solutions + technology: far away, the particle network takes over
  { position: [0, 0.2, -10], mobilePosition: [0, 1.5, -10], scale: 0.5, spread: 0.85, intensity: 0.28 },
  // vision + team: returns to centre stage behind the statement
  { position: [0.6, 0, -2.4], mobilePosition: [0, 0.4, -4], scale: 0.9, spread: 0.9, intensity: 0.7 },
  // contact + footer: settles low
  { position: [0, -1.2, -6], mobilePosition: [0, -0.5, -7], scale: 0.5, spread: 1, intensity: 0.3 },
];

/**
 * The About experience has its own WebGL stage. While it fills the screen the
 * homepage core is hidden behind it, so it pauses rendering to save the GPU.
 */
const pauseListeners = new Set<(paused: boolean) => void>();
let corePaused = false;

export function setCorePaused(paused: boolean) {
  if (paused === corePaused) return;
  corePaused = paused;
  pauseListeners.forEach((listener) => listener(paused));
}

export function onCorePausedChange(listener: (paused: boolean) => void) {
  pauseListeners.add(listener);
  listener(corePaused);
  return () => {
    pauseListeners.delete(listener);
  };
}
