import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as THREE from 'three';
import {
  coreFragment,
  coreVertex,
  haloFragment,
  haloVertex,
  particleFragment,
  particleVertex,
  synapseFragment,
  synapseVertex,
} from './shaders';
import { STAGES, storyStore } from './storyStore';

const EMBER = new THREE.Color('#F2A65A');
const LUMEN = new THREE.Color('#A78BFA');
const WHITE = new THREE.Color('#ffffff');

type Props = {
  particleCount: number;
  /** When true the scene renders a single still frame (reduced motion). */
  still?: boolean;
};

/** Points spread evenly over a sphere (Fibonacci lattice). */
function fibonacciSphere(count: number, radius: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    pts.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius));
  }
  return pts;
}

/** Deterministic pseudo-random so the lattice looks the same on every load. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function useSynapses() {
  return useMemo(() => {
    const rand = seeded(42);
    const nodes = fibonacciSphere(96, 1.62).map((p) =>
      p.multiplyScalar(0.92 + rand() * 0.16),
    );
    const positions: number[] = [];
    const progress: number[] = [];
    const offsets: number[] = [];
    const seen = new Set<string>();
    nodes.forEach((a, i) => {
      const nearest = nodes
        .map((b, j) => ({ j, d: a.distanceTo(b) }))
        .filter((n) => n.j !== i)
        .sort((x, y) => x.d - y.d)
        .slice(0, 3);
      for (const { j } of nearest) {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const b = nodes[j]!;
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        progress.push(0, 1);
        const o = rand();
        offsets.push(o, o);
      }
    });
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    lines.setAttribute('aProgress', new THREE.Float32BufferAttribute(progress, 1));
    lines.setAttribute('aOffset', new THREE.Float32BufferAttribute(offsets, 1));

    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setFromPoints(nodes);
    return { lines, nodeGeo };
  }, []);
}

function useParticles(count: number) {
  return useMemo(() => {
    const rand = seeded(7);
    const positions = new Float32Array(count * 3);
    const randoms = new Float32Array(count);
    const scales = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      // Shell distribution: dense near the core, thinning outwards
      const r = 2.2 + Math.pow(rand(), 1.8) * 9;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.7;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 1.5;
      randoms[i] = rand();
      scales[i] = 0.4 + rand() * 1.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    return geo;
  }, [count]);
}

export function IntelligenceCore({ particleCount, still = false }: Props) {
  const { size, gl, scene } = useThree();
  const compactGlass = size.width < 768;

  // A soft studio environment, so the glass and metal have something to reflect.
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
  const root = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const shell = useRef<THREE.LineSegments>(null);
  const lattice = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Group>(null);
  const ringB = useRef<THREE.Group>(null);

  const { lines, nodeGeo } = useSynapses();
  const particleGeo = useParticles(particleCount);
  const shellGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.05, 1)), []);

  const coreUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmplitude: { value: 0.07 },
      uEmber: { value: EMBER.clone() },
      uLumen: { value: LUMEN.clone() },
      uIntensity: { value: 1 },
    }),
    [],
  );
  const haloUniforms = useMemo(() => ({ uColor: { value: LUMEN.clone() }, uIntensity: { value: 1 } }), []);
  const synapseUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: LUMEN.clone() },
      uPulse: { value: EMBER.clone().lerp(WHITE, 0.25) },
      uIntensity: { value: 1 },
    }),
    [],
  );
  const particleUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpread: { value: 0 },
      uVelocity: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 1.5) },
      uSize: { value: 34 },
      uEmber: { value: EMBER.clone() },
      uLumen: { value: LUMEN.clone() },
    }),
    [gl],
  );

  // Smoothed scene state, eased toward the active stage every frame
  const current = useRef({ x: STAGES[0]!.position[0], y: 0, z: 0, scale: 1, spread: 0, intensity: 1 });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const t = still ? 8 : state.clock.elapsedTime;
    const narrow = size.width < 768;
    const stage = STAGES[Math.min(storyStore.stage, STAGES.length - 1)]!;
    const target = narrow ? stage.mobilePosition : stage.position;
    const c = current.current;
    const k = still ? 1 : 1 - Math.exp(-dt * 2.2);

    c.x += (target[0] - c.x) * k;
    c.y += (target[1] - c.y) * k;
    c.z += (target[2] - c.z) * k;
    c.scale += (stage.scale * (narrow ? 0.78 : 1) - c.scale) * k;
    // Particles start reacting to scroll after the first fifth of the page
    const scrollSpread = Math.max(0, storyStore.progress - 0.2) * 1.25;
    c.spread += (Math.max(stage.spread, scrollSpread) - c.spread) * k;
    const targetIntensity = narrow && storyStore.stage > 0 ? stage.intensity * 0.65 : stage.intensity;
    c.intensity += (targetIntensity - c.intensity) * k;

    if (root.current) {
      root.current.position.set(c.x, c.y, c.z);
      root.current.scale.setScalar(c.scale);
    }

    // Pointer-driven tilt
    if (tilt.current && !still) {
      const px = storyStore.pointer.x;
      const py = storyStore.pointer.y;
      tilt.current.rotation.x += (py * 0.28 - tilt.current.rotation.x) * (1 - Math.exp(-dt * 3));
      tilt.current.rotation.y += (px * 0.42 - tilt.current.rotation.y) * (1 - Math.exp(-dt * 3));
    }

    if (shell.current) {
      shell.current.rotation.y = t * 0.06;
      shell.current.rotation.z = t * 0.025;
    }
    if (lattice.current) lattice.current.rotation.y = -t * 0.08;
    if (ringA.current) ringA.current.rotation.z = t * 0.22;
    if (ringB.current) ringB.current.rotation.z = -t * 0.15;

    coreUniforms.uTime.value = t;
    coreUniforms.uIntensity.value = 0.55 + c.intensity * 0.6;
    haloUniforms.uIntensity.value = c.intensity;
    synapseUniforms.uTime.value = t;
    synapseUniforms.uIntensity.value = 0.4 + c.intensity * 0.6;
    particleUniforms.uTime.value = t;
    particleUniforms.uSpread.value = c.spread;
    storyStore.velocity *= 0.92;
    particleUniforms.uVelocity.value += (storyStore.velocity - particleUniforms.uVelocity.value) * 0.1;

    // Gentle camera parallax
    if (!still) {
      state.camera.position.x += (storyStore.pointer.x * 0.35 - state.camera.position.x) * (1 - Math.exp(-dt * 2));
      state.camera.position.y += (storyStore.pointer.y * 0.2 - state.camera.position.y) * (1 - Math.exp(-dt * 2));
      state.camera.lookAt(0, 0, -2);
    }
  });

  return (
    <>
      <ambientLight intensity={0.15} />
      <pointLight position={[4, 3, 4]} intensity={22} color={EMBER} distance={18} decay={2} />
      <pointLight position={[-4, -2, 2]} intensity={18} color={LUMEN} distance={18} decay={2} />

      <points geometry={particleGeo} frustumCulled={false}>
        <shaderMaterial
          vertexShader={particleVertex}
          fragmentShader={particleFragment}
          uniforms={particleUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      <group ref={root}>
        <group ref={tilt}>
          {/* Intelligence core */}
          <mesh>
            <icosahedronGeometry args={[1, 40]} />
            <shaderMaterial vertexShader={coreVertex} fragmentShader={coreFragment} uniforms={coreUniforms} />
          </mesh>

          {/* Glass shell: real refraction around the core on capable screens */}
          <mesh scale={1.24} renderOrder={2}>
            <icosahedronGeometry args={[1, 24]} />
            {compactGlass ? (
              <meshPhysicalMaterial
                color="#cfe9ff"
                transparent
                opacity={0.16}
                roughness={0.05}
                clearcoat={1}
                clearcoatRoughness={0.05}
                iridescence={0.6}
                envMapIntensity={1.4}
                depthWrite={false}
              />
            ) : (
              <meshPhysicalMaterial
                transmission={1}
                thickness={0.9}
                ior={1.38}
                roughness={0.06}
                color="#f2f6ff"
                attenuationColor="#b79cff"
                attenuationDistance={4}
                clearcoat={1}
                clearcoatRoughness={0.04}
                iridescence={0.45}
                iridescenceIOR={1.3}
                specularIntensity={1}
                envMapIntensity={1.3}
              />
            )}
          </mesh>

          {/* Atmospheric halo */}
          <mesh scale={1.45}>
            <sphereGeometry args={[1, 48, 48]} />
            <shaderMaterial
              vertexShader={haloVertex}
              fragmentShader={haloFragment}
              uniforms={haloUniforms}
              transparent
              depthWrite={false}
              side={THREE.BackSide}
              blending={THREE.AdditiveBlending}
            />
          </mesh>

          {/* Synaptic lattice */}
          <group ref={lattice}>
            <lineSegments geometry={lines}>
              <shaderMaterial
                vertexShader={synapseVertex}
                fragmentShader={synapseFragment}
                uniforms={synapseUniforms}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </lineSegments>
            <points geometry={nodeGeo}>
              <pointsMaterial size={0.045} color={WHITE} transparent opacity={0.85} sizeAttenuation depthWrite={false} />
            </points>
          </group>

          {/* Geodesic shell */}
          <lineSegments ref={shell} geometry={shellGeo}>
            <lineBasicMaterial color={WHITE} transparent opacity={0.07} depthWrite={false} />
          </lineSegments>

          {/* Orbits with satellites */}
          <group rotation={[Math.PI / 2.3, 0.3, 0]}>
            <group ref={ringA}>
              <mesh>
                <torusGeometry args={[2.45, 0.011, 12, 240]} />
                <meshStandardMaterial color={EMBER} metalness={1} roughness={0.18} envMapIntensity={1.6} emissive={EMBER} emissiveIntensity={0.25} />
              </mesh>
              <mesh position={[2.45, 0, 0]}>
                <sphereGeometry args={[0.055, 24, 24]} />
                <meshPhysicalMaterial color={EMBER} emissive={EMBER} emissiveIntensity={1.6} roughness={0.15} clearcoat={1} envMapIntensity={1.5} />
              </mesh>
            </group>
          </group>
          <group rotation={[Math.PI / 1.7, -0.5, 0.4]}>
            <group ref={ringB}>
              <mesh>
                <torusGeometry args={[2.85, 0.008, 12, 260]} />
                <meshStandardMaterial color={LUMEN} metalness={1} roughness={0.2} envMapIntensity={1.5} emissive={LUMEN} emissiveIntensity={0.2} />
              </mesh>
              <mesh position={[0, 2.85, 0]}>
                <sphereGeometry args={[0.04, 24, 24]} />
                <meshPhysicalMaterial color={LUMEN} emissive={LUMEN} emissiveIntensity={1.5} roughness={0.15} clearcoat={1} envMapIntensity={1.5} />
              </mesh>
              <mesh position={[-2.85, 0, 0]}>
                <sphereGeometry args={[0.03, 16, 16]} />
                <meshStandardMaterial color={WHITE} emissive={WHITE} emissiveIntensity={1.2} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
