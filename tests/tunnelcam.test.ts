/**
 * The outside cameras underground (src/camera/tunnel.ts), against the tubes as tracks.ts draws them: the camera behind the train is in the
 * tube and sees the train past its walls, it does not jump at a portal, and in the open nothing is changed.
 */
import { readFileSync } from 'node:fs';
import { Matrix4 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Tubes, type Shot, type Spot, type Way } from '../src/camera/tunnel';
import type { Link, NetworkData } from '../src/map';
import { metroDrive } from '../src/sim/cars';
import { MX6 } from '../src/sim/drives';
import { TRAM } from '../src/sim/tram';
import { metroLines } from '../src/sim/metrolines';
import { Network } from '../src/sim/network';
import { RailPath } from '../src/sim/railpath';
import { Works } from '../src/world/areas/karljohan/kit';
import { corners } from '../src/world/areas/karljohansgate/houses';
import { rear } from '../src/world/areas/majorstuen/houses';
import { FRAME, Yard, walls } from '../src/world/areas/majorstuen/station';
import { DRESSED } from '../src/world/areas/undergrounds/dressed';
import { MATERIALS, rooms } from '../src/world/areas/undergrounds/parts';
import { majorstuhuset } from '../src/world/areas/vestbanen/majorstuen';
import { matrix } from '../src/world/areas/vestbanen/model';
import { covers, sides } from '../src/world/areas/undergrounds/shells';
import { digging, hidden, land, lens } from '../src/world/land';
import { Terrain } from '../src/world/terrain';
import { CEILING, Tracks } from '../src/world/tracks';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
net.lines = [...net.lines, ...metroLines(net)];
const network = new Network(net), tracks = new Tracks(net), tubes = new Tubes(net), size = net.chunkSize;
digging((x, z) => tracks.cutting.floor(x, z));
let terrain: Terrain;
const height = (x: number, z: number): number | undefined => { const h = terrain.height(x, z); return h === undefined ? undefined : land(x, z, h); };

const wayOf = (line: string, dir: 0 | 1) => { const path = net.lines.find((l) => l.id === line)!.dirs[dir].path as Link[]; return new RailPath(network, path[0], 0, path); };
const tunnel = (way: Way, s: number): boolean => !!net.edges[way.locate(s).edge].tunnel;

/** What tracks.ts draws of the railway, as triangles in squares of 10 m, made for a chunk when it is first asked for, and the stations dressed in undergrounds/. */
class Drawn {
  private readonly made = new Set<string>();
  private readonly cells = new Map<string, number[][]>();
  constructor() {
    for (const d of DRESSED) {
      const p = sides(net, d.station)[0]?.track[0]; if (!p) continue;
      const kit = rooms(p.x, p.z); d.draw(net, kit);
      for (const k of MATERIALS) { const part = kit[k].part(); if (part) this.add(part, p.x, p.z); }
    }
  }
  /** The station at Majorstuen draws the first 40 m of its tunnels itself, under a lid lower than any other, and the fronts of Majorstuhuset stand over them. */
  majorstuen(): void {
    const ground = (x: number, z: number) => height(x, z) ?? 0, yard = new Yard(ground), house = new Works(); walls(yard);
    rear(house, corners(net.landmarks!.find((l) => l.id === 'mj-108955994')!.p), ground);
    const turn = new Matrix4().makeRotationY(FRAME.turn).setPosition(FRAME.x, 0, FRAME.z);
    const front = majorstuhuset(net.landmarks!.find((l) => l.id === 'majorstuhuset')!);
    for (const b of [yard, house, front.kit]) for (const layer of ['brick', 'yellow', 'stone', 'glass', 'top'] as const) if (b.has(layer)) {
      const g = b.geometry(layer); if (b === yard) g.applyMatrix4(turn); else if (b === front.kit) g.applyMatrix4(matrix(front));
      this.add({ pos: g.attributes.position.array, idx: g.index?.array }, 0, 0);
    }
  }
  private chunk(key: string): void {
    if (this.made.has(key)) return;
    this.made.add(key);
    const [i, j] = key.split('_').map(Number), x0 = i * size, z0 = j * size;
    const { props } = tracks.build(key, x0, z0, { road: () => false, building: () => false, height: (x, z) => height(x, z) ?? 0 });
    if (props) this.add(props, x0, z0);
  }
  private add(props: { pos: ArrayLike<number>; idx?: ArrayLike<number> | null }, x0: number, z0: number): void {
    const at = (k: number) => [props.pos[k * 3] + x0, props.pos[k * 3 + 1], props.pos[k * 3 + 2] + z0], n = props.idx?.length ?? props.pos.length / 3;
    for (let k = 0; k < n; k += 3) {
      const t = [0, 1, 2].flatMap((c) => at(props.idx ? props.idx[k + c] : k + c)), xs = [t[0], t[3], t[6]], zs = [t[2], t[5], t[8]];
      for (let a = Math.floor(Math.min(...xs) / 10); a <= Math.floor(Math.max(...xs) / 10); a++) for (let b = Math.floor(Math.min(...zs) / 10); b <= Math.floor(Math.max(...zs) / 10); b++) {
        const c = `${a}_${b}`, l = this.cells.get(c); if (l) l.push(t); else this.cells.set(c, [t]);
      }
    }
  }
  /** Whether anything drawn stands between two places. */
  between(a: Spot, b: Spot): boolean {
    const d = [b.x - a.x, b.y - a.y, b.z - a.z], n = Math.ceil(Math.hypot(d[0], d[2]) / 4) || 1, seen = new Set<string>();
    for (let i = 0; i <= n; i++) {
      const x = a.x + (d[0] * i) / n, z = a.z + (d[2] * i) / n;
      for (const [u, v] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { this.chunk(`${Math.floor((x + u * 30) / size)}_${Math.floor((z + v * 30) / size)}`); seen.add(`${Math.floor((x + u) / 10)}_${Math.floor((z + v) / 10)}`); }
    }
    for (const c of seen) for (const t of this.cells.get(c) ?? []) if (crosses([a.x, a.y, a.z], d, t)) return true;
    return false;
  }
}
/** Whether a line from o along d, as far as d is long, goes through a triangle. */
function crosses(o: number[], d: number[], t: number[]): boolean {
  const e = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], f = [t[6] - t[0], t[7] - t[1], t[8] - t[2]], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const p = x(d, f), det = dot(e, p); if (Math.abs(det) < 1e-9) return false;
  const s = [o[0] - t[0], o[1] - t[1], o[2] - t[2]], u = dot(s, p) / det; if (u < 0 || u > 1) return false;
  const q = x(s, e), v = dot(d, q) / det; if (v < 0 || u + v > 1) return false;
  const w = dot(f, q) / det; return w > 0 && w < 1;
}
const drawn = new Drawn();

/** The camera of main.ts in the open, behind a train with its front at s; `yaw` is how far round the player has turned it. */
function orbit(way: Way, s: number, length: number, yaw = 0.3, pitch = 0.3, dist = 38): Shot {
  const mid = way.pose(s - length / 2), a = Math.atan2(-mid.dx, -mid.dz) + yaw, r = Math.cos(pitch) * dist, look = { x: mid.x, y: mid.y + 1.8, z: mid.z };
  const eye = { x: look.x + Math.sin(a) * r, y: look.y + Math.sin(pitch) * dist, z: look.z + Math.cos(a) * r };
  if (hidden(look.x, look.y, look.z, eye.x, eye.y, eye.z, height)) { const b = way.pose(s - length - 9); return { eye: { x: b.x, y: b.y + 4.6, z: b.z }, look: { ...look, y: mid.y + 2.6 } }; }
  return { eye: { ...eye, y: lens(eye.x, eye.y, eye.z, height(eye.x, eye.z) ?? -1e3, 1) }, look };
}
const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

beforeAll(async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public/${url}`, 'utf8')) })) as unknown as typeof fetch;
  terrain = new Terrain(net, '');
  try { for (const k of net.chunks) await terrain.load(k); } finally { globalThis.fetch = real; }
  drawn.majorstuen();
});

/** Where a train of this length runs: along a line, or along the points from an edge with no line on it. */
interface Trip { name: string; way: RailPath; length: number }
const trip = (line: string, dir: 0 | 1, length?: number): Trip => { const way = wayOf(line, dir), type = net.edges[way.locate(300).edge].third ? metroDrive(net, line) : TRAM; return { name: `line ${line}, way ${dir}, ${Math.round(length ?? type.length)} m`, way, length: length ?? type.length }; };
/** Every place, a metre apart, where the train or its camera has a tunnel within `reach` metres; or only those with a portal so near. */
function* places({ way, length }: Trip, reach = 60, portals = false): Generator<number> {
  for (let s = Math.ceil(length + 230); s < way.end - 5; s++) {
    let by = false, open = !portals;
    for (let q = s - length - reach; q <= s + reach && !(by && open); q += 6) if (tunnel(way, Math.max(0, Math.min(way.end, q)))) by = true; else open = true;
    if (by && open) yield s;
  }
}
const at = (way: Way, s: number): string => { const p = way.pose(s); return `${s.toFixed()} by ${p.x.toFixed()}, ${p.z.toFixed()}`; };
/** Whether a wall as drawn stands across the track itself between two places: a fault of the tube, which trains run through too. */
const walled = (way: Way, from: number, to: number): boolean => {
  for (let s = from; s < to; s++) for (const o of [-1.4, 0, 1.4]) { const a = way.pose(s), b = way.pose(s + 1.01); if (drawn.between({ x: a.x - a.dz * o, y: a.y + 2.5, z: a.z + a.dx * o }, { x: b.x - b.dz * o, y: b.y + 2.5, z: b.z + b.dx * o })) return true; }
  return false;
};

const TRIPS: (() => Trip)[] = [
  () => trip('5', 0), () => trip('5', 1, MX6.length), () => trip('4', 0), () => trip('3', 0), () => trip('1', 0), () => trip('2', 1), // three cars and six
  () => trip('17', 0), () => trip('17', 1), // a tram, under Sinsen
  () => { const edge = net.edges.findIndex((e) => e.tunnel && !e.third && e.length > 100), way = new RailPath(network, { edge, dir: 1 }, TRAM.length + 240); return { name: 'a tram through the tunnel in the west', way, length: TRAM.length }; },
];

describe('the camera behind the train', () => {
  for (const make of TRIPS) {
    const { name } = make();
    it(`is in the tube, clear of its walls and roof, and sees the train: ${name}`, () => {
      const { way, length } = make(), cam = new Tubes(net), bad: string[] = [];
      let n = 0, last = -9;
      for (const s of places(make())) {
        const v = cam.view(way, s - length, length, 11.5, orbit(way, s, length), s - last > 1 ? 0 : 1 / 18, height), back = s - length - 11.5; last = s;
        if (!v || !tunnel(way, back) || !tunnel(way, s - length) || s % 7) continue;
        n++;
        if (walled(way, back - 6, s - length + 14)) { bad.push(`a wall across the track ${at(way, back)}`); continue; }
        if (!cam.inside(v.eye.x, v.eye.y, v.eye.z, height)) bad.push(`not in the tube ${at(way, back)}`);
        for (const [a, b, c] of [[0.4, 0, 0], [-0.4, 0, 0], [0, 0, 0.4], [0, 0, -0.4], [0, 0.4, 0], [0, -1, 0]]) if (drawn.between(v.eye, { x: v.eye.x + a, y: v.eye.y + b, z: v.eye.z + c })) bad.push(`close to a wall ${at(way, back)}`);
        const end = way.pose(s - length - 0.3);
        if (drawn.between(v.eye, { x: end.x, y: end.y + 3, z: end.z }) || drawn.between(v.eye, v.look)) bad.push(`does not see the train ${at(way, back)}`);
      }
      expect(bad).toEqual([]);
      expect(n).toBeGreaterThan(3);
    });

    it(`goes in and out at the portals without a jump, and stays out of the ground: ${name}`, () => {
      const { way, length } = make(), bad: string[] = [];
      for (const [yaw, pitch] of [[0.3, 0.3], [0.3, 0.05], [3, 0.3]]) { // behind the train, and turned round to its front, from where it has farther to swing
        const cam = new Tubes(net);
        let was: Shot | undefined, wasOpen: Shot | undefined, last = -9;
        for (const s0 of places(make(), 90, true)) for (const s of [s0, s0 + 0.5]) { // half a metre is a picture at 65 km/h
          const open = orbit(way, s, length, yaw, pitch), v = cam.view(way, s - length, length, 11.5, open, s - last > 0.6 ? 0 : 1 / 36, height), now = v ?? open, fresh = s - last > 0.6; last = s;
          const step = was && far(now.eye, was.eye), usual = wasOpen && far(open.eye, wasOpen.eye);
          // Away from the tunnels the usual camera still jumps at a bridge or a house, as it always has.
          if (!fresh && step! > (yaw < 1 ? 3 : 5) && !(cam.weight(way, s - length - 11.5, s - length / 2) < 0.02 && step! < usual! + 1)) bad.push(`${step!.toFixed(1)} m, ${at(way, s - length)}, yaw ${yaw}, pitch ${pitch}`);
          if (!fresh && far(now.look, was!.look) > 1.5 && far(open.look, wasOpen!.look) < 1.5) bad.push(`looks elsewhere ${at(way, s - length)}, yaw ${yaw}, pitch ${pitch}`);
          if (v && !cam.inside(v.eye.x, v.eye.y, v.eye.z, height) && v.eye.y < (height(v.eye.x, v.eye.z) ?? -1e3) - 0.3) bad.push(`${((height(v.eye.x, v.eye.z) ?? 0) - v.eye.y).toFixed(1)} m in the ground ${at(way, s - length)}, yaw ${yaw}, pitch ${pitch}`);
          // No nearer the train than its roof and sides, 3.72 m up and 1.58 m out.
          if (v) for (let q = s - length; q <= s; q += 1) { const p = way.pose(q), dx = v.eye.x - p.x, dz = v.eye.z - p.z; if (Math.abs(dx * p.dx + dz * p.dz) < 0.6 && Math.abs(dz * p.dx - dx * p.dz) < 1.65 && v.eye.y < p.y + 3.75) { bad.push(`in the train ${at(way, s - length)}, yaw ${yaw}, pitch ${pitch}`); break; } }
          was = now; wasOpen = open;
        }
      }
      expect(bad).toEqual([]);
    });
  }

  it('comes nearer the tighter the track curves, and is where it was asked to be on straight track', () => {
    const edge = net.edges.findIndex((e) => e.tunnel && e.third), back = (r: number): number => {
      const round: Way = { pose: (s) => ({ x: r * Math.sin(s / r), y: 0, z: -r * Math.cos(s / r), dx: Math.cos(s / r), dz: Math.sin(s / r) }), locate: (s) => ({ edge, dir: 1, s }) };
      return 500 - new Tubes({ ...net, stops: [] }).chase(round, 500, 54, 11.5).s;
    };
    expect(back(1e5)).toBeCloseTo(11.5, 3);
    expect(back(45)).toBeLessThan(11.5); expect(back(30)).toBeLessThan(back(45)); expect(back(15)).toBeGreaterThanOrEqual(4);
  });
});

describe('in the stations with a hall of their own', () => {
  it('both cameras are under the ceiling and the beam, which is 4.4 m up at Stovner, and by the platform rather than the columns', () => {
    expect(covers(net).map((c) => c.site.name)).toContain('Stovner');
    const bad: string[] = [];
    let n = 0;
    for (const make of [() => trip('5', 0), () => trip('5', 1, MX6.length), () => trip('4', 0), () => trip('4', 1)]) {
      const { way, length } = make(), cam = new Tubes(net), own = (s: number) => { const l = way.locate(s); return covers(net).find((c) => c.edge === l.edge && l.s > c.from && l.s < c.to); };
      for (let s = 230 + length; s < way.end; s += 2) {
        for (const [what, eye, on] of [['behind', cam.chase(way, s - length, length, 11.5, 0, height), 0], ['beside', cam.lineside(way, s - 60, s, height), 1]] as const) {
          if (!eye) continue;
          const c = own(eye.s); if (!c) continue;
          const p = way.pose(eye.s), e = 'eye' in eye ? eye.eye : p, out = ((e.z - p.z) * p.dx - (e.x - p.x) * p.dz) * c.side * way.locate(eye.s).dir;
          n++;
          if (e.y > p.y + Math.min(4, c.shell.ceiling - 0.4)) bad.push(`${what}: ${(e.y - p.y).toFixed(2)} m up ${c.site.name} ${at(way, eye.s)}`);
          if (out < -0.01 && !on) bad.push(`${what}: towards the columns ${c.site.name} ${at(way, eye.s)}`);
          for (const [a, b, d] of [[0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0.3], [0, 0, -0.3], [0, 0.25, 0]]) if (drawn.between(e, { x: e.x + a, y: e.y + b, z: e.z + d })) bad.push(`${what}: close to something ${c.site.name} ${at(way, eye.s)}`);
        }
      }
    }
    expect(bad).toEqual([]);
    expect(n).toBeGreaterThan(200);
  });
});

describe('the camera beside the line', () => {
  it('hangs under the roof of the tube, clear of its walls and of the train, and sees it come', () => {
    const bad: string[] = [];
    let n = 0, hid = 0;
    for (const make of TRIPS) {
      const { way } = make(), cam = new Tubes(net);
      for (const s of places(make(), 0)) {
        if (s % 35) continue;
        const w = cam.lineside(way, s, Math.min(way.end, s + 60), height); if (!w || walled(way, s, w.s + 3)) continue;
        n++;
        const me = way.pose(w.s), out = (k: number): Spot => ({ x: me.x + (w.eye.x - me.x) * k, y: w.eye.y, z: me.z + (w.eye.z - me.z) * k }), f = way.pose(s - 6);
        if (drawn.between(out(0), out(1.2)) || drawn.between(w.eye, { ...w.eye, y: w.eye.y + 0.25 })) bad.push(`in the wall or the roof ${at(way, w.s)}`);
        if (w.eye.y < me.y + 3.72 + 0.2) bad.push(`in the train ${at(way, w.s)}`);
        if (drawn.between(w.eye, { x: f.x, y: f.y + 1.8, z: f.z })) hid++;
      }
    }
    expect(bad).toEqual([]);
    expect(n).toBeGreaterThan(300);
    expect(hid / n).toBeLessThan(0.02); // behind the post of a signal, for a moment
  });
});

describe('in the open', () => {
  it('nothing is changed: the usual cameras stay as they were', () => {
    for (const line of net.lines) for (const dir of [0, 1] as const) {
      const { way, length } = trip(line.id, dir), cam = new Tubes(net);
      for (let s = length + 230; s < way.end - 5; s += 25) {
        let by = false;
        for (let q = s - length - 70; q <= s + 110 && !by; q += 3) by = tunnel(way, Math.max(0, Math.min(way.end, q)));
        if (by) continue;
        expect(cam.view(way, s - length, length, 11.5, orbit(way, s, length), 1 / 60, height), `${line.id} ${at(way, s)}`).toBeUndefined();
        expect(cam.lineside(way, s, s + 60)).toBeUndefined();
      }
    }
  });

  it('whoever walks or drives over a tunnel is not taken down into it, and whoever comes out of one is not lifted onto the hill', () => {
    let over = 0, under = 0;
    net.edges.forEach((e) => {
      if (!e.tunnel) return;
      for (let i = 6; i < e.y.length; i += 7) {
        const x = e.p[i * 2], z = e.p[i * 2 + 1], h = height(x, z), bx = e.p[i * 2 - 12], bz = e.p[i * 2 - 11], g = height(bx, bz);
        if (h === undefined || g === undefined) continue;
        if (h > e.y[i] + 5) { over++; expect(tubes.after(bx, Math.max(g + 0.7, h + 2.5), bz, { x, y: h + 1.25, z }, height), `${x}, ${z}`).toBeUndefined(); }
        under++;
        const t = tubes.after(bx, e.y[i] + 30, bz, { x, y: e.y[i] + 1.25, z }, height)!;
        expect(t, `${x}, ${z}`).toBeDefined();
        expect(t.low).toBeGreaterThan(e.y[i - 6] - 0.1); expect(t.high).toBeLessThan(e.y[i - 6] + CEILING); expect(t.high).toBeGreaterThan(t.low);
      }
    });
    expect(over).toBeGreaterThan(500); expect(under).toBeGreaterThan(over);
  });
  it('the one beside the line stands on the land or over the train, never in the earth behind a wall or under a bridge', () => {
    const buried: string[] = [], up = new Set<string>(); let cut = 0;
    for (const l of net.lines) for (const dir of [0, 1] as const) {
      const way = wayOf(l.id, dir);
      for (let s = 60; s + 90 < way.end; s += 12) {
        if (tubes.lineside(way, s, s + 60, height)) continue;
        const { s: at, eye } = Tubes.trackside(way, s, s + 60, height), ground = height(eye.x, eye.z), p = way.pose(at);
        if (Math.hypot(eye.x - p.x, eye.z - p.z) < 2) { cut++; if (eye.y > p.y + 5.5) up.add(`${eye.x.toFixed()},${eye.z.toFixed()} ${(eye.y - p.y).toFixed(1)} m`); }
        if (ground !== undefined && eye.y < ground + 0.3) buried.push(`${l.id}/${dir} ${eye.x.toFixed()},${eye.z.toFixed()} ${(ground - eye.y).toFixed(1)} m`);
      }
    }
    expect(buried).toEqual([]); expect(cut).toBeGreaterThan(100);
    expect([...up]).toEqual([]); // over the train, and not on top of the hill, from where it is not seen
  });
});
