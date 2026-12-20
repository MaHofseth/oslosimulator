/** Oslo's underground trains: MX3000, white with a dark band of windows, three cars of 18 m each. They stand, or come, stop at the station and go on. */
import * as THREE from 'three';
import { rooms } from '../../shade/rooms';
import { geometry } from '../decks/model';
import type { Deck } from '../decks';
import { Mesher, rgb, type RGB, type Vec } from '../mesh';

export const CAR = 17.6, GAP = 0.55, HALF = 1.55, HIGH = 3.7, CARS = 3;
export const long = (cars = CARS): number => cars * (CAR + GAP) - GAP;
const WHITE = rgb('#e4e6e5'), GREY = rgb('#9a9fa2'), SKIRT = rgb('#4b4e51'), ROOF = rgb('#b9bdbe'), BAND = rgb('#22262a'), PANE = rgb('#33475c'), DOOR = rgb('#c9cdce'), INK = rgb('#1b1d20'), HEAD = rgb('#fff6df'), TAIL = rgb('#ff2a1c');

/** Shapes by material: painted steel, window panes (lit at night) and lamps. */
export class Skin { readonly body = new Mesher(0, 0); readonly glass = new Mesher(0, 0); readonly lamps = new Mesher(0, 0); }

/** One car in its own frame: forward, to the right, up from the rails. `front` and `rear` have a driver's cab, `put` places it. */
export function car(m: Skin, put: (f: number, r: number, u: number) => Vec, front: boolean, rear: boolean): void {
  const b = m.body, A = -CAR / 2 + (rear ? 1.1 : 0), B = CAR / 2 - (front ? 1.1 : 0);
  const band = (to: Mesher, f0: number, f1: number, r0: number, u0: number, r1: number, u1: number, c: RGB): void => { to.quad(put(f0, r0, u0), put(f1, r0, u0), put(f1, r1, u1), put(f0, r1, u1), c); to.quad(put(f1, -r0, u0), put(f0, -r0, u0), put(f0, -r1, u1), put(f1, -r1, u1), c); };
  band(b, A, B, 1.3, 0.25, HALF - 0.03, 0.85, SKIRT); band(b, A, B, HALF - 0.03, 0.85, HALF, 1.75, WHITE); band(b, A, B, HALF, 1.75, HALF - 0.05, 2.75, BAND); band(b, A, B, HALF - 0.05, 2.75, HALF - 0.14, 3.15, WHITE); band(b, A, B, HALF - 0.14, 3.15, 0.95, 3.6, ROOF); band(b, A, B, 0.95, 3.6, 0, HIGH, ROOF);
  const doors = [-0.33, 0, 0.33].map((k) => (A + B) / 2 + k * (B - A));
  for (const f of doors) { band(b, f - 0.75, f + 0.75, HALF + 0.015, 1, HALF - 0.03, 2.95, DOOR); for (const o of [-0.36, 0.36]) band(m.glass, f + o - 0.25, f + o + 0.25, HALF + 0.022, 1.55, HALF - 0.005, 2.75, PANE); }
  // Panes between the doors, in twos.
  const stops = [A, ...doors, B];
  for (let i = 1; i < stops.length; i++) { const from = stops[i - 1] + (i > 1 ? 1 : 0.5), to = stops[i] - (i < stops.length - 1 ? 1 : 0.5), n = Math.max(1, Math.round((to - from) / 1.7)); for (let k = 0; k < n; k++) band(m.glass, from + ((to - from) * k) / n + 0.05, from + ((to - from) * (k + 1)) / n - 0.05, HALF + 0.012, 1.85, HALF - 0.04, 2.68, PANE); }
  for (const f of [-5.6, 5.6]) for (const r of [-1.05, 1.05]) { const p = (x: number, u: number): Vec => put(f + x, r, u); b.quad(p(-1.4, 0.05), p(1.4, 0.05), p(1.4, 0.8), p(-1.4, 0.8), INK); b.quad(p(1.4, 0.05), p(-1.4, 0.05), p(-1.4, 0.8), p(1.4, 0.8), INK); }
  for (const [cab, s] of [[rear, -1], [front, 1]] as const) {
    const f = s > 0 ? B : A, q = (x: number, r: number, u: number): Vec => put(f + s * x, r * s, u);
    if (!cab) { b.quad(q(0, HALF, 0.4), q(0, -HALF, 0.4), q(0, -HALF, 3.15), q(0, HALF, 3.15), INK); b.quad(q(0, HALF, 3.15), q(0, -HALF, 3.15), q(0, -0.95, 3.6), q(0, 0.95, 3.6), INK); continue; }
    // A blunt nose: white below, one dark pane above, grey shoulders.
    b.quad(q(1.1, 1.25, 0.35), q(1.1, -1.25, 0.35), q(1, -1.25, 1.5), q(1, 1.25, 1.5), WHITE); m.glass.quad(q(1, 1.25, 1.5), q(1, -1.25, 1.5), q(0.45, -1.2, 3.1), q(0.45, 1.2, 3.1), BAND); b.quad(q(0.45, 1.2, 3.1), q(0.45, -1.2, 3.1), q(0, -0.95, 3.6), q(0, 0.95, 3.6), GREY); b.quad(q(0, 0.95, 3.6), q(0, -0.95, 3.6), q(-0.1, 0, HIGH), q(-0.1, 0, HIGH), ROOF);
    for (const o of [-1, 1]) {
      const e = (x: number, r: number, u: number): Vec => q(x, r * o, u), face = (w: Vec, x: Vec, y: Vec, z: Vec, c: RGB): void => { if (o > 0) b.quad(w, x, y, z, c); else b.quad(x, w, z, y, c); };
      face(e(0, HALF - 0.03, 0.3), e(1.1, 1.25, 0.35), e(1, 1.25, 1.5), e(0, HALF, 1.5), WHITE); face(e(0, HALF, 1.5), e(1, 1.25, 1.5), e(0.45, 1.2, 3.1), e(0, HALF - 0.14, 3.15), BAND); face(e(0, HALF - 0.14, 3.15), e(0.45, 1.2, 3.1), e(0, 0.95, 3.6), e(0, 0.95, 3.6), GREY);
    }
    for (const o of [-0.95, 0.95]) m.lamps.quad(q(1.1, o + 0.16, 0.95), q(1.1, o - 0.16, 0.95), q(1.08, o - 0.16, 1.12), q(1.08, o + 0.16, 1.12), s > 0 ? HEAD : TAIL);
  }
}

/** Where car number i stands if the train begins `at` metres along: between its bogies, so that it cuts corners as real ones do. */
export function stance(t: Deck, at: number, i: number, way: 1 | -1 = 1): { x: number; y: number; z: number; dx: number; dz: number; rise: number } {
  const s = at + i * (CAR + GAP) + CAR / 2, a = t.at(s - 5.6), b = t.at(s + 5.6), l = (Math.hypot(b.x - a.x, b.z - a.z) || 1) * way;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, rise: (b.y - a.y) / l };
}

/** The materials of the trains. Make them once for a part of town. */
export class Paint {
  readonly body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
  readonly glass = rooms(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2 }), { pane: '1.', many: 1, strength: 0.6 });
  readonly lamps = new THREE.MeshBasicMaterial({ vertexColors: true });
  meshes(s: Skin): THREE.Mesh[] {
    return (['body', 'glass', 'lamps'] as const).flatMap((k) => { const part = s[k].part(); if (!part) return []; const m = new THREE.Mesh(geometry(part), this[k]); m.castShadow = k === 'body'; m.receiveShadow = k === 'body'; return [m]; });
  }
}

/**
 * A train that runs along a track: it comes in at one end, stands with its middle at `halt`, goes out at the other, and stays away for a while. Where the
 * track ends should be out of sight, or in a tunnel. `way` -1 for against the line. Nine meshes; nothing is allocated while it runs, but for the poses.
 */
export class Metro {
  readonly group = new THREE.Group();
  private readonly cars: THREE.Group[] = [];
  private readonly count: number;
  private s: number; private v = 0; private wait: number; private stood = 0; private halted: boolean;

  constructor(private readonly t: Deck, private readonly halt: number, paint: Paint, private readonly way: 1 | -1 = 1, /** Seconds until it comes; standing at the platform from the start if negative. */ first = 20, private readonly pause = 75, cars = CARS) {
    this.count = cars;
    for (let i = 0; i < cars; i++) { const skin = new Skin(), g = new THREE.Group(), k = way > 0 ? i : cars - 1 - i; car(skin, (f, r, u) => [f, u, r], k === cars - 1, k === 0); g.add(...paint.meshes(skin)); g.visible = false; this.cars.push(g); this.group.add(g); }
    this.halted = first < 0; this.wait = Math.max(0, first); this.s = halt - long(cars) / 2; if (this.halted) this.place();
  }
  /** Metres along at which it begins, and whether it is there at all, for tests. */
  get at(): { s: number; seen: boolean; v: number } { return { s: this.s, seen: this.wait <= 0, v: this.v }; }

  update(dt: number): void {
    const { t, way } = this, l = long(this.count), stop = this.halt - l / 2;
    if (!dt) return;
    if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return; this.s = way > 0 ? -l : t.length; this.v = 13; this.halted = false; this.stood = 0; }
    const left = (stop - this.s) * way;
    if (!this.halted) { if (left < (this.v * this.v) / 1.8) this.v = Math.max(0.3, this.v - 0.9 * dt); if (left < 0.1) { this.halted = true; this.v = 0; } }
    else if (this.stood < 28) { this.stood += dt; return; } else this.v = Math.min(15, this.v + 0.9 * dt);
    this.s += this.v * dt * way; this.place();
    if (way > 0 ? this.s > t.length : this.s < -l) { this.wait = this.pause; for (const g of this.cars) g.visible = false; }
  }
  private place(): void {
    this.cars.forEach((g, i) => {
      const m = this.s + i * (CAR + GAP) + CAR / 2; g.visible = m > 0 && m < this.t.length; if (!g.visible) return;
      const p = stance(this.t, this.s, i, this.way); g.position.set(p.x, p.y, p.z); g.rotation.set(0, Math.atan2(-p.dz, p.dx), Math.atan(p.rise), 'YXZ');
    });
  }
}
