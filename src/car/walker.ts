/** Somebody on foot: the fagleder out of the van, or the driver out of the tram. No graphics here; the ground answers the same questions as for the van. */
import type { Aboard } from './aboard';
import type { Platform } from '../world/stops/layout';
import { KERBS, type CityGround } from './ground';
import type { Contact, Ground } from './physics';
import { deep } from '../world/areas/undergrounds/plans';

export const WALK = { speed: 2, run: 5.4, r: 0.28, eye: 1.65 };
const KNEE = 0.4, STEP = 0.6, CELL = 10, SHORE = 0.25; // metres: lower things are stepped over, kerbs are climbed, and the fjord begins, but for the stations underground
export interface Steps { /** -1 back, 1 ahead. */ ahead: number; /** -1 left, 1 right. */ side: number; run: boolean }

/** A room one can walk into: the height of its floor at a place, or nothing outside it. */
export type Floor = (x: number, z: number) => number | undefined;
interface Slab { x: number; z: number; tx: number; tz: number; nx: number; nz: number; l: number; e: number; w: number; y0: number; y1: number }

/** As for the van, but platforms are there to stand on, and some houses can be entered. */
export class Footing implements Ground {
  private readonly slabs = new Map<string, Slab[]>();

  constructor(private readonly city: Pick<CityGround, 'height' | 'walls'>, platforms: readonly (Pick<Platform, 'runs'> & Partial<Pick<Platform, 'items'>>)[], private readonly floors: readonly Floor[] = []) {
    const add = (s: Slab, ...at: (readonly [number, number])[]): void => { for (const k of new Set(at.map(([x, z]) => cell(x, z)))) { const list = this.slabs.get(k); if (list) list.push(s); else this.slabs.set(k, [s]); } };
    // The floors of waiting houses come first, as they lie on the platforms.
    for (const { items = [] } of platforms) for (const i of items) if (i.floor) {
      const [e, q0, w, q1] = i.floor, { tx, tz, nx, nz, y } = i, at = (r: number, q: number) => [i.x + nx * r + tx * q, i.z + nz * r + tz * q] as const, [x, z] = at(0, q0);
      add({ x, z, tx, tz, nx, nz, l: q1 - q0, e, w, y0: y, y1: y }, at(e, q0), at(e, q1), at(w, q0), at(w, q1));
    }
    for (const { runs } of platforms) for (const run of runs) for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      const s: Slab = { x: a.x, z: a.z, tx: dx / l, tz: dz / l, nx: a.nx, nz: a.nz, l, e: Math.min(a.e, b.e), w: Math.max(a.w, b.w), y0: a.y + a.h, y1: b.y + b.h };
      add(s, ...[a.e, a.w, b.w].flatMap((r) => [a, b].map((p) => [p.x + p.nx * r, p.z + p.nz * r] as const)));
    }
  }

  height(x: number, z: number, y: number): number | undefined {
    for (const f of this.floors) { const h = f(x, z); if (h !== undefined && Math.abs(h - y) < STEP) return h; }
    for (const s of this.slabs.get(cell(x, z)) ?? []) {
      const ox = x - s.x, oz = z - s.z, t = (ox * s.tx + oz * s.tz) / s.l, r = ox * s.nx + oz * s.nz, h = s.y0 + (s.y1 - s.y0) * t;
      if (t >= -0.02 && t <= 1.02 && r >= s.e && r <= s.w && Math.abs(h - y) < STEP) return h;
    }
    return this.city.height(x, z, y);
  }
  touch(x: number, z: number, r: number, low: number, high: number): Contact | undefined { return this.city.walls.touch(x, z, r, low, high, KERBS); }
}
const cell = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

export class Walker {
  x = 0; y = 0; z = 0;
  /** As for everything else here: atan2(-dx, -dz). */
  yaw = 0; pitch = 0;
  /** Distance walked, for the bobbing of the eyes and the sound of the steps. */
  walked = 0;
  private vx = 0; private vz = 0; private fall = 0;
  /** The tram they can walk into. While they are in it, it and not the city says where there is room. */
  tram?: Aboard;

  constructor(private readonly ground: Ground) {}

  get dx(): number { return -Math.sin(this.yaw); }
  get dz(): number { return -Math.cos(this.yaw); }
  get speed(): number { return Math.hypot(this.vx, this.vz); }

  place(x: number, y: number, z: number, yaw: number): void {
    Object.assign(this, { x, y, z, yaw, pitch: 0, vx: 0, vz: 0, fall: 0 });
    this.y = this.ground.height(x, z, y) ?? y;
  }
  /** Room to stand here, for somebody coming from height y? */
  free(x: number, z: number, y: number): boolean {
    const h = this.ground.height(x, z, y);
    return h !== undefined && (h > SHORE || deep(x, z)) && !this.ground.touch(x, z, WALK.r, h + KNEE, h + 1.8);
  }

  private readonly room = (x: number, z: number, y: number) => this.free(x, z, y);
  private readonly below = (x: number, z: number, y: number) => this.ground.height(x, z, y);

  step(dt: number, c: Readonly<Steps>): void {
    const { dx, dz } = this, l = Math.max(1, Math.hypot(c.ahead, c.side)), v = (c.run ? WALK.run : WALK.speed) / l;
    const wx = (dx * c.ahead - dz * c.side) * v, wz = (dz * c.ahead + dx * c.side) * v, k = Math.min(1, dt * 12);
    this.vx += (wx - this.vx) * k; this.vz += (wz - this.vz) * k;
    if (!c.ahead && !c.side && this.speed < 0.05) this.vx = this.vz = 0;
    const n = Math.max(1, Math.ceil((this.speed * dt) / 0.1)); // short steps, or a thin wall could be jumped over
    for (let i = 0; i < n; i++) this.move((this.vx * dt) / n, (this.vz * dt) / n);
    const { tram } = this;
    if (tram?.inside && !(tram.squeeze(this, dt, this.room) && !tram.inside)) {
      this.y += (tram.height(this.below) - this.y) * Math.min(1, dt * 14); this.fall = 0;
      return;
    }
    const h = this.ground.height(this.x, this.z, this.y);
    if (h === undefined) return;
    if (h < this.y - STEP || this.fall) { this.fall += 9.81 * dt; this.y = Math.max(h, this.y - this.fall * dt); if (this.y === h) this.fall = 0; }
    else this.y += (h - this.y) * Math.min(1, dt * 14);
  }

  /** Keeps clear of something long, like the van: `half` metres each way from its middle, with `room` around that. True when in its way. */
  avoid(o: { x: number; z: number; dx: number; dz: number }, half: number, room: number): boolean {
    const ox = this.x - o.x, oz = this.z - o.z, t = Math.max(-half, Math.min(half, ox * o.dx + oz * o.dz)), px = ox - o.dx * t, pz = oz - o.dz * t, d = Math.hypot(px, pz);
    if (d >= room) return false;
    if (d < 1e-3) this.shove(-o.dz * room, o.dx * room); else this.shove((px / d) * (room - d), (pz / d) * (room - d));
    return true;
  }
  /** Pushes out of something that does not give way. */
  shove(x: number, z: number): void { this.move(x, z); }

  private move(mx: number, mz: number): void {
    if (!mx && !mz) return;
    if (this.tram?.inside) { this.walked += this.tram.walk(this, mx, mz, this.room); return; }
    const { x, z } = this;
    this.x += mx; this.z += mz;
    let hit: Contact | undefined;
    for (let i = 0; i < 5 && (hit = this.ground.touch(this.x, this.z, WALK.r, this.y + KNEE, this.y + 1.8)); i++) { this.x += hit.nx * (hit.depth + 1e-3); this.z += hit.nz * (hit.depth + 1e-3); }
    const h = this.ground.height(this.x, this.z, this.y);
    // Wedged in a corner, thrown to the far side of a wall, at the shore, or where the city has not been loaded.
    if (hit || h === undefined || (h < SHORE && !deep(this.x, this.z)) || Math.hypot(this.x - x, this.z - z) > Math.hypot(mx, mz) + WALK.r) { this.x = x; this.z = z; return; }
    this.walked += Math.hypot(this.x - x, this.z - z);
    this.tram?.step(this, mx, mz);
  }
}
