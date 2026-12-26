import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { KERBS } from '../src/car/ground';
import { Walls } from '../src/car/walls';
import type { NetworkData } from '../src/map';
import { Rails } from '../src/ride/physics';
import { Network } from '../src/sim/network';
import { closed, crossed, Crossings, CROSSINGS, gates, shut } from '../src/world/crossings';
import { METRO_CROSSINGS } from '../src/world/metro/levelcrossings';
import { LineSignals, placeLineSignals } from '../src/world/linesignals';
import { Drivers } from '../src/world/traffic/drivers';

const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData;
const rails = net.edges.flatMap((e) => { const r: [number, number][] = []; for (let i = 2; i < e.p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]))); for (let k = 0; k < n; k++) r.push([e.p[i - 2] + ((e.p[i] - e.p[i - 2]) * k) / n, e.p[i - 1] + ((e.p[i + 1] - e.p[i - 1]) * k) / n]); } return r; });
const gap = (x: number, z: number): number => { let m = 1e9; for (const [a, b] of rails) m = Math.min(m, (a - x) ** 2 + (b - z) ** 2); return Math.sqrt(m); };
const within = (p: readonly number[], x: number, z: number): boolean => { let hit = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit; return hit; };

describe('level crossings', () => {
  it('holds back careless drivers too, and the queue behind them', () => {
    const c = new Crossings(net), g = c.gates.find((q) => !q.out && CROSSINGS[q.crossing].of[0] === '275')!, eye = new THREE.Vector3(g.x, 5, g.z), name = CROSSINGS[g.crossing].of[0], mid = { x: g.x + (g.dz * g.arm) / 2, z: g.z - (g.dx * g.arm) / 2 };
    const at = (m: number) => [mid.x + g.dx * m, mid.z + g.dz * m], street = { w: 7, p: [...at(-60), ...at(400)] }, yaw = Math.atan2(-g.dx, -g.dz);
    const run = (down: boolean, starts: number[]) => {
      closed.set(name, down); c.update(eye, 1 / 60);
      const drivers = new Drivers({ streets: () => [street], height: () => 0, blocked: () => false, barriers: shut, tracks: [] } as never, () => 0.5), tram = { body: [{ x: 9999, y: 0, z: 9999 }], ahead: [], dx: 1, dz: 0, v: 0 };
      (drivers as unknown as { populate(): void }).populate = () => {};
      for (const s of starts) { const [x, z] = at(s); drivers.movers.push({ kind: 'car', color: 0.5, x, y: 0, z, yaw, pitch: 0, roll: 0, street, seg: 0, t: s + 60, dir: 1, side: 0, ex: 0, ez: 0, rx: x, rz: z, hx: g.dx, hz: g.dz, v: 8, cruise: 9, careful: false, stuck: 0, rolled: 0 } as never); }
      for (let i = 0; i < 400; i++) drivers.step(0.05, eye, tram as never);
      return drivers.movers.map((m) => (m.x - mid.x) * g.dx + (m.z - mid.z) * g.dz);
    };
    const [first, second] = run(true, [-25, -38]);
    expect(shut.length).toBe(8); // two arms on each side, and the two paths beside the road
     expect(first).toBeLessThan(-2.5); expect(first).toBeGreaterThan(-8); expect(second).toBeLessThan(first - 5);
    expect(run(false, [-25])[0]).toBeGreaterThan(5); expect(shut.length).toBe(0); // it drives on
  });
  it('leaves no scooter lying about, on the rails or anywhere else', () => {
    let seed = 3; const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, street = { w: 8, p: [-400, 0, 400, 0] };
    const tracks = Array.from({ length: 80 }, (_, i) => ({ x: -400 + i * 10, y: 0, z: 30 }));
    const d = new Drivers({ streets: () => [street], height: () => 0, blocked: () => false, tracks } as never, random), tram = { body: [{ x: 9999, y: 0, z: 9999 }], ahead: [], dx: 1, dz: 0, v: 0 };
    for (let i = 0; i < 30; i++) (d as unknown as { populate(e: object, t: object): void }).populate({ x: (i % 5) * 60 - 120, z: 0 }, tram);
    const scooters = d.parked.filter((p) => p.kind === 'scooter');
    expect(scooters.length).toBeGreaterThan(20);
    expect(scooters.filter((p) => Math.abs(p.roll) > 1 || p.group < 0 || Math.abs(p.z - 30) < 3)).toEqual([]);
  });
  it('has no row of rental scooters on the rails where a street goes over them', () => {
    const rails = new Rails(net); let rows = 0;
    for (const checked of [true, false]) { // without the check there are some, so the test does look at the right places
      let on = 0, seed = 7; const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (const c of CROSSINGS.filter((q) => !q.by)) {
        const l = Math.hypot(c.dx, c.dz), street = { w: c.w, p: [c.x - (c.dx / l) * 30, c.z - (c.dz / l) * 30, c.x + (c.dx / l) * 30, c.z + (c.dz / l) * 30] };
        for (let i = 0; i < 25; i++) {
          const d = new Drivers({ streets: () => [street], height: () => 0, blocked: () => false, tracks: [], ...(checked && { rails: (x: number, z: number) => rails.away(x, z) }) } as never, random);
          rows += (d as unknown as { park(x: number, z: number, s: unknown): number }).park(c.x + random() * 20 - 10, c.z + random() * 20 - 10, [street]) ? 1 : 0; on += d.parked.filter((p) => gap(p.x, p.z) < 2).length;
        }
      }
      if (checked) expect(on).toBe(0); else expect(on).toBeGreaterThan(20);
    }
    expect(rows).toBeGreaterThan(200);
  });
  const all = gates(net);
  const arms = (g: (typeof all)[number], t: number): [number, number] => [g.x + g.dz * g.side * g.arm * t, g.z - g.dx * g.side * g.arm * t];
  it('has arms on both sides at each, clear of all tracks and platforms also when they are down', () => {
    for (const [i, c] of CROSSINGS.entries()) expect(all.filter((g) => g.crossing === i), c.of[0]).toHaveLength(c.kind === 'double' ? 4 : 2);
    for (const g of all) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const [x, z] = arms(g, t), name = `${CROSSINGS[g.crossing].of[0]} ${g.side} ${t}`; expect(gap(x, z), name).toBeGreaterThan(1.9);
      for (const s of net.stops) if (s.outline && Math.hypot(s.outline[0] - x, s.outline[1] - z) < 90) expect(within(s.outline, x, z), name).toBe(false);
    }
  });
  it('covers the way in, and the way out too where the map says so', () => {
    for (const c of CROSSINGS) {
      const l = Math.hypot(c.dx, c.dz), across = (x: number, z: number): number => ((x - c.x) * -c.dz + (z - c.z) * c.dx) / l;
      for (const k of [1, -1]) {
        const spans = all.filter((g) => CROSSINGS[g.crossing].of === c.of && g.dx * c.dx * k + g.dz * c.dz * k > 0).map((g) => [0, 1].map((t) => across(...arms(g, t))).sort((a, b) => a - b)); let free = 0;
        for (let u = -c.w / 2 + 0.1; u < c.w / 2; u += 0.1) if (!spans.some(([a, b]) => u > a && u < b)) free += 0.1;
        if (c.kind === 'half') expect(free).toBeLessThan(c.w / 2 + 0.3); else expect(free, `${c.of[0]} ${c.by}`).toBeLessThan(0.9);
      }
    }
  });
  it('has a signal for each way that closes it, for the player\'s tram and for all others', () => {
    const network = new Network(net), signals = new Map(placeLineSignals(network).filter((s) => s.letter === 'P').map((s) => [s.name, s]));
    // The metro's have no line signals: they close as a train comes (tests/lines14.test.ts).
    for (const c of CROSSINGS.filter((q) => !METRO_CROSSINGS.includes(q))) for (const n of c.of) { expect(signals.has(n), n).toBe(true); expect(crossed(signals.get(n)!.x, signals.get(n)!.z), `${n} stands in the street`).toBe(false); }
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}), set: () => true }) }) });
    const lights = new LineSignals(network), s = signals.get('439')!, span = s.when[0].spans[0], tram = [{ link: span.link, s: (span.from + span.to) / 2 }], eye = new THREE.Vector3(s.x, 5, s.z);
    closed.clear(); for (let i = 0; i < 30; i++) lights.update(eye, [], () => []); expect(closed.get('439')).toBe(false);
    for (let i = 0; i < 30; i++) lights.update(eye, [], () => tram); expect(closed.get('439')).toBe(true);
    for (let i = 0; i < 30; i++) lights.update(eye, [], () => []); expect(closed.get('439')).toBe(false);
    lights.update(eye, tram.map((t) => ({ ...t, rests: true }))); expect(closed.get('439')).toBe(false); // it waits at its stop
    const over = s.when[0].spans.at(-1)!; lights.update(eye, [{ link: over.link, s: (over.from + over.to) / 2, rests: true }]); expect(closed.get('439')).toBe(true); // it stands on the crossing
    lights.update(eye, tram); expect(closed.get('439')).toBe(true); vi.unstubAllGlobals(); closed.clear();
  });
  it('has main signals beside it that show stop for any tram in their block, not the player\'s only', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}), set: () => true }) }) });
    const lights = new LineSignals(new Network(net)), { round } = lights as unknown as { round: THREE.InstancedMesh }, m = new THREE.Matrix4(), c = new THREE.Color();
    /** The colour lit at a signal. */
    const lit = (s: { x: number; z: number }): string | undefined => { for (let i = 0; i < round.count; i++) { round.getMatrixAt(i, m); if (Math.hypot(m.elements[12] - s.x, m.elements[14] - s.z) < 0.5) { round.getColorAt(i, c); return `#${c.getHexString()}`; } } return undefined; };
    const main = lights.signals.filter((s) => s.letter !== 'P'); expect(main.map((s) => s.letter).sort().join('')).toBe('SSSSSV');
    for (const s of main) {
      const [span] = s.when[0].spans, other = [{ link: span.link, s: (span.from + span.to) / 2 }], eye = new THREE.Vector3(s.x, 5, s.z), show = (mine: typeof other, others: typeof other) => { for (let i = 0; i < 30; i++) lights.update(eye, mine, () => others); return lit(s); };
      const free = show([], []), taken = show(other, []);
      expect(taken, s.name).not.toBe(free); if (s.letter === 'S') expect(taken, s.name).toBe('#ff2a1c');
      expect(show([], other), s.name).toBe(taken); expect(show([], []), s.name).toBe(free);
    }
    vi.unstubAllGlobals(); closed.clear();
  });
  it('is in the way of the van and of people on foot while it is down, but never of a tram, nor of whoever stands between the arms', () => {
    const c = new Crossings(net), walls = new Walls(), i = CROSSINGS.findIndex((q) => q.of[0] === '439'), q = CROSSINGS[i], l = Math.hypot(q.dx, q.dz), eye = new THREE.Vector3(q.x, 5, q.z);
    const g = c.gates.find((o) => o.crossing === i && !o.out)!, before = { x: g.x - g.dx * 3 + g.dz * g.side, z: g.z - g.dz * 3 - g.dx * g.side }, after = { x: g.x + g.dx * 0.6 + g.dz * g.side, z: g.z + g.dz * 0.6 - g.dx * g.side };
    const hit = (heavy = false): boolean => !!walls.touch(g.x + g.dz * g.side, g.z - g.dx * g.side, 0.5, g.y + 0.4, g.y + 1.5, heavy ? (o: unknown) => typeof o === 'string' && o.startsWith(KERBS) : KERBS);
    const turn = (n: number, who: { x: number; z: number }): void => { for (let k = 0; k < n; k++) { c.update(eye, 0.05); c.bar(walls, who); } };
    expect(l).toBeGreaterThan(0.9); closed.clear(); turn(5, before); expect(hit()).toBe(false); closed.set('439', true); turn(20, before); expect(hit()).toBe(false); expect(c.ringing).toBeLessThan(1);
    turn(200, before); expect(hit()).toBe(true); expect(hit(true)).toBe(false); expect(c.ringing).toBe(Infinity);
    turn(1, after); expect(hit()).toBe(false); turn(1, before); expect(hit()).toBe(true); closed.set('439', false); turn(200, before); expect(hit()).toBe(false);
  });
  it('lowers the arms over the way out last', () => {
    const c = new Crossings(net), i = CROSSINGS.findIndex((q) => q.kind === 'double'), eye = new THREE.Vector3(CROSSINGS[i].x, 5, CROSSINGS[i].z), low = (c as unknown as { low(g: unknown): number }).low.bind(c);
    closed.clear(); closed.set(CROSSINGS[i].of[0], true); for (let k = 0; k < 40; k++) c.update(eye, 0.05);
    const mine = c.gates.filter((g) => g.crossing === i); expect(low(mine.find((g) => !g.out))).toBeGreaterThan(low(mine.find((g) => g.out)) + 0.2); closed.clear();
  });
  it('closes for the tram and opens behind it', () => {
    const k = 5, c = new Crossings(net), at = new THREE.Vector3(CROSSINGS[k].x, 5, CROSSINGS[k].z), run = (): void => { for (let i = 0; i < 400; i++) c.update(at, 1 / 60); };
    run(); expect(c.down[k]).toBe(0); closed.set(CROSSINGS[k].of[0], true); run(); expect(c.down[k]).toBe(1); expect(c.down[0]).toBe(0);
    closed.set(CROSSINGS[k].of[0], false); run(); expect(c.down[k]).toBe(0); c.update(new THREE.Vector3(0, 0, 0)); expect(c.group.visible).toBe(false);
  });
});
