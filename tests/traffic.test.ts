import { driven } from '../src/world/street/roads';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { Traffic } from '../src/world/traffic';
import type { Street, TramView } from '../src/world/traffic/drivers';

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
