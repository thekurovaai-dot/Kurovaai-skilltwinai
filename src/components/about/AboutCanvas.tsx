import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { aboutStore } from './aboutStore';
import { buildFormations, FORMATION_COUNT, type Formations } from './formations';
import { ATMOSPHERES, DESKTOP, MOBILE, type Keyframe } from './scenes';
import { SolidLights, Solids } from './Solids';
import { backdropFragment, backdropVertex, dustFragment, dustVertex, lineFragment, lineVertex, particleFragment, particleVertex } from './shaders';

type Props = { compact: boolean; still: boolean; active: boolean };

/**
 * The About section's WebGL stage. Loaded lazily, rendered only while the
 * section is on screen, and scaled down automatically on slower devices.
 */
export default function AboutCanvas({ compact, still, active }: Props) {
  const [dpr, setDpr] = useState(1.5);
  const [quality, setQuality] = useState(1);

  return (
    <Canvas
      dpr={[1, dpr]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 0, 8], fov: compact ? 42 : 38, near: 0.1, far: 80 }}
      gl={{ antialias: !compact, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true }}
      onCreated={({ gl }) => gl.setClearColor('#020304', 1)}
      style={{ pointerEvents: 'none' }}
      aria-hidden
    >
      <PerformanceMonitor
        onDecline={() => {
          setDpr(1);
          setQuality((q) => Math.max(0.4, q * 0.65));
        }}
        flipflops={2}
      />
      <Stage compact={compact} still={still} quality={quality} />
    </Canvas>
  );
}

// ---------------------------------------------------------------- helpers

const smooth = (t: number) => t * t * (3 - 2 * t);
const bell = (s: number, centre: number, width: number) => Math.max(0, 1 - Math.abs(s - centre) / width) ** 2;
const lerp3 = (a: number[], b: number[], t: number, out: THREE.Vector3) =>
  out.set(a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t);

function frameAt(keys: Keyframe[], s: number) {
  const i0 = Math.min(Math.floor(s), keys.length - 2);
  const e = smooth(Math.min(1, Math.max(0, (s - i0 - 0.1) / 0.82)));
  return { a: keys[i0]!, b: keys[i0 + 1]!, e };
}

function useParticleGeometry(f: Formations, quality: number) {
  const geometry = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry();
    // One small equilateral triangle, instanced for every particle.
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, -0.866, -0.5, 0, 0.866, -0.5, 0], 3));
    g.setAttribute('bary', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3));
    for (let k = 0; k < FORMATION_COUNT; k++) g.setAttribute(`aP${k}`, new THREE.InstancedBufferAttribute(f.positions[k]!, 3));
    g.setAttribute('aRand', new THREE.InstancedBufferAttribute(f.rand, 4));
    g.setAttribute('aMeta', new THREE.InstancedBufferAttribute(f.meta, 4));
    g.setAttribute('aMeta2', new THREE.InstancedBufferAttribute(f.meta2, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
    return g;
  }, [f]);
  useEffect(() => {
    geometry.instanceCount = Math.floor(f.count * quality);
  }, [geometry, f.count, quality]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

function lineMaterial(color: string) {
  return new THREE.ShaderMaterial({
    vertexShader: lineVertex,
    fragmentShader: lineFragment,
    uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uSpread: { value: 0 } },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
}

// ---------------------------------------------------------------- stage

function Stage({ compact, still, quality }: { compact: boolean; still: boolean; quality: number }) {
  const { camera, size } = useThree();
  const formations = useMemo(() => buildFormations(compact ? 11000 : 26000), [compact]);
  const geometry = useParticleGeometry(formations, quality);
  const keys = compact ? MOBILE : DESKTOP;

  const group = useRef<THREE.Group>(null);
  const shapes = useRef<THREE.Group>(null);

  const particleMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: particleVertex,
        fragmentShader: particleFragment,
        uniforms: {
          uScene: { value: 0 },
          uTime: { value: 0 },
          uMotion: { value: still ? 0 : 1 },
          uScatter: { value: still ? 0 : compact ? 1.2 : 1.55 },
          uSize: { value: compact ? 0.022 : 0.019 },
          uFocus: { value: 7 },
          uAperture: { value: 0.085 },
          uRadius: { value: 2 },
          uIntensity: { value: 1 },
          uMouse: { value: new THREE.Vector3(99, 99, 99) },
          uMouseStrength: { value: 0 },
          uTwinCenter: { value: new THREE.Vector3(...formations.anchors.twinCenter) },
          uShade: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      }),
    [still, compact, formations],
  );

  const backdrop = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      vertexShader: backdropVertex,
      fragmentShader: backdropFragment,
      uniforms: {
        uBase: { value: new THREE.Color() },
        uGlowA: { value: new THREE.Color() },
        uGlowB: { value: new THREE.Color() },
        uCenter: { value: new THREE.Vector2(0.7, 0.5) },
        uAspect: { value: 1 },
        uTime: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    return mesh;
  }, []);

  const synapses = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(formations.synapses, 3));
    return new THREE.LineSegments(g, lineMaterial('#5eead4'));
  }, [formations]);
  const links = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(formations.links, 3));
    return new THREE.LineSegments(g, lineMaterial('#67e8f9'));
  }, [formations]);

  // Floating wireframe solids at many depths: the sense of a deep space.
  const floaters = useMemo(() => {
    const rng = (() => {
      let a = 99;
      return () => ((a = (a * 16807) % 2147483647) / 2147483647);
    })();
    const solids = [new THREE.TetrahedronGeometry(1), new THREE.OctahedronGeometry(1), new THREE.IcosahedronGeometry(1)];
    const edges = solids.map((s) => new THREE.EdgesGeometry(s));
    const colors = ['#2dd4bf', '#a78bfa', '#67e8f9', '#e2e8f0', '#34d399'];
    return Array.from({ length: compact ? 9 : 16 }, (_, i) => {
      const z = -14 + rng() * 17;
      const near = z > 1.5;
      const mat = new THREE.LineBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: near ? 0.12 : 0.22 + rng() * 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.LineSegments(edges[i % edges.length], mat);
      const spread = 6 + (z < -6 ? 5 : 0);
      mesh.position.set((rng() * 2 - 1) * spread, (rng() * 2 - 1) * (spread * 0.6), z);
      mesh.scale.setScalar((near ? 0.55 : 0.18) + rng() * (near ? 0.5 : 0.35));
      mesh.rotation.set(rng() * 6, rng() * 6, rng() * 6);
      mesh.userData = { spin: (rng() - 0.5) * 0.4, base: mesh.position.y, depth: (z + 14) / 17 };
      return mesh;
    });
  }, [compact]);

  const dust = useMemo(() => {
    const n = compact ? 700 : 1400;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * 16;
      pos[i * 3 + 1] = (Math.random() * 2 - 1) * 10;
      pos[i * 3 + 2] = -20 + Math.random() * 18;
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) }, uOpacity: { value: 0.55 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return new THREE.Points(g, m);
  }, [compact]);

  useEffect(
    () => () => {
      particleMaterial.dispose();
      backdrop.geometry.dispose();
      (backdrop.material as THREE.Material).dispose();
      [synapses, links].forEach((l) => {
        l.geometry.dispose();
        (l.material as THREE.Material).dispose();
      });
      floaters.forEach((m) => (m.material as THREE.Material).dispose());
      dust.geometry.dispose();
      (dust.material as THREE.Material).dispose();
    },
    [particleMaterial, backdrop, synapses, links, floaters, dust],
  );

  // Per-frame working state (no allocations inside the loop).
  const st = useRef({ s: aboutStore.target, time: 0, spin: 0, mouse: 0 });
  const tmp = useMemo(
    () => ({
      cam: new THREE.Vector3(),
      look: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      world: new THREE.Vector3(),
      ndc: new THREE.Vector2(),
      plane: new THREE.Plane(),
      ray: new THREE.Raycaster(),
      hit: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
    }),
    [],
  );

  useFrame((_, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.05);
    const s = st.current;

    // Ease toward the scroll position so the camera glides between scenes.
    s.s += (aboutStore.target - s.s) * (1 - Math.exp(-dt * (still ? 30 : 3.4)));
    if (!still) s.time += dt;

    const { a, b, e } = frameAt(keys, s.s);
    const k = (x: number, y: number) => x + (y - x) * e;

    // Slow rotation; it settles to face the viewer for the ecosystem logo.
    s.spin += dt * 0.24 * k(a.spin, b.spin) * (still ? 0 : 1);
    const eco = bell(s.s, 4, 0.75);
    const faced = Math.round(s.spin / (Math.PI * 2)) * Math.PI * 2;
    const spin = s.spin + (faced - s.spin) * Math.min(1, eco * 1.4);

    const px = still ? 0 : aboutStore.pointer.x;
    const py = still ? 0 : aboutStore.pointer.y;
    lerp3(a.group, b.group, e, g.position);
    g.scale.setScalar(k(a.scale, b.scale));
    // A slow sway on top of the spin shows the structure's depth from both sides.
    const sway = still ? 0 : Math.sin(s.time * 0.35) * 0.18 * (1 - eco);
    g.rotation.set(
      k(a.pitch, b.pitch) - py * 0.2 * (1 - eco * 0.6) + sway * 0.35,
      k(a.yaw, b.yaw) + spin + sway + px * 0.4 * (1 - eco * 0.6),
      0,
    );
    g.updateMatrixWorld();

    lerp3(a.cam, b.cam, e, tmp.cam);
    tmp.cam.x += px * 0.55;
    tmp.cam.y += py * 0.32;
    camera.position.copy(tmp.cam);
    lerp3(a.look, b.look, e, tmp.look);
    camera.lookAt(tmp.look);
    camera.updateMatrixWorld();

    // Pointer → a point in the structure's own space.
    const recent = performance.now() - aboutStore.pointer.movedAt < 2600;
    s.mouse += ((recent && !still ? 1 : 0) - s.mouse) * (1 - Math.exp(-dt * 3));
    g.getWorldPosition(tmp.world);
    tmp.ndc.set(px, py);
    tmp.ray.setFromCamera(tmp.ndc, camera);
    tmp.plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(tmp.a).negate(), tmp.world);
    const u = particleMaterial.uniforms;
    if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)) u.uMouse!.value.copy(g.worldToLocal(tmp.hit));

    u.uScene!.value = s.s;
    u.uTime!.value = s.time;
    u.uMouseStrength!.value = s.mouse;
    u.uFocus!.value = camera.position.distanceTo(tmp.world);
    u.uRadius!.value = 2.05 * g.scale.x;
    u.uIntensity!.value = k(a.intensity, b.intensity) * (compact ? 0.4 : 0.5);
    u.uShade!.value = 1 - eco * 0.7;

    // Backdrop: blend the two scenes' colours and keep the main light pool behind the structure.
    const bu = (backdrop.material as THREE.ShaderMaterial).uniforms;
    const i0 = Math.min(Math.floor(s.s), ATMOSPHERES.length - 2);
    const at = smooth(Math.min(1, Math.max(0, s.s - i0)));
    const A = ATMOSPHERES[i0]!;
    const B = ATMOSPHERES[i0 + 1]!;
    const mixInto = (c: THREE.Color, x: number[], y: number[]) => c.setRGB(x[0]! + (y[0]! - x[0]!) * at, x[1]! + (y[1]! - x[1]!) * at, x[2]! + (y[2]! - x[2]!) * at);
    mixInto(bu.uBase!.value, A.base, B.base);
    mixInto(bu.uGlowA!.value, A.glowA, B.glowA);
    mixInto(bu.uGlowB!.value, A.glowB, B.glowB);
    tmp.pos.copy(tmp.world).project(camera);
    const cx = (tmp.pos.x + 1) / 2;
    const cy = (tmp.pos.y + 1) / 2;
    bu.uCenter!.value.x += (cx - bu.uCenter!.value.x) * Math.min(1, dt * 4);
    bu.uCenter!.value.y += (cy - bu.uCenter!.value.y) * Math.min(1, dt * 4);
    bu.uAspect!.value = size.width / Math.max(1, size.height);
    bu.uTime!.value = s.time;

    (synapses.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = 0.34 * bell(s.s, 1, 0.45);
    (links.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = 0.3 * bell(s.s, 3, 0.45);
    (synapses.material as THREE.ShaderMaterial).uniforms.uTime!.value = s.time;
    (links.material as THREE.ShaderMaterial).uniforms.uTime!.value = s.time;
    (dust.material as THREE.ShaderMaterial).uniforms.uTime!.value = s.time;

    // Floating solids drift with time and move at depth-dependent speed with scroll.
    for (const m of floaters) {
      const d = m.userData as { spin: number; base: number; depth: number };
      m.rotation.x += d.spin * dt;
      m.rotation.y += d.spin * 0.7 * dt;
      m.position.y = d.base + s.s * (0.35 + d.depth * 0.9) - 2.2;
    }

    // Screen positions for the ecosystem labels.
    aboutStore.ecoWeight = bell(s.s, 4, 0.55);
    if (aboutStore.ecoWeight > 0) {
      const project = (p: readonly number[], out: { x: number; y: number }) => {
        tmp.pos.set(p[0]!, p[1]!, p[2]!);
        g.localToWorld(tmp.pos);
        tmp.pos.project(camera);
        out.x = ((tmp.pos.x + 1) / 2) * size.width;
        out.y = ((1 - tmp.pos.y) / 2) * size.height;
      };
      project(formations.anchors.kurova, aboutStore.anchors.kurova);
      project(formations.anchors.skilltwin, aboutStore.anchors.skilltwin);
    }
  });

  return (
    <>
      <primitive object={backdrop} />
      <primitive object={dust} />
      <group ref={shapes}>
        {floaters.map((m) => (
          <primitive key={m.uuid} object={m} />
        ))}
      </group>
      <SolidLights />
      <group ref={group}>
        <Solids formations={formations} compact={compact} sceneRef={st} />
        <primitive object={synapses} />
        <primitive object={links} />
        <mesh geometry={geometry} material={particleMaterial} frustumCulled={false} />
      </group>
    </>
  );
}
