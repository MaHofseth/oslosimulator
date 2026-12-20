import { existsSync, readFileSync } from 'node:fs';
import type { EdgeData, Link, NetworkData, StopSite } from '../src/map';
import { describe, expect, it } from 'vitest';
import { autopilot } from '../src/sim/autopilot';
import { Network } from '../src/sim/network';
import type { RailPath } from '../src/sim/railpath';
import { Service } from '../src/sim/service';
import { TRAM, type Drive, type Weather } from '../src/sim/tram';

const REAL = 'public/map/network.json';
export const hasMap = existsSync(REAL);
if (!hasMap) console.warn(`${REAL} is missing: tests on the real network are SKIPPED. Run npm run map:build first.`);
export const loadMap = (): Network => new Network(JSON.parse(readFileSync(REAL, 'utf8')));

/** Lets the autopilot drive until `until` or for `max` seconds, and collects every penalty with its place. */
export function drive(service: Service, until: () => boolean, { max = 2 * 3600, dt = 1 / 30 } = {}): string[] {
  const slips: string[] = [];
  service.onNotice = (n) => {
    if (n.tone !== 'bad') return;
    const at = service.path.locate(service.tram.s);
    slips.push(`${n.text} @${service.tram.s.toFixed(0)} (edge ${at.edge}, dir ${at.dir}, s ${at.s.toFixed(0)}, ${service.tram.kmh.toFixed(0)} km/h)`);
  };
  for (const end = service.time + max; !until() && service.time < end;) { autopilot(service); service.step(dt); }
  return slips;
}

/** Places between `from` and `to` where the path jumps: over 5 cm off, or over 5 degrees, in a 10 cm step. */
export function jumps(path: RailPath, from: number, to: number): string[] {
  const found: string[] = [];
  for (let s = from, a = path.pose(s); s < to; s += 0.1) {
    const b = path.pose(s + 0.1), at = path.locate(s);
    const off = Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - 0.1), turn = Math.acos(Math.min(1, a.dx * b.dx + a.dz * b.dz)) * 180 / Math.PI;
    if (off > 0.05 || turn > 5 || Math.abs(b.y - a.y) > 0.05) found.push(`edge ${at.edge} dir ${at.dir} s ${at.s.toFixed(1)}: ${(off * 100).toFixed(0)} cm, ${turn.toFixed(1)} deg, ${((b.y - a.y) * 100).toFixed(0)} cm up`);
    a = b;
  }
  return found;
}

/** Every line, both ways, in one kind of weather, with each type of tram. One test file each, so that they run side by side. */
export function testLines(weather: Weather, types: Record<string, Drive> = { SL18: TRAM }): void {
  for (const [name, type] of Object.entries(types)) describe.skipIf(!hasMap)(`all lines in ${weather} weather, ${name}`, () => {
    const network = hasMap ? loadMap() : undefined!;
    const routes = hasMap ? network.data.lines.flatMap((l) => ([0, 1] as const).map((dir) => ({ line: l.id, dir, to: l.dirs[dir].to }))) : [];
    it('has fourteen routes', () => expect(routes).toHaveLength(14));
    it.each(routes)('$line to $to', ({ line, dir }) => {
      const service = new Service(network, { kind: 'line', line, dir }, weather, () => 0.5, type);
      const slips = drive(service, () => service.finished), best = (service.route.length - 1) * 100;
      const late = Math.max(...service.results.map((r) => r.late));
      if (process.env.SIM_REPORT) console.log(`${name} ${weather} ${line}/${dir}: ${service.route.length} stops, ${(service.tram.s / 1000).toFixed(1)} km, ${(service.time / 60).toFixed(1)} min, ${service.score}/${best}, at most ${late.toFixed(0)} s late, ${slips.length} slips`);
      expect(slips).toEqual([]);
      expect(service.finished).toBe(true);
      expect(service.results.every((r) => r.error !== null && Math.abs(r.error) < 2.5)).toBe(true);
      expect(service.score).toBeGreaterThan(best * 0.9);
    });
  });
}

// --- a small made-up network ---
//
//   Z ==depot== A ------ 0 ------ B ------ 1 ------ C (loop, edge 3)
//                                  \ 2 (right, then south to the buffers)

export const STRAIGHT = 0, AHEAD = 1, BRANCH = 2, LOOP = 3, DEPOT = 4;

/** Samples a run of [radius, degrees] arcs (right positive) and [length] straights every 2 m or so. */
function track(x: number, z: number, heading: number, parts: ([number] | [number, number])[]): Pick<EdgeData, 'p' | 'y' | 'length'> {
  const total = parts.reduce((sum, [a, deg]) => sum + (deg === undefined ? a : a * Math.abs(deg) * Math.PI / 180), 0);
  const n = Math.round(total / 2), step = total / n, p = [x, z], fine = 40;
  for (let k = 1; k <= n * fine; k++) {
    let d = (k - 0.5) * step / fine, bend = 0;
    for (const [a, deg] of parts) {
      const len = deg === undefined ? a : a * Math.abs(deg) * Math.PI / 180;
      if (d < len) { bend = deg === undefined ? 0 : Math.sign(deg) / a; break; }
      d -= len;
    }
    const mid = heading + bend * step / fine / 2;
    x += Math.cos(mid) * step / fine; z += Math.sin(mid) * step / fine;
    heading += bend * step / fine;
    if (k % fine === 0) p.push(x, z);
  }
  return { p, y: new Array(n + 1).fill(0), length: total };
}

export function toyNetwork(): Network {
  const l = (edge: number, dir: 1 | -1): Link => ({ edge, dir });
  const base = { limits: [{ s: 0, v: 50 }], lines: ['1'], way: 0 as const };
  const edges: EdgeData[] = [
    { ...base, ...track(0, 0, 0, [[600]]), a: 1, b: 2, limits: [{ s: 0, v: 30 }, { s: 200, v: 50 }], next: { a: [l(DEPOT, -1)], b: [l(AHEAD, 1), l(BRANCH, 1)] } },
    { ...base, ...track(600, 0, 0, [[400]]), a: 2, b: 3, next: { a: [l(STRAIGHT, -1)], b: [l(LOOP, 1), l(LOOP, -1)] } },
    { ...base, ...track(600, 0, 0, [[30, 90], [200]]), a: 2, b: 4, limits: [{ s: 0, v: 20 }, { s: 50, v: 50 }], lines: [], next: { a: [l(STRAIGHT, -1)], b: [] } },
    { ...base, ...track(1000, 0, 0, [[30, -60], [30, 300], [30, -60]]), a: 3, b: 3, limits: [{ s: 0, v: 20 }], next: { a: [l(AHEAD, -1)], b: [l(AHEAD, -1)] } },
    { ...base, ...track(-120, 0, 0, [[120]]), a: 0, b: 1, limits: [{ s: 0, v: 15 }], lines: [], depot: 'holtet', next: { a: [], b: [l(STRAIGHT, 1)] } },
  ];
  const stop = (id: number, name: string, edge: number, dir: 1 | -1, s: number): StopSite =>
    ({ id, name, edge, dir, s, from: dir === 1 ? s - 38 : s - 2, to: dir === 1 ? s + 2 : s + 38, side: 1, lines: ['1'] });
  const data: NetworkData = {
    edges,
    nodes: [[-120, 0], [0, 0], [600, 0], [1000, 0], [630, 230]].map(([x, z]) => ({ x, y: 0, z })),
    stops: [
      stop(0, 'West', STRAIGHT, 1, 60), stop(1, 'Middle', STRAIGHT, 1, 400), stop(2, 'East', AHEAD, 1, 250),
      stop(3, 'East', AHEAD, -1, 200), stop(4, 'Middle', STRAIGHT, -1, 350), stop(5, 'West', STRAIGHT, -1, 20),
      stop(6, 'South', BRANCH, 1, 200), stop(7, 'South', BRANCH, -1, 160),
    ],
    lines: [{ id: '1', dirs: [
      { from: 'West', to: 'East', length: 1000, path: [l(STRAIGHT, 1), l(AHEAD, 1)], stops: [0, 1, 2] },
      { from: 'West', to: 'West', length: 2220, path: [l(STRAIGHT, 1), l(AHEAD, 1), l(LOOP, 1), l(AHEAD, -1), l(STRAIGHT, -1)], stops: [0, 1, 2, 3, 4, 5] },
    ] }],
    depots: [{ id: 'holtet', name: 'Toy depot', start: { edge: DEPOT, dir: 1, s: 100 }, tracks: [DEPOT], buildings: [] }],
    signals: [{ edge: STRAIGHT, s: 500, dir: 1 }, { edge: STRAIGHT, s: 500, dir: -1 }, { edge: BRANCH, s: 100, dir: 1 }],
    chunks: [], chunkSize: 500,
  };
  return new Network(data);
}
