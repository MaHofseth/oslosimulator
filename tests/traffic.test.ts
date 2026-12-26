import { driven } from '../src/world/street/roads';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { Traffic } from '../src/world/traffic';
import { Drivers, type Street, type TramView, type VanView } from '../src/world/traffic/drivers';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8')), network = new Network(net);
const streets = new Map<string, Street[]>(net.chunks.map((k) => [k, (JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')) as ChunkData).roads.filter(driven)]));
/** Repeatable chance. */
const dice = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function trip(line: string, seconds: number, busy: boolean) {
  const service = new Service(network, { kind: 'line', line, dir: 0 }, 'clear', dice(1)), { tram } = service, trail: number[] = [];
  const at = () => service.path.pose(tram.s);
  // The test city is flat and follows the tram up and down, as only the plan matters here.
  const traffic = new Traffic(net, { height: () => at().y, streets: (x, z) => streets.get(`${Math.floor(x / net.chunkSize)}_${Math.floor(z / net.chunkSize)}`) ?? [] });
  Object.assign(traffic.drivers, { random: dice(7) });
  const seen = { riders: 0, stuck: 0, crash: 0, boom: 0, most: 0, moving: 0, samples: 0 };
  traffic.onSound = (what) => { seen[what]++; };
  service.toggleDoors();
  for (let t = 0; t < seconds && !service.finished; t += 0.05) {
    autopilot(service);
    for (let i = 0; i < 3; i++) service.step(0.05 / 3);
    trail.push(tram.s, tram.v);
    if (!busy) continue;
    const head = at(), spots = (from: number, to: number, by: number) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => Object.freeze(service.path.pose(from + i * by)));
    const view: TramView = Object.freeze({ body: spots(tram.s - TRAM.length + 1.2, tram.s - 1.2, 1.5).reverse(), ahead: spots(tram.s + 2, tram.s + 14 + tram.v * 4, 3), dx: head.dx, dz: head.dz, v: tram.v });
    traffic.update({ x: head.x, y: head.y + 2, z: head.z } as never, view, 0.05);
    const { movers, riders } = traffic.drivers;
    seen.riders = Math.max(seen.riders, riders.length); seen.stuck = Math.max(seen.stuck, ...riders.map((r) => (r.landed ? 0 : r.age)));
    seen.most = Math.max(seen.most, movers.length); seen.samples += movers.length; seen.moving += movers.filter((m) => m.v > 1).length;
    for (const m of movers) if (!Number.isFinite(m.x + m.y + m.z + m.yaw + m.v)) throw new Error('a car is nowhere');
  }
  return { trail, score: service.score, results: service.results, seen, traffic };
}

describe('traffic', () => {
  /** Cars on streets of our own, with nobody else about. */
  const only = (streets: { w: number; p: number[] }[]) => {
    const drivers = new Drivers({ streets: () => streets, height: () => 0, blocked: () => false, barriers: [], tracks: [] } as never, () => 0.5), away: TramView = { body: [{ x: 9999, y: 0, z: 9999 }], ahead: [], dx: 1, dz: 0, v: 0 };
    (drivers as unknown as { populate(): void }).populate = () => {};
    const add = (street: { w: number; p: number[] }, t: number, dir: 1 | -1 = 1, v = 8) => {
      const [ax, az, bx, bz] = street.p, l = Math.hypot(bx - ax, bz - az), hx = ((bx - ax) / l) * dir, hz = ((bz - az) / l) * dir, x = (dir === 1 ? ax : bx) + hx * t - hz * 1.75, z = (dir === 1 ? az : bz) + hz * t + hx * 1.75;
      drivers.movers.push({ kind: 'car', color: 0.5, x, y: 0, z, yaw: Math.atan2(-hx, -hz), pitch: 0, roll: 0, street, seg: 0, t, dir, side: 1.75, ex: 0, ez: 0, rx: x - hx * 2.6, rz: z - hz * 2.6, hx, hz, v, cruise: 9, careful: false, stuck: 0, rolled: 0 } as never);
      return drivers.movers.at(-1)!;
    };
    return { drivers, away, add };
  };
  it('goes round a van that stands in its lane, one after another, and not into those that come the other way', () => {
    for (const z of [1.2, 1.75, 2.3]) {
    const street = { w: 7, p: [0, 0, 600, 0] }, { drivers, away, add } = only([street]), van = { x: 150, y: 0, z, dx: 1, dz: 0, vx: 0, vz: 0, shove: () => 0, beacon: false } as unknown as VanView;
    drivers.step(1 / 60, van, away, van);
    const cars = [add(street, 110), add(street, 96), add(street, 82)], other = add(street, 380, -1, 5), past: number[] = []; let close = 9, met = 99, apart = 99;
    for (let t = 0; t < 90; t += 1 / 60) {
      drivers.step(1 / 60, van, away, van);
      cars.forEach((c, i) => {
        if (c.x > 156 && past[i] === undefined) past[i] = t;
        for (const a of [-1.4, 0, 1.4]) for (const b of [-1.9, 0, 1.9]) close = Math.min(close, Math.hypot(c.x + a * c.hx - van.x - b, c.z + a * c.hz - van.z) - 1.8);
        if (drivers.movers.includes(other)) met = Math.min(met, Math.hypot(c.x - other.x, c.z - other.z));
        for (const o of cars) if (o !== c && o.hx * c.hx + o.hz * c.hz > 0) apart = Math.min(apart, Math.hypot(c.x - o.x, c.z - o.z));
      });
    }
    expect(past.length).toBe(3); expect(past[0]).toBeLessThan(35); expect(past[2]).toBeLessThan(80);
    expect(close).toBeGreaterThan(0.2); // metres between the two
    expect(met).toBeGreaterThan(2.5); expect(apart).toBeGreaterThan(4.5);
    }
  });
  it('comes out of a jam where two hold each other up, but does not drive into a queue', () => {
    const a = { w: 7, p: [0, 0, 300, 0] }, b = { w: 7, p: [0, 5, 300, 0.1] }, { drivers, away, add } = only([a, b]), eye = { x: 100, y: 0, z: 0 };
    drivers.step(1 / 60, eye, away);
    const two = [add(a, 100, 1, 0), add(b, 100, 1, 0)];
    two[0].by = two[1]; two[1].by = two[0]; for (const c of two) c.stuck = 8;
    two[1].x = two[0].x + 4; two[0].z = two[1].z; // side by side, each in the other's way
    for (let t = 0; t < 30; t += 1 / 60) drivers.step(1 / 60, eye, away);
    expect(Math.max(...two.map((c) => c.x))).toBeGreaterThan(130);
    // Behind one that waits for somebody on foot they wait as long as it takes.
    const q = only([a]), first = q.add(a, 60), rest = [q.add(a, 48), q.add(a, 36)]; q.drivers.walker = { x: 90, y: 0, z: 1.75 }; q.drivers.step(1 / 60, eye, q.away); q.drivers.movers.push(...[first, ...rest].filter((c) => !q.drivers.movers.includes(c)));
    for (let t = 0; t < 60; t += 1 / 60) q.drivers.step(1 / 60, eye, q.away);
    expect(first.x).toBeLessThan(88); expect(first.x - rest[0].x).toBeGreaterThan(4.5); expect(rest[0].x - rest[1].x).toBeGreaterThan(4.5);
  });
  it('stops for the rear of a long train whose front is on another level', () => {
    // Up a slope across the street: the front is 7 m above it, or below, by the time the last car stands there.
    for (const up of [7, -7]) for (const [there, near] of [[0, true], [20, false]] as const) {
      const { drivers, add } = only([{ w: 7, p: [0, 0, 300, 0] }]), train: TramView = { body: Array.from({ length: 73 }, (_, i) => ({ x: 150, y: there + up * (1 - Math.min(1, i / 50)), z: -90 + i * 1.5 })), ahead: [], dx: 0, dz: -1, v: 0 }, eye = { x: 120, y: 0, z: 0 };
      drivers.step(1 / 60, eye, train);
      const car = add({ w: 7, p: [0, 0, 300, 0] }, 90); let far = 0;
      for (let t = 0; t < 15; t += 1 / 60) { drivers.step(1 / 60, eye, train); if (drivers.movers.includes(car)) far = Math.max(far, car.x); }
      expect(drivers.movers).toContain(car); // it was not hit
      if (near) { expect(far).toBeLessThan(147); expect(far).toBeGreaterThan(130); } else expect(far).toBeGreaterThan(160);
    }
  });
  it('lets a rider down gently', () => {
    const { drivers } = new Traffic(net, { height: () => 0, streets: () => [] });
    const spot = { x: 5000, y: 0, z: 5000 }, tram: TramView = { body: [spot], ahead: [], dx: 1, dz: 0, v: 10 };
    drivers.step(0.02, spot, tram);
    drivers.movers.push({ kind: 'scooter', color: 0.5, x: 5001, y: 0, z: 5000.2, yaw: 0, pitch: 0, roll: 0, street: { w: 7, p: [5001, 5000, 5001, 4900] }, seg: 0, t: 0, dir: 1, side: 0, ex: 0, ez: 0, rx: 5001, rz: 5001, hx: 0, hz: -1, v: 0, cruise: 0, careful: false, stuck: 0, rolled: 0, steer: 0, lx: 0, lz: 0 });
    drivers.step(0.02, spot, tram);
    expect([drivers.movers.length, drivers.wrecks.length, drivers.riders.length]).toEqual([0, 1, 1]);
    const [r] = drivers.riders;
    let down = 0;
    for (let t = 0; t < 12 && !r.landed; t += 0.02) { drivers.step(0.02, spot, tram); down = r.vy; }
    expect(r.landed).toBe(true); expect(down).toBeGreaterThan(-3);
    expect(Math.abs(r.z - 5000)).toBeGreaterThan(4); // well clear of the track
  });
  it('takes three shots for a car and one for a scooter, whose rider comes down unhurt', () => {
    const { drivers } = new Traffic(net, { height: () => 0, streets: () => [] });
    const put = (kind: 'car' | 'scooter', x: number) => drivers.movers.push({ kind, color: 0.5, x, y: 0, z: -20, yaw: 0, pitch: 0, roll: 0, street: { w: 7, p: [x, 0, x, -90] }, seg: 0, t: 20, dir: 1, side: 0, ex: 0, ez: 0, rx: x, rz: -18, hx: 0, hz: -1, v: 0, cruise: 0, careful: true, stuck: 0, rolled: 0, steer: 0, lx: 0, lz: 0 });
    put('car', 0); put('scooter', 10);
    const eye = { x: 0, y: 1.65, z: 0 }, l = Math.hypot(0.9, 20), low = { x: 0, y: -0.9 / l, z: -20 / l };
    expect(drivers.shoot(eye, { x: 1, y: 0, z: 0 }, 150)).toEqual({ far: 150, hit: false });
    expect(drivers.shoot(eye, low, 5)).toEqual({ far: 5, hit: false }); // a wall in between
    for (const left of [2, 2, 1]) { expect(drivers.shoot(eye, low, 150).hit).toBe(true); expect(drivers.movers.length).toBe(left); }
    expect(drivers.riders.length).toBe(0);
    expect(drivers.shoot({ ...eye, x: 10 }, low, 150).hit).toBe(true);
    expect([drivers.movers.length, drivers.wrecks.length, drivers.riders.length]).toEqual([0, 2, 1]);
    const far = { x: 9000, y: 0, z: 9000 }, [r] = drivers.riders;
    for (let t = 0; t < 12 && !r.landed; t += 0.02) drivers.step(0.02, far, { body: [far], ahead: [], dx: 1, dz: 0, v: 0 });
    expect(r.landed).toBe(true); expect(drivers.wrecks.length).toBe(0);
  });
  it('crashes and explodes, and the tram does not notice', () => {
    const empty = trip('15', 480, false), busy = trip('15', 480, true);
    if (process.env.SHOW) process.stderr.write(JSON.stringify(busy.seen) + '\n');
    expect(busy.seen.crash).toBeGreaterThan(0);
    expect(busy.seen.boom).toBeGreaterThanOrEqual(busy.seen.crash - 3);
    expect(busy.trail).toEqual(empty.trail);
    expect(busy.score).toBe(empty.score);
    expect(busy.results).toEqual(empty.results);
    expect(busy.seen.moving / busy.seen.samples).toBeGreaterThan(0.6);
  }, 60_000);
});
