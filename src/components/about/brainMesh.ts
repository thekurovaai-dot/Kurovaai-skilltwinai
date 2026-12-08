/**
 * The solid brain: a surface meshed (marching cubes) from the same shape the
 * particle brain is sampled from — the union of ellipsoids for the cerebrum,
 * temporal lobes, cerebellum and stem, cut by the longitudinal fissure — with
 * sulci carved along the same noise curves the particles trace. The glowing
 * particles therefore sit in the brain's own folds.
 *
 * Pure function so it can run in a worker (see brainMesh.worker.ts).
 */
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { MeshBasicMaterial } from 'three';
import { createNoise3, createRng } from './noise';

type V = [number, number, number];

const ELL: { c: V; r: V }[] = [
  { c: [0.05, 0.22, 0.5], r: [1.45, 0.9, 0.63] },
  { c: [0.05, 0.22, -0.5], r: [1.45, 0.9, 0.63] },
  { c: [0.22, -0.5, 0.58], r: [0.86, 0.4, 0.45] },
  { c: [0.22, -0.5, -0.58], r: [0.86, 0.4, 0.45] },
];
const CEREBELLUM = { c: [-0.8, -0.62, 0] as V, r: [0.56, 0.36, 0.84] as V };
const STEM_A: V = [-0.3, -0.55, 0];
const STEM_B: V = [-0.12, -1.45, 0];

function ellipsoid(x: number, y: number, z: number, e: { c: V; r: V }) {
  const px = x - e.c[0];
  const py = y - e.c[1];
  const pz = z - e.c[2];
  const k0 = Math.hypot(px / e.r[0], py / e.r[1], pz / e.r[2]);
  const k1 = Math.hypot(px / (e.r[0] * e.r[0]), py / (e.r[1] * e.r[1]), pz / (e.r[2] * e.r[2]));
  return (k0 * (k0 - 1)) / (k1 || 1e-6);
}
function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function stem(x: number, y: number, z: number) {
  const ba: V = [STEM_B[0] - STEM_A[0], STEM_B[1] - STEM_A[1], STEM_B[2] - STEM_A[2]];
  const pa: V = [x - STEM_A[0], y - STEM_A[1], z - STEM_A[2]];
  const t = Math.min(1, Math.max(0, (pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / (ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2)));
  const d = Math.hypot(pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t);
  return d - (0.2 - t * 0.07);
}

export type BrainMesh = { position: Float32Array; normal: Float32Array; index: Uint32Array };

export function buildBrainMesh(resolution: number, fitC: V, fitS: number, seed = 20261206): BrainMesh {
  // Same noise field as the particle brain (formations.ts).
  const noise = createNoise3(createRng(seed ^ 0x9e3779b9));
  const N = resolution;
  const HALF = 1.68;
  const CENTER: V = [0.06, -0.17, 0];
  const mc = new MarchingCubes(N, new MeshBasicMaterial(), false, false, Math.round(N * N * 26));
  mc.isolation = 0;
  const field = mc.field as Float32Array;

  for (let k = 0; k < N; k++) {
    const z = CENTER[2] + ((k - N / 2) / (N / 2)) * HALF;
    for (let j = 0; j < N; j++) {
      const y = CENTER[1] + ((j - N / 2) / (N / 2)) * HALF;
      for (let i = 0; i < N; i++) {
        const x = CENTER[0] + ((i - N / 2) / (N / 2)) * HALF;
        let cer = ELL.reduce((d, e) => smin(d, ellipsoid(x, y, z, e), 0.14), Infinity);
        // Longitudinal fissure between the hemispheres
        const upper = Math.min(1, Math.max(0, (y + 0.25) / 0.2));
        cer = Math.max(cer, (0.035 - Math.abs(z)) * upper);
        const cbl = ellipsoid(x, y, z, CEREBELLUM);
        const stm = stem(x, y, z);
        let d = smin(smin(cer, cbl, 0.06), stm, 0.1);
        // Surface detail only near the surface (saves most of the noise calls).
        if (Math.abs(d) < 0.14) {
          if (cer <= cbl && cer <= stm) {
            const f = noise(x * 2.7, y * 2.7, z * 2.7) + noise(x * 5.6 + 17, y * 5.6, z * 5.6) * 0.32;
            // Sulci carved along the fold curves (a soft gaussian groove), broad rounded gyri between.
            d += 0.05 * Math.exp(-((f * 3.6) ** 2)) - 0.012;
          } else if (cbl < stm) {
            const folia = Math.abs(Math.sin(y * 44 + noise(x * 2, y * 2, z * 2) * 1.6));
            d -= (folia - 0.5) * 0.02;
          }
        }
        field[i + j * N + k * N * N] = -d;
      }
    }
  }
  mc.update();

  const count = (mc as unknown as { count: number }).count; // vertices written
  const raw = mc.geometry.getAttribute('position').array as Float32Array;

  // Weld the triangle soup into a shared-vertex mesh.
  const map = new Map<string, number>();
  const verts: number[] = [];
  const index = new Uint32Array(count);
  for (let v = 0; v < count; v++) {
    const x = raw[v * 3]!;
    const y = raw[v * 3 + 1]!;
    const z = raw[v * 3 + 2]!;
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = verts.length / 3;
      map.set(key, id);
      verts.push(x, y, z);
    }
    index[v] = id;
  }
  mc.geometry.dispose();
  const nv = verts.length / 3;
  const pos = new Float32Array(verts);

  // Taubin smoothing: removes the marching-cubes grain without shrinking the shape.
  const nbrs: number[][] = Array.from({ length: nv }, () => []);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]!;
    const b = index[t + 1]!;
    const c = index[t + 2]!;
    nbrs[a]!.push(b, c);
    nbrs[b]!.push(a, c);
    nbrs[c]!.push(a, b);
  }
  const tmp = new Float32Array(pos.length);
  const pass = (f: number) => {
    for (let v = 0; v < nv; v++) {
      const ns = nbrs[v]!;
      if (!ns.length) {
        tmp.set(pos.subarray(v * 3, v * 3 + 3), v * 3);
        continue;
      }
      let x = 0;
      let y = 0;
      let z = 0;
      for (const n of ns) {
        x += pos[n * 3]!;
        y += pos[n * 3 + 1]!;
        z += pos[n * 3 + 2]!;
      }
      const k = 1 / ns.length;
      tmp[v * 3] = pos[v * 3]! + f * (x * k - pos[v * 3]!);
      tmp[v * 3 + 1] = pos[v * 3 + 1]! + f * (y * k - pos[v * 3 + 1]!);
      tmp[v * 3 + 2] = pos[v * 3 + 2]! + f * (z * k - pos[v * 3 + 2]!);
    }
    pos.set(tmp);
  };
  for (let it = 0; it < 4; it++) {
    pass(0.5);
    pass(-0.53);
  }

  // Marching-cubes space ([-1, 1]) to brain space, then the particle brain's fit.
  for (let v = 0; v < pos.length; v += 3) {
    for (let a = 0; a < 3; a++) {
      const world = CENTER[a]! + pos[v + a]! * HALF;
      pos[v + a] = (world - fitC[a]!) * fitS;
    }
  }

  // Smooth vertex normals from the faces (marching cubes winds triangles outward... or not; orient by the field below).
  const normal = new Float32Array(pos.length);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]! * 3;
    const b = index[t + 1]! * 3;
    const c = index[t + 2]! * 3;
    const ux = pos[b]! - pos[a]!;
    const uy = pos[b + 1]! - pos[a + 1]!;
    const uz = pos[b + 2]! - pos[a + 2]!;
    const vx = pos[c]! - pos[a]!;
    const vy = pos[c + 1]! - pos[a + 1]!;
    const vz = pos[c + 2]! - pos[a + 2]!;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) {
      normal[o] = normal[o]! + nx;
      normal[o + 1] = normal[o + 1]! + ny;
      normal[o + 2] = normal[o + 2]! + nz;
    }
  }
  for (let v = 0; v < normal.length; v += 3) {
    const l = Math.hypot(normal[v]!, normal[v + 1]!, normal[v + 2]!) || 1;
    normal[v] = normal[v]! / l;
    normal[v + 1] = normal[v + 1]! / l;
    normal[v + 2] = normal[v + 2]! / l;
  }
  // If the winding points the normals inward, flip normals and winding together.
  let outward = 0;
  for (let v = 0; v < pos.length; v += 3) outward += pos[v]! * normal[v]! + pos[v + 1]! * normal[v + 1]! + pos[v + 2]! * normal[v + 2]! > 0 ? 1 : -1;
  if (outward < 0) {
    for (let v = 0; v < normal.length; v++) normal[v] = -normal[v]!;
    for (let t = 0; t < index.length; t += 3) {
      const b = index[t + 1]!;
      index[t + 1] = index[t + 2]!;
      index[t + 2] = b;
    }
  }
  return { position: pos, normal, index };
}
