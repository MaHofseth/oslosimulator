/** Trains: some wait at the platforms and in the sidings, and now and then one comes out of a tunnel, stops, and goes on into the next. */
import * as THREE from 'three';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { RAILWAY, along, type Track } from './plan';

/** `red` and `green` are the local trains of Vy, old and new, `silver` the airport train, `long` one with an engine. */
export type Kind = 'red' | 'green' | 'silver' | 'long';
export interface Train { /** Number of its track in RAILWAY. */ track: number; /** Metres along to its first end. */ at: number; kind: Kind; cars: number; /** The lamps at its second end are white. */ ahead?: boolean }
export const CAR = 26, GAP = 0.6, HALF = 1.5, HIGH = 4.15;
export const long = (t: Pick<Train, 'cars'>): number => t.cars * (CAR + GAP) - GAP;
/** Trains that stand still. */
export const PARKED: readonly Train[] = [
  { track: 25, at: 400, kind: 'long', cars: 7, ahead: true }, { track: 44, at: 96, kind: 'green', cars: 5 }, { track: 43, at: 84, kind: 'red', cars: 4, ahead: true }, { track: 39, at: 110, kind: 'green', cars: 5, ahead: true },
  { track: 13, at: 6, kind: 'silver', cars: 4, ahead: true }, { track: 17, at: 6, kind: 'red', cars: 5, ahead: true }, { track: 21, at: 6, kind: 'long', cars: 6, ahead: true }, { track: 14, at: 5, kind: 'green', cars: 5, ahead: true },
  { track: 22, at: 4, kind: 'red', cars: 4 }, { track: 24, at: 6, kind: 'silver', cars: 4 }, { track: 35, at: 3, kind: 'green', cars: 4 }, { track: 4, at: 150, kind: 'red', cars: 5 }, { track: 10, at: 40, kind: 'long', cars: 6 },
];
/** Tracks from tunnel to tunnel on which a train may run, and where the middle of it stops. Only one runs at a time. */
export const RUNS: readonly { track: number; halt: number; kind: Kind; cars: number }[] = [
  { track: 15, halt: 350, kind: 'silver', cars: 4 }, { track: 18, halt: 470, kind: 'red', cars: 5 }, { track: 30, halt: 170, kind: 'green', cars: 5 },
];

const INK = rgb('#1b1e22'), PANE = rgb('#2c3b4c'), GREY = rgb('#b9bdbf'), ROOF = rgb('#8f9496'), SCREEN = rgb('#26251f'), LAMP = rgb('#fff6df'), TAIL = rgb('#ff2a1c');
const LIVERY: Record<Kind, { low: RGB; mid: RGB; high: RGB; roof: RGB; door: RGB; nose: RGB; skirt: RGB }> = {
  red: { low: rgb('#a5231f'), mid: rgb('#8e1d1a'), high: rgb('#a5231f'), roof: GREY, door: rgb('#c9cccd'), nose: rgb('#a5231f'), skirt: rgb('#4a4d50') },
  green: { low: rgb('#1f4b43'), mid: rgb('#23302f'), high: rgb('#2a3f3b'), roof: rgb('#c6cac9'), door: rgb('#3f9b7a'), nose: rgb('#2c5d50'), skirt: rgb('#2a2d2f') },
  silver: { low: rgb('#a9afb4'), mid: rgb('#42423f'), high: rgb('#b4babe'), roof: rgb('#9fa5a9'), door: rgb('#c8673a'), nose: rgb('#9aa1a6'), skirt: rgb('#55595d') },
  long: { low: rgb('#8e1d1a'), mid: rgb('#b7babc'), high: rgb('#b7babc'), roof: ROOF, door: rgb('#8e1d1a'), nose: rgb('#8e1d1a'), skirt: rgb('#3f4245') },
};
/** One car in its own frame: forward, to the right, up. `put` places it in the world. `front` and `rear` have a driver's cab. */
export function car(m: Mesher, lamps: Mesher, kind: Kind, put: (f: number, r: number, u: number) => Vec, front: boolean, rear: boolean, white: boolean, engine = false): void {
  const c = LIVERY[kind], half = CAR / 2 - (engine ? 4 : 0), nose = kind === 'silver' ? 3.4 : kind === 'green' ? 2.4 : 1.2, a = -half + (rear ? nose : 0), b = half - (front ? nose : 0);
  const band = (f0: number, f1: number, r0: number, u0: number, r1: number, u1: number, css: RGB): void => { m.quad(put(f0, r0, u0), put(f1, r0, u0), put(f1, r1, u1), put(f0, r1, u1), css); m.quad(put(f1, -r0, u0), put(f0, -r0, u0), put(f0, -r1, u1), put(f1, -r1, u1), css); };
  band(a, b, 1.3, 0.35, HALF, 0.9, c.skirt); band(a, b, HALF, 0.9, HALF, 1.75, c.low); band(a, b, HALF, 1.75, HALF, 2.75, c.mid); band(a, b, HALF, 2.75, HALF - 0.04, 3.35, c.high); band(a, b, HALF - 0.04, 3.35, 0.95, 3.95, c.roof); band(a, b, 0.95, 3.95, 0, HIGH, c.roof);
  // Windows and doors lie just outside the side.
  const skin = (f: number, w: number, u0: number, u1: number, css: RGB): void => band(f - w / 2, f + w / 2, HALF + 0.015, u0, HALF + 0.015, u1, css);
  if (!engine) { const doors = [a + (b - a) * 0.24, a + (b - a) * 0.76]; for (const f of doors) { skin(f, 1.5, 0.75, 2.95, c.door); skin(f, 0.9, 1.8, 2.7, PANE); } const n = 9; for (let i = 0; i < n; i++) { const f = a + ((b - a) * (i + 0.5)) / n; if (doors.every((d) => Math.abs(d - f) > 1.9)) skin(f, (b - a) / n - 0.55, 1.82, 2.68, PANE); } }
  else { for (const f of [-5, 0, 5]) skin(f, 2.6, 2, 2.6, rgb('#6f7478')); }
  for (const f of [-half * 0.68, half * 0.68]) { for (const r of [-1.02, 1.02]) { const p = (x: number, u: number): Vec => put(f + x, r, u); m.quad(p(-1.6, 0.05), p(1.6, 0.05), p(1.6, 0.85), p(-1.6, 0.85), INK); m.quad(p(1.6, 0.05), p(-1.6, 0.05), p(-1.6, 0.85), p(1.6, 0.85), INK); } }
  for (const [is, s] of [[rear, -1], [front, 1]] as const) {
    const f = s > 0 ? b : a, q = (x: number, r: number, u: number): Vec => put(f + s * x, r * s, u), end = is ? nose : 0;
    if (!is) { m.quad(q(0, HALF, 0.5), q(0, -HALF, 0.5), q(0, -HALF, 3.35), q(0, HALF, 3.35), INK); m.quad(q(0, HALF, 3.35), q(0, -HALF, 3.35), q(0, -0.95, 3.95), q(0, 0.95, 3.95), INK); continue; }
    const R = HALF - Math.min(0.55, end * 0.2), low = 0.4, sill = 1.9, top = 3.25;
    m.quad(q(end, R, low), q(end, -R, low), q(end * 0.94, -R, sill), q(end * 0.94, R, sill), c.nose); m.quad(q(end * 0.94, R, sill), q(end * 0.94, -R, sill), q(end * 0.35, -HALF + 0.14, top), q(end * 0.35, HALF - 0.14, top), SCREEN); m.quad(q(end * 0.35, HALF - 0.14, top), q(end * 0.35, -HALF + 0.14, top), q(0, -0.95, 3.95), q(0, 0.95, 3.95), c.nose);
    for (const o of [-1, 1]) { const e = (x: number, r: number, u: number): Vec => q(x, r * o, u), face = (w: Vec, x: Vec, y: Vec, z: Vec, css: RGB): void => { if (o > 0) m.quad(w, x, y, z, css); else m.quad(x, w, z, y, css); }; face(e(0, HALF, 0.35), e(end, R, low), e(end * 0.94, R, sill), e(0, HALF, sill), c.nose); face(e(0, HALF, sill), e(end * 0.94, R, sill), e(end * 0.35, HALF - 0.14, top), e(0, HALF, 3.35), c.nose); face(e(0, HALF, 3.35), e(end * 0.35, HALF - 0.14, top), e(0, 0.95, 3.95), e(0, 0.95, 3.95), c.nose); }
    const lit = (s > 0) === white ? LAMP : TAIL; for (const o of [-0.95, 0.95]) lamps.quad(q(end + 0.03, o + 0.17, 1.05), q(end + 0.03, o - 0.17, 1.05), q(end + 0.02, o - 0.17, 1.25), q(end + 0.02, o + 0.17, 1.25), lit);
    if (end) m.quad(q(0, 0.95, 3.95), q(0, -0.95, 3.95), q(-0.2, 0, HIGH), q(-0.2, 0, HIGH), c.roof);
  }
  if (front || engine) { const p = (f: number, r: number, u: number): Vec => put(f, r, u); for (const [f0, u0, f1, u1] of [[-1, HIGH, 0.6, 4.75], [0.6, 4.75, -0.4, 5.3]]) for (const r of [-0.3, 0.3]) { m.quad(p(f0, r - 0.03, u0), p(f1, r - 0.03, u1), p(f1, r + 0.03, u1), p(f0, r + 0.03, u0), INK); m.quad(p(f0, r + 0.03, u0), p(f1, r + 0.03, u1), p(f1, r - 0.03, u1), p(f0, r - 0.03, u0), INK); } m.quad(p(-0.4, -0.8, 5.31), p(-0.4, 0.8, 5.31), p(-0.2, 0.8, 5.31), p(-0.2, -0.8, 5.31), INK); m.quad(p(-0.2, -0.8, 5.3), p(-0.2, 0.8, 5.3), p(-0.4, 0.8, 5.3), p(-0.4, -0.8, 5.3), INK); }
}

/** Where car number i of a train stands: between its two bogies, so that it cuts corners as real ones do. */
export function stance(t: Track, from: number, i: number): { x: number; y: number; z: number; dx: number; dz: number; rise: number } {
  const s = from + i * (CAR + GAP) + CAR / 2, a = along(t, s - CAR * 0.34), b = along(t, s + CAR * 0.34), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, rise: (b.y - a.y) / l };
}
export function parked(m: Mesher, lamps: Mesher, t: Train): void {
  for (let i = 0; i < t.cars; i++) { const p = stance(RAILWAY[t.track], t.at, i), last = i === t.cars - 1, engine = t.kind === 'long' && last; car(m, lamps, t.kind, (g, r, u) => { const f = engine ? g - 4 : g; return [p.x + p.dx * f - p.dz * r, p.y + u + p.rise * f, p.z + p.dz * f + p.dx * r]; }, last, i === 0, !!t.ahead, engine); }
}

/** A train that runs: it comes in, stands a while, goes out, and stays away for a minute or two before the next one comes. */
export class Runner {
  readonly group = new THREE.Group();
  private run = 0; private s = 0; private v = 0; private wait = 12; private stood = 0; private halted = false;
  private readonly sets: THREE.Group[][] = [];
  constructor(make: (m: Mesher, lamps: Mesher) => THREE.Object3D[]) {
    for (const r of RUNS) this.sets.push(Array.from({ length: r.cars }, (_, i) => { const m = new Mesher(0, 0), lamps = new Mesher(0, 0), g = new THREE.Group(); car(m, lamps, r.kind, (f, q, u) => [f, u, q], i === r.cars - 1, i === 0, true); g.add(...make(m, lamps)); g.visible = false; this.group.add(g); return g; }));
  }
  /** Where it is, for tests: its track and the metres along at which it begins. */
  get place(): { track: number; at: number; cars: number; seen: boolean } { const r = RUNS[this.run]; return { track: r.track, at: this.s, cars: r.cars, seen: this.wait <= 0 }; }
  update(dt: number): void {
    const r = RUNS[this.run], t = RAILWAY[r.track], l = long(r);
    if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return; this.s = -l; this.v = 9; this.halted = false; this.stood = 0; }
    const halt = r.halt - l / 2, left = halt - this.s;
    if (!this.halted) { if (left < (this.v * this.v) / 1.1) this.v = Math.max(0.25, this.v - 0.55 * dt); if (left < 0.1) { this.halted = true; this.v = 0; } }
    else if (this.stood < 35) this.stood += dt; else this.v = Math.min(12, this.v + 0.5 * dt);
    this.s += this.v * dt;
    const gone = this.s > t.length;
    this.sets[this.run].forEach((g, i) => {
      const p = stance(t, this.s, i), m = this.s + i * (CAR + GAP) + CAR / 2; g.visible = !gone && m > -CAR / 2 - 1 && m < t.length + CAR / 2 + 1; if (!g.visible) return;
      g.position.set(p.x, p.y, p.z); g.rotation.set(0, Math.atan2(-p.dz, p.dx), Math.atan(p.rise), 'YXZ');
    });
    if (gone) { this.run = (this.run + 1) % RUNS.length; this.wait = 70 + 50 * ((this.run * 0.618) % 1); }
  }
}
