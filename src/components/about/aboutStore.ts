/**
 * Mutable state shared by the About section's DOM (scroll, pointer, labels)
 * and its WebGL scene. Read every frame, so it deliberately avoids React state.
 */
export const aboutStore = {
  /** Scene position from scrolling: 0 → 5, fractional between scenes. */
  target: 0,
  /** Pointer in normalised device coordinates and when it last moved (ms). */
  pointer: { x: 0, y: 0, movedAt: 0 },
  /** Screen positions of the ecosystem labels, written by the scene each frame. */
  anchors: {
    kurova: { x: 0, y: 0 },
    skilltwin: { x: 0, y: 0 },
  },
  /** 0 → 1, how present the ecosystem scene is (drives label opacity). */
  ecoWeight: 0,
};
