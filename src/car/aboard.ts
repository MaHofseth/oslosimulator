/**
 * The inside of the tram for somebody on foot. They have a place in the tram itself, which goes with it wherever it goes:
 * `x` metres to the right of its middle and `back` metres behind its nose, as if it always stood on straight track. So walls
 * and seats never move, and only the way from there out into the world bends with the sections. No graphics here.
 */
import { CAB_END, DOORS, FLOOR, frames, HALF, K, lay, PIVOTS, POLES, SEAT_BACK, SEAT_DEPTH, SEAT_HALF, SEATS, SECTIONS, TOTAL, WHEEL_BOX, type Frame } from '../vehicle/plan';
import type { Pose } from '../sim/types';

/** Half as wide as somebody is in here, where everybody is careful. Wide enough to keep the eyes out of the walls. */
export const SLIM = 0.2;
const WALL = 1.2, GANGWAY = 0.9, NECK = 0.47; // metres: from the middle to the walls, in the bellows too, and how far the narrow part goes into a section
const BULKHEAD = 0.18; // from the end of the cab to what one bumps into: on a hill the wall leans over
/** This far from the middle the tram ends and the street or the platform begins. Trams push people out to 1.61. */
const OUT = 1.66, IN = 1.63, STEP = 0.8;
/** Doors this far open let people through. They take three seconds for all of it. */
const AJAR = 0.7, DOOR_TIME = 3, SQUEEZE = 1.6;
const ASIDE = 0.32; // how far one steps aside by oneself to get round a corner
const inner = WALL - SLIM;

interface Box { x0: number; x1: number; b0: number; b1: number }
const box = (x: number, b: number, wide: number, long: number): Box => ({ x0: x - wide / 2 - SLIM, x1: x + wide / 2 + SLIM, b0: b - long / 2 - SLIM, b1: b + long / 2 + SLIM });
/** Everything to walk round, already as much bigger as a person is wide, so that people are only points. */
const BOXES: readonly Box[] = [
  ...SEATS.map(({ section, x, z, facing }) => box(x, SECTIONS[section].centre * K + z + (facing * (SEAT_DEPTH / 2 - SEAT_BACK)) / 2, SEAT_HALF * 2, SEAT_DEPTH / 2 + SEAT_BACK)),
  ...SECTIONS.filter((s) => s.bogie).flatMap((s) => [1, -1].map((side) => box(side * WHEEL_BOX.x, s.centre * K, WHEEL_BOX.wide, WHEEL_BOX.long))),
  ...POLES.map(({ x, d }) => box(x, d * K, 0.04, 0.04)),
];
const FIRST = CAB_END * K + BULKHEAD + SLIM, LAST = (TOTAL - CAB_END) * K - BULKHEAD - SLIM;
const NARROW = SECTIONS.slice(1).map((s, i) => [(SECTIONS[i].to - NECK) * K, (s.from + NECK) * K] as const);

export interface Door { /** Place in DOORS. */ index: number; /** 1 right, -1 left. */ side: 1 | -1; /** Metres from whoever asked. */ away: number }
/** Between the open leaves of a door, with a little to spare so that nobody brushes the poles beside it. */
const within = (d: { d: number; leaf: number }, back: number) => Math.abs(back - d.d * K) < d.leaf - 0.07 - SLIM;
interface Somebody { x: number; y: number; z: number; yaw: number }

export class Aboard {
  /** In the tram, or still in one of its doorways. */
  inside = false;
  x = 0; back = 0;
  /** The side on which the doors open, and how far they are, 0 to 1. */
  side: 1 | -1 = 1;
  gap = 0;
  private readonly lies = frames();
  private readonly spot = { x: 0, y: 0, z: 0, yaw: 0 };

  /** Can one stand here? */
  free(x: number, back: number): boolean {
    if (back < FIRST || back > LAST) return false;
    const off = Math.abs(x);
    if (off > inner) return this.gap >= AJAR && x * this.side > 0 && !!this.doorway(back);
    if (off > GANGWAY - SLIM && NARROW.some(([a, b]) => back > a && back < b)) return false;
    for (const o of BOXES) if (x > o.x0 && x < o.x1 && back > o.b0 && back < o.b1) return false;
    return true;
  }
  private doorway(back: number) { return DOORS.find((d) => within(d, back)); }

  /** Where that is in the world, on the floor, and which way is ahead there. Between sections it is a mix of the two. */
  at(x: number, back: number, to: { x: number; y: number; z: number; yaw: number } = { x: 0, y: 0, z: 0, yaw: 0 }) {
    let i = 0;
    while (i < 4 && back > SECTIONS[i + 1].from * K) i++;
    const a = this.lies[i], end = SECTIONS[i].to * K;
    put(a, x, back - SECTIONS[i].centre * K, to);
    if (i > 3 || back <= end) return to;
    const b = this.lies[i + 1], t = (back - end) / (SECTIONS[i + 1].from * K - end), { x: ax, y: ay, z: az } = to;
    put(b, x, back - SECTIONS[i + 1].centre * K, to);
    to.x = ax + (to.x - ax) * t; to.y = ay + (to.y - ay) * t; to.z = az + (to.z - az) * t;
    to.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * t;
    return to;
  }
  /** The other way round: the place in the tram of somewhere in the world beside one of its sections, and how far above the floor. */
  private from(p: { x: number; y: number; z: number }, section: number): { x: number; back: number; above: number } {
    const f = this.lies[section], ox = p.x - f.x, oz = p.z - f.z, c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    const z = (ox * s + oz * c - FLOOR * Math.sin(f.pitch)) / Math.cos(f.pitch);
    return { x: ox * c - oz * s, back: z + SECTIONS[section].centre * K, above: p.y - (f.y + FLOOR * Math.cos(f.pitch) - z * Math.sin(f.pitch)) };
  }

  /** Where the tram now is, and what its doors do. Whoever is inside goes along, and looks the same way as before in it. */
  ride(w: Somebody, pose: (back: number) => Pose, side: number, open: boolean, dt: number): void {
    const { x, y, z, yaw } = this.at(this.x, this.back, this.spot);
    lay(pose, this.lies);
    this.side = side < 0 ? -1 : 1;
    this.gap += Math.max(-dt / DOOR_TIME, Math.min(dt / DOOR_TIME, Number(open) - this.gap));
    if (!this.inside) return;
    const now = this.at(this.x, this.back, this.spot);
    w.x += now.x - x; w.y += now.y - y; w.z += now.z - z; w.yaw += Math.atan2(Math.sin(now.yaw - yaw), Math.cos(now.yaw - yaw));
  }
  /** The same when there is nobody to take along yet. `gap`: how far the doors are open already. */
  stand(pose: (back: number) => Pose, side: number, gap: number): void { lay(pose, this.lies); this.side = side < 0 ? -1 : 1; this.gap = gap; this.inside = false; }

  /** Puts somebody on the floor in here. `turn` is which way they look, seen from the front of the tram: 0 is ahead. */
  enter(w: Somebody, x: number, back: number, turn: number): void {
    this.inside = true; this.x = x; this.back = back;
    const { yaw, ...to } = this.at(x, back);
    Object.assign(w, to, { yaw: yaw + turn });
  }
  /** Up from the driver's seat, through the door behind it. */
  rise(w: Somebody): void { this.enter(w, 0.1, FIRST + 0.2, Math.PI); }
  /** In by a door, whether it is open or not. */
  climb(w: Somebody, { index, side }: Door): void { this.enter(w, side * 0.7, Math.max(FIRST + 0.1, Math.min(LAST - 0.1, DOORS[index].d * K)), (side * Math.PI) / 2); }

  /** Somebody outside has moved by so much: true if that took them into an open doorway. Walking past one does not. */
  step(w: Somebody, mx: number, mz: number): boolean {
    if (this.inside || this.gap < AJAR) return false;
    for (const d of DOORS) {
      const at = this.from(w, d.section);
      if (Math.abs(at.above) > STEP || at.x * this.side > IN || at.x * this.side < 0 || !within(d, at.back)) continue;
      const { yaw } = this.lies[d.section], inwards = (mz * Math.sin(yaw) - mx * Math.cos(yaw)) * this.side;
      if (inwards < Math.hypot(mx, mz) * 0.15) continue;
      this.inside = true; this.x = at.x; this.back = at.back;
      return true;
    }
    return false;
  }

  /** Moves somebody in here by so much in the world. `room` says whether they can stand somewhere outside. Returns how far they got. */
  walk(w: Somebody, mx: number, mz: number, room: (x: number, z: number, y: number) => boolean): number {
    const { yaw } = this.at(this.x, this.back, this.spot), c = Math.cos(yaw), s = Math.sin(yaw), dx = mx * c - mz * s, db = mx * s + mz * c, { x, back } = this;
    this.x += this.reach(dx, 0);
    this.back += this.reach(0, db);
    // Against the corner of a seat, a pole or a door, one steps aside.
    const lostX = dx - (this.x - x), lostB = db - (this.back - back);
    if (Math.abs(lostB) > 1e-3 && Math.abs(lostB) > Math.abs(dx) * 0.5) this.x += this.aside(lostB, (by, on) => this.free(this.x + by, this.back + on));
    else if (Math.abs(lostX) > 1e-3 && Math.abs(lostX) > Math.abs(db) * 0.5) this.back += this.aside(lostX, (by, on) => this.free(this.x + on, this.back + by));
    const to = this.at(this.x, this.back, this.spot);
    if (Math.abs(this.x) >= OUT) {
      if (room(to.x, to.z, to.y)) this.inside = false; else { this.x = Math.sign(this.x) * (OUT - 0.02); this.at(this.x, this.back, to); }
    }
    w.x = to.x; w.z = to.z;
    return Math.hypot(this.x - x, this.back - back);
  }
  /** How much of a short step is free. */
  private reach(dx: number, db: number): number {
    const by = dx || db, ok = (t: number) => this.free(this.x + dx * t, this.back + db * t);
    if (!by || ok(1)) return by;
    let t = 0;
    for (let k = 0.5; k > 0.05; k /= 2) if (ok(t + k)) t += k;
    return by * t;
  }
  /** A step sideways towards the nearest way on, as long as what was lost, or nothing if there is none close by. */
  private aside(lost: number, free: (by: number, on: number) => boolean): number {
    const on = Math.sign(lost) * 0.02;
    let left = true, right = true;
    for (let by = 0.02; by <= ASIDE; by += 0.02) {
      if (right &&= free(by, 0)) if (free(by, on)) return Math.min(by, Math.abs(lost));
      if (left &&= free(-by, 0)) if (free(-by, on)) return -Math.min(by, Math.abs(lost));
    }
    return 0;
  }

  /** Doors that close on somebody push them in or out, whichever is nearer. True while they do. */
  squeeze(w: Somebody, dt: number, room: (x: number, z: number, y: number) => boolean): boolean {
    const off = Math.abs(this.x), s = Math.sign(this.x);
    if (!this.inside || off <= inner || this.free(this.x, this.back)) return false;
    const out = this.at(s * OUT, this.back, this.spot), outwards = off > HALF && room(out.x, out.z, out.y);
    this.x = s * (outwards ? Math.min(OUT, off + SQUEEZE * dt) : Math.max(inner, off - SQUEEZE * dt));
    const to = this.at(this.x, this.back, this.spot);
    w.x = to.x; w.z = to.z;
    if (outwards && Math.abs(this.x) >= OUT) this.inside = false;
    return true;
  }

  /** How high one stands: on the floor, and in a doorway on the way down to `ground` outside. */
  height(ground: (x: number, z: number, y: number) => number | undefined): number {
    const off = Math.abs(this.x), { y } = this.at(this.x, this.back, this.spot);
    if (off <= HALF) return y;
    const out = this.at(Math.sign(this.x) * OUT, this.back, this.spot), low = ground(out.x, out.z, y) ?? y;
    return y + (low - y) * Math.min(1, (off - HALF) / (OUT - HALF));
  }

  /** The nearest door to somebody in here or out there. Inside it is on the side they are on or look to. */
  door(w: Somebody): Door {
    let best: Door = { index: 0, side: 1, away: Infinity };
    const look = this.inside ? this.x - Math.sin(this.turn(w)) * 0.5 : 0;
    DOORS.forEach((d, index) => { for (const side of [1, -1] as const) {
      if (this.inside && side * look < 0) continue;
      const p = this.at(side * HALF, d.d * K, this.spot), away = this.inside ? Math.abs(this.back - d.d * K) : Math.hypot(p.x - w.x, p.z - w.z);
      if (away < best.away) best = { index, side, away };
    } });
    return best;
  }
  /** Which way they look, seen from the front of the tram. */
  private turn(w: Somebody): number { return w.yaw - this.at(this.x, this.back, this.spot).yaw; }
  /** At the door of the cab, and not with their back to it. */
  atCab(w: Somebody): boolean { return this.inside && this.back < CAB_END * K + 1.3 && Math.cos(this.turn(w)) > 0.3; }
  /** Within `far` metres of the tram. */
  close(w: Somebody, far: number): boolean {
    return this.inside || SECTIONS.some((q, i) => { const p = this.from(w, i), long = ((q.to - q.from) / 2) * K, mid = ((q.from + q.to) / 2) * K; return Math.abs(p.above) < 3 && Math.hypot(Math.max(0, Math.abs(p.x) - HALF), Math.max(0, Math.abs(p.back - mid) - long)) < far; });
  }
  /** The middle line, front to back, from hinge to hinge, for keeping people out. */
  get spine(): { x: number; y: number; z: number }[] { return [1.2, ...PIVOTS, TOTAL - 1.2].map((d) => { const { x, y, z } = this.at(0, d * K); return { x, y: y - FLOOR, z }; }); }

  /** In the saloon or under its roof: where no rain falls. */
  covers(x: number, y: number, z: number): boolean {
    for (let i = 0; i < 5; i++) {
      const f = this.lies[i], ox = x - f.x, oz = z - f.z, c = Math.cos(f.yaw), s = Math.sin(f.yaw), b = ox * s + oz * c + SECTIONS[i].centre * K;
      if (y - f.y < 3.6 && Math.abs(ox * c - oz * s) < HALF + 0.05 && b > (SECTIONS[i].from - 0.4) * K && b < (SECTIONS[i].to + 0.4) * K) return true;
    }
    return false;
  }
}

/** A place on the floor of a section, `z` behind its middle. */
function put(f: Readonly<Frame>, x: number, z: number, to: { x: number; y: number; z: number; yaw: number }): void {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw), p = Math.cos(f.pitch), q = Math.sin(f.pitch), along = FLOOR * q + z * p;
  to.x = f.x + x * c + along * s; to.y = f.y + FLOOR * p - z * q; to.z = f.z - x * s + along * c; to.yaw = f.yaw;
}
