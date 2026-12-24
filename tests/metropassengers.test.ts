import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 as DRIVE, MX6 } from '../src/sim/drives';
import { markerShift } from '../src/sim/cars';
import { withMetro } from '../src/sim/metrolines';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { MX3000 } from '../src/vehicle/mx3000/plan';
import { frames, lay, SEAT_DEPTH, SEAT_HALF, type Plan } from '../src/vehicle/plan';
import { Riders } from '../src/vehicle/riders';
import { Cabin, OUTSIDE, waysOf, type Rider } from '../src/vehicle/riders/plan';
import { layout, METRO, type Platform } from '../src/world/stops/layout';

// People on the metro (helper S): waiting along the MX3000's whole length, in and out at its nine doors a side, and seated in its three cars.
const REAL = 'public/map/network.json', hasMap = existsSync(REAL);
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const BODY = 0.12, ways = waysOf(MX3000);

/** What somebody standing at a place in a train of this plan would be inside of. `own` is the seat they are sitting down on. */
function inside(plan: Plan, x: number, z: number): string | undefined {
  const seat = plan.seats.findIndex((s) => Math.abs(s.x - x) < SEAT_HALF + BODY - 0.03 && Math.abs(plan.sections[s.section].centre + s.z - z) < SEAT_DEPTH / 2 + BODY - 0.03);
  if (seat >= 0) return `seat ${seat}`;
  if (plan.poles.some((p) => Math.hypot(p.x - x, p.d - z) < BODY)) return 'a pole';
  if (z < plan.cab + BODY || z > plan.length - plan.cab - BODY) return 'a cab';
  if (Math.abs(x) > plan.half - 0.04 - BODY && Math.abs(x) < plan.half + 0.02 && !plan.doors.some((d) => Math.abs(d.d - z) < d.leaf - 0.2)) return 'the wall';
  return undefined;
}

describe('people on the metro', () => {

  it('have 124 seats and a place to stand by every door in the MX3000, all of them to be reached from every door on either side', () => {
    expect([ways.seated, MX3000.doors.length, ways.places.length - ways.seated]).toEqual([124, 9, 36]);
    for (const p of ways.places) if (!p.seat) expect(inside(MX3000, p.x, p.z), `stand at ${p.x}, ${p.z}`).toBeUndefined();
    for (let door = 0; door < 9; door++) for (const side of [0, 1]) for (const way of [0, 1]) ways.ends.forEach((end, i) => {
      const path = ways.way(ways.out[door][side][way], end, 0);
      expect(path[0], `door ${door} to place ${i}`).toBe(ways.out[door][side][way]);
      expect(path.at(-1)).toBe(end);
    });
  });

  it('get on and off at all nine doors over many stations, keeping count, and nobody walks through a seat, a pole or a wall', () => {
    for (const seed of [5, 23]) {
      const random = dice(seed), cabin = new Cabin(random, ways), faults = new Set<string>(), used = new Set<number>();
      let gap = 0, passengers = 30, shownOff = 0;
      cabin.onOff = (r) => { shownOff++; used.add(r.door); if (Math.abs(r.x) < OUTSIDE - 0.05 || Math.sign(r.x) !== cabin.side) faults.add(`gone at ${r.x.toFixed(2)}`); };
      cabin.fill(passengers);
      const run = (seconds: number, open: boolean, each: () => void = () => {}) => {
        for (let t = 0; t < seconds; t += 0.05) {
          gap = Math.max(0, Math.min(1, gap + (open ? 0.05 : -0.05) / 3));
          each();
          const before = new Map<Rider, number>(cabin.riders.map((r) => [r, r.x]));
          cabin.step(0.05, gap);
          const places = cabin.riders.filter((r) => r.place >= 0).map((r) => r.place);
          if (new Set(places).size !== places.length) faults.add('two in one place');
          for (const r of cabin.riders) {
            const was = before.get(r);
            if (was !== undefined && Math.abs(was) < MX3000.half !== Math.abs(r.x) < MX3000.half && (gap < 0.6 || Math.sign(r.x) !== cabin.side)) faults.add(`through a door ${gap.toFixed(2)} open`);
            const hit = r.sit || r.state === 'there' ? undefined : inside(MX3000, r.x, r.z);
            if (hit) faults.add(`${r.state} inside ${hit} at ${r.x.toFixed(2)}, ${r.z.toFixed(2)}`);
          }
        }
      };
      for (let i = 0; i < 24; i++) {
        cabin.side = random() < 0.5 ? 1 : -1;
        const off = Math.round(passengers * (0.1 + random() * 0.3)), on = Math.floor(10 + random() * 30);
        cabin.ready(Math.min(20, off)); run(5, false);
        passengers += on - off;
        cabin.exchange(on, passengers);
        let queue = on, since = 1;
        run(5 + (on + off) * 0.25, true, () => {
          since += 0.05;
          if (!queue || since < 0.3 || !cabin.passable()) return;
          const door = Math.floor(random() * 9), way = random() < 0.5 ? 1 : -1, p = ways.doorstep(door, cabin.side, way);
          if (cabin.busy(door)) return;
          since = 0; queue--;
          used.add(door + 100);
          expect(cabin.enter(door, way, p.x, p.z, 0)).toBeTruthy();
        });
        run(15, false);
        cabin.settle(passengers);
        expect(cabin.riders.length, `station ${i}`).toBe(Math.min(ways.places.length, passengers));
      }
      expect([...faults]).toEqual([]);
      expect(shownOff).toBeGreaterThan(100);
      // Off by every door, and on by every door.
      for (let d = 0; d < 9; d++) expect([used.has(d), used.has(d + 100)], `door ${d}`).toEqual([true, true]);
    }
  }, 30_000);
});

describe.skipIf(!hasMap)('people on the metro\'s platforms', () => {
  const net: NetworkData = withMetro(JSON.parse(readFileSync(REAL, 'utf8'))), platforms = layout(net);
  const metro = platforms.filter((p) => net.edges[p.site.edge].third);

  it('wait all along where the train stops, on the platform', () => {
    expect(metro.length).toBeGreaterThan(80);
    for (const p of metro) {
      if (p.twin) { expect(p.slots, 'people wait on the platform it shares, for the train out').toEqual([]); expect(metro.some((q) => q !== p && !q.twin && q.site.edge === p.site.edge && q.slots.length >= 30)).toBe(true); continue; }
      const label = `${p.site.name} #${p.site.id}`, qs = p.slots.map((s) => s.q);
      expect(p.metro, label).toBe(true);
      expect(p.slots.length, label).toBeGreaterThanOrEqual(30);
      // From the front of the train to well into its last car: a tram's people only cover 31 m. Where six cars call, along all six.
      expect(Math.max(...qs) - Math.min(...qs), label).toBeGreaterThan(p.six ? 70 : 35);
      expect(Math.min(...qs), label).toBeGreaterThan(p.six ? p.marker + markerShift(net, p.site, MX6) - MX6.length - 1 : p.marker - MX3000.length - 1);
      for (const s of p.slots) {
        const all = p.runs.flat(), k = Math.max(1, all.findIndex((a) => a.q >= s.q)), [a, b] = [all[k - 1], all[k] ?? all[k - 1]], f = b.q > a.q ? (s.q - a.q) / (b.q - a.q) : 0;
        expect(s.y - (a.y + (b.y - a.y) * f), label).toBeCloseTo(METRO.rise, 1);
        expect(s.r, label).toBeGreaterThan(METRO.edge + 0.3);
      }
    }
  });

  it('agree with the number on board along line 2, and get on and off at the platform\'s height, by a level floor', () => {
    const network = new Network(net), random = dice(31);
    const service = new Service(network, { kind: 'line', line: '2', dir: 0 }, 'clear', random, DRIVE), { tram } = service;
    service.timetable = service.route.map((_, i) => i * 120);
    const sections = MX3000.sections.map(() => new THREE.Object3D()), lies = frames(MX3000), riders = new Riders(sections, random, MX3000), { cabin } = riders;
    const eye = new THREE.PerspectiveCamera(), spot = new THREE.Vector3(), clothes = { looks: new Float32Array(19).fill(0.5), tall: new Float32Array([1]) };
    const byId = new Map<number, Platform>(platforms.map((p) => [p.site.id, p]));
    let gap = 0, side = 1, off = 0, since = 0, worst = 0, inLevel = 0, p = byId.get(service.route[0].site.id)!;
    const frame = (dt: number) => {
      lay((back) => service.path.pose(tram.s - back), lies, MX3000);
      lies.forEach((f, i) => { sections[i].position.set(f.x, f.y, f.z); sections[i].rotation.set(f.pitch, f.yaw, 0, 'YXZ'); sections[i].updateMatrix(); });
      if (tram.doorsOpen) side = service.current?.site.side ?? side;
      gap = Math.max(0, Math.min(1, gap + (tram.doorsOpen ? dt : -dt) / 3));
      riders.ride(service, dt, gap, side, eye, false);
      // Those who get off step out onto the platform, at its height.
      if (service.current) p = byId.get(service.current.site.id)!;
      for (const who of riders.off) {
        off++;
        const at = p.runs.flat().reduce((a, b) => (Math.hypot(b.x - who.x, b.z - who.z) < Math.hypot(a.x - who.x, a.z - who.z) ? b : a));
        worst = Math.max(worst, Math.abs(who.y - (at.y + at.h)));
      }
      riders.off.length = 0;
      // Nobody on their way through a doorway goes down the steps that the trams' low platforms need.
      for (const r of cabin.riders) if (Math.abs(r.x) > 1.2 && Math.abs(r.x) < MX3000.half) { inLevel++; expect(riders['height'](r.x, r.z)).toBeCloseTo(MX3000.floor(0, r.z)); }
      since += dt;
      if (riders.passable && riders.due > Math.max(0, service.boarding / 0.5 - 4) && since > 0.2) {
        since = 0;
        const door = Math.floor(random() * 9), way = random() < 0.5 ? 1 : -1;
        riders.outside(door, way, spot);
        const at = p.runs.flat().reduce((a, b) => (Math.hypot(b.x - spot.x, b.z - spot.z) < Math.hypot(a.x - spot.x, a.z - spot.z) ? b : a));
        expect(Math.abs(spot.y - (at.y + at.h))).toBeLessThan(0.06);
        expect(riders.enter(door, way, clothes, 0, { x: spot.x, y: spot.y, z: spot.z, yaw: 0 })).toBe(true);
      }
    };
    service.toggleDoors();
    frame(0.1);
    expect(cabin.riders.length + cabin.due).toBe(tram.passengers);
    let stops = 0, was = true, most = 0;
    service.onStop = (event) => { if (event === 'departed') stops++; };
    for (let t = 0; t < 2400 && !service.finished; t += 0.1) {
      autopilot(service); service.step(0.1);
      frame(0.1);
      most = Math.max(most, tram.passengers);
      if (was && gap === 0) expect(Math.abs(cabin.riders.length - Math.min(ways.places.length, tram.passengers)), `${stops} stops`).toBeLessThanOrEqual(4);
      was = gap > 0;
    }
    expect(service.finished).toBe(true);
    for (let i = 0; i < 250; i++) frame(0.1);
    expect([tram.passengers, cabin.riders.length]).toEqual([0, 0]);
    expect(off).toBeGreaterThan(60);
    expect(worst).toBeLessThan(0.06);
    expect(inLevel).toBeGreaterThan(100);
    expect(most).toBeGreaterThan(60);
  }, 60_000);
});
