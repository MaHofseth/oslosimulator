/**
 * Who sits where in the tram, how they get there from the door, and who gets off. No graphics here.
 *
 * Places are on a straight tram: x to the right, z metres back from the nose. Whoever draws them bends that to the
 * sections. A yaw of 0 looks to the front of the tram.
 */
import { DOORS, K, POLES, SEATS, SECTIONS, TOTAL } from '../plan';

/** A seat, or a spot to stand on. */
export interface Place {
  seat: boolean; x: number; z: number; yaw: number;
  /** How high the hand reaches: 1 the rail under the ceiling, 0.35 a pole, 0 nothing. */
  hold: number;
  /** Seats: where one stands before sitting down, and where one squeezes in from the aisle. */
  front: number; row: number;
  /** The seat next to it, which one has to pass, or is passed by. */
  mate: number;
  /** A pole stands right in front of the seat: fine for legs, not for luggage. */
  tight: boolean;
}
export const LENGTH = TOTAL * K;
/** Hips rest this far behind the middle of the cushion, with the back against the rest; thighs are so long. */
const HIP = 0.05, THIGH = 0.42;
const along = (section: number, z = 0) => SECTIONS[section].centre * K + z;
const D = DOORS.map(({ section, d, leaf }) => ({ z: d * K, leaf, pole: POLES.some((p) => p.section === section && !p.x && Math.abs(p.d - d) < 0.1) }));

export const PLACES: readonly Place[] = (() => {
  const poles = POLES.map((p) => ({ x: p.x, z: p.d * K }));
  const out: Place[] = SEATS.map((s) => {
    const z = along(s.section, s.z), window = Math.abs(s.x) > 0.8, f = s.facing, pole = poles.find((p) => Math.abs(p.x - s.x) < 0.15 && (p.z - z) * f > 0 && (p.z - z) * f < 0.5);
    const front = z + f * (THIGH - HIP);
    return { seat: true, x: pole ? pole.x : s.x, z: z - f * HIP, yaw: f < 0 ? 0 : Math.PI, hold: 0, front, row: window ? z + f * 0.6 : front, mate: SEATS.findIndex((o) => o !== s && o.section === s.section && o.z === s.z && o.x * s.x > 0), tight: !!pole };
  });
  // Standing: by the rails between the doors, at the ends of those sections, against the cab wall, and round the poles in the doorways.
  const stand = (x: number, d: number, yaw: number, hold: number) => {
    for (const back of [false, true]) for (const s of [1, -1]) out.push({ seat: false, x: s * x, z: (back ? TOTAL - d : d) * K, yaw: Math.abs(yaw) < 3 ? s * yaw : back ? 0 : Math.PI, hold, front: 0, row: 0, mate: -1, tight: false });
  };
  for (const d of [10.28, 12.03, 10.78, 11.53]) stand(0.42, d, -Math.PI / 2, 1);
  for (const d of [8.2, 14.1]) stand(0.72, d, Math.PI / 2, 0);
  stand(0.62, 2.62, Math.PI, 0);
  for (const d of [9.245, 13.071]) stand(0.38, d, Math.PI / 2, 0.35);
  return out;
})();
export const SEATED = SEATS.length, MOST = PLACES.length;
/** The same place when the tram is driven from its other end. */
const OTHER = PLACES.map((p) => PLACES.findIndex((o) => o.seat === p.seat && Math.abs(o.x + p.x) < 0.01 && Math.abs(o.z + p.z - LENGTH) < 0.01));

/** How far a door leaf has slid, as a share of its width, when the door is `gap` open, from 0 to 1. The leaves come out first. */
export function slid(gap: number): number { const t = Math.max(0, Math.min(1, (gap - 0.15) / 0.85)); return t * t * (3 - 2 * t); }
/** Nobody goes through a door less open than this: shoulders need room, and the leaves keep moving. */
export const PASS = 0.72;
/** Outside, where people from the platform are taken over and those getting off are handed to it. */
export const OUTSIDE = 1.65;
const INSIDE = 1, lane = (door: number) => (D[door].leaf > 0.7 ? 0.3 : 0.2);
/** Just outside a door; `way` is the side of its middle. */
export const doorstep = (door: number, side: number, way: number) => ({ x: side * OUTSIDE, z: D[door].z + way * lane(door) });

// ---------- ways through the car ----------

interface Node { x: number; z: number; /** The yaw to keep while going there, or NaN to look ahead. */ face: number; to: number[]; /** Side of the car, for those beside a door. */ by: number }
const nodes: Node[] = [];
const node = (x: number, z: number, face = NaN, by = 0): number => nodes.push({ x, z, face, to: [], by }) - 1;
const link = (a: number, b: number): void => { nodes[a].to.push(b); nodes[b].to.push(a); };
/** The node where each place is reached, and those inside and outside each door: [door][side > 0][way > 0]. */
const ENDS: number[] = [], IN: number[][][] = [], OUT: number[][][] = [];
{
  const aisle: number[] = [], on = (z: number): number => { const n = node(0, z); aisle.push(n); return n; };
  const round = D.map((d, i) => {
    const sides = [-1, 1];
    IN[i] = sides.map((s) => sides.map((w) => node(s * INSIDE, d.z + w * lane(i), NaN, s)));
    OUT[i] = sides.map((s, j) => sides.map((w, k) => { const n = node(s * OUTSIDE, d.z + w * lane(i), NaN, s); link(n, IN[i][j][k]); return n; }));
    if (!d.pole) { const a = on(d.z); IN[i].flat().forEach((n) => link(n, a)); return [a, a]; }
    // Round the pole in the middle, and whoever stands at it.
    const ring = sides.map((s) => node(s * 0.86, d.z, NaN, s));
    sides.forEach((w, k) => {
      const a = on(d.z + w * 0.74), b = node(0, d.z + w * 0.57);
      link(a, b);
      sides.forEach((s, j) => { const c = node(s * 0.6, d.z + w * 0.52, NaN, s); link(b, c); link(c, ring[j]); link(c, IN[i][j][k]); });
    });
    sides.forEach((_, j) => IN[i][j].forEach((n) => link(n, ring[j])));
    return ring;
  });
  PLACES.forEach((p, i) => {
    if (p.seat) {
      let last = on(p.row);
      for (const z of p.row === p.front ? [p.front] : [p.row, p.front]) { const n = node(p.x, z, p.yaw); link(last, n); last = n; }
      ENDS[i] = last;
      return;
    }
    const end = ENDS[i] = node(p.x, p.z), door = D.findIndex((d) => Math.abs(d.z - p.z) < 1);
    link(end, p.hold && p.hold < 1 ? round[door][Number(p.x > 0)] : door >= 0 && !D[door].pole ? round[door][0] : on(p.z));
  });
  aisle.sort((a, b) => nodes[a].z - nodes[b].z);
  for (let i = 1; i < aisle.length; i++) { const a = nodes[aisle[i - 1]], b = nodes[aisle[i]]; if (!D.some((d) => d.pole && a.z < d.z && b.z > d.z)) link(aisle[i - 1], aisle[i]); }
}
const cost = new Float64Array(nodes.length), from = new Int32Array(nodes.length), done = new Uint8Array(nodes.length);
/** The shortest way between two nodes, from the first to the last of them. It keeps off the side where others come and go, if it can. */
function way(a: number, b: number, busy: number): number[] {
  cost.fill(Infinity); done.fill(0); cost[a] = 0; from[a] = -1;
  for (;;) {
    let n = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < (n < 0 ? Infinity : cost[n])) n = i;
    if (n < 0 || n === b) break;
    done[n] = 1;
    const p = nodes[n];
    for (const m of p.to) { const q = nodes[m], c = cost[n] + Math.hypot(q.x - p.x, q.z - p.z) + (q.by && q.by === busy ? 0.6 : 0); if (c < cost[m]) { cost[m] = c; from[m] = n; } }
  }
  const out: number[] = [];
  for (let n = b; n >= 0; n = from[n]) out.unshift(n);
  return out;
}

// ---------- people ----------

export interface Rider {
  /** Number in the wardrobe, kept for as long as they are on board. */
  readonly slot: number;
  /** In `PLACES`, or -1 for somebody who has given theirs up. */
  place: number;
  /** At their place; on the way to it; on the way out. */
  state: 'there' | 'in' | 'out';
  x: number; z: number; yaw: number;
  /** 0 standing to 1 seated, 0 to 1 settled with their luggage off, and how high the hand is. */
  sit: number; down: number; hold: number;
  /** Of the walk: 0 while standing still. */
  stride: number;
  /** Squeezing past somebody, 0 to 1. */
  dodge: number;
  path: number[]; leg: number; door: number; way: number;
  /** Seconds held up by somebody in the way. */
  held: number;
  /** Getting off has been counted, not only got ready for. */
  off: boolean;
  /** Stops since they got on. */
  stops: number;
}
const SPEED = 1.35, HURRY = 1.75, SIT = 0.85, ROOM = 0.6;
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Everybody on board one tram. */
export class Cabin {
  readonly riders: Rider[] = [];
  /** The side whose doors open: 1 right, -1 left. */
  side = 1;
  /** Still to come in from the platform. */
  due = 0;
  /** Somebody or something has moved since the last look. */
  moved = true;
  /** Somebody steps down outside a door. */
  onOff: (r: Rider) => void = () => {};
  /** Somebody new is on board without having been seen to get on. */
  onNew: (r: Rider) => void = () => {};
  private gap = 0;
  private closing = false;
  private readonly taken = new Int8Array(MOST);
  private readonly free: number[] = Array.from({ length: CROWD }, (_, i) => CROWD - 1 - i);

  constructor(private readonly random: () => number = Math.random) {}

  /** How many are in and mean to stay. */
  get staying(): number { let n = 0; for (const r of this.riders) if (r.state !== 'out') n++; return n; }
  private get leaving(): number { return this.riders.length - this.staying; }

  /** People sitting and standing as if they had been there all along. */
  fill(count: number): void { while (this.staying < Math.min(MOST, count) && this.seat()); }
  clear(): void { for (const r of [...this.riders]) this.remove(r); this.due = 0; }

  /** `sees` tells whether somebody would notice a change at a place. */
  private seat(sees?: (p: Place) => boolean): Rider | undefined {
    const place = this.choose(this.random() * LENGTH, sees);
    if (place < 0) return undefined;
    const r = this.make(PLACES[place].x, PLACES[place].z, PLACES[place].yaw);
    if (!r) return undefined;
    this.give(r, place); this.put(r);
    this.onNew(r);
    return r;
  }
  private make(x: number, z: number, yaw: number): Rider | undefined {
    const slot = this.free.pop();
    if (slot === undefined) return undefined;
    const r: Rider = { slot, place: -1, state: 'there', x, z, yaw, sit: 0, down: 0, hold: 0, stride: 0, dodge: 0, path: [], leg: 0, door: 0, way: 1, held: 0, off: false, stops: 0 };
    this.riders.push(r);
    return r;
  }
  private remove(r: Rider): void {
    this.riders.splice(this.riders.indexOf(r), 1);
    this.free.push(r.slot);
    this.leave(r);
    this.moved = true;
  }
  private give(r: Rider, place: number): void { this.leave(r); r.place = place; this.taken[place] = 1; }
  private leave(r: Rider): void { if (r.place >= 0) this.taken[r.place] = 0; r.place = -1; }
  /** At once in their place. */
  private put(r: Rider): void {
    const p = PLACES[r.place];
    Object.assign(r, { state: 'there', x: p.x, z: p.z, yaw: p.yaw, sit: p.seat ? 1 : 0, down: 1, hold: p.hold, stride: 0, dodge: 0, off: false });
    this.moved = true;
  }

  /** The best free place for somebody coming in at z: a seat if there is one, close by, at a window, with nobody beside. */
  private choose(z: number, ok: (p: Place) => boolean = () => true): number {
    let best = -1, least = Infinity;
    for (let i = 0; i < MOST; i++) {
      const p = PLACES[i];
      if (this.taken[i] || !ok(p)) continue;
      const company = p.mate >= 0 && this.taken[p.mate] ? 4 : 0, window = p.mate >= 0 && Math.abs(p.x) > 0.8;
      const c = Math.abs(p.z - z) * (p.seat ? 0.6 : 1) + this.random() * 2 + (p.seat ? (window ? company : p.mate < 0 && Math.abs(p.x) > 0.8 ? 0 : 2 + company) + (p.tight ? 9 : 0) : 1000 + (p.hold === 1 ? 0 : p.hold ? 8 : 4));
      if (c < least) { least = c; best = i; }
    }
    return best;
  }

  // --- what happens at a stop ---

  /** The stop comes up: this many want off, get up and go to the doors. With 0, those who had got up sit down again. */
  ready(count: number): void {
    const up = this.leaving;
    for (let n = up; n < count; n++) if (!this.rise()) return;
    if (count < up) for (const r of this.riders.filter((q) => q.state === 'out').slice(0, up - count)) this.back(r);
  }
  /** The doors open: `on` will come in from the platform, and then there are `then` on board, so the rest of those here get off. */
  exchange(on: number, then: number): void {
    for (const r of this.riders) r.stops++;
    this.due = on;
    // More than there is room for are not shown. Then people change places, so that everybody who walks in finds one.
    this.ready(Math.max(0, Math.min(this.riders.length, this.riders.length + on - Math.min(MOST, then))));
    for (const r of this.riders) if (r.state === 'out') r.off = true;
  }
  /** The doors close with some left outside. */
  shut(left: number): void { this.due = Math.max(0, this.due - left); }

  /** Somebody gets up to leave: any of them, but rather not those who have only just sat down. */
  private rise(): boolean {
    let who: Rider | undefined, best = -1;
    for (const r of this.riders) if (r.state !== 'out') { const k = this.random() + (r.stops ? 1 : 0) + (r.state === 'there' ? 1 : 0); if (k > best) { best = k; who = r; } }
    if (!who) return false;
    const crowd = D.map((_, i) => this.riders.reduce((n, r) => n + Number(r.state === 'out' && r.door === i), 0));
    let door = 0;
    for (let i = 1; i < D.length; i++) if (Math.abs(D[i].z - who.z) + crowd[i] * 1.2 < Math.abs(D[door].z - who.z) + crowd[door] * 1.2) door = i;
    const lanes = [0, 0];
    for (const r of this.riders) if (r.state === 'out' && r.door === door) lanes[Number(r.way > 0)]++;
    const near = Math.sign(who.z - D[door].z) || 1, full = lanes[Number(near > 0)] > lanes[Number(near < 0)] + 1;
    const start = this.at(who);
    this.leave(who);
    Object.assign(who, { state: 'out', off: false, door, way: full ? -near : near, held: 0 });
    this.go(who, start, OUT[door][Number(this.side > 0)][Number(who.way > 0)]);
    return true;
  }
  /** Not off after all: back to a place, if there is one. */
  private back(r: Rider): void {
    const place = this.choose(r.z);
    if (place < 0) return;
    const start = this.at(r);
    Object.assign(r, { state: 'in', off: false, held: 0 });
    this.give(r, place);
    this.go(r, start, ENDS[place]);
  }
  /** Where somebody's next way begins: at their place, or where they are heading, but never outside. */
  private at(r: Rider): number { return r.state === 'there' ? ENDS[r.place] : r.path[Math.min(r.leg, r.path.length - (r.state === 'out' ? 2 : 1))]; }
  private go(r: Rider, start: number, end: number): void {
    r.path = way(start, end, this.side); r.leg = 0;
    this.moved = true;
  }

  /** May somebody go through a door now? */
  passable(): boolean { return this.gap >= PASS; }
  /** Somebody is getting off there. */
  busy(door: number): boolean { return this.riders.some((r) => r.state === 'out' && r.door === door && r.off && r.leg >= r.path.length - 3); }
  /** Somebody from the platform stands outside a door, at (x, z), and comes in. */
  enter(door: number, wayIn: number, x: number, z: number, yaw: number): Rider | undefined {
    const place = this.choose(D[door].z), r = place < 0 ? undefined : this.make(x, z, yaw);
    if (!r) return undefined;
    this.due = Math.max(0, this.due - 1);
    Object.assign(r, { state: 'in', door, way: wayIn, stride: 0.01 });
    this.give(r, place);
    this.go(r, OUT[door][Number(this.side > 0)][Number(wayIn > 0)], ENDS[place]);
    r.leg = 1;
    return r;
  }

  /** Makes the number of people right, where nobody looks: more got on or fewer got off than was seen. */
  settle(count: number, sees?: (p: { x: number; z: number }) => boolean): void {
    const want = Math.min(MOST, count);
    while (this.riders.length < want && this.seat(sees && ((p) => !sees(p)))) { /* one more */ }
    for (let i = this.riders.length; this.riders.length > want && i-- > 0;) { const r = this.riders[i]; if (r.state !== 'in' && !sees?.(r)) this.remove(r); }
  }
  /** The tram is suddenly elsewhere: everybody is where they were going. */
  jump(): void {
    for (const r of [...this.riders]) {
      if (r.state === 'out' && !r.off) this.back(r);
      if (r.state === 'out') this.remove(r); else this.put(r);
    }
    this.due = 0;
  }
  /** The other cab leads from now on, so front and back, left and right are the other way round. Nobody moves. */
  turn(): void {
    this.side = -this.side;
    for (const r of this.riders) {
      r.x = -r.x; r.z = LENGTH - r.z; r.yaw = turned(r.yaw + Math.PI);
    }
    this.taken.fill(0);
    for (const r of this.riders) if (r.place >= 0) { r.place = OTHER[r.place]; this.taken[r.place] = 1; }
    for (const r of this.riders) {
      r.door = D.length - 1 - r.door; r.way = -r.way;
      if (r.state === 'there') continue;
      let start = 0;
      nodes.forEach((n, i) => { if (Math.abs(n.x) < OUTSIDE && Math.hypot(n.x - r.x, n.z - r.z) < Math.hypot(nodes[start].x - r.x, nodes[start].z - r.z)) start = i; });
      this.go(r, start, r.state === 'in' ? ENDS[r.place] : OUT[r.door][Number(this.side > 0)][Number(r.way > 0)]);
    }
    this.moved = true;
  }

  // --- walking ---

  /** `gap` is how far open the doors are. `me` is the player on foot in the car, whom nobody walks into. */
  step(dt: number, gap: number, me?: { x: number; z: number }): void {
    if (!dt) return;
    this.closing = gap < this.gap || (this.closing && gap === this.gap && gap < 1);
    this.gap = gap;
    const shut = gap === 0 || (this.closing && gap < PASS);
    for (let i = this.riders.length; i-- > 0;) {
      const r = this.riders[i];
      if (r.state === 'there') { this.rest(r, dt); continue; }
      this.moved = true;
      if (shut && r.state === 'out' && r.off && Math.abs(r.x) <= INSIDE + 0.02) { this.back(r); continue; } // too slow: perhaps at the next stop
      if (r.sit > 0) { r.sit = Math.max(0, r.sit - dt / SIT); r.down = r.hold = 0; this.perch(r, this.seatOf(r)); continue; }
      this.walk(r, dt, me);
    }
  }
  /** The seat somebody is getting up from: the one where their way begins. */
  private seatOf(r: Rider): Place { return PLACES[ENDS.indexOf(r.path[0])] ?? PLACES[0]; }
  private perch(r: Rider, p: Place): void { r.x = p.x; r.z = p.front + (p.z - p.front) * Math.sin((r.sit * Math.PI) / 2); }

  /** Settling in: sitting down, putting the bag away and taking hold. */
  private rest(r: Rider, dt: number): void {
    const p = PLACES[r.place], sit = p.seat ? 1 : 0;
    if (r.sit === sit && r.down === 1 && r.hold === p.hold && r.yaw === p.yaw) return;
    this.moved = true;
    const turn = turned(p.yaw - r.yaw);
    r.yaw = Math.abs(turn) < 0.01 ? p.yaw : r.yaw + turn * Math.min(1, dt * 8);
    if (Math.abs(turn) > 0.3) return;
    if (p.seat) { r.sit = Math.min(1, r.sit + dt / SIT); this.perch(r, p); }
    r.down = Math.min(1, r.down + dt / 0.8);
    r.hold = Math.min(p.hold, r.hold + dt);
  }

  private walk(r: Rider, dt: number, me?: { x: number; z: number }): void {
    const last = r.path.length - 1, n = nodes[r.path[Math.min(r.leg, last)]], out = r.state === 'out';
    let dx = n.x - r.x, dz = n.z - r.z, left = Math.hypot(dx, dz);
    if (r.leg > last) {
      r.stride = 0;
      if (out) { this.onOff(r); this.remove(r); } else r.state = 'there';
      return;
    }
    const wait = out && r.leg === last && Math.abs(r.x) <= INSIDE + 0.02 && !(this.gap >= PASS && r.off);
    const ahead = wait || (this.closing && Math.abs(r.x) > INSIDE) ? undefined : this.inTheWay(r, dx / (left || 1), dz / (left || 1), me);
    r.held = ahead === 'wait' ? r.held + dt : Math.max(0, r.held - dt * 0.5);
    r.dodge += Math.max(-dt * 3, Math.min(dt * 3, Number(ahead === 'pass') - r.dodge));
    let face = Number.isNaN(n.face) ? Math.atan2(-dx, -dz) : n.face;
    if (wait || (ahead === 'wait' && r.held < 2.2)) { r.stride = 0; if (wait) face = this.side > 0 ? -Math.PI / 2 : Math.PI / 2; }
    else {
      let go = (this.closing ? HURRY : SPEED) * dt;
      r.stride = (r.stride + dt * 8) % 628.3185 + 0.001;
      // Round the corner in the same step, or they would slow down at every one of them.
      while (go >= left && r.leg <= last) {
        r.x += dx; r.z += dz; go -= left; r.leg++;
        if (r.leg > last || (out && r.leg === last)) { go = 0; break; }
        const m = nodes[r.path[r.leg]]; dx = m.x - r.x; dz = m.z - r.z; left = Math.hypot(dx, dz);
      }
      if (go > 0 && left > 0) { r.x += (dx / left) * go; r.z += (dz / left) * go; }
    }
    r.yaw += turned(face - r.yaw) * Math.min(1, dt * 8);
  }
  /** Somebody ahead going the same way or standing is waited for; somebody coming towards is squeezed past. */
  private inTheWay(r: Rider, ux: number, uz: number, me?: { x: number; z: number }): 'wait' | 'pass' | undefined {
    const near = (x: number, z: number, room: number) => { const dx = x - r.x, dz = z - r.z, f = dx * ux + dz * uz; return f > 0.02 && f < room && Math.abs(dx * uz - dz * ux) < 0.34; };
    if (me && near(me.x, me.z, ROOM + 0.1)) return 'wait';
    for (const o of this.riders) {
      if (o === r || o.state === 'there' || o.sit > 0.5 || Math.abs(o.z - r.z) > 1.3) continue;
      const m = nodes[o.path[Math.min(o.leg, o.path.length - 1)]], l = Math.hypot(m.x - o.x, m.z - o.z) || 1, same = ((m.x - o.x) * ux + (m.z - o.z) * uz) / l;
      if (same < -0.4 && o.stride) { if (near(o.x, o.z, 1.2)) return 'pass'; } else if (near(o.x, o.z, ROOM) && !(o.held > 0 && o.slot > r.slot)) return 'wait';
    }
    return undefined;
  }
}
/** Room in the wardrobe: everybody in their place, and those on their way out. */
export const CROWD = MOST + 40;
