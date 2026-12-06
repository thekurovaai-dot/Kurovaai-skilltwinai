import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { useState } from 'react';
import { IntelligenceCore } from './IntelligenceCore';

type Props = { still: boolean; compact: boolean; paused?: boolean };

/**
 * The WebGL canvas. Loaded lazily so three.js never blocks first paint.
 * Device pixel ratio is capped at 1.5 and drops to 1 if the frame rate falls.
 */
export default function CoreCanvas({ still, compact, paused = false }: Props) {
  const [dpr, setDpr] = useState(1.5);
  const [particles, setParticles] = useState(compact ? 900 : 2200);

  return (
    <Canvas
      dpr={[1, dpr]}
      frameloop={paused ? 'never' : still ? 'demand' : 'always'}
      camera={{ position: [0, 0, 6.5], fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }}
      style={{ pointerEvents: 'none' }}
      aria-hidden
    >
      <PerformanceMonitor
        onDecline={() => {
          setDpr(1);
          setParticles((n) => Math.max(500, Math.round(n * 0.6)));
        }}
        flipflops={2}
      />
      <IntelligenceCore particleCount={particles} still={still} />
    </Canvas>
  );
}
