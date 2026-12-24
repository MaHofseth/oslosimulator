import { describe, expect, it } from 'vitest';
import { Loose } from '../src/car/loose';
import { IDLE, type Controls, type Ground } from '../src/car/physics';
import { isTrain, offRails, Train, TRAIN } from '../src/car/train';
import { Walls } from '../src/car/walls';
import { MX3000, MX6 } from '../src/vehicle/mx3000/plan';
import { SL18, type Plan } from '../src/vehicle/plan';
import { SL79 } from '../src/vehicle/sl79/plan';
import { SL95 } from '../src/vehicle/sl95/plan';

const flat = (walls = new Walls()): Ground => ({ height: () => 1, touch: (...a) => walls.touch(...a) });
const start = (plan: Plan = MX6, ground = flat(), v = 0) => new Train(ground, (back) => ({ x: 0, y: 1, z: back, dx: 0, dz: -1 }), v, 'clear', plan); // heading north
const joints = (plan: Plan) => [0, ...plan.pivots, plan.length];
const go = (l: Train, c: Partial<Controls>, seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += 0.05) { l.step(0.05, { ...IDLE, ...c }); each?.(); } return l.pose(0); };
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Every car as long as ever, and none folded back on the next. */
const whole = (l: Train, plan: Plan = MX6, most = 1.35) => {
  const J = joints(plan), at = J.map((d) => l.pose(d));
  for (let i = 1; i < J.length; i++) expect(apart(at[i], at[i - 1])).toBeCloseTo(J[i] - J[i - 1], 2);
  for (let i = 1; i < J.length - 1; i++) { const a = l.pose(J[i] - 1), b = l.pose(J[i] + 1); expect(a.dx * b.dx + a.dz * b.dz).toBeGreaterThan(Math.cos(most)); }
};
/** Houses of 34 m with streets of 16 m between them. */
const town = () => { const walls = new Walls(); for (let i = -8; i <= 8; i++) for (let k = -8; k <= 8; k++) { const x = i * 50 + 8, z = k * 50 + 8, s = 34; for (const [a, b, c, d] of [[0, 0, s, 0], [s, 0, s, s], [s, s, 0, s], [0, s, 0, 0]]) walls.add('house', x + a, z + b, x + c, z + d, 0, 9); } return walls; };
const inside = (p: { x: number; z: number }) => { const u = ((p.x - 8) % 50 + 50) % 50, w = ((p.z - 8) % 50 + 50) % 50; return Math.min(u, 34 - u, w, 34 - w); };

/** How far a place is from a line through others. */
const beside = (track: { x: number; z: number }[], q: { x: number; z: number }) => Math.min(...track.slice(1).map((b, i) => { const a = track[i], ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((q.x - a.x) * ux + (q.z - a.z) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(a.x + ux * t - q.x, a.z + uz * t - q.z); }));

describe('a metro train off its rails', () => {
  it('is what drives an MX3000 there, and not the trams', () => {
    expect([MX3000, MX6, SL18, SL79, SL95].map(isTrain)).toEqual([true, true, false, false, false]);
    const from = (back: number) => ({ x: 0, y: 1, z: back, dx: 0, dz: -1 });
    expect(offRails(flat(), from, 0, 'clear', MX6)).toBeInstanceOf(Train); expect(offRails(flat(), from, 0, 'clear', SL18)).toBeInstanceOf(Loose);
  });
  it('pulls away, steers both ways, and brakes to a stand', () => {
    for (const plan of [MX3000, MX6]) for (const turn of [-1, 1]) {
      const l = start(plan), p = go(l, { gas: 1 }, 4); whole(l, plan);
      expect(l.v).toBeGreaterThan(10); expect(Math.abs(p.x)).toBeLessThan(0.01); expect(p.z).toBeLessThan(-20);
      go(l, { turn }, 2, () => whole(l, plan)); expect(l.pose(0).x * turn).toBeGreaterThan(5);
      go(l, { handbrake: true }, 4); expect(l.v).toBe(0);
    }
  });
  it('steers as quickly with six cars as with three', () => {
    const [a, b] = [MX3000, MX6].map((plan) => { const l = start(plan, flat(), 12); go(l, { gas: 0.3, turn: 1 }, 2.5); return l.pose(0); });
    expect(apart(a, b)).toBeLessThan(0.5);
  });
  it('draws every car over the ground the first one went over', () => {
    const l = start(MX6, flat(), 10), track: { x: number; z: number }[] = []; let off = 0, n = 0;
    for (let k = 0; k < 16; k++) go(l, { gas: 0.4, turn: Math.sin(k) }, 1, () => { whole(l); track.push(l.pose(MX6.pivots[0])); if (track.length > 260) for (const d of [...MX6.pivots.slice(1), MX6.length]) { const q = l.pose(d); off = Math.max(off, beside(track, q)); n++; } });
    expect(n).toBeGreaterThan(200); expect(off).toBeLessThan(0.15);
  });
  it('backs out exactly the way it came', () => {
    const l = start(), track: { x: number; z: number }[] = [], see = () => track.push(l.pose(0));
    for (const turn of [0, 1, 0, -1, 1]) go(l, { gas: 0.5, turn }, 1.5, see);
    go(l, { handbrake: true }, 4, see);
    let off = 0; go(l, { gas: -1 }, 5, () => { whole(l); off = Math.max(off, beside(track, l.pose(0))); });
    expect(l.v).toBeLessThan(-3); expect(off).toBeLessThan(0.1);
    go(l, { gas: -1 }, 25, () => whole(l)); const p = l.pose(MX6.length); // and on past where it left the rails
    expect(p.z).toBeGreaterThan(MX6.length + 20); expect(Math.abs(p.x)).toBeLessThan(1);
  });
  it('swings its nose round when steered as it backs, and turns in several goes', () => {
    const l = start(); let least = 1;
    for (let i = 0; i < 12; i++) { go(l, { gas: i % 2 ? -0.6 : 0.6, turn: i % 2 ? -1 : 1 }, 3.5, () => whole(l, MX6, 1.6)); least = Math.min(least, -l.pose(1).dz); }
    expect(least).toBeLessThan(-0.7); // it has faced south
  });
  it('is not held by what the cars behind come near, and draws them clear of a corner', () => {
    const walls = town(), l = start(MX6, flat(walls)); let deep = 0, slow = 0, t = 0;
    go(l, { gas: 1 }, 2); // up the street, then right round the corner
    for (; t < 40; t += 0.05) {
      const p = l.pose(0), want = Math.atan2(p.dx, -p.dz), goal = p.z < -28 ? Math.PI / 2 : 0;
      l.step(0.05, { ...IDLE, gas: l.v < 7 ? 1 : 0, turn: Math.max(-1, Math.min(1, (goal - want) * 3)) }); whole(l);
      if (Math.abs(l.v) < 1) slow += 0.05;
      for (let d = 2; d < MX6.length; d += 2) deep = Math.max(deep, inside(l.pose(d)));
    }
    expect(l.pose(MX6.length).x).toBeGreaterThan(20); // the whole train is round
    expect(slow).toBeLessThan(2); expect(deep).toBeLessThan(0.6);
  });
  it('never gets through a wall, whatever the angle and the speed', () => {
    for (let a = 0; a < 12; a++) {
      const walls = new Walls(), k = (a - 6) * 8; walls.add('house', -90, -70 + k * 1.5, 90, -70 - k * 1.5, 0, 9);
      const l = start(MX6, flat(walls)); let bumps = 0; l.onBump = () => { bumps++; };
      go(l, { gas: 1, boost: a % 2 === 0 }, 6, () => { const p = l.pose(0); if (Math.abs(p.x) < 85) expect(p.z).toBeGreaterThan(-70 - (k * p.x) / 60 - 0.01); });
      expect(bumps).toBeGreaterThan(0);
    }
  });
  it('stays whole, out of the houses and never stuck, driven madly through narrow streets', () => {
    const walls = town(); for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) walls.add('fence', 25 + a * 383, 25 + b * 383, 25 + c * 383, 25 + d * 383, 0, 9);
    let seed = 5; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const l = start(MX6, flat(walls)), J = joints(MX6); let was = J.map((d) => l.pose(d)), jump = 0, nose = 0, body = 0, bad = 0, all = 0, still = 0, longest = 0, fast = 0, out = false, sharp = 0;
    for (let n = 0; n < 400; n++) go(l, { gas: random() < 0.65 ? 1 : -1, turn: Math.round(random() * 2 - 1), handbrake: random() < 0.1, boost: random() < 0.1 }, 0.4 + random() * 1.6, () => {
      whole(l, MX6, 3.2); for (let i = 1; i < 6; i++) { const a = l.pose(J[i] - 1), b = l.pose(J[i] + 1), c = Math.acos(Math.min(1, a.dx * b.dx + a.dz * b.dz)); if (c > 1.2) sharp++; }
      const now = J.map((d) => l.pose(d));
      now.forEach((p, i) => { jump = Math.max(jump, apart(p, was[i]) - Math.max(fast, Math.abs(l.v)) * 0.05 * 1.8); out ||= Math.max(Math.abs(p.x - 25), Math.abs(p.z - 25)) > 384; });
      still = Math.abs(l.v) < 0.5 ? still + 0.05 : 0; longest = Math.max(longest, still);
      for (const d of [2, 6, 10, 14]) nose = Math.max(nose, inside(l.pose(d)));
      for (let d = 20; d < MX6.length; d += 4) { const deep = inside(l.pose(d)); body = Math.max(body, deep); all++; if (deep > 0.3) bad++; }
      was = now; fast = Math.abs(l.v);
    });
    expect(nose).toBeLessThan(0.1); expect(out).toBe(false); expect(jump).toBeLessThan(1.5); expect(longest).toBeLessThan(8); expect(bad / all).toBeLessThan(0.01); expect(sharp / all).toBeLessThan(0.02);
  });
  it('gets away from any hill, and keeps to the ground', () => {
    for (const gas of [1, -1]) {
      const hill: Ground = { height: (_x, z) => 100 - z * 0.12 * gas, touch: () => undefined }, l = new Train(hill, (back) => ({ x: 0, y: 100 - back * 0.12 * gas, z: back, dx: 0, dz: -1 }), 0, 'snow', MX6);
      go(l, { gas }, 5); expect(l.v * gas).toBeGreaterThan(3);
      for (const d of joints(MX6)) { const p = l.pose(d); expect(p.y).toBeCloseTo(100 - p.z * 0.12 * gas, 0); }
    }
  });
  it('is quick enough to run at every frame', () => {
    const l = start(MX6, flat(town())), t = performance.now(); go(l, { gas: 1, turn: 0.3 }, 20); expect((performance.now() - t) / 400).toBeLessThan(4);
    expect(TRAIN.memory).toBeGreaterThan(MX6.length);
  });
});
