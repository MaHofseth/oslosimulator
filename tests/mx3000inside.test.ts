import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Aboard } from '../src/car/aboard';
import { KINDS, MX6_KIND } from '../src/vehicle/kinds';
import { says } from '../src/vehicle/mx3000/inside';
import { CEILING, FLOOR, HALF, MX3000 } from '../src/vehicle/mx3000/plan';

/** Points all over the shapes inside a train, its leaves left out: x, height over the floor, metres back from the nose. */
function points(kind: typeof MX6_KIND): { x: number; up: number; back: number; fine: boolean; car: number }[] {
  const out: ReturnType<typeof points> = [], { sections } = kind.plan, m = kind.model(), spun = new THREE.Matrix4().makeRotationY(Math.PI), v = [0, 1, 2].map(() => new THREE.Vector3());
  const add = (g: THREE.BufferGeometry, on: THREE.Matrix4, car: number, fine: boolean) => {
    const a = g.attributes.position;
    for (let t = 0; t < a.count; t += 3) {
      v.forEach((p, k) => p.fromBufferAttribute(a, t + k).applyMatrix4(on));
      const n = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / 0.08));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const k = n - i - j, at = (q: 'x' | 'y' | 'z') => (v[0][q] * i + v[1][q] * j + v[2][q] * k) / n; out.push({ x: at('x'), up: at('y') - FLOOR, back: at('z') + sections[car].centre, fine, car }); }
    }
  };
  m.parts.forEach((p, i) => add(p.lit, p.turned ? spun : new THREE.Matrix4(), i, false));
  const cars = sections.map(() => new THREE.Group()); kind.inside!(cars);
  cars.forEach((c, i) => c.children.forEach((o) => { o.updateMatrix(); add((o as THREE.Mesh).geometry, o.matrix, i, true); }));
  return out;
}

describe('the inside of the MX3000', () => {
  beforeAll(() => {
    const pen: object = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen, width: 1, height: 1 }) });
  });
  afterAll(() => vi.unstubAllGlobals());

  it('has the 124 fixed seats of the data sheet, twice that with six cars, a third one in a row now on one side, now on the other, and is the same from either end', () => {
    expect([MX3000.seats.length, MX6_KIND.plan.seats.length]).toEqual([124, 248]);
    const thirds = [0, 1, 2].map((i) => MX3000.seats.filter((s) => s.section === i && Math.abs(s.x) < 0.5)); expect(thirds.map((l) => l.length)).toEqual([4, 4, 4]);
    for (const l of thirds) expect(l.reduce((n, s) => n + Math.sign(s.x), 0)).toBe(0);
    const key = (x: number, back: number, facing: number) => [x, back, facing].map((n) => (Math.round(n * 1000) || 0).toString()).join(' '), at = MX3000.seats.map((s) => [s.x, MX3000.sections[s.section].centre + s.z, s.facing] as const);
    expect(new Set(at.map(([x, b, f]) => key(-x, MX3000.length - b, -f)))).toEqual(new Set(at.map((a) => key(...a))));
  });

  it.each([['three', KINDS.mx3000], ['six', MX6_KIND]] as const)('with %s cars: nothing stands or hangs where one walks, the doorways are clear, and every seat has its cushion', (_, kind) => {
    const { plan } = kind, all = points(kind), aboard = new Aboard(plan), wrong: string[] = [];
    // Everybody keeps 20 cm from the middle of themselves to what they walk round: 11 of those have nothing in them, up to 1.75 m, and only a hanging strap below 1.9.
    const free = (x: number, back: number) => aboard.free(x, back) || Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).some((a) => aboard.free(x + 0.11 * Math.cos(a), back + 0.11 * Math.sin(a)));
    const seen = new Set<string>();
    for (const p of all) {
      const key = `${p.x.toFixed(2)} ${p.back.toFixed(2)}`;
      if (p.up > 0.03 && p.up < 1.75 && !seen.has(key)) { seen.add(key); if (free(p.x, p.back)) wrong.push(`in the way: ${key} at ${p.up.toFixed(2)}`); }
      if (p.up > 0.02 && p.up < 1.84 && Math.abs(p.x) > 0.6) for (const d of plan.doors) if (Math.abs(p.back - d.d) < d.leaf - 0.01) wrong.push(`in a doorway: ${key} at ${p.up.toFixed(2)}`);
      if (p.fine && (Math.abs(p.x) > HALF - 0.01 || p.up < -0.001 || p.up > CEILING - FLOOR + 0.03)) wrong.push(`outside: ${key} at ${p.up.toFixed(2)}`);
      if (p.back < plan.cab - 0.05 || p.back > plan.length - plan.cab + 0.05) if (p.fine) wrong.push(`in the cab: ${key}`);
    }
    expect([...new Set(wrong)].slice(0, 12)).toEqual([]);
    for (const s of plan.seats) {
      const back = plan.sections[s.section].centre + s.z, here = all.filter((p) => Math.abs(p.x - s.x) < 0.1 && Math.abs(p.back - back) < 0.1 && p.up > 0.3 && p.up < 1.3);
      expect(Math.max(...here.map((p) => p.up)), `${s.x} ${back}`).toBeGreaterThan(0.46); expect(Math.max(...here.map((p) => p.up)), `${s.x} ${back}`).toBeLessThan(0.52);
    }
  });

  it('tells where it is going and, in turn, what comes next', () => {
    expect(says('Bergkrystallen', 'Majorstuen', 0)).toBe('Bergkrystallen'); expect(says('Bergkrystallen', 'Majorstuen', 5000)).toBe('Neste: Majorstuen'); expect(says('Bergkrystallen', undefined, 5000)).toBe('Bergkrystallen');
  });
});
