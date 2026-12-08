import { useEffect, useMemo, useState, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MARK_CHEVRON, MARK_STROKE } from '@/components/brand/logoPaths';
import { K_OFFSET, MARK_CENTER, MARK_HEIGHT, TWIN_CENTER, parsePolygon, type Formations, type Vec3 } from './formations';
import type { BrainMesh } from './brainMesh';

/**
 * The solid half of each scene: real geometry with a dark, glossy, lit
 * material under the glowing particles. Each solid materialises as its scene
 * arrives and dissolves back into particles as the scene leaves.
 */

type Tone = { base: string; sheen: string; emissive: string };
const TONES: Tone[] = [
  { base: '#0c1a1c', sheen: '#5eead4', emissive: '#0b3b37' }, // brain: teal
  { base: '#0a1422', sheen: '#7dd3fc', emissive: '#0b2a44' }, // network: electric blue
  { base: '#120d22', sheen: '#c4b5fd', emissive: '#24164a' }, // engine: violet
  { base: '#0b0f24', sheen: '#a5b4fc', emissive: '#18204d' }, // systems: indigo
  { base: '#0a1a17', sheen: '#6bf7c6', emissive: '#0a3d33' }, // ecosystem: mint
  { base: '#1a120c', sheen: '#fdba74', emissive: '#3b230e' }, // team: warm
];

function material(t: Tone, compact: boolean, opts: Partial<THREE.MeshPhysicalMaterialParameters> = {}) {
  const common = {
    color: new THREE.Color(t.base),
    emissive: new THREE.Color(t.emissive),
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0,
    depthWrite: true,
  };
  if (compact) return new THREE.MeshStandardMaterial({ ...common, roughness: 0.35, metalness: 0.25, envMapIntensity: 1.1 });
  return new THREE.MeshPhysicalMaterial({
    ...common,
    roughness: 0.32,
    metalness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    sheen: 1,
    sheenColor: new THREE.Color(t.sheen),
    sheenRoughness: 0.35,
    iridescence: 0.25,
    iridescenceIOR: 1.3,
    envMapIntensity: 1.25,
    ...opts,
  });
}

const v3 = (a: Vec3) => new THREE.Vector3(a[0], a[1], a[2]);

function tubes(curves: THREE.Curve<THREE.Vector3>[], radius: number, segs = 24) {
  return mergeGeometries(curves.map((c) => new THREE.TubeGeometry(c, segs, radius, 8, false)));
}

function buildNetwork(f: Formations) {
  const g = f.solid.graph;
  const spheres = mergeGeometries(
    g.nodes.map((p, i) => new THREE.IcosahedronGeometry(0.045 + g.hub[i]! * 1.6, 3).translate(p[0], p[1], p[2])),
  );
  const links = tubes(
    g.edges.map((e) => new THREE.QuadraticBezierCurve3(v3(g.nodes[e.a]!), v3(e.c), v3(g.nodes[e.b]!))),
    0.009,
    16,
  );
  return [spheres, links];
}

function buildEngine() {
  const core = new THREE.IcosahedronGeometry(0.4, 5);
  const radii = [0.95, 1.3, 1.65];
  const M = (fn: (m: THREE.Matrix4) => THREE.Matrix4) => fn(new THREE.Matrix4());
  // Same rotations as the particle rings (formations.ts: rotX, rotZ(rotY), rotY(rotX)).
  const orient = [
    M((m) => m.makeRotationX(Math.PI / 2)),
    M((m) => m.makeRotationZ(Math.PI / 3).multiply(new THREE.Matrix4().makeRotationY(0.5))),
    M((m) => m.makeRotationY(Math.PI / 4).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 6))),
  ];
  const rings = radii.map((r, k) => {
    // Torus lies in XY; the particle rings lie in XZ before their rotation.
    const t = new THREE.TorusGeometry(r, 0.03, 16, 160).rotateX(Math.PI / 2);
    t.applyMatrix4(orient[k]!);
    return t;
  });
  return [core, mergeGeometries(rings)];
}

function buildSystems(f: Formations) {
  const l = f.solid.systems;
  const spheres = mergeGeometries(l.centers.map((c, i) => new THREE.IcosahedronGeometry(l.radii[i]! * 0.94, 4).translate(c[0], c[1], c[2])));
  const links = tubes(
    l.links.map(([a, b, c]) => new THREE.QuadraticBezierCurve3(v3(l.centers[a]!), v3(c), v3(l.centers[b]!))),
    0.012,
    28,
  );
  return [spheres, links];
}

function buildEcosystem() {
  const s = MARK_HEIGHT / 427;
  const shape = (d: string) => {
    const pts = parsePolygon(d).map(([x, y]) => new THREE.Vector2((x - MARK_CENTER[0]) * s + K_OFFSET[0], -(y - MARK_CENTER[1]) * s + K_OFFSET[1]));
    return new THREE.Shape(pts);
  };
  const depth = 0.3;
  const opts = { depth, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 4, curveSegments: 1 };
  const stroke = new THREE.ExtrudeGeometry(shape(MARK_STROKE), opts).translate(0, 0, -depth / 2);
  const chevron = new THREE.ExtrudeGeometry(shape(MARK_CHEVRON), opts).translate(0, 0, -depth / 2);
  const twins = mergeGeometries(
    [
      [0.34, 0.1, 0.05],
      [-0.34, -0.1, -0.05],
    ].map((o) => new THREE.IcosahedronGeometry(0.31, 5).translate(TWIN_CENTER[0] + o[0]!, TWIN_CENTER[1] + o[1]!, TWIN_CENTER[2] + o[2]!)),
  );
  return [stroke, chevron, twins];
}

class LoopCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly fn: (t: number) => THREE.Vector3) {
    super();
  }
  override getPoint(t: number, target = new THREE.Vector3()) {
    return target.copy(this.fn(t * Math.PI * 2));
  }
}

function buildTeam() {
  const a = 1.62;
  const b = 0.94;
  const ring = (fn: (t: number) => THREE.Vector3) => new THREE.TubeGeometry(new LoopCurve(fn), 220, 0.055, 14, true);
  return [
    mergeGeometries([
      ring((t) => new THREE.Vector3(a * Math.cos(t), b * Math.sin(t), 0)),
      ring((t) => new THREE.Vector3(0, a * Math.cos(t), b * Math.sin(t))),
      ring((t) => new THREE.Vector3(b * Math.sin(t), 0, a * Math.cos(t))),
    ]),
  ];
}

type SceneSolid = { group: THREE.Group; materials: THREE.Material[] };

export function Solids({ formations, compact, sceneRef }: { formations: Formations; compact: boolean; sceneRef: MutableRefObject<{ s: number }> }) {
  const { gl, scene } = useThree();
  const [brain, setBrain] = useState<BrainMesh | null>(null);

  // Reflections: a soft studio environment, so the gloss has something to show.
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // The brain surface is meshed in a worker so the page never stalls.
  useEffect(() => {
    let alive = true;
    const worker = new Worker(new URL('./brainMesh.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<BrainMesh>) => alive && setBrain(e.data);
    worker.postMessage({ resolution: compact ? 72 : 112, c: formations.solid.brainFit.c, s: formations.solid.brainFit.s });
    return () => {
      alive = false;
      worker.terminate();
    };
  }, [compact, formations]);

  const solids = useMemo<SceneSolid[]>(() => {
    const make = (k: number, geos: THREE.BufferGeometry[], extra?: (i: number) => Partial<THREE.MeshPhysicalMaterialParameters>) => {
      const group = new THREE.Group();
      const materials: THREE.Material[] = [];
      geos.forEach((geo, i) => {
        const m = material(TONES[k]!, compact, extra?.(i));
        materials.push(m);
        const mesh = new THREE.Mesh(geo, m);
        mesh.renderOrder = -1;
        group.add(mesh);
      });
      group.visible = false;
      return { group, materials };
    };
    const brainGeo = new THREE.BufferGeometry();
    return [
      make(0, [brainGeo]),
      make(1, buildNetwork(formations), (i) => (i === 1 ? { emissiveIntensity: 1.2, roughness: 0.2 } : {})),
      make(2, buildEngine(), (i) => (i === 1 ? { metalness: 0.85, roughness: 0.22, iridescence: 0.5 } : {})),
      make(3, buildSystems(formations), (i) => (i === 1 ? { emissiveIntensity: 1.1 } : {})),
      make(4, buildEcosystem(), (i) =>
        i === 0
          ? { color: new THREE.Color('#0f6e63'), emissive: new THREE.Color('#0b4a42'), emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.22 }
          : i === 1
            ? { color: new THREE.Color('#dfe6ee'), emissive: new THREE.Color('#1b2430'), roughness: 0.25 }
            : { color: new THREE.Color('#2a1f4d'), emissive: new THREE.Color('#3b2a7a'), emissiveIntensity: 0.5, iridescence: 0.8 },
      ),
      make(5, buildTeam(), () => ({ metalness: 0.6, roughness: 0.25 })),
    ];
  }, [formations, compact]);

  // Fill in the brain once the worker is done.
  useEffect(() => {
    if (!brain) return;
    const mesh = solids[0]!.group.children[0] as THREE.Mesh;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(brain.position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(brain.normal, 3));
    geo.setIndex(new THREE.BufferAttribute(brain.index, 1));
    geo.computeBoundingSphere();
    mesh.geometry.dispose();
    mesh.geometry = geo;
  }, [brain, solids]);

  useEffect(
    () => () =>
      solids.forEach(({ group, materials }) => {
        group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        materials.forEach((m) => m.dispose());
      }),
    [solids],
  );

  // Each solid is present only around its own scene, and forms out of / back into the particles.
  useFrame(() => {
    const s = sceneRef.current.s;
    solids.forEach(({ group, materials }, k) => {
      const w = Math.max(0, 1 - Math.abs(s - k) / 0.42) ** 1.6;
      group.visible = w > 0.01;
      if (!group.visible) return;
      const o = Math.min(1, w * 1.1) * (k === 0 && !brain ? 0 : 1);
      materials.forEach((m) => (m.opacity = o * 0.94));
      group.scale.setScalar(0.94 + 0.06 * w);
    });
  });

  return (
    <>
      {solids.map(({ group }, k) => (
        <primitive key={k} object={group} />
      ))}
    </>
  );
}

/** Studio lighting for the solids: a cool key, a violet rim from behind, a teal fill. Stays fixed while the shapes turn. */
export function SolidLights() {
  return (
    <>
      <hemisphereLight args={['#bfe9ff', '#1a1030', 0.35]} />
      <directionalLight position={[-4, 5, 6]} intensity={2.2} color="#e8fbff" />
      <directionalLight position={[5, -2, -4]} intensity={1.8} color="#8b7bff" />
      <pointLight position={[0, 0, 4]} intensity={6} distance={12} color="#5eead4" />
    </>
  );
}
