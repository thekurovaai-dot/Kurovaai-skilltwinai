import type { Vec3 } from './formations';

export type SceneInfo = { name: string; anchor: string };

/** Scene names (used by the progress rail) and the page anchors they answer to. */
export const SCENES: SceneInfo[] = [
  { name: 'The intelligence', anchor: 'about' },
  { name: 'The connection', anchor: 'connection' },
  { name: 'The innovation', anchor: 'innovation' },
  { name: 'Our vision', anchor: 'vision' },
  { name: 'Our ecosystem', anchor: 'ecosystem' },
  { name: 'Our team', anchor: 'team' },
];

/**
 * Where the camera and the particle structure sit for each scene. The
 * structure alternates sides so the text always has room on the other side.
 */
export type Keyframe = {
  cam: Vec3;
  look: Vec3;
  group: Vec3;
  scale: number;
  yaw: number;
  pitch: number;
  /** relative speed of the slow continuous rotation */
  spin: number;
  intensity: number;
};

export const DESKTOP: Keyframe[] = [
  { cam: [0, 0.15, 7.4], look: [0.2, 0, 0], group: [1.95, -0.05, 0], scale: 0.92, yaw: -0.4, pitch: 0.06, spin: 1, intensity: 1 },
  { cam: [-0.3, 0.45, 6.9], look: [-0.2, 0.1, 0], group: [-2.35, 0, 0], scale: 0.74, yaw: 0.35, pitch: 0.14, spin: 0.6, intensity: 1 },
  { cam: [0.3, -0.25, 7.0], look: [0.35, 0, 0], group: [2.05, 0, 0], scale: 0.85, yaw: -0.25, pitch: 0.4, spin: 0.35, intensity: 1 },
  { cam: [0, 1.05, 8.2], look: [0.35, 0, 0], group: [2.15, -0.15, 0], scale: 0.85, yaw: 0.25, pitch: 0.22, spin: 0.5, intensity: 0.95 },
  { cam: [0, 0.15, 7.6], look: [0.35, 0, 0], group: [2.15, -0.2, 0], scale: 0.72, yaw: 0, pitch: 0, spin: 0, intensity: 1 },
  { cam: [0, 0.1, 9.2], look: [0, 0, 0], group: [0, 1.05, -1.6], scale: 0.85, yaw: 0.3, pitch: 0.25, spin: 0.35, intensity: 0.7 },
];

/** Portrait screens: the structure sits in the upper half, the text below. */
export const MOBILE: Keyframe[] = [
  { cam: [0, 0, 8.6], look: [0, 0, 0], group: [0, 1.45, 0], scale: 0.6, yaw: -0.4, pitch: 0.06, spin: 1, intensity: 1 },
  { cam: [0, 0.3, 8.4], look: [0, 0.1, 0], group: [0, 1.5, 0], scale: 0.5, yaw: 0.35, pitch: 0.14, spin: 0.6, intensity: 1 },
  { cam: [0, -0.1, 8.6], look: [0, 0, 0], group: [0, 1.45, 0], scale: 0.55, yaw: -0.25, pitch: 0.4, spin: 0.35, intensity: 1 },
  { cam: [0, 0.6, 8.8], look: [0, 0, 0], group: [0, 1.45, 0], scale: 0.5, yaw: 0.25, pitch: 0.22, spin: 0.5, intensity: 0.95 },
  { cam: [0, 0.1, 8.8], look: [0, 0, 0], group: [0.15, 1.5, 0], scale: 0.48, yaw: 0, pitch: 0, spin: 0, intensity: 1 },
  { cam: [0, 0.1, 9.4], look: [0, 0, 0], group: [0, 0.9, -1.6], scale: 0.62, yaw: 0.3, pitch: 0.25, spin: 0.35, intensity: 0.5 },
];

/**
 * Backdrop colours per scene (linear RGB, 0-1): the base, the light pool
 * behind the structure and the softer one across from it.
 */
export type Atmosphere = { base: Vec3; glowA: Vec3; glowB: Vec3 };

export const ATMOSPHERES: Atmosphere[] = [
  // The intelligence: deep teal around the brain, a violet echo.
  { base: [0.008, 0.02, 0.024], glowA: [0.02, 0.2, 0.19], glowB: [0.1, 0.06, 0.2] },
  // The connection: cold electric blue for the network.
  { base: [0.006, 0.016, 0.036], glowA: [0.02, 0.15, 0.27], glowB: [0.01, 0.13, 0.12] },
  // The innovation: violet engine light.
  { base: [0.018, 0.012, 0.045], glowA: [0.15, 0.08, 0.32], glowB: [0.02, 0.12, 0.2] },
  // Our vision: indigo night with a warm horizon.
  { base: [0.01, 0.014, 0.045], glowA: [0.06, 0.09, 0.3], glowB: [0.24, 0.11, 0.035] },
  // Our ecosystem: the logo's teal and mint.
  { base: [0.006, 0.024, 0.022], glowA: [0.03, 0.24, 0.18], glowB: [0.12, 0.07, 0.24] },
  // Our team: warm, human light.
  { base: [0.03, 0.016, 0.012], glowA: [0.24, 0.12, 0.04], glowB: [0.1, 0.05, 0.2] },
];
