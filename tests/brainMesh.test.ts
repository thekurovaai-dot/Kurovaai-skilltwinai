import { describe, expect, it } from 'vitest';
import { buildBrainMesh } from '@/components/about/brainMesh';
import { buildFormations } from '@/components/about/formations';

describe('solid brain mesh', () => {
  it('wraps the particle brain: same size and place, outward normals', () => {
    const f = buildFormations(4000);
    const t0 = performance.now();
    const m = buildBrainMesh(56, f.solid.brainFit.c, f.solid.brainFit.s);
    const ms = performance.now() - t0;
    const tris = m.index.length / 3;
    expect(tris).toBeGreaterThan(5000);

    const box = (a: Float32Array) => {
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) (lo[k] = Math.min(lo[k]!, a[i + k]!)), (hi[k] = Math.max(hi[k]!, a[i + k]!));
      return { lo, hi };
    };
    const mesh = box(m.position);
    const parts = box(f.positions[0]!);
    for (let k = 0; k < 3; k++) {
      expect(Math.abs(mesh.lo[k]! - parts.lo[k]!)).toBeLessThan(0.2);
      expect(Math.abs(mesh.hi[k]! - parts.hi[k]!)).toBeLessThan(0.2);
    }
    // Normals point away from the centre for the large majority of vertices.
    let out = 0;
    for (let i = 0; i < m.position.length; i += 3) {
      const d = m.position[i]! * m.normal[i]! + m.position[i + 1]! * m.normal[i + 1]! + m.position[i + 2]! * m.normal[i + 2]!;
      if (d > 0) out++;
    }
    expect(out / (m.position.length / 3)).toBeGreaterThan(0.65);
    console.log(`brain mesh: ${tris} triangles in ${ms.toFixed(0)} ms at resolution 56`);
  });
});
