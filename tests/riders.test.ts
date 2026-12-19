import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/sim/autopilot';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { toStop } from '../src/sim/travel';
import { Riders } from '../src/vehicle/riders';
import { CAB_END, CEILING, DOORS, FLOOR, frames, HALF, K, lay, POLES, SEATS, SECTIONS, SEAT_DEPTH, SEAT_HALF, TOTAL, WHEEL_BOX } from '../src/vehicle/plan';
import { Cabin, doorstep, LENGTH, MOST, OUTSIDE, PASS, PLACES, SEATED, type Rider } from '../src/vehicle/riders/plan';

const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const BODY = 0.12; // half the depth of somebody: shoulders may brush past
const seatAt = (s: (typeof SEATS)[number]) => SECTIONS[s.section].centre * K + s.z;

/** What somebody standing at a place would be inside of. `own` is the seat they are sitting down on. */
function inside(x: number, z: number, own?: number): string | undefined {
  const i = SEATS.findIndex((s, i) => i !== own && Math.abs(s.x - x) < SEAT_HALF + BODY - 0.03 && Math.abs(seatAt(s) - z) < SEAT_DEPTH / 2 + BODY - 0.03);
  if (i >= 0) return `seat ${i}`;
  if (own === undefined && POLES.some((p) => Math.hypot(p.x - x, p.d * K - z) < BODY)) return 'a pole';
  if (SECTIONS.some((s) => s.bogie && Math.abs(Math.abs(x) - WHEEL_BOX.x) < WHEEL_BOX.wide / 2 + BODY && Math.abs(z - s.centre * K) < WHEEL_BOX.long / 2 + BODY && own === undefined)) return 'a wheel box';
  if (z < CAB_END * K + BODY || z > LENGTH - CAB_END * K - BODY) return 'a cab';
  if (Math.abs(x) > HALF - 0.04 - BODY && !DOORS.some((d) => Math.abs(d.d * K - z) < d.leaf - 0.2)) return 'the wall';
  return undefined;
}

/** A tram at a platform, with people who walk in as src/world/stops.ts sends them. */
class Stop {
  readonly cabin: Cabin; passengers = 0; gap = 0; outside = 0; off = 0; shownOff = 0;
  readonly faults = new Set<string>();
  constructor(readonly random: () => number) {
    this.cabin = new Cabin(random);
    this.cabin.onOff = (r) => { this.shownOff++; if (Math.abs(r.x) < OUTSIDE - 0.05 || Math.sign(r.x) !== this.cabin.side) this.faults.add(`gone at ${r.x.toFixed(2)}`); };
  }
  run(seconds: number, open: boolean, each: () => void = () => {}): void {
    for (let t = 0; t < seconds; t += 0.05) {
      this.gap = Math.max(0, Math.min(1, this.gap + (open ? 0.05 : -0.05) / 3));
      each();
      const before = new Map(this.cabin.riders.map((r) => [r, r.x]));
      this.cabin.step(0.05, this.gap);
      this.check(before);
    }
  }
  check(before: Map<Rider, number>): void {
    const { cabin, faults } = this, places = cabin.riders.filter((r) => r.place >= 0).map((r) => r.place);
    if (new Set(places).size !== places.length) faults.add('two in one place');
    if (new Set(cabin.riders.map((r) => r.slot)).size !== cabin.riders.length) faults.add('two in the same clothes');
    for (const r of cabin.riders) {
      const was = before.get(r), through = was !== undefined && Math.abs(was) < HALF !== Math.abs(r.x) < HALF;
      if (through && (this.gap < 0.6 || Math.sign(r.x) !== cabin.side)) faults.add(`through a door ${this.gap.toFixed(2)} open`);
      if (this.gap === 0 && Math.abs(r.x) > HALF) faults.add('outside the doors');
      const hit = r.sit || r.state === 'there' ? undefined : inside(r.x, r.z);
      if (hit) faults.add(`${r.state} inside ${hit} at ${r.x.toFixed(2)}, ${(r.z / K).toFixed(2)}`);
    }
  }
  /** One stop; `early` closes the doors after so many seconds. Returns how many were left behind. */
  call(off: number, waiting: number, early = Infinity): void {
    const { cabin } = this;
    cabin.side = this.random() < 0.5 ? 1 : -1;
    cabin.ready(Math.min(20, off)); this.run(6 * this.random(), false);
    this.passengers += waiting - off; this.off += off;
    cabin.exchange(waiting, this.passengers);
    let boarding = 5 + (waiting + off) * 0.25, queue = waiting, since = 1;
    const time = Math.min(early, boarding);
    this.run(time, true, () => {
      boarding -= 0.05; since += 0.05;
      const left = Math.ceil(boarding / 0.5);
      for (let door = 0; door < 6 && queue > Math.max(0, left - 4) && since > 0.1; door++) if (cabin.passable() && !cabin.busy(door)) { since = 0; queue--; this.outside++; const p = doorstep(door, cabin.side, this.random() < 0.5 ? 1 : -1); cabin.enter(door, p.z > DOORS[door].d * K ? 1 : -1, p.x, p.z, 0); }
    });
    if (early < boarding + time) { const left = Math.min(waiting, Math.ceil(boarding / 0.5)); this.passengers -= left; cabin.shut(left); }
    this.run(3.2, false);
    cabin.due = 0;
  }
}

describe('people in the tram', () => {
  it('has a place for 44 to sit and 36 to stand, clear of the furniture and of each other', () => {
    expect([SEATED, MOST]).toEqual([44, 80]);
    const bad: string[] = [];
    PLACES.forEach((p, i) => {
      const hit = inside(p.x, p.z, p.seat ? i : undefined);
      if (hit) bad.push(`${i}: ${hit}`);
      PLACES.forEach((o, j) => { if (j < i && Math.hypot(o.x - p.x, o.z - p.z) < 0.4) bad.push(`${i} and ${j}`); });
      if (!p.seat && Math.abs(p.x) - 0.14 < 0.22) bad.push(`${i} blocks the aisle`);
    });
    expect(bad).toEqual([]);
    expect(1.88 * 1.07 + FLOOR).toBeLessThan(CEILING); // the tallest, with a bobble hat
  });

  it('seats people before any of them stand, spread out and by the windows first', () => {
    const c = new Cabin(dice(5));
    c.fill(16);
    const seats = c.riders.map((r) => PLACES[r.place]);
    expect(seats.every((p) => p.seat)).toBe(true);
    expect(seats.filter((p) => Math.abs(p.x) > 0.8).length).toBeGreaterThan(10);
    expect(new Set(seats.map((p) => Math.floor(p.z / 7))).size).toBeGreaterThan(3);
    c.fill(44); expect(c.riders.every((r) => PLACES[r.place].seat && r.sit === 1)).toBe(true);
    c.fill(500); expect(c.riders.length).toBe(MOST);
  });

  it('keeps count over many stops, with doors closed early and the tram full, and nobody walks through anything', () => {
    for (const seed of [3, 11, 42]) {
      const random = dice(seed), s = new Stop(random);
      s.passengers = 20; s.cabin.fill(20);
      for (let i = 0; i < 45; i++) {
        const rush = i % 20 > 14, off = Math.round(s.passengers * (rush ? 0.05 : 0.1 + random() * 0.25)), early = random() < 0.2 ? 1 + random() * 8 : Infinity;
        s.call(off, Math.floor(random() * 21), early);
        // Nobody is looking: the few who were late for the doors, on either side of them, are put right.
        expect(Math.abs(s.cabin.riders.length - Math.min(MOST, s.passengers)), `stop ${i}`).toBeLessThan(early < 20 ? 45 : 6);
        s.cabin.settle(s.passengers);
        s.run(early < 20 ? 14 : 8 + random() * 10, false);
        s.cabin.settle(s.passengers);
        expect(s.cabin.riders.length).toBe(Math.min(MOST, s.passengers));
        s.run(12, false);
        expect(s.cabin.riders.filter((r) => r.state !== 'there').length, `still on their feet after stop ${i}`).toBe(0);
      }
      expect([...s.faults]).toEqual([]);
      expect(s.shownOff).toBeGreaterThan(s.off * 0.6);
    }
  }, 30_000);

  it('lets everybody off onto the platform in the time the doors are open', () => {
    for (const side of [1, -1]) for (const count of [8, 30, 70]) {
      const s = new Stop(dice(count + side + 9)), c = s.cabin;
      c.fill(count); c.side = side;
      c.ready(Math.min(20, count)); s.run(5, false);
      c.exchange(0, 0);
      s.run(5 + count * 0.25 + 0.5, true);
      expect([c.riders.length, s.shownOff, [...s.faults]]).toEqual([0, count, []]);
    }
  });

  it('sends back whoever had got up if the tram does not stop, and takes in the last ones while the doors close', () => {
    const s = new Stop(dice(8)), c = s.cabin;
    c.fill(30); c.ready(7); s.run(4, false);
    expect(c.riders.filter((r) => r.state === 'out').length).toBe(7);
    c.ready(0); s.run(15, false);
    expect(c.riders.every((r) => r.state === 'there')).toBe(true);
    c.exchange(1, 31); s.run(3, true);
    const p = doorstep(2, 1, 1), r = c.enter(2, 1, p.x, p.z, 0)!;
    s.run(15, false);
    expect([r.state, r.sit, c.due, [...s.faults]]).toEqual(['there', 1, 0, []]);
    expect(PASS).toBeGreaterThan(0.6);
  });

  it('keeps everybody where they are when the tram is driven from its other end, and puts them in place after fast travel', () => {
    const s = new Stop(dice(21)), c = s.cabin;
    c.fill(80); c.ready(6); s.run(2, false);
    const where = c.riders.map((r) => [r.x, r.z]);
    c.turn();
    c.riders.forEach((r, i) => { expect(r.x).toBeCloseTo(-where[i][0]); expect(r.z).toBeCloseTo(TOTAL * K - where[i][1]); if (r.state === 'there') expect([PLACES[r.place].x, PLACES[r.place].z].map((v) => v.toFixed(3))).toEqual([r.x, r.z].map((v) => v.toFixed(3))); });
    s.run(1, false);
    c.jump();
    expect(c.riders.length).toBe(80);
    expect(c.riders.every((r) => r.state === 'there')).toBe(true);
  });

  it('agrees with the number on board along a real line, with doors closed early, fast travel and the last stop', () => {
    const network = new Network(JSON.parse(readFileSync('public/map/network.json', 'utf8'))), random = dice(19);
    const service = new Service(network, { kind: 'line', line: '17', dir: 0 }, 'snow', random), { tram } = service;
    service.timetable = service.route.map((_, i) => i * 90);
    const sections = SECTIONS.map(() => new THREE.Object3D()), lies = frames(), riders = new Riders(sections, random), { cabin } = riders;
    const eye = new THREE.PerspectiveCamera(), spot = new THREE.Vector3(), clothes = { looks: new Float32Array(19).fill(0.5), tall: new Float32Array([1]) };
    let gap = 0, side = 1, off = 0, since = 0;
    /** One frame, with a platform that sends in whoever is due in time. `seen` from a street corner, far from any cab. */
    const frame = (dt: number, cab: boolean) => {
      lay((back) => service.path.pose(tram.s - back), lies);
      lies.forEach((f, i) => { sections[i].position.set(f.x, f.y, f.z); sections[i].rotation.set(f.pitch, f.yaw, 0, 'YXZ'); sections[i].updateMatrix(); });
      if (tram.doorsOpen) side = service.current?.site.side ?? side;
      gap = Math.max(0, Math.min(1, gap + (tram.doorsOpen ? dt : -dt) / 3));
      riders.ride(service, dt, gap, side, eye, cab);
      for (const who of riders.off) { off++; expect(Math.hypot(who.x - sections[2].position.x, who.z - sections[2].position.z)).toBeLessThan(20); }
      riders.off.length = 0;
      since += dt;
      if (riders.passable && riders.due > Math.max(0, service.boarding / 0.5 - 4) && since > 0.2) {
        since = 0;
        const door = Math.floor(random() * 6), way = random() < 0.5 ? 1 : -1;
        riders.outside(door, way, spot);
        expect(riders.enter(door, way, clothes, 0, { x: spot.x, y: spot.y, z: spot.z, yaw: 0 })).toBe(true);
      }
    };
    service.toggleDoors();
    frame(0.1, false);
    expect(cabin.riders.length + cabin.due).toBe(tram.passengers);
    expect(cabin.riders.length).toBeGreaterThan(0); // a drive starts with somebody on board
    let stops = 0, was = true;
    service.onStop = (event) => { if (event === 'departed') stops++; };
    for (let t = 0; t < 2400 && !service.finished; t += 0.1) {
      autopilot(service); service.step(0.1);
      if (stops % 4 === 2 && tram.doorsOpen && service.boarding > 2 && service.boarding < 5) service.toggleDoors();
      frame(0.1, stops % 2 === 0);
      if (was && gap === 0) expect(Math.abs(cabin.riders.length - Math.min(MOST, tram.passengers)), `${stops} stops`).toBeLessThanOrEqual(stops % 2 ? 4 : 0);
      was = gap > 0;
      if (stops === 12 && tram.v === 0 && gap === 0) { toStop(service, 17); frame(0.1, false); expect([cabin.riders.length, cabin.riders.every((r) => r.state !== 'in')]).toEqual([Math.min(MOST, tram.passengers), true]); stops++; }
    }
    expect(service.finished).toBe(true);
    for (let i = 0; i < 250; i++) frame(0.1, false);
    expect([tram.passengers, cabin.riders.length]).toEqual([0, 0]);
    expect(off).toBeGreaterThan(60);
  }, 30_000);
});
