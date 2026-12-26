/**
 * Where cars and scooters are and what happens to them when the tram arrives. No graphics here.
 * The tram is only ever seen as a list of places (TramView), so nothing in this file can slow it down or move it.
 * The fagleder's van is different: it is one of the cars, and gets its share of every bump.
 */
import { HULL, type Car, type Contact } from '../../car/physics';
import type { Rack, Stand, Stands } from '../../ride/stands';

export interface Street { w: number; /** x, z, x, z... */ p: number[]; /** One way, in the order of the points. */ o?: 1; /** In a cutting or a tunnel, under whatever else is there. */ low?: 1; /** The middles of its lanes, see src/map.ts. */ l?: number[][] }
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
  /** Of the ground, or of a bridge for somebody who is already about as high as y. */
  height(x: number, z: number, y?: number): number | undefined;
  /** Of the road, if the street that runs along (dx, dz) is on a bridge here. */
  bridge?(x: number, z: number, dx: number, dz: number, low?: 1): number | undefined;
  /** A platform or the like: no place for a car. */
  blocked(x: number, z: number): boolean;
  /** Where bicycles stand in the map tile at a place. */
  bikes?(x: number, z: number): Stands | undefined;
  /** Barriers that are down: the post on the right of the road, the way the traffic comes, and how far the arm reaches. */
  barriers?: readonly { x: number; z: number; dx: number; dz: number; arm: number; side?: number }[];
  /** Metres to the middle of the nearest track, or more than 4 m away. */
  rails?(x: number, z: number): number;
  /** Places on the rails, where nobody parks scooters. */
  tracks: readonly Spot[];
}
export type Kind = 'car' | 'van' | 'scooter' | 'bike';
/** What somebody sits or stands on without a roof. */
export const small = (kind: Kind): kind is 'scooter' | 'bike' => kind === 'scooter' || kind === 'bike';
export interface Thing { kind: Kind; color: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; /** Shots it has taken. */ shot?: number; /** Squirted at, 0 to 1. */ wet?: number; /** Of a bicycle: one of those from the racks. */ city?: boolean; /** Left by the player, so it stays. */ keep?: boolean }
export interface Mover extends Thing {
  /** Metres driven, and how far the bar is turned, to the right. */
  rolled: number; steer: number;
  street: Street; seg: number; t: number; dir: 1 | -1;
  /** Metres right of the middle of the street, now. */
  side: number;
  /** Left over from corners and changes of street; fades as it drives, so it never jumps. */
  ex: number; ez: number;
  rx: number; rz: number; hx: number; hz: number; lx: number; lz: number;
  v: number; cruise: number; careful: boolean; stuck: number;
  /** Metres right of the middle there is road of the same height for, over the next metres, and how far it had driven when it looked. */
  room?: number; looked?: number;
  /** Seconds left of standing still after a bump. */
  shaken?: number;
  /** Making room for the beacon, or finding a way round a van that stands in the way. */
  aside?: 'kerb' | 'round';
  /** On its way round a van, until that is behind it or has driven off. */
  round?: boolean;
  /** Who it waits for, and the one it no longer waits for because each held up the other, for so many seconds. */
  by?: Mover; past?: Mover; bold?: number;
  /** Ran out of street. */
  gone?: boolean;
}
interface Parked extends Thing { group: number; /** Its place in the map, for a bicycle that nobody has moved. */ home?: Stand }
/** What has been hit, on its way through the air. `rests`: it does not go up in flames but stays where it falls, to be picked up again. */
export interface Wreck extends Thing { vx: number; vy: number; vz: number; spin: number; tumble: number; age: number; rests?: boolean; down?: boolean }
/** Somebody's vehicle that a ride has touched: the way out, how far ahead of its middle, and how fast the other one goes. */
export interface Met extends Contact { what: Thing; at: number; vx: number; vz: number; moves: boolean }

/** Somebody thrown off a scooter: up, then down under a parachute, and on their feet again. */
export interface Rider { x: number; y: number; z: number; yaw: number; color: number; vx: number; vy: number; vz: number; age: number; landed: boolean }

export const CARS = 80, ROLLING = 40, PARKED = 60;
const NEAR = 170, FAR = 360, GONE = 430;
/** Metres within which bicycles stand about, and beyond which a place forgets that one of them was taken. */
export const BIKES = 190;
const KEPT = 4; // that the player has left about
const LYING = 1.42, FLAT = 0.1; // how far over one lies, and how high its middle line is then
const HALF_TRAM = 1.33, BASE = 2.6;
const SIZE: Record<Kind, { reach: number[]; r: number }> = { car: { reach: [-1.4, 0, 1.4], r: 0.85 }, van: { reach: [-1.9, 0, 1.9], r: 0.95 }, scooter: { reach: [0], r: 0.35 }, bike: { reach: [-0.45, 0.45], r: 0.35 } };
const CHUTE = 0.6, STAND = 8; // seconds until it opens, and on the ground before they are gone
const GRAVITY = 9.8, FUSE = 1.25;
/** Hit by the van faster than this, m/s, a car goes the way of those the tram meets. Below it there is only a dent. */
const WRECKED = 12, KNOCKED = 1.2;
const TOUGH = 3; // shots a car takes
const BOLD = 5; // seconds a car takes no notice of the one it was stuck with
/** Whether a car waits for one that, itself or through others, waits for it. */
const ring = (m: Mover): boolean => { for (let o = m.by, n = 0; o && n < 12; o = o.by, n++) if (o === m) return true; return false; };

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
  /** Walls, when somebody has made them: what rests where it falls does not go through them. */
  walls?: { touch(x: number, z: number, r: number, low: number, high: number): Contact | undefined };
  /** The places of bicycles that have been filled, and the racks near by. */
  private readonly out = new Set<Stand>();
  readonly racks: (Rack & { y: number })[] = [];
  private looked = 0;
  private eye?: { x: number; z: number };

  constructor(private readonly env: Surroundings, private readonly random: () => number = Math.random) {}

  /** Forgets everything, for a new trip. */
  clear(): void { this.movers.length = this.parked.length = this.wrecks.length = this.riders.length = this.racks.length = this.looked = 0; this.out.clear(); this.filled = false; this.last = this.eye = undefined; }

  /** `others` are trams that nobody here drives: cars mind them, but may meet them all the same. */
  step(dt: number, eye: { x: number; z: number }, tram: TramView, van?: VanView, others: readonly TramView[] = []): void {
    const front = van ?? tram.body[0];
    // It was moved, not driven. A tram that only changes ends still stands where it stood.
    const { last } = this, stands = last && (van ? [van] : tram.body).some((p) => Math.hypot(p.x - last.x, p.z - last.z) < 25);
    if (last && !stands) { this.movers.length = this.looked = 0; this.out.clear(); this.parked.splice(0, Infinity, ...this.parked.filter((p) => p.keep)); this.filled = false; }
    if (this.eye && Math.hypot(eye.x - this.eye.x, eye.z - this.eye.z) > NEAR) this.filled = false; // the free camera has come back from far away, where all of them went
    this.eye = { x: eye.x, z: eye.z };
    this.last = { x: front.x, z: front.z };
    this.others = others;
    this.populate(eye, tram, van);
    if ((this.looked -= dt) <= 0) { this.looked = 0.5; this.setOut(eye); }
    for (const m of this.movers) this.drive(m, dt, tram, van);
    for (const t of [tram, ...others]) this.collide(t);
    if (van) this.bump(van);
    this.fall(dt);
    for (const w of this.wrecks) {
      if (w.rests) { this.roll(w, dt); continue; }
      w.age += dt; w.vy -= GRAVITY * dt;
      w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
      w.yaw += w.spin * dt; w.pitch += w.tumble * dt; w.roll += w.spin * 0.7 * dt;
    }
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const w = this.wrecks[i], ground = this.env.height(w.x, w.z, w.y) ?? -Infinity;
      if (w.rests) { if (w.down && w.age > 0.6 && Math.hypot(w.vx, w.vz) < 0.25) { this.wrecks.splice(i, 1); this.lay(w); } continue; }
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
      const ground = this.env.height(r.x, r.z, r.y) ?? r.y;
      if (r.vy < 0 && r.y <= ground) Object.assign(r, { y: ground, age: 0, landed: true });
    }
  }

  // ---------- who is there ----------

  private populate(eye: { x: number; z: number }, tram: TramView, van?: VanView): void {
    const far = (o: { x: number; z: number }) => Math.hypot(o.x - eye.x, o.z - eye.z) > GONE || !!(o as Mover).gone;
    for (const list of [this.movers, this.parked] as Thing[][]) for (let i = list.length - 1; i >= 0; i--) if (!list[i].keep && far(list[i])) list.splice(i, 1);
    let rentals = 0; for (const p of this.parked) if (p.kind === 'scooter') rentals++;
    const near = this.filled ? NEAR : 20, tries = this.filled ? 3 : 900;
    let seen = false;
    for (let i = 0; i < tries; i++) {
      const a = this.random() * Math.PI * 2, d = near + Math.sqrt(this.random()) * (FAR - near), x = eye.x + Math.cos(a) * d, z = eye.z + Math.sin(a) * d;
      const streets = this.env.streets(x, z);
      if (!streets.length) continue;
      seen = true;
      const cars = this.movers.reduce((n, m) => n + (small(m.kind) ? 0 : 1), 0);
      if (cars < CARS) this.enter(this.random() < 0.18 ? 'van' : 'car', x, z, streets, tram, van);
      if (this.movers.length - cars < ROLLING) this.enter(this.random() < 0.45 ? 'bike' : 'scooter', x, z, streets, tram, van);
      if (rentals < PARKED) rentals += this.park(x, z, streets);
    }
    if (seen) this.filled = true;
  }

  private enter(kind: Kind, x: number, z: number, streets: readonly Street[], tram: TramView, van?: VanView): void {
    const at = closest(streets, x, z, 70);
    if (!at) return;
    const { street, seg, t } = at, dir = street.o || this.random() < 0.5 ? 1 : -1;
    if (street.low && small(kind)) return; // no place for them
    const m: Mover = {
      kind, color: this.random(), x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, street, seg, t, dir, side: lane(kind, street, dir), rolled: 0, steer: 0, city: kind === 'bike' && this.random() < 0.35, ex: 0, ez: 0, rx: 0, rz: 0, hx: 0, hz: 0, lx: 0, lz: 0,
      v: 0, cruise: kind === 'bike' ? 4.2 + this.random() * 2.2 : kind === 'scooter' ? 3.5 + this.random() * 2 : 7.5 + this.random() * 4.5 + (street.w > 8 ? 1.5 : 0), careful: this.random() < (kind === 'scooter' ? 0.3 : kind === 'bike' ? 0.6 : 0.8), stuck: 0,
    };
    const p = this.place(m);
    if (this.env.blocked(p.x, p.z) || this.env.height(p.x, p.z) === undefined) return;
    // Where the street is a bridge, on it: a bicycle keeps to the right, and the right of a wide street may be off the deck, or on the pavement beside it.
    let on: number | undefined;
    if (small(kind)) {
      const [ax, az, dx, dz] = line(street, seg, dir), deck = this.env.bridge?.(ax + dx * t, az + dz * t, dx, dz, street.low);
      if (deck !== undefined && Math.abs((on = this.env.height(p.x, p.z, deck) ?? -Infinity) - deck) > 0.5) return;
    }
    if (this.movers.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 14) || [tram, ...this.others].some((t) => [...t.body, ...t.ahead].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 9)) || (van && Math.hypot(van.x - p.x, van.z - p.z) < 18)) return;
    m.y = this.env.bridge?.(p.x, p.z, p.dx, p.dz, street.low) ?? on ?? this.env.height(p.x, p.z)!;
    m.v = m.cruise; m.hx = p.dx; m.hz = p.dz; m.lx = p.x; m.lz = p.z; m.rx = p.x - p.dx * BASE; m.rz = p.z - p.dz * BASE;
    this.settle(m, p.x, p.z);
    this.movers.push(m);
  }

  /** Two to four rental scooters by the kerb, all on their stands. */
  private park(x: number, z: number, streets: readonly Street[]): number {
    const at = closest(streets, x, z, 60);
    if (!at) return 0;
    const { street, seg, t } = at, dir = this.random() < 0.5 ? 1 : -1, [ax, az, dx, dz] = line(street, seg, dir), side = street.w / 2 + 1.1, n = 2 + Math.floor(this.random() * 3);
    const bx = ax + dx * t - dz * side, bz = az + dz * t + dx * side;
    if (this.parked.some((q) => Math.hypot(q.x - bx, q.z - bz) < (q.kind === 'scooter' ? 25 : 3.5))) return 0;
    if (this.env.tracks.some((q) => Math.abs(q.x - bx) < 30 && Math.abs(q.z - bz) < 30 && Math.hypot(q.x - bx, q.z - bz) < 5)) return 0;
    if (street.low || this.env.bridge?.(ax + dx * t, az + dz * t, dx, dz) !== undefined) return 0;
    const yaw = Math.atan2(dz, -dx), color = this.random();
    let put = 0;
    for (let i = 0; i < n; i++) {
      const px = bx + dx * i * 0.75, pz = bz + dz * i * 0.75, y = this.env.height(px, pz);
      if (y === undefined || this.env.blocked(px, pz) || (this.env.rails?.(px, pz) ?? Infinity) < 3) continue;
      this.parked.push({ kind: 'scooter', color, x: px, y, z: pz, yaw: yaw + (this.random() - 0.5) * 0.3, pitch: 0, roll: 0.12, group: 1 }); put++;
    }
    return put;
  }

  // ---------- what can be ridden ----------

  /** Bicycles stand in the same places as long as one is near. One that has been taken is only there again after the player has been far away. */
  private setOut(eye: { x: number; z: number }): void {
    const { bikes } = this.env;
    if (!bikes) return;
    const away = (o: { x: number; z: number }) => Math.hypot(o.x - eye.x, o.z - eye.z);
    for (let i = this.parked.length - 1; i >= 0; i--) { const p = this.parked[i]; if (p.kind === 'bike' && !p.keep && away(p) > BIKES + 30) { this.parked.splice(i, 1); if (p.home) this.out.delete(p.home); } }
    for (const s of this.out) if (away(s) > GONE) this.out.delete(s);
    this.racks.length = 0;
    const seen = new Set<Stands>();
    for (const ox of [-BIKES, 0, BIKES]) for (const oz of [-BIKES, 0, BIKES]) { const s = bikes(eye.x + ox, eye.z + oz); if (s) seen.add(s); }
    for (const { racks, bikes: list } of seen) {
      for (const r of racks) { const y = away(r) < BIKES + 20 ? this.env.height(r.x, r.z) : undefined; if (y !== undefined) this.racks.push({ ...r, y }); }
      for (const s of list) {
        if (away(s) > BIKES || this.out.has(s)) continue;
        const y = this.env.height(s.x, s.z);
        if (y === undefined) continue;
        this.out.add(s);
        if (this.parked.some((q) => Math.abs(q.x - s.x) < 1.3 && Math.abs(q.z - s.z) < 1.3 && q.kind !== 'bike')) continue;
        this.parked.push({ kind: 'bike', color: s.c, city: s.city, x: s.x, y, z: s.z, yaw: s.yaw, pitch: 0, roll: s.city ? 0 : 0.1, group: 1, home: s });
      }
    }
  }
  /** The nearest one that nobody sits on, within `r` metres. */
  nearest(x: number, y: number, z: number, r: number): Thing | undefined {
    let best: Thing | undefined;
    for (const p of this.parked) if (small(p.kind) && Math.abs(p.y - y) < 1.5) { const d = Math.hypot(p.x - x, p.z - z); if (d < r) { r = d; best = p; } }
    return best;
  }
  take(what: Thing): void { const i = this.parked.indexOf(what as Parked); if (i >= 0) this.parked.splice(i, 1); }
  /** Left standing, or lying, by the player. Only the last few are kept for good. */
  leave(what: Thing): void {
    this.parked.push({ ...what, keep: true, group: 1, home: undefined });
    const kept = this.parked.filter((p) => p.keep);
    if (kept.length > KEPT) this.take(kept[0]);
  }
  /** Off through the air, until it lies somewhere. */
  toss(what: Thing, vx: number, vy: number, vz: number): void {
    this.wrecks.push({ ...what, vx, vy, vz, age: 0, spin: (this.random() - 0.5) * 5, tumble: (this.random() < 0.5 ? -1 : 1) * (2 + this.random() * 3), rests: true });
  }
  private roll(w: Wreck, dt: number): void {
    w.age += dt;
    const nx = w.x + w.vx * dt, nz = w.z + w.vz * dt, h = this.env.height(nx, nz, w.y);
    if (h === undefined || h < 0.25) { w.vx *= -0.2; w.vz *= -0.2; } else { w.x = nx; w.z = nz; } // not into the fjord
    const hit = this.walls?.touch(w.x, w.z, 0.35, w.y + 0.3, w.y + 1);
    if (hit) { const into = w.vx * hit.nx + w.vz * hit.nz; w.x += hit.nx * hit.depth; w.z += hit.nz * hit.depth; if (into < 0) { w.vx -= hit.nx * into * 1.3; w.vz -= hit.nz * into * 1.3; } }
    w.vy -= GRAVITY * dt; w.y += w.vy * dt;
    const floor = (this.env.height(w.x, w.z, w.y) ?? w.y) + FLAT;
    if (w.y <= floor) { w.y = floor; w.vy = w.vy < -1.5 ? w.vy * -0.3 : 0; w.down = true; w.spin *= 0.6; }
    if (!w.down) { w.yaw += w.spin * dt; w.pitch += w.tumble * dt; w.roll += w.spin * 0.7 * dt; return; }
    // Down, it slides to rest on the side it falls to.
    const k = Math.exp(-dt * 4), soft = 1 - Math.exp(-dt * 9), over = wrap(w.roll);
    w.vx *= k; w.vz *= k; w.yaw += w.spin * dt; w.spin *= k;
    w.pitch = wrap(w.pitch) * (1 - soft); w.roll = over + ((over < 0 ? -LYING : LYING) - over) * soft;
  }
  private lay({ kind, color, city, x, y, z, yaw, roll, keep }: Wreck): void {
    const lies: Parked = { kind, color, city, x, y, z, yaw, pitch: 0, roll: roll < 0 ? -LYING : LYING, group: 1, keep };
    if (keep) this.leave(lies); else this.parked.push(lies);
  }
  /** The first vehicle that somebody who rides is inside of, at `at` metres ahead of their middle, with `r` metres round each. */
  meet(me: { x: number; y: number; z: number; dx: number; dz: number }, at: readonly number[], r: number): Met | undefined {
    let best: Met | undefined;
    for (const list of [this.movers, this.parked] as Thing[][]) for (const o of list) {
      if (Math.abs(o.x - me.x) > 4 || Math.abs(o.z - me.z) > 4 || Math.abs(o.y - me.y) > 1.6) continue;
      const size = SIZE[o.kind], hx = -Math.sin(o.yaw), hz = -Math.cos(o.yaw), room = r + size.r - (small(o.kind) ? 0.15 : 0), lies = Math.abs(o.roll) > 1;
      if (lies) continue; // ridden over or round, as one likes
      for (const k of size.reach) for (const f of at) {
        const ox = me.x + me.dx * f - o.x - hx * k, oz = me.z + me.dz * f - o.z - hz * k, d = Math.hypot(ox, oz) || 1e-3, depth = room - d, m = o as Partial<Mover>;
        if (depth > (best?.depth ?? 0)) best = { what: o, at: f, depth, nx: ox / d, nz: oz / d, moves: list === this.movers, vx: (m.hx ?? 0) * (m.v ?? 0), vz: (m.hz ?? 0) * (m.v ?? 0) };
      }
    }
    return best;
  }
  /** Bumped into by somebody who rides: what stands falls over, and whoever drives stops for a moment. */
  knock(what: Thing, vx: number, vz: number): void {
    const i = this.parked.indexOf(what as Parked);
    if (i >= 0) { if (small(what.kind)) { this.parked.splice(i, 1); this.toss(what, vx, 1.2, vz); } return; }
    (what as Mover).shaken = 1.5;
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
    if (m.past && (m.bold = (m.bold ?? 0) - dt) <= 0) m.past = undefined;
    if (!step) return;
    m.t += step; m.rolled += step;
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
    const p = this.place(m), wish = lane(m.kind, m.street, m.dir, m.color), keep = small(m.kind) ? Math.min(wish, this.room(m, wish)) : wish;
    let side = m.aside === 'kerb' ? Math.max(keep, m.street.w / 2 - 1) : m.aside ? keep - 3.2 : keep;
    const other = !m.aside && m.street.o && m.street.l?.[0]; // a platform in one lane: there are more
    if (other && this.env.blocked(p.x + p.dx * 4 - p.dz * (side - m.side), p.z + p.dz * 4 + p.dx * (side - m.side))) side = other.find((s) => !this.env.blocked(p.x + p.dx * 4 - p.dz * (s - m.side), p.z + p.dz * 4 + p.dx * (s - m.side))) ?? side;
    while (side > -keep && this.env.blocked(p.x + p.dx * 4 - p.dz * (side - m.side), p.z + p.dz * 4 + p.dx * (side - m.side))) side -= 0.8;
    const swerve = step * (m.side > keep && keep < wish ? 0.8 : m.aside === 'round' ? 1 : m.aside ? 0.6 : 0.25);
    m.side += Math.max(-swerve, Math.min(swerve, side - m.side));
    this.settle(m, p.x, p.z);
  }

  /** How far to the right a bicycle or scooter can keep, up to `wish`: where a street passes a cutting, its edge may lie over the hole, or beyond the wall of it. Looks every other metre. */
  private room(m: Mover, wish: number): number {
    if (m.room !== undefined && m.looked !== undefined && m.rolled - m.looked < 2) return m.room;
    m.looked = m.rolled;
    let best = wish, { seg, t } = m, [ax, az, dx, dz, length] = line(m.street, seg, m.dir);
    t -= 1;
    for (let k = 0; k < 24 && best > 0; k++, t += 0.5) {
      if (t > length) {
        const next = seg + m.dir; if (next < 0 || next >= m.street.p.length / 2 - 1) break;
        t -= length; seg = next; [ax, az, dx, dz, length] = line(m.street, seg, m.dir);
      }
      const x = ax + dx * t, z = az + dz * t, middle = this.env.height(x, z, m.y);
      if (middle === undefined || Math.abs(middle - m.y) > 1.2) continue; // on its way to another level, which the middle of the street knows best
      const level = (side: number): boolean => Math.abs((this.env.height(x - dz * side, z + dx * side, middle) ?? middle) - middle) < 0.8;
      while (best > 0 && !(level(best) && level(best + 0.4))) best = Math.max(0, best - 0.4);
    }
    return (m.room = best);
  }

  private point(m: Mover): [number, number] { const p = this.place(m); return [p.x, p.z]; }

  /** The rear wheels are dragged along behind the front ones, which makes corners look right. */
  private settle(m: Mover, x: number, z: number): void {
    const base = small(m.kind) ? 1 : BASE, d = Math.hypot(x - m.rx, z - m.rz) || 1, wx = m.hx, wz = m.hz;
    m.hx = (x - m.rx) / d; m.hz = (z - m.rz) / d;
    m.rx = x - m.hx * base; m.rz = z - m.hz * base;
    m.x = (x + m.rx) / 2; m.z = (z + m.rz) / 2;
    const a = this.env.height(x, z, m.y) ?? m.y, b = this.env.height(m.rx, m.rz, a) ?? a;
    m.y = (a + b) / 2; m.pitch = Math.atan2(a - b, base); m.yaw = Math.atan2(-m.hx, -m.hz);
    if (small(m.kind)) { // leans into bends and turns the bar
      const right = wx * m.hz - wz * m.hx, far = Math.max(0.02, Math.hypot(x - m.lx, z - m.lz)), bend = Math.max(-0.5, Math.min(0.5, right / far));
      m.steer += (bend - m.steer) * 0.12; m.roll += (-Math.atan((m.v * m.v * bend) / GRAVITY) - m.roll) * 0.1; m.lx = x; m.lz = z;
    }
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
    const sees = 8 + m.v * 1.6, most = sees + 1.7; // most of them are nowhere near
    let barred = false; // nobody loses patience in front of a barrier, nor in the queue behind it
    for (const b of this.env.barriers ?? []) if (Math.abs(b.x - m.x) < 70 && Math.abs(b.z - m.z) < 70) {
      const ahead = armAhead(m, b), f = ahead < Infinity ? ahead : b.dx * m.hx + b.dz * m.hz > 0.5 ? gap(b.x + (b.dz * b.arm * (b.side ?? 1)) / 2, b.z - (b.dx * b.arm * (b.side ?? 1)) / 2, b.arm / 2 + 1.5, 60) : Infinity;
      if (f < Infinity && (f > 2.5 || (m.v < 0.5 && before(m, b)))) { barred = true; halt(f, 3.8); } // closer than that it is on its way over already, unless it stands there
    }
    // Nor out of a side street that leads only onto a closed crossing.
    const left = length - m.t;
    if (!barred && left < 14 && !(next >= 0 && next < m.street.p.length / 2 - 1) && this.env.barriers?.some((b) => Math.abs(b.x - m.x) < 30 && Math.abs(b.z - m.z) < 30)) {
      const ways = this.ways(m, { dx, dz });
      if (ways.length && ways.every((w) => this.closed(m, w))) { barred = true; halt(Math.max(0, left), 1.5); }
    }
    // Where cars hold each other up in a ring, one of them loses patience and goes first. Whoever waits for something else, as in a queue, waits on.
    let nearest = Infinity; m.by = undefined;
    for (const o of this.movers) if (o !== m && o !== m.past && Math.abs(o.x - m.x) < most && Math.abs(o.z - m.z) < most && Math.abs(o.y - m.y) < 2.5 && o.hx * m.hx + o.hz * m.hz > -0.5) {
      const f = gap(o.x, o.z, 1.7, sees); halt(f, 6.5); if (f < nearest) { nearest = f; m.by = o; }
    }
    if (m.stuck > 7 && !barred && !m.past && m.by && ring(m)) { m.past = m.by; m.bold = BOLD; }
    m.aside = undefined;
    if (van && Math.abs(van.y - m.y) < 2.5) {
      const ox = van.x - m.x, oz = van.z - m.z, f = ox * m.hx + oz * m.hz, across = Math.abs(ox * m.hz - oz * m.hx), same = van.dx * m.hx + van.dz * m.hz;
      const standing = Math.hypot(van.vx, van.vz) < 1;
      if (!standing || f < -4.5 || f > 14) m.round = false;
      // It has waited long enough: round it, if nobody comes the other way.
      else if (m.stuck > 5 && !barred && f > 0 && f < 12 && across < 2.4 && !this.movers.some((o) => { const x = o.x - m.x, z = o.z - m.z, on = x * m.hx + z * m.hz; return on > 0 && on < 40 && Math.abs(x * m.hz - z * m.hx) < 6 && o.hx * m.hx + o.hz * m.hz < -0.5; })) m.round = true;
      if (m.round) m.aside = 'round';
      for (const k of HULL.at) halt(gap(van.x + van.dx * k, van.z + van.dz * k, m.aside ? 1.5 : 2.1, 9 + m.v * 1.8), standing ? 5.6 : 4.6); // room to turn out, when it stands
      if (m.aside) want = Math.max(want, f < 4.5 && across < 1.9 ? 0 : 1.6);
      else if (van.beacon && f < 0 && f > -45 && same > 0.6 && across < 6) { m.aside = 'kerb'; want = Math.min(want, 2.5); } // let it by
    }
    else m.round = false;
    if (this.walker && Math.abs(this.walker.y - m.y) < 2.5) halt(gap(this.walker.x, this.walker.z, 1.7, 9 + m.v * 1.8), 4.2);
    for (const t of [tram, ...this.others]) {
      if (Math.abs(t.body[0].x - m.x) > 130 || Math.abs(t.body[0].z - m.z) > 130) continue;
      let on = Infinity, crossing = Infinity;
      const level = (p: Readonly<Spot>) => Math.abs(p.y - m.y) <= 3.5; // a long train on a slope may be here with one end only
      for (const p of t.body) if (level(p)) halt(gap(p.x, p.z, 2.6, 10 + m.v * 1.8), 6);
      for (const p of t.ahead) if (level(p)) { on = Math.min(on, Math.hypot(p.x - m.x, p.z - m.z)); crossing = Math.min(crossing, gap(p.x, p.z, 2.4, 9 + m.v * 1.6)); }
      if (!m.careful || t.v <= 0.5) continue;
      if (on > 3.2) halt(crossing, 6.5); // give way
      else if (m.hx * t.dx + m.hz * t.dz > 0.7) want = Math.max(want, Math.min(16, t.v + 2)); // the tram is right behind: get going
    }
    return want;
  }

  /** Whether a street that one could take has a barrier down close by, which one has not yet passed. */
  private closed(m: Mover, way: Way): boolean { return !!this.env.barriers?.some((b) => before(m, b) && armAhead(way, b, 4) < 9); }

  /** The streets that one can go on to at the end of a street piece. */
  private ways(m: Mover, at: { dx: number; dz: number }): Way[] {
    const i = (m.dir === 1 ? m.street.p.length / 2 - 1 : 0) * 2, x = m.street.p[i], z = m.street.p[i + 1];
    const found: Way[] = [];
    for (const street of this.env.streets(x, z)) {
      const c = closest([street], x, z, 2.5);
      if (!c || (street.low && small(m.kind))) continue;
      for (const dir of [1, -1] as const) {
        const [ax, az, dx, dz, length] = line(street, c.seg, dir), t = dir === 1 ? c.t : length - c.t, straight = dx * at.dx + dz * at.dz;
        const last = dir === 1 ? c.seg === street.p.length / 2 - 2 : c.seg === 0;
        if (straight < -0.7 || (dir < 0 && street.o) || (last && length - t < 3)) continue;
        const sx = ax + dx * t, sz = az + dz * t, y = this.env.bridge?.(sx, sz, dx, dz, street.low) ?? this.env.height(sx, sz);
        if (y !== undefined && Math.abs(y - m.y) > 2.5) continue; // it passes over or under here
        found.push({ street, seg: c.seg, t, dir, weight: 0.4 + (straight + 0.7) ** 2 });
      }
    }
    return found;
  }

  /** At the end of a street piece: on to another one that passes here. */
  private turn(m: Mover, at: { dx: number; dz: number }): boolean {
    const all = this.ways(m, at), open = all.filter((w) => !this.closed(m, w)), found = open.length ? open : all; // not onto a level crossing that is closed, if there is another way
    let pick = this.random() * found.reduce((n, f) => n + f.weight, 0);
    for (const f of found) if ((pick -= f.weight) <= 0) { Object.assign(m, { street: f.street, seg: f.seg, t: f.t, dir: f.dir }); return true; }
    return false;
  }

  // ---------- crashes ----------

  private collide(tram: TramView): void {
    const hit = (o: Thing): boolean => {
      const { reach, r } = SIZE[o.kind], hx = -Math.sin(o.yaw), hz = -Math.cos(o.yaw), b = tram.body[0];
      if (Math.abs(o.x - b.x) > 130 || Math.abs(o.z - b.z) > 130) return false; // six cars are 109 m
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
      const into = -((van.vx - ox) * nx + (van.vz - oz) * nz), light = small(o.kind);
      if (into > (light ? KNOCKED : WRECKED)) {
        van.shove({ nx, nz, depth: 0 }, at, ox, oz, light ? 0.04 : 0.35);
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
    if (small(c.kind) || c.shot >= TOUGH) this.wreck(list, i, d.x * 6, 7 + this.random() * 2, d.z * 6, -d.z * 4, d.x * 4);
    else if (list === this.movers) (c as Mover).shaken = 2;
    return { far, hit: true };
  }
  /** The first car or scooter in a direction, no further than `max`. */
  meets(o: Spot, d: Spot, max: number): { far: number; found?: { list: Thing[]; i: number } } {
    let far = max, found: { list: Thing[]; i: number } | undefined;
    for (const list of [this.movers, this.parked] as Thing[][]) list.forEach((c, i) => {
      const light = small(c.kind), r = light ? 0.65 : SIZE[c.kind].r + 0.1, up = light ? 0.6 : 0.75;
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
    const { kind, color, city, keep, x, y, z, yaw, pitch, roll } = list[i], upright = Math.abs(roll) < 1;
    list.splice(i, 1);
    const w: Wreck = { kind, color, city, keep, rests: kind === 'bike' || keep, x, y: y + 0.3, z, yaw, pitch, roll, age: 0, vx, vy, vz, spin: (this.random() - 0.5) * 9 * turns, tumble: (this.random() < 0.5 ? -1 : 1) * (3 + this.random() * 5) * turns };
    this.wrecks.push(w);
    if (list === this.movers && small(kind) && upright) this.riders.push({ x, y: y + 0.5, z, yaw, color, vx: riderX, vz: riderZ, vy: 7.5, age: 0, landed: false });
    this.onCrash(w);
  }
}

/** Keeps right, or to the middle of a one-way street; where there are more lanes everybody has one of their own. Scooters keep to the kerb, except the bold. `own` is the chance, 0 to 1, that tells them apart. */
const lane = (kind: Kind, { w, o, l }: Street, dir: 1 | -1, own = 0): number => {
  if (small(kind) && own <= 0.5) return w / 2 - 0.6;
  const mine = l?.[dir === 1 ? 0 : 1]; return mine?.length ? mine[Math.floor(own * 97) % mine.length] : o ? 0 : w / 4;
};

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A piece of street as driven: start, direction, length. */
function line({ p }: Street, seg: number, dir: 1 | -1): [number, number, number, number, number] {
  const a = (dir === 1 ? seg : seg + 1) * 2, b = (dir === 1 ? seg + 1 : seg) * 2, dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], length = Math.hypot(dx, dz) || 1e-6;
  return [p[a], p[a + 1], dx / length, dz / length, length];
}

type Way = Pick<Mover, 'street' | 'seg' | 't' | 'dir'> & { weight: number };
type Arm = NonNullable<Surroundings['barriers']>[number];
/**
 * How far it is along its street until something meets the arm of a barrier, for those who come from the side the arm bars. Roads bend just before
 * the tracks, so it is no use to look straight ahead. `back`: also arms that lie this far behind where it is, for whoever turns in between the arm and the rails.
 */
function armAhead({ street, seg, t, dir }: { street: Street; seg: number; t: number; dir: 1 | -1 }, b: Arm, back = 0): number {
  const side = b.side ?? 1, ex = b.dz * side, ez = -b.dx * side;
  for (let i = seg, gone = -t; i >= 0 && i < street.p.length / 2 - 1 && gone < 60; i += dir) {
    const [x, z, dx, dz, length] = line(street, i, dir), into = dx * b.dx + dz * b.dz;
    if (into > 0.25) {
      const s = ((b.x - x) * b.dx + (b.z - z) * b.dz) / into, from = i === seg ? Math.min(0, t - back) : 0, q = (x + dx * s - b.x) * ex + (z + dz * s - b.z) * ez;
      if (s >= from && s <= length && q > -1.5 && q < b.arm + 1.5 && gone + s >= -back) return gone + s;
    }
    gone += length;
  }
  return Infinity;
}

/** It has not yet come past the arm. */
const before = (m: { x: number; z: number }, b: Arm): boolean => (m.x - b.x) * b.dx + (m.z - b.z) * b.dz < -0.2;

function closest(streets: readonly Street[], x: number, z: number, within: number): { street: Street; seg: number; t: number } | undefined {
  let best: { street: Street; seg: number; t: number } | undefined, d = within;
  for (const street of streets) for (let seg = 0; seg < street.p.length / 2 - 1; seg++) {
    const [ax, az, dx, dz, length] = line(street, seg, 1), t = Math.max(0, Math.min(length, (x - ax) * dx + (z - az) * dz)), e = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (e < d) { d = e; best = { street, seg, t }; }
  }
  return best;
}
