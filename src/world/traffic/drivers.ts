/**
 * Where cars and scooters are and what happens to them when the tram arrives. No graphics here.
 * The tram is only ever seen as a list of places (TramView), so nothing in this file can slow it down or move it.
 * The fagleder's van is different: it is one of the cars, and gets its share of every bump.
 */
import { HULL, type Car } from '../../car/physics';

export interface Street { w: number; /** x, z, x, z... */ p: number[]; /** One way, in the order of the points. */ o?: 1 }
export interface Spot { x: number; y: number; z: number }
export interface TramView {
  /** Along the middle of the tram, front first, about 1.5 m apart. */
  readonly body: readonly Readonly<Spot>[];
  /** Along the track it will cover in the next seconds. */
  readonly ahead: readonly Readonly<Spot>[];
  readonly dx: number; readonly dz: number; readonly v: number;
}
/** The fagleder's van. With the beacon on, those ahead of it keep to the side. */
export type VanView = Pick<Car, 'x' | 'y' | 'z' | 'dx' | 'dz' | 'vx' | 'vz' | 'shove'> & { beacon: boolean };
export interface Surroundings {
  /** Streets in the map tile at a place, or nothing while it is not loaded. */
  streets(x: number, z: number): readonly Street[];
  height(x: number, z: number): number | undefined;
  /** A platform or the like: no place for a car. */
  blocked(x: number, z: number): boolean;
  /** Places on the rails where somebody may have left a scooter. */
  tracks: readonly Spot[];
}
export type Kind = 'car' | 'van' | 'scooter';
export interface Thing { kind: Kind; color: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; /** Shots it has taken. */ shot?: number; /** Squirted at, 0 to 1. */ wet?: number }
interface Mover extends Thing {
  street: Street; seg: number; t: number; dir: 1 | -1;
  /** Metres right of the middle of the street, now. */
  side: number;
  /** Left over from corners and changes of street; fades as it drives, so it never jumps. */
  ex: number; ez: number;
  rx: number; rz: number; hx: number; hz: number;
  v: number; cruise: number; careful: boolean; stuck: number;
  /** Seconds left of standing still after a bump. */
  shaken?: number;
  /** Making room for the beacon, or finding a way round a van that stands in the way. */
  aside?: 'kerb' | 'round';
  /** Ran out of street. */
  gone?: boolean;
}
interface Parked extends Thing { group: number }
export interface Wreck extends Thing { vx: number; vy: number; vz: number; spin: number; tumble: number; age: number }

/** Somebody thrown off a scooter: up, then down under a parachute, and on their feet again. */
export interface Rider { x: number; y: number; z: number; yaw: number; color: number; vx: number; vy: number; vz: number; age: number; landed: boolean }

export const CARS = 80, ROLLING = 40, PARKED = 60, STRAYS = 5;
const NEAR = 170, FAR = 360, GONE = 430;
const HALF_TRAM = 1.33, BASE = 2.6;
const SIZE: Record<Kind, { reach: number[]; r: number }> = { car: { reach: [-1.4, 0, 1.4], r: 0.85 }, van: { reach: [-1.9, 0, 1.9], r: 0.95 }, scooter: { reach: [0], r: 0.35 } };
const CHUTE = 0.6, STAND = 8; // seconds until it opens, and on the ground before they are gone
const GRAVITY = 9.8, FUSE = 1.25;
/** Hit by the van faster than this, m/s, a car goes the way of those the tram meets. Below it there is only a dent. */
const WRECKED = 12, KNOCKED = 1.2;
const TOUGH = 3; // shots a car takes

export class Drivers {
  readonly movers: Mover[] = [];
  readonly parked: Parked[] = [];
  readonly wrecks: Wreck[] = [];
  readonly riders: Rider[] = [];
  onCrash: (what: Wreck) => void = () => {};
  onExplode: (what: Wreck) => void = () => {};
  private filled = false;
  private others: readonly TramView[] = [];
  /** Somebody on foot: cars stop for them. */
  walker?: Readonly<Spot>;
  private last?: { x: number; z: number };

  constructor(private readonly env: Surroundings, private readonly random: () => number = Math.random) {}

  /** Forgets everything, for a new trip. */
  clear(): void { this.movers.length = this.parked.length = this.wrecks.length = this.riders.length = 0; this.filled = false; this.last = undefined; }

  /** `others` are trams that nobody here drives: cars mind them, but may meet them all the same. */
  step(dt: number, eye: { x: number; z: number }, tram: TramView, van?: VanView, others: readonly TramView[] = []): void {
    const front = van ?? tram.body[0];
    if (this.last && Math.hypot(front.x - this.last.x, front.z - this.last.z) > 25) { this.movers.length = this.parked.length = 0; this.filled = false; } // it was moved, not driven
    this.last = { x: front.x, z: front.z };
    this.others = others;
    this.populate(eye, tram, van);
    for (const m of this.movers) this.drive(m, dt, tram, van);
    for (const t of [tram, ...others]) this.collide(t);
    if (van) this.bump(van);
    this.fall(dt);
    for (const w of this.wrecks) {
      w.age += dt; w.vy -= GRAVITY * dt;
      w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
      w.yaw += w.spin * dt; w.pitch += w.tumble * dt; w.roll += w.spin * 0.7 * dt;
    }
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const w = this.wrecks[i], ground = this.env.height(w.x, w.z) ?? -Infinity;
      if (w.age < FUSE && (w.age < 0.4 || w.y > ground)) continue;
      w.y = Math.max(w.y, ground + 0.3);
      this.wrecks.splice(i, 1);
      this.onExplode(w);
    }
  }

  private fall(dt: number): void {
    for (let i = this.riders.length - 1; i >= 0; i--) {
      const r = this.riders[i];
      r.age += dt;
      if (r.landed) { if (r.age > STAND) this.riders.splice(i, 1); continue; }
      r.vy -= GRAVITY * dt;
      if (r.age > CHUTE) { // falls slowly, and drifts on away from the track
        const k = Math.exp(-dt * 0.9), l = Math.hypot(r.vx, r.vz) || 1, slow = Math.max(1.6, l * k) / l;
        r.vy = Math.max(r.vy, -2.4); r.vx *= slow; r.vz *= slow;
      }
      r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
      const ground = this.env.height(r.x, r.z) ?? r.y;
      if (r.vy < 0 && r.y <= ground) Object.assign(r, { y: ground, age: 0, landed: true });
    }
  }

  // ---------- who is there ----------

  private populate(eye: { x: number; z: number }, tram: TramView, van?: VanView): void {
    const far = (o: { x: number; z: number }) => Math.hypot(o.x - eye.x, o.z - eye.z) > GONE || !!(o as Mover).gone;
    for (const list of [this.movers, this.parked] as Thing[][]) for (let i = list.length - 1; i >= 0; i--) if (far(list[i])) list.splice(i, 1);
    const near = this.filled ? NEAR : 20, tries = this.filled ? 3 : 900;
    let seen = false;
    for (let i = 0; i < tries; i++) {
      const a = this.random() * Math.PI * 2, d = near + Math.sqrt(this.random()) * (FAR - near), x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d;
      const streets = this.env.streets(x, z);
      if (!streets.length) continue;
      seen = true;
      const cars = this.movers.reduce((n, m) => n + (m.kind === 'scooter' ? 0 : 1), 0);
      if (cars < CARS) this.enter(this.random() < 0.18 ? 'van' : 'car', x, z, streets, tram, van);
      if (this.movers.length - cars < ROLLING) this.enter('scooter', x, z, streets, tram, van);
      if (this.parked.length < PARKED) this.park(x, z, streets);
    }
    if (seen) this.filled = true;
    // Now and then one is left between the rails.
    if (this.parked.filter((p) => p.group < 0).length < STRAYS && this.env.tracks.length) for (let i = 0; i < 12; i++) {
      const p = this.env.tracks[Math.floor(this.random() * this.env.tracks.length)], d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (d < near + 40 || d > FAR || this.env.height(p.x, p.z) === undefined || this.parked.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 50)) continue;
      const lying = this.random() < 0.6;
      this.parked.push({ kind: 'scooter', color: this.random(), x: p.x + this.random() - 0.5, y: p.y + (lying ? 0.12 : 0), z: p.z + this.random() - 0.5, yaw: this.random() * 7, pitch: 0, roll: lying ? 1.45 : 0.12, group: -1 });
      break;
    }
  }

  private enter(kind: Kind, x: number, z: number, streets: readonly Street[], tram: TramView, van?: VanView): void {
    const at = closest(streets, x, z, 70);
    if (!at) return;
    const { street, seg, t } = at, dir = street.o || this.random() < 0.5 ? 1 : -1;
    const m: Mover = {
      kind, color: this.random(), x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, street, seg, t, dir, side: lane(kind, street), ex: 0, ez: 0, rx: 0, rz: 0, hx: 0, hz: 0,
      v: 0, cruise: kind === 'scooter' ? 3.5 + this.random() * 2 : 7.5 + this.random() * 4.5 + (street.w > 8 ? 1.5 : 0), careful: this.random() < (kind === 'scooter' ? 0.3 : 0.8), stuck: 0,
    };
    const p = this.place(m);
    if (this.env.blocked(p.x, p.z) || this.env.height(p.x, p.z) === undefined) return;
    if (this.movers.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 14) || [tram, ...this.others].some((t) => [...t.body, ...t.ahead].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 9)) || (van && Math.hypot(van.x - p.x, van.z - p.z) < 18)) return;
    m.v = m.cruise; m.hx = p.dx; m.hz = p.dz; m.rx = p.x - p.dx * BASE; m.rz = p.z - p.dz * BASE;
    this.settle(m, p.x, p.z);
    this.movers.push(m);
  }

  /** Two to four rental scooters by the kerb, one of them often on its side. */
  private park(x: number, z: number, streets: readonly Street[]): void {
    const at = closest(streets, x, z, 60);
    if (!at) return;
    const { street, seg, t } = at, dir = this.random() < 0.5 ? 1 : -1, [ax, az, dx, dz] = line(street, seg, dir), side = street.w / 2 + 1.1, n = 2 + Math.floor(this.random() * 3);
    const bx = ax + dx * t - dz * side, bz = az + dz * t + dx * side;
    if (this.parked.some((q) => Math.hypot(q.x - bx, q.z - bz) < 25)) return;
    if (this.env.tracks.some((q) => Math.abs(q.x - bx) < 30 && Math.abs(q.z - bz) < 30 && Math.hypot(q.x - bx, q.z - bz) < 5)) return;
    const yaw = Math.atan2(dz, -dx), color = this.random();
    for (let i = 0; i < n; i++) {
      const px = bx + dx * i * 0.75, pz = bz + dz * i * 0.75, y = this.env.height(px, pz);
      if (y === undefined || this.env.blocked(px, pz)) continue;
      const lying = this.random() < 0.15;
      this.parked.push({ kind: 'scooter', color, x: px, y: y + (lying ? 0.12 : 0), z: pz, yaw: yaw + (this.random() - 0.5) * 0.3, pitch: 0, roll: lying ? 1.45 : 0.12, group: 1 });
    }
  }

  // ---------- driving ----------

  private place(m: Mover): { x: number; z: number; dx: number; dz: number } {
    const [ax, az, dx, dz] = line(m.street, m.seg, m.dir);
    return { x: ax + dx * m.t - dz * m.side + m.ex, z: az + dz * m.t + dx * m.side + m.ez, dx, dz };
  }

  private drive(m: Mover, dt: number, tram: TramView, van?: VanView): void {
    if (m.shaken) { m.shaken = Math.max(0, m.shaken - dt); m.v = 0; m.stuck = 0; this.settle(m, ...this.point(m)); return; }
    const want = this.speed(m, tram, van), step = m.v * dt;
    m.v = Math.max(0, m.v + Math.max(-7 * dt, Math.min(2.2 * dt, want - m.v)));
    m.stuck = m.v < 0.3 ? m.stuck + dt : 0;
    if (!step) return;
    m.t += step;
    const fade = Math.exp(-step / 5);
    m.ex *= fade; m.ez *= fade;
    for (let n = 0; n < 4; n++) {
      const [, , , , length] = line(m.street, m.seg, m.dir);
      if (m.t < length) break;
      const before = this.place(m), next = m.seg + m.dir;
      const over = m.t - length;
      if (next >= 0 && next < m.street.p.length / 2 - 1) { m.seg = next; m.t = over; } else if (!this.turn(m, before)) { m.gone = !!m.street.o; m.dir = m.dir === 1 ? -1 : 1; m.t = 0; }
      const after = this.place(m);
      m.ex += before.x - after.x; m.ez += before.z - after.z;
    }
    // Keep right, but go round platforms.
    const p = this.place(m), keep = lane(m.kind, m.street, m.color > 0.5);
    let side = m.aside === 'kerb' ? Math.max(keep, m.street.w / 2 - 1) : m.aside ? keep - 3.2 : keep;
    while (side > -keep && this.env.blocked(p.x + p.dx * 4 - p.dz * (side - m.side), p.z + p.dz * 4 + p.dx * (side - m.side))) side -= 0.8;
    const swerve = step * (m.aside ? 0.6 : 0.25);
    m.side += Math.max(-swerve, Math.min(swerve, side - m.side));
    this.settle(m, p.x, p.z);
  }

  private point(m: Mover): [number, number] { const p = this.place(m); return [p.x, p.z]; }

  /** The rear wheels are dragged along behind the front ones, which makes corners look right. */
  private settle(m: Mover, x: number, z: number): void {
    const base = m.kind === 'scooter' ? 0.9 : BASE, d = Math.hypot(x - m.rx, z - m.rz) || 1;
    m.hx = (x - m.rx) / d; m.hz = (z - m.rz) / d;
    m.rx = x - m.hx * base; m.rz = z - m.hz * base;
    m.x = (x + m.rx) / 2; m.z = (z + m.rz) / 2;
    const a = this.env.height(x, z) ?? m.y, b = this.env.height(m.rx, m.rz) ?? a;
    m.y = (a + b) / 2; m.pitch = Math.atan2(a - b, base); m.yaw = Math.atan2(-m.hx, -m.hz);
  }

  private speed(m: Mover, tram: TramView, van?: VanView): number {
    let want = m.cruise;
    const [, , dx, dz, length] = line(m.street, m.seg, m.dir), next = m.seg + m.dir;
    if (length - m.t < 12 && next >= 0 && next < m.street.p.length / 2 - 1) {
      const [, , ex, ez] = line(m.street, next, m.dir);
      want = Math.min(want, 3 + (m.cruise - 3) * Math.max(0, dx * ex + dz * ez) ** 3);
    }
    want = Math.min(want, 3 + (m.cruise - 3) * Math.max(0, dx * m.hx + dz * m.hz) ** 3);
    const gap = (x: number, z: number, wide: number, reach: number): number => {
      const ox = x - m.x, oz = z - m.z, f = ox * m.hx + oz * m.hz;
      return f > 0 && f < reach && Math.abs(ox * m.hz - oz * m.hx) < wide ? f : Infinity;
    };
    const halt = (f: number, room: number) => { if (f < Infinity) want = Math.min(want, Math.max(0, (f - room) * 0.9)); };
    if (m.stuck < 7) for (const o of this.movers) if (o !== m && o.hx * m.hx + o.hz * m.hz > -0.5) halt(gap(o.x, o.z, 1.7, 8 + m.v * 1.6), 6.5);
    m.aside = undefined;
    if (van) {
      const ox = van.x - m.x, oz = van.z - m.z, f = ox * m.hx + oz * m.hz, across = Math.abs(ox * m.hz - oz * m.hx), same = van.dx * m.hx + van.dz * m.hz;
      const standing = Math.hypot(van.vx, van.vz) < 1;
      if (m.stuck > 5 && standing && f > 0 && f < 12) m.aside = 'round'; // waited long enough
      for (const k of HULL.at) halt(gap(van.x + van.dx * k, van.z + van.dz * k, m.aside ? 1.5 : 2.1, 9 + m.v * 1.8), 4.6);
      if (m.aside) want = Math.max(want, f < 4.5 && across < 1.9 ? 0 : 1.6);
      else if (van.beacon && f < 0 && f > -45 && same > 0.6 && across < 6) { m.aside = 'kerb'; want = Math.min(want, 2.5); } // let it by
    }
    if (this.walker && Math.abs(this.walker.y - m.y) < 2.5) halt(gap(this.walker.x, this.walker.z, 1.7, 9 + m.v * 1.8), 4.2);
    for (const t of [tram, ...this.others]) {
      if (Math.abs(t.body[0].x - m.x) > 130 || Math.abs(t.body[0].z - m.z) > 130) continue;
      let on = Infinity, crossing = Infinity;
      for (const p of t.body) halt(gap(p.x, p.z, 2.6, 10 + m.v * 1.8), 6);
      for (const p of t.ahead) { on = Math.min(on, Math.hypot(p.x - m.x, p.z - m.z)); crossing = Math.min(crossing, gap(p.x, p.z, 2.4, 9 + m.v * 1.6)); }
      if (!m.careful || t.v <= 0.5) continue;
      if (on > 3.2) halt(crossing, 6.5); // give way
      else if (m.hx * t.dx + m.hz * t.dz > 0.7) want = Math.max(want, Math.min(16, t.v + 2)); // the tram is right behind: get going
    }
    return want;
  }

  /** At the end of a street piece: on to another one that passes here. */
  private turn(m: Mover, at: { dx: number; dz: number }): boolean {
    const i = (m.dir === 1 ? m.street.p.length / 2 - 1 : 0) * 2, x = m.street.p[i], z = m.street.p[i + 1];
    const found: { street: Street; seg: number; t: number; dir: 1 | -1; weight: number }[] = [];
    for (const street of this.env.streets(x, z)) {
      const c = closest([street], x, z, 2.5);
      if (!c) continue;
      for (const dir of [1, -1] as const) {
        const [, , dx, dz, length] = line(street, c.seg, dir), t = dir === 1 ? c.t : length - c.t, straight = dx * at.dx + dz * at.dz;
        const last = dir === 1 ? c.seg === street.p.length / 2 - 2 : c.seg === 0;
        if (straight < -0.7 || (dir < 0 && street.o) || (last && length - t < 3)) continue;
        found.push({ street, seg: c.seg, t, dir, weight: 0.4 + (straight + 0.7) ** 2 });
      }
    }
    let pick = this.random() * found.reduce((n, f) => n + f.weight, 0);
    for (const f of found) if ((pick -= f.weight) <= 0) { Object.assign(m, { street: f.street, seg: f.seg, t: f.t, dir: f.dir }); return true; }
    return false;
  }

  // ---------- crashes ----------

  private collide(tram: TramView): void {
    const hit = (o: Thing): boolean => {
      const { reach, r } = SIZE[o.kind], hx = -Math.sin(o.yaw), hz = -Math.cos(o.yaw), b = tram.body[0];
      if (Math.abs(o.x - b.x) > 60 || Math.abs(o.z - b.z) > 60) return false;
      return tram.body.some((p) => Math.abs(p.y - o.y) < 3 && reach.some((k) => Math.hypot(o.x + hx * k - p.x, o.z + hz * k - p.z) < HALF_TRAM + r));
    };
    for (const list of [this.movers, this.parked] as Thing[][]) for (let i = list.length - 1; i >= 0; i--) {
      if (!hit(list[i])) continue;
      const o = list[i], f = tram.body[0];
      const over = (o.z - f.z) * tram.dx - (o.x - f.x) * tram.dz, side = Math.abs(over) > 0.15 ? Math.sign(over) : this.random() < 0.5 ? 1 : -1;
      const along = (o.x - f.x) * tram.dx + (o.z - f.z) * tram.dz > -3 ? tram.v * 1.1 + 12 : tram.v * 0.6, out = side * (3 + this.random() * 3);
      const on = along < 8 ? along : tram.v + 12, push = side * (4.5 + this.random() * 1.5);
      this.wreck(list, i, tram.dx * along - tram.dz * out, 7 + this.random() * 3 + Math.min(4, tram.v * 0.25), tram.dz * along + tram.dx * out, tram.dx * on - tram.dz * push, tram.dz * on + tram.dx * push);
    }
  }

  /** The van against everybody else. Cars are as heavy as it is, so it gets its share. */
  private bump(van: VanView): void {
    for (const list of [this.movers, this.parked] as Thing[][]) for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (Math.abs(o.x - van.x) > 6 || Math.abs(o.z - van.z) > 6 || Math.abs(o.y - van.y) > 2.5) continue;
      const { reach, r } = SIZE[o.kind], hx = -Math.sin(o.yaw), hz = -Math.cos(o.yaw);
      let deep = 0, nx = 0, nz = 0, at = 0;
      for (const k of reach) for (const a of HULL.at) {
        const ox = van.x + van.dx * a - o.x - hx * k, oz = van.z + van.dz * a - o.z - hz * k, d = Math.hypot(ox, oz) || 1e-3, depth = r + HULL.r - d;
        if (depth > deep) { deep = depth; nx = ox / d; nz = oz / d; at = a; }
      }
      if (!deep) continue;
      const m = list === this.movers ? (o as Mover) : undefined, ox = m ? m.hx * m.v : 0, oz = m ? m.hz * m.v : 0;
      const into = -((van.vx - ox) * nx + (van.vz - oz) * nz), small = o.kind === 'scooter';
      if (into > (small ? KNOCKED : WRECKED)) {
        van.shove({ nx, nz, depth: 0 }, at, ox, oz, small ? 0.04 : 0.35);
        const aside = this.random() < 0.5 ? -1 : 1, throwX = van.vx * 0.9 - nx * 4 - nz * 2.5 * aside, throwZ = van.vz * 0.9 - nz * 4 + nx * 2.5 * aside, fast = Math.hypot(van.vx, van.vz);
        this.wreck(list, i, throwX, 4 + Math.min(6, into * 0.3), throwZ, throwX - nz * 3 * aside, throwZ + nx * 3 * aside, Math.min(1, fast / 8));
        continue;
      }
      // Only a dent: they are pushed apart, and the other one stops to think about it.
      if (!m) { o.x -= nx * deep; o.z -= nz * deep; continue; }
      van.shove({ nx, nz, depth: deep * 0.5 }, at, ox, oz, 0.55);
      if (into > 0.5) m.shaken = 3;
      m.ex -= nx * deep * 0.5; m.ez -= nz * deep * 0.5;
      m.rx -= nx * deep * 0.5; m.rz -= nz * deep * 0.5;
      if (Math.hypot(m.ex, m.ez) > 9) m.gone = true; // shoved right off its street
    }
  }

  /** A shot from `o` towards `d`. Only vehicles can be hit, never anybody on foot, and riders come down by parachute as ever. Returns how far it got. */
  shoot(o: Spot, d: Spot, max: number): { far: number; hit: boolean } {
    const { far, found } = this.meets(o, d, max);
    if (!found) return { far, hit: false };
    const { list, i } = found, c = list[i];
    c.shot = (c.shot ?? 0) + 1;
    if (c.kind === 'scooter' || c.shot >= TOUGH) this.wreck(list, i, d.x * 6, 7 + this.random() * 2, d.z * 6, -d.z * 4, d.x * 4);
    else if (list === this.movers) (c as Mover).shaken = 2;
    return { far, hit: true };
  }
  /** The first car or scooter in a direction, no further than `max`. */
  meets(o: Spot, d: Spot, max: number): { far: number; found?: { list: Thing[]; i: number } } {
    let far = max, found: { list: Thing[]; i: number } | undefined;
    for (const list of [this.movers, this.parked] as Thing[][]) list.forEach((c, i) => {
      const small = c.kind === 'scooter', r = small ? 0.65 : SIZE[c.kind].r + 0.1, up = small ? 0.6 : 0.75;
      for (const k of SIZE[c.kind].reach) {
        const x = c.x - Math.sin(c.yaw) * k - o.x, y = c.y + up - o.y, z = c.z - Math.cos(c.yaw) * k - o.z, t = x * d.x + y * d.y + z * d.z, off = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t);
        if (t < 0 || off >= r) continue;
        const at = Math.max(0, t - Math.sqrt(r * r - off * off));
        if (at < far) { far = at; found = { list, i }; }
      }
    });
    return { far, found };
  }
  /** Water lands here: the nearest car gets wet, and that is all. */
  soak({ x, y, z }: Spot): void {
    let best = 3, wet: Thing | undefined;
    for (const list of [this.movers, this.parked] as Thing[][]) for (const c of list) { const d = Math.hypot(c.x - x, c.z - z); if (d < best && Math.abs(c.y - y) < 3) { best = d; wet = c; } }
    if (wet) wet.wet = Math.min(1, (wet.wet ?? 0) + 0.02);
  }

  /** Off into the air with it, and down by parachute with whoever was on it. */
  private wreck(list: Thing[], i: number, vx: number, vy: number, vz: number, riderX: number, riderZ: number, turns = 1): void {
    const { kind, color, x, y, z, yaw, pitch, roll } = list[i];
    list.splice(i, 1);
    const w: Wreck = { kind, color, x, y: y + 0.3, z, yaw, pitch, roll, age: 0, vx, vy, vz, spin: (this.random() - 0.5) * 9 * turns, tumble: (this.random() < 0.5 ? -1 : 1) * (3 + this.random() * 5) * turns };
    this.wrecks.push(w);
    if (list === this.movers && kind === 'scooter') this.riders.push({ x, y: y + 0.5, z, yaw, color, vx: riderX, vz: riderZ, vy: 7.5, age: 0, landed: false });
    this.onCrash(w);
  }
}

/** Keeps right, or to the middle of a one-way street. Scooters keep to the kerb, except the bold. */
const lane = (kind: Kind, { w, o }: Street, bold = false): number => (kind === 'scooter' && !bold ? w / 2 - 0.6 : o ? 0 : w / 4);

/** A piece of street as driven: start, direction, length. */
function line({ p }: Street, seg: number, dir: 1 | -1): [number, number, number, number, number] {
  const a = (dir === 1 ? seg : seg + 1) * 2, b = (dir === 1 ? seg + 1 : seg) * 2, dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], length = Math.hypot(dx, dz) || 1e-6;
  return [p[a], p[a + 1], dx / length, dz / length, length];
}

function closest(streets: readonly Street[], x: number, z: number, within: number): { street: Street; seg: number; t: number } | undefined {
  let best: { street: Street; seg: number; t: number } | undefined, d = within;
  for (const street of streets) for (let seg = 0; seg < street.p.length / 2 - 1; seg++) {
    const [ax, az, dx, dz, length] = line(street, seg, 1), t = Math.max(0, Math.min(length, (x - ax) * dx + (z - az) * dz)), e = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (e < d) { d = e; best = { street, seg, t }; }
  }
  return best;
}
