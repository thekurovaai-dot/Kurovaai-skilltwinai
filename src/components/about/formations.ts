/**
 * Particle formations for the About experience. Every formation places the
 * same number of particles, so particle `n` can morph from one shape to the
 * next on the GPU. Generation is deterministic (seeded) and runs once.
 *
 *  0  The intelligence  — a folded neural brain (cerebrum, cerebellum, stem)
 *  1  The connection    — neurons and curved synapses
 *  2  The innovation    — an intelligence engine: core, gimbal rings, spokes
 *  3  Our vision        — interconnected AI systems with flowing links
 *  4  Our ecosystem     — the Kurova "K" mark linked to SkillTwin AI's twin orbs
 *  5  Our team          — three interlocked (Borromean) rings
 */
import { MARK_CHEVRON, MARK_STROKE } from '@/components/brand/logoPaths';
import { createNoise3, createRng, type Noise3, type Rng } from './noise';

export const FORMATION_COUNT = 6;

export type Vec3 = [number, number, number];

export type Formations = {
  count: number;
  /** One Float32Array (count * 3) per formation, in scene order. */
  positions: Float32Array[];
  /** Per particle: x morph delay, y size, z spin/style, w colour pick. */
  rand: Float32Array;
  /** x network flow t (-1 = neuron), y engine group, z vision flow t (-1 = none), w vision kind. */
  meta: Float32Array;
  /** x ecosystem kind, y ecosystem flow t, z team ring id (-1 = spark), w brain region. */
  meta2: Float32Array;
  /** Line segments (pairs of points) for the synapses in formation 1. */
  synapses: Float32Array;
  /** Line segments for the links between systems in formation 3. */
  links: Float32Array;
  /** Points in formation-4 space where the HTML labels attach. */
  anchors: { kurova: Vec3; skilltwin: Vec3; twinCenter: Vec3 };
  /** What the solid (meshed) versions of the scenes are built from. */
  solid: { brainFit: { c: Vec3; s: number }; graph: Graph; systems: Systems };
};

type Built = { pos: Float32Array; a: Float32Array; b: Float32Array };

// ---------------------------------------------------------------- helpers

function onSphere(rng: Rng): Vec3 {
  const u = rng() * 2 - 1;
  const t = rng() * Math.PI * 2;
  const r = Math.sqrt(1 - u * u);
  return [r * Math.cos(t), u, r * Math.sin(t)];
}

function gaussian(rng: Rng) {
  // Box–Muller
  const u = Math.max(rng(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

function inSphere(rng: Rng): Vec3 {
  const d = onSphere(rng);
  const r = Math.cbrt(rng());
  return [d[0] * r, d[1] * r, d[2] * r];
}

const len = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a: Vec3): Vec3 => scale(a, 1 / (len(a) || 1));
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function rotX(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}
function rotY(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
function rotZ(v: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

function bezier(a: Vec3, c: Vec3, b: Vec3, t: number): Vec3 {
  const u = 1 - t;
  return [
    u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
    u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    u * u * a[2] + 2 * u * t * c[2] + t * t * b[2],
  ];
}

/** Splits `total` into integer quotas proportional to `weights`, summing exactly to `total`. */
export function quotas(total: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + w, 0);
  const raw = weights.map((w) => (w / sum) * total);
  const out = raw.map(Math.floor);
  let rest = total - out.reduce((s, n) => s + n, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((x, y) => y[0] - x[0]);
  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) out[order[k]![1]]! += 1;
  return out;
}

class Writer {
  i = 0;
  constructor(readonly out: Built) {}
  push(p: Vec3, a = 0, b = 0) {
    const k = this.i++;
    this.out.pos[k * 3] = p[0];
    this.out.pos[k * 3 + 1] = p[1];
    this.out.pos[k * 3 + 2] = p[2];
    this.out.a[k] = a;
    this.out.b[k] = b;
  }
}

function alloc(n: number): Built {
  return { pos: new Float32Array(n * 3), a: new Float32Array(n), b: new Float32Array(n) };
}

/** Recentres a formation on its bounding box and scales its largest half-extent to `radius`. */
function fit(pos: Float32Array, radius: number): { c: Vec3; s: number } {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, pos[i + k]!);
      max[k] = Math.max(max[k]!, pos[i + k]!);
    }
  }
  const c = [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2);
  const half = Math.max(...[0, 1, 2].map((k) => (max[k]! - min[k]!) / 2));
  const s = radius / (half || 1);
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) pos[i + k] = (pos[i + k]! - c[k]!) * s;
  return { c: c as Vec3, s };
}

// ---------------------------------------------------------------- 0 · brain

type Ellipsoid = { c: Vec3; r: Vec3 };
const insideEllipsoid = (p: Vec3, e: Ellipsoid, k = 0.97) =>
  ((p[0] - e.c[0]) / e.r[0]) ** 2 + ((p[1] - e.c[1]) / e.r[1]) ** 2 + ((p[2] - e.c[2]) / e.r[2]) ** 2 < k * k;

function sampleEllipsoid(e: Ellipsoid, rng: Rng): { p: Vec3; n: Vec3 } {
  const d = onSphere(rng);
  const p: Vec3 = [e.c[0] + d[0] * e.r[0], e.c[1] + d[1] * e.r[1], e.c[2] + d[2] * e.r[2]];
  const n = norm([d[0] / e.r[0], d[1] / e.r[1], d[2] / e.r[2]]);
  return { p, n };
}

function buildBrain(n: number, rng: Rng, noise: Noise3): Built & { fit: { c: Vec3; s: number } } {
  const out = alloc(n);
  const w = new Writer(out);
  // x runs front (+) to back (−), y up, z left/right. Proportions follow an adult brain.
  const hemiL: Ellipsoid = { c: [0.05, 0.22, 0.5], r: [1.45, 0.9, 0.63] };
  const hemiR: Ellipsoid = { c: [0.05, 0.22, -0.5], r: [1.45, 0.9, 0.63] };
  const tempL: Ellipsoid = { c: [0.22, -0.5, 0.58], r: [0.86, 0.4, 0.45] };
  const tempR: Ellipsoid = { c: [0.22, -0.5, -0.58], r: [0.86, 0.4, 0.45] };
  const cerebellum: Ellipsoid = { c: [-0.8, -0.62, 0], r: [0.56, 0.36, 0.84] };
  const cerebrum = [hemiL, hemiR, tempL, tempR];
  const all = [...cerebrum, cerebellum];

  const [qCerebrum, qCerebellum, qStem, qInterior] = quotas(n, [0.78, 0.14, 0.05, 0.03]) as [number, number, number, number];

  // Cerebrum: outer surface of the union, particles concentrated on the gyri.
  const areaW = [1, 1, 0.42, 0.42];
  const areaSum = areaW.reduce((s, x) => s + x, 0);
  let placed = 0;
  for (let tries = 0; placed < qCerebrum && tries < qCerebrum * 80; tries++) {
    let pick = rng() * areaSum;
    let idx = 0;
    while (pick > areaW[idx]!) pick -= areaW[idx++]!;
    const prim = cerebrum[idx]!;
    const { p, n: nrm } = sampleEllipsoid(prim, rng);
    if (all.some((e) => e !== prim && insideEllipsoid(p, e))) continue;
    if (idx < 2 && Math.abs(p[2]) < 0.075 && p[1] > -0.25) continue; // longitudinal fissure
    // Zero-crossings of noise on the surface form winding closed curves, like
    // gyri. Most particles sit on those curves; the rest give the lobes body.
    const field = noise(p[0] * 2.7, p[1] * 2.7, p[2] * 2.7) + noise(p[0] * 5.6 + 17, p[1] * 5.6, p[2] * 5.6) * 0.32;
    const fold = 1 - Math.min(1, Math.abs(field) * 3.4);
    if (rng() > 0.05 + 0.95 * fold ** 3) continue;
    const q = add(p, scale(nrm, (fold - 0.55) * 0.085));
    w.push(q, 0);
    placed++;
  }
  // Fill any shortfall uniformly so the count is exact.
  while (placed < qCerebrum) {
    w.push(sampleEllipsoid(cerebrum[placed % 2]!, rng).p, 0);
    placed++;
  }

  // Cerebellum: horizontal folia.
  placed = 0;
  for (let tries = 0; placed < qCerebellum && tries < qCerebellum * 80; tries++) {
    const { p, n: nrm } = sampleEllipsoid(cerebellum, rng);
    if (cerebrum.some((e) => insideEllipsoid(p, e, 0.99))) continue;
    const folia = Math.abs(Math.sin(p[1] * 44 + noise(p[0] * 2, p[1] * 2, p[2] * 2) * 1.6));
    if (rng() > 0.12 + 0.88 * folia ** 6) continue;
    w.push(add(p, scale(nrm, (folia - 0.5) * 0.03)), 1);
    placed++;
  }
  while (placed < qCerebellum) {
    w.push(sampleEllipsoid(cerebellum, rng).p, 1);
    placed++;
  }

  // Brain stem: a tapering tube running down and slightly back.
  const a0: Vec3 = [-0.3, -0.55, 0];
  const a1: Vec3 = [-0.12, -1.45, 0];
  const axis = norm(sub(a1, a0));
  const u = norm(cross(axis, [0, 0, 1]));
  const v = norm(cross(axis, u));
  placed = 0;
  for (let tries = 0; placed < qStem && tries < qStem * 40; tries++) {
    const t = rng();
    const r = 0.21 - t * 0.07;
    const th = rng() * Math.PI * 2;
    const c = add(a0, scale(sub(a1, a0), t));
    const p = add(c, add(scale(u, Math.cos(th) * r), scale(v, Math.sin(th) * r)));
    if (insideEllipsoid(p, cerebellum) || cerebrum.some((e) => insideEllipsoid(p, e))) continue;
    w.push(p, 2);
    placed++;
  }
  while (placed < qStem) {
    w.push(add(a0, scale(sub(a1, a0), rng())), 2);
    placed++;
  }

  // A light interior haze gives the volume depth when it rotates.
  for (let i = 0; i < qInterior; i++) {
    const e = cerebrum[i % 2]!;
    const d = inSphere(rng);
    w.push([e.c[0] + d[0] * e.r[0] * 0.78, e.c[1] + d[1] * e.r[1] * 0.78, e.c[2] + d[2] * e.r[2] * 0.78], 3);
  }

  return { ...out, fit: fit(out.pos, 1.9) };
}

// ---------------------------------------------------------------- 1 · network

export type Graph = { nodes: Vec3[]; hub: number[]; edges: { a: number; b: number; c: Vec3; len: number }[] };

function buildGraph(rng: Rng): Graph {
  const nodes: Vec3[] = [];
  const R: Vec3 = [2.5, 1.4, 1.35];
  for (let tries = 0; nodes.length < 96 && tries < 6000; tries++) {
    const d = inSphere(rng);
    const p: Vec3 = [d[0] * R[0], d[1] * R[1], d[2] * R[2]];
    if (nodes.every((q) => len(sub(p, q)) > 0.36)) nodes.push(p);
  }
  const hub = nodes.map(() => 0.03 + 0.06 * rng() ** 3);
  const seen = new Set<string>();
  const edges: Graph['edges'] = [];
  nodes.forEach((p, i) => {
    const nearest = nodes
      .map((q, j) => ({ j, d: len(sub(p, q)) }))
      .filter((x) => x.j !== i)
      .sort((x, y) => x.d - y.d)
      .slice(0, 3);
    for (const { j, d } of nearest) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const mid = scale(add(p, nodes[j]!), 0.5);
      const off = scale(norm(inSphere(rng)), 0.16 * d);
      edges.push({ a: i, b: j, c: add(mid, off), len: d });
    }
  });
  return { nodes, hub, edges };
}

function buildNetwork(n: number, rng: Rng, graph: Graph): Built {
  const out = alloc(n);
  const w = new Writer(out);
  const [qNodes, qEdges] = quotas(n, [0.2, 0.8]) as [number, number];

  const nodeQuota = quotas(qNodes, graph.hub);
  graph.nodes.forEach((p, i) => {
    const s = graph.hub[i]!;
    for (let k = 0; k < nodeQuota[i]!; k++) w.push([p[0] + gaussian(rng) * s, p[1] + gaussian(rng) * s, p[2] + gaussian(rng) * s], -1);
  });

  const edgeQuota = quotas(qEdges, graph.edges.map((e) => e.len));
  graph.edges.forEach((e, i) => {
    const A = graph.nodes[e.a]!;
    const B = graph.nodes[e.b]!;
    for (let k = 0; k < edgeQuota[i]!; k++) {
      const t = rng();
      const p = bezier(A, e.c, B, t);
      w.push([p[0] + gaussian(rng) * 0.012, p[1] + gaussian(rng) * 0.012, p[2] + gaussian(rng) * 0.012], t);
    }
  });
  return out;
}

function graphLines(graph: Graph, segments = 10): Float32Array {
  const out = new Float32Array(graph.edges.length * segments * 6);
  let k = 0;
  for (const e of graph.edges) {
    const A = graph.nodes[e.a]!;
    const B = graph.nodes[e.b]!;
    for (let s = 0; s < segments; s++) {
      const p = bezier(A, e.c, B, s / segments);
      const q = bezier(A, e.c, B, (s + 1) / segments);
      out.set([...p, ...q], k);
      k += 6;
    }
  }
  return out;
}

// ---------------------------------------------------------------- 2 · engine

function ringPoint(radius: number, tube: number, rng: Rng): Vec3 {
  const th = rng() * Math.PI * 2;
  const ph = rng() * Math.PI * 2;
  const r = radius + tube * Math.cos(ph);
  return [r * Math.cos(th), tube * Math.sin(ph), r * Math.sin(th)];
}

function buildEngine(n: number, rng: Rng, noise: Noise3): Built {
  const out = alloc(n);
  const w = new Writer(out);
  const [qShell, qFill, qR1, qR2, qR3, qHalo, qSpokes, qSparks] = quotas(n, [0.12, 0.05, 0.14, 0.14, 0.14, 0.17, 0.1, 0.07]) as number[];

  for (let i = 0; i < qShell!; i++) {
    const d = onSphere(rng);
    const r = 0.42 * (1 + noise(d[0] * 3, d[1] * 3, d[2] * 3) * 0.08);
    w.push(scale(d, r), 0);
  }
  for (let i = 0; i < qFill!; i++) w.push(scale(inSphere(rng), 0.38), 0);

  const orient: ((v: Vec3) => Vec3)[] = [
    (v) => rotX(v, Math.PI / 2),
    (v) => rotZ(rotY(v, 0.5), Math.PI / 3),
    (v) => rotY(rotX(v, Math.PI / 6), Math.PI / 4),
  ];
  const radii = [0.95, 1.3, 1.65];
  [qR1, qR2, qR3].forEach((q, k) => {
    for (let i = 0; i < q!; i++) w.push(orient[k]!(ringPoint(radii[k]!, 0.032, rng)), k + 1);
  });

  for (let placed = 0; placed < qHalo!; ) {
    const th = rng() * Math.PI * 2;
    if (((th / (Math.PI * 2)) * 72) % 1 > 0.58) continue;
    const r = 2.0 + rng() * 0.32;
    w.push(rotX([Math.cos(th) * r, (rng() - 0.5) * 0.04, Math.sin(th) * r], 0.22), 4);
    placed++;
  }

  const dirs = Array.from({ length: 14 }, () => onSphere(rng));
  for (let i = 0; i < qSpokes!; i++) {
    const d = dirs[i % dirs.length]!;
    const r = 0.48 + rng() * 1.17;
    w.push(add(scale(d, r), [gaussian(rng) * 0.01, gaussian(rng) * 0.01, gaussian(rng) * 0.01]), 5);
  }
  for (let i = 0; i < qSparks!; i++) w.push(scale(onSphere(rng), 0.6 + rng() * 1.9), 6);
  return out;
}

// ---------------------------------------------------------------- 3 · systems

export type Systems = { centers: Vec3[]; radii: number[]; links: [number, number, Vec3][] };

function buildSystemsLayout(rng: Rng): Systems {
  const centers: Vec3[] = [[0, 0, 0]];
  const radii = [0.52];
  for (let k = 0; k < 6; k++) {
    const th = (k / 6) * Math.PI * 2 + 0.35;
    centers.push(rotX([Math.cos(th) * 2.05, Math.sin(th * 2) * 0.45, Math.sin(th) * 1.5], -0.32));
    radii.push(0.25 + rng() * 0.11);
  }
  const pairs: [number, number][] = [];
  for (let k = 1; k <= 6; k++) pairs.push([0, k], [k, (k % 6) + 1]);
  pairs.push([1, 4], [2, 5]);
  const links = pairs.map(([a, b]) => {
    const A = centers[a]!;
    const B = centers[b]!;
    const mid = scale(add(A, B), 0.5);
    const c = add(mid, [0, 0.35 * len(sub(A, B)) * (a === 0 ? 0.6 : 1), 0]);
    return [a, b, c] as [number, number, Vec3];
  });
  return { centers, radii, links };
}

function buildSystems(n: number, rng: Rng, layout: Systems): Built {
  const out = alloc(n);
  const w = new Writer(out);
  const [qShells, qRings, qLinks] = quotas(n, [0.5, 0.12, 0.38]) as [number, number, number];

  const shellQ = quotas(qShells, layout.radii.map((r) => r * r));
  const ringQ = quotas(qRings, layout.radii);
  layout.centers.forEach((c, i) => {
    const r = layout.radii[i]!;
    for (let k = 0; k < shellQ[i]!; k++) w.push(add(c, scale(onSphere(rng), r)), -1, 0);
    const tilt = [rng() * 0.8 - 0.4, rng() * Math.PI, rng() * 0.6 - 0.3] as const;
    for (let k = 0; k < ringQ[i]!; k++) {
      const p = rotZ(rotY(rotX(ringPoint(r * 1.6, 0.012, rng), tilt[0]), tilt[1]), tilt[2]);
      w.push(add(c, p), -1, 1);
    }
  });

  const lens = layout.links.map(([a, b]) => len(sub(layout.centers[a]!, layout.centers[b]!)));
  const linkQ = quotas(qLinks, lens);
  layout.links.forEach(([a, b, c], i) => {
    for (let k = 0; k < linkQ[i]!; k++) {
      const t = rng();
      const p = bezier(layout.centers[a]!, c, layout.centers[b]!, t);
      w.push([p[0] + gaussian(rng) * 0.016, p[1] + gaussian(rng) * 0.016, p[2] + gaussian(rng) * 0.016], t, 2);
    }
  });
  return out;
}

function systemLines(layout: Systems, segments = 18): Float32Array {
  const out = new Float32Array(layout.links.length * segments * 6);
  let k = 0;
  for (const [a, b, c] of layout.links) {
    for (let s = 0; s < segments; s++) {
      const p = bezier(layout.centers[a]!, c, layout.centers[b]!, s / segments);
      const q = bezier(layout.centers[a]!, c, layout.centers[b]!, (s + 1) / segments);
      out.set([...p, ...q], k);
      k += 6;
    }
  }
  return out;
}

// ---------------------------------------------------------------- 4 · ecosystem

type Pt = [number, number];

/** Parses the absolute M/L/H/V/Z paths used by the logo into a polygon. */
export function parsePolygon(d: string): Pt[] {
  const pts: Pt[] = [];
  const tokens = d.match(/[MLHVZ]|-?\d*\.?\d+/g) ?? [];
  let cmd = 'M';
  let x = 0;
  let y = 0;
  for (let i = 0; i < tokens.length; ) {
    const t = tokens[i]!;
    if (/[MLHVZ]/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z') continue;
    }
    if (cmd === 'H') x = Number(tokens[i++]);
    else if (cmd === 'V') y = Number(tokens[i++]);
    else {
      x = Number(tokens[i++]);
      y = Number(tokens[i++]);
    }
    pts.push([x, y]);
  }
  return pts;
}

export function pointInPolygon(p: Pt, poly: Pt[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function polygonArea(poly: Pt[]) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j]![0] + poly[i]![0]) * (poly[j]![1] - poly[i]![1]);
  return Math.abs(a / 2);
}

export const MARK_HEIGHT = 2.7;
export const MARK_CENTER: Pt = [207.5, 213.5];
export const K_OFFSET: Vec3 = [-1.4, 0.05, 0];
export const TWIN_CENTER: Vec3 = [1.85, 0.35, 0];

function markPoint(p: Pt, z: number): Vec3 {
  const s = MARK_HEIGHT / 427;
  return [(p[0] - MARK_CENTER[0]) * s + K_OFFSET[0], -(p[1] - MARK_CENTER[1]) * s + K_OFFSET[1], z + K_OFFSET[2]];
}

function buildEcosystem(n: number, rng: Rng, noise: Noise3): Built {
  const out = alloc(n);
  const w = new Writer(out);
  const stroke = parsePolygon(MARK_STROKE);
  const chevron = parsePolygon(MARK_CHEVRON);
  const [qMark, qTwins, qStreams, qOrbit] = quotas(n, [0.5, 0.22, 0.18, 0.1]) as [number, number, number, number];
  const [qStroke, qChevron] = quotas(qMark, [polygonArea(stroke), polygonArea(chevron)]) as [number, number];
  const depth = 0.16;

  const fillMark = (poly: Pt[], q: number, kind: number) => {
    const [qFace, qBack, qEdge] = quotas(q, [0.6, 0.15, 0.25]) as [number, number, number];
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const face = (count: number, z: number) => {
      for (let placed = 0; placed < count; ) {
        const p: Pt = [x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0)];
        if (!pointInPolygon(p, poly)) continue;
        w.push(markPoint(p, z + (rng() - 0.5) * 0.02), kind);
        placed++;
      }
    };
    face(qFace, depth);
    face(qBack, -depth);
    const edges = poly.map((p, i) => [p, poly[(i + 1) % poly.length]!] as const);
    const eq = quotas(qEdge, edges.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])));
    edges.forEach(([a, b], i) => {
      for (let k = 0; k < eq[i]!; k++) {
        const t = rng();
        w.push(markPoint([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], (rng() * 2 - 1) * depth), kind);
      }
    });
  };
  fillMark(stroke, qStroke, 0);
  fillMark(chevron, qChevron, 1);

  // SkillTwin AI: two orbs in orbit around each other.
  const [qA, qB] = quotas(qTwins, [1, 1]) as [number, number];
  const offsets: Vec3[] = [
    [0.34, 0.1, 0.05],
    [-0.34, -0.1, -0.05],
  ];
  [qA, qB].forEach((q, k) => {
    const c = add(TWIN_CENTER, offsets[k]!);
    for (let i = 0; i < q; i++) {
      const d = onSphere(rng);
      const r = 0.33 * (1 + noise(d[0] * 4 + k, d[1] * 4, d[2] * 4) * 0.06);
      w.push(add(c, scale(d, r)), 2 + k);
    }
  });

  // Two streams: intelligence flowing to SkillTwin, and results flowing back.
  const streams: [Vec3, Vec3, Vec3][] = [
    [[-0.2, 0.8, 0.1], [0.75, 1.55, 0.5], [1.5, 0.48, 0]],
    [[1.55, 0.12, 0], [0.75, -0.6, -0.4], [-0.15, -0.55, 0.1]],
  ];
  const sq = quotas(qStreams, [1.2, 1]);
  streams.forEach(([a, c, b], k) => {
    for (let i = 0; i < sq[k]!; i++) {
      const t = rng();
      const p = bezier(a, c, b, t);
      const spread = 0.015 + 0.05 * Math.sin(t * Math.PI);
      w.push([p[0] + gaussian(rng) * spread, p[1] + gaussian(rng) * spread, p[2] + gaussian(rng) * spread], 4, t);
    }
  });

  for (let placed = 0; placed < qOrbit; ) {
    const th = rng() * Math.PI * 2;
    if (((th / (Math.PI * 2)) * 40) % 1 > 0.7) continue;
    const p = rotX([Math.cos(th) * 3.25 + 0.25, (rng() - 0.5) * 0.03, Math.sin(th) * 1.45], 0.26);
    w.push(p, 5);
    placed++;
  }
  return out;
}

// ---------------------------------------------------------------- 5 · team

function buildTeam(n: number, rng: Rng): Built {
  const out = alloc(n);
  const w = new Writer(out);
  const [qRings, qSparks] = quotas(n, [0.92, 0.08]) as [number, number];
  const rq = quotas(qRings, [1, 1, 1]);
  const a = 1.62;
  const b = 0.94;
  const tube = 0.07;
  rq.forEach((q, ring) => {
    for (let i = 0; i < q; i++) {
      const t = rng() * Math.PI * 2;
      const ph = rng() * Math.PI * 2;
      const r = tube * Math.sqrt(rng());
      // Three mutually perpendicular ellipses interlock as Borromean rings.
      const base: Vec3 =
        ring === 0
          ? [a * Math.cos(t), b * Math.sin(t), 0]
          : ring === 1
            ? [0, a * Math.cos(t), b * Math.sin(t)]
            : [b * Math.sin(t), 0, a * Math.cos(t)];
      const jitter: Vec3 = [Math.cos(ph) * r, Math.sin(ph) * r, (rng() - 0.5) * r];
      w.push(add(base, jitter), ring);
    }
  });
  for (let i = 0; i < qSparks; i++) w.push(scale(onSphere(rng), 1.2 + rng() * 1.6), -1);
  return out;
}

// ---------------------------------------------------------------- assembly

/** Ranks particles left to right so particle n travels a short way between shapes. */
function order(pos: Float32Array): Uint32Array {
  const n = pos.length / 3;
  const keys = new Float32Array(n);
  for (let i = 0; i < n; i++) keys[i] = pos[i * 3]! + pos[i * 3 + 1]! * 0.35 + pos[i * 3 + 2]! * 0.12;
  const idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  idx.sort((x, y) => keys[x]! - keys[y]!);
  return idx;
}

export function buildFormations(count: number, seed = 20261206): Formations {
  const rng = createRng(seed);
  const noise = createNoise3(createRng(seed ^ 0x9e3779b9));
  const graph = buildGraph(rng);
  const layout = buildSystemsLayout(rng);

  const brain = buildBrain(count, rng, noise);
  const built = [
    brain,
    buildNetwork(count, rng, graph),
    buildEngine(count, rng, noise),
    buildSystems(count, rng, layout),
    buildEcosystem(count, rng, noise),
    buildTeam(count, rng),
  ];

  const positions = built.map(() => new Float32Array(count * 3));
  const meta = new Float32Array(count * 4);
  const meta2 = new Float32Array(count * 4);

  built.forEach((f, k) => {
    const idx = order(f.pos);
    const dst = positions[k]!;
    for (let r = 0; r < count; r++) {
      const s = idx[r]!;
      dst[r * 3] = f.pos[s * 3]!;
      dst[r * 3 + 1] = f.pos[s * 3 + 1]!;
      dst[r * 3 + 2] = f.pos[s * 3 + 2]!;
      const a = f.a[s]!;
      const b = f.b[s]!;
      if (k === 0) meta2[r * 4 + 3] = a;
      else if (k === 1) meta[r * 4] = a;
      else if (k === 2) meta[r * 4 + 1] = a;
      else if (k === 3) {
        meta[r * 4 + 2] = a;
        meta[r * 4 + 3] = b;
      } else if (k === 4) {
        meta2[r * 4] = a;
        meta2[r * 4 + 1] = b;
      } else meta2[r * 4 + 2] = a;
    }
  });

  const rand = new Float32Array(count * 4);
  for (let r = 0; r < count; r++) {
    rand[r * 4] = 0.55 * (r / count) + 0.45 * rng(); // morph delay: a left-to-right sweep
    rand[r * 4 + 1] = rng() ** 2.4; // size: mostly fine, a few large
    rand[r * 4 + 2] = rng(); // spin and outline/filled style
    rand[r * 4 + 3] = rng(); // colour pick
  }

  // Shuffle the draw order (identically for every array) so that drawing
  // fewer particles on slow devices thins every shape evenly instead of
  // cutting off whatever sits furthest right.
  const perm = new Uint32Array(count);
  for (let i = 0; i < count; i++) perm[i] = i;
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = perm[i]!;
    perm[i] = perm[j]!;
    perm[j] = t;
  }
  const permute = (src: Float32Array, stride: number) => {
    const out = new Float32Array(src.length);
    for (let i = 0; i < count; i++) for (let c = 0; c < stride; c++) out[i * stride + c] = src[perm[i]! * stride + c]!;
    return out;
  };

  return {
    count,
    positions: positions.map((p) => permute(p, 3)),
    rand: permute(rand, 4),
    meta: permute(meta, 4),
    meta2: permute(meta2, 4),
    synapses: graphLines(graph),
    links: systemLines(layout),
    anchors: {
      kurova: [K_OFFSET[0] + 0.1, K_OFFSET[1] + MARK_HEIGHT / 2 + 0.25, 0],
      skilltwin: [TWIN_CENTER[0], TWIN_CENTER[1] + 0.68, 0],
      twinCenter: TWIN_CENTER,
    },
    solid: { brainFit: brain.fit, graph, systems: layout },
  };
}
