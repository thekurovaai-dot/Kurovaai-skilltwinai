import { describe, expect, it } from 'vitest';
import { MARK_CHEVRON, MARK_STROKE } from '@/components/brand/logoPaths';
import { buildFormations, FORMATION_COUNT, parsePolygon, pointInPolygon, polygonArea, quotas } from '@/components/about/formations';

describe('quotas', () => {
  it('splits a total exactly, in proportion', () => {
    const q = quotas(1001, [0.5, 0.25, 0.25]);
    expect(q.reduce((s, n) => s + n, 0)).toBe(1001);
    expect(q[0]).toBeGreaterThanOrEqual(500);
  });
});

describe('logo polygon helpers', () => {
  it('parses the mark into the expected corners', () => {
    expect(parsePolygon(MARK_STROKE)).toEqual([
      [415, 0],
      [285, 0],
      [102, 183],
      [102, 0],
      [0, 102],
      [0, 415],
    ]);
    expect(parsePolygon(MARK_CHEVRON)).toHaveLength(6);
  });

  it('tests points against the chevron, including its notch', () => {
    const chevron = parsePolygon(MARK_CHEVRON);
    expect(pointInPolygon([212, 300], chevron)).toBe(true);
    expect(pointInPolygon([212, 410], chevron)).toBe(false); // inside the notch
    expect(polygonArea(chevron)).toBeGreaterThan(0);
  });
});

describe('buildFormations', () => {
  const count = 4000;
  const f = buildFormations(count);

  it('places exactly `count` particles in every formation', () => {
    expect(f.positions).toHaveLength(FORMATION_COUNT);
    for (const p of f.positions) expect(p.length).toBe(count * 3);
    expect(f.rand.length).toBe(count * 4);
    expect(f.meta.length).toBe(count * 4);
    expect(f.meta2.length).toBe(count * 4);
  });

  it('produces finite coordinates inside a sensible radius', () => {
    f.positions.forEach((p, k) => {
      let maxR = 0;
      for (let i = 0; i < p.length; i += 3) {
        const r = Math.hypot(p[i]!, p[i + 1]!, p[i + 2]!);
        expect(Number.isFinite(r)).toBe(true);
        maxR = Math.max(maxR, r);
      }
      expect(maxR, `formation ${k}`).toBeLessThan(4);
      expect(maxR, `formation ${k}`).toBeGreaterThan(1);
    });
  });

  it('keeps per-particle data in range', () => {
    for (let i = 0; i < count; i++) {
      expect(f.rand[i * 4]).toBeGreaterThanOrEqual(0);
      expect(f.rand[i * 4]).toBeLessThanOrEqual(1);
      const net = f.meta[i * 4]!;
      expect(net === -1 || (net >= 0 && net <= 1)).toBe(true);
      expect([0, 1, 2, 3, 4, 5, 6]).toContain(f.meta[i * 4 + 1]);
      expect([0, 1, 2, 3, 4, 5]).toContain(f.meta2[i * 4]);
      expect([-1, 0, 1, 2]).toContain(f.meta2[i * 4 + 2]);
    }
  });

  it('builds the logo, both SkillTwin orbs and the streams in the ecosystem', () => {
    const kinds = new Set<number>();
    for (let i = 0; i < count; i++) kinds.add(f.meta2[i * 4]!);
    expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('keeps every part of every shape when slow devices draw only the first 40%', () => {
    const kept = Math.floor(count * 0.4);
    const kinds = new Set<number>();
    const rings = new Set<number>();
    for (let i = 0; i < kept; i++) {
      kinds.add(f.meta2[i * 4]!);
      rings.add(f.meta2[i * 4 + 2]!);
    }
    expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect([...rings].sort()).toEqual([-1, 0, 1, 2]);
    // and the subset still spans the full width of the ecosystem
    let minX = Infinity, maxX = -Infinity;
    for (let i = 0; i < kept; i++) {
      minX = Math.min(minX, f.positions[4]![i * 3]!);
      maxX = Math.max(maxX, f.positions[4]![i * 3]!);
    }
    expect(minX).toBeLessThan(-2.5);
    expect(maxX).toBeGreaterThan(3);
  });

  it('is deterministic', () => {
    const g = buildFormations(count);
    expect(g.positions[0]!.slice(0, 30)).toEqual(f.positions[0]!.slice(0, 30));
  });

  it('draws synapse and link line segments', () => {
    expect(f.synapses.length % 6).toBe(0);
    expect(f.synapses.length).toBeGreaterThan(600);
    expect(f.links.length).toBeGreaterThan(300);
  });
});

describe('full-size build', () => {
  it('generates 26,000 particles quickly enough to run on load', () => {
    const t = performance.now();
    const f = buildFormations(26000);
    const ms = performance.now() - t;
    console.log(`26k particles in ${Math.round(ms)} ms; ${f.synapses.length / 6} synapse segments, ${f.links.length / 6} link segments`);
    expect(f.count).toBe(26000);
    expect(ms).toBeLessThan(1500);
  });
});
