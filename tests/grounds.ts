/** For the tests of Vestre gravlund and Frognerparken: the map round them as the game reads it, and a way to be walked along paths. */
import { existsSync, readFileSync } from 'node:fs';
import { CityGround } from '../src/car/ground';
import { Walker } from '../src/car/walker';
import type { ChunkData, NetworkData } from '../src/map';
import type { Spot } from '../src/world/areas/gronland/kit';
import { canopyOf } from '../src/world/greenery';
import { land } from '../src/world/land';
import { Terrain } from '../src/world/terrain';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/map/${f}`, 'utf8')) as T;
export const net = read<NetworkData>('network.json');
/** The chunks that touch a box, with heights, streets, houses and trees; those the map lacks are filled in as in the game. */
export async function place(box: readonly number[]) {
  const before = globalThis.fetch; globalThis.fetch = (async (u: string) => { const f = `public/${u}`; return existsSync(f) ? { ok: true, json: async () => JSON.parse(readFileSync(f, 'utf8')) } : { ok: false, status: 404 }; }) as unknown as typeof fetch;
  const t = new Terrain(net, ''), s = net.chunkSize, had = new Set(net.chunks), keys: string[] = [];
  for (let i = Math.floor(box[0] / s); i <= Math.floor(box[2] / s); i++) for (let j = Math.floor(box[1] / s); j <= Math.floor(box[3] / s); j++) keys.push(`${i}_${j}`);
  for (const k of keys) await (had.has(k) ? t.load(k) : t.around(k));
  globalThis.fetch = before;
  const cells = [...t.cells.values()], data = cells.map((c) => c.data).filter((d): d is ChunkData => !!d), trees: Spot[] = [];
  for (const c of cells) if (c.data) { for (let i = 0; i + 1 < c.data.trees.length; i += 2) trees.push([c.data.trees[i], c.data.trees[i + 1]]); const l = canopyOf(c.data, c.i * s, c.j * s, s).trees; for (let i = 0; i < l.length; i += 4) if (l[i + 2] > 2) trees.push([l[i], l[i + 1]]); }
  const near = ([x, z]: Spot, by = 40): boolean => x > box[0] - by && x < box[2] + by && z > box[1] - by && z < box[3] + by;
  return {
    /** The map's own land, without the finer land and the cuttings of the game in it. */
    plain: (x: number, z: number): number => t.height(x, z) ?? 50,
    g: (x: number, z: number): number => land(x, z, t.height(x, z) ?? 50), roads: data.flatMap((c) => c.roads), buildings: data.flatMap((c) => c.buildings), trees: trees.filter((p) => near(p)), has: (k: string): boolean => had.has(k),
    rails: net.edges.filter((e) => !e.tunnel).flatMap((e) => e.y.map((_, i): Spot => [e.p[i * 2], e.p[i * 2 + 1]])).filter((p) => near(p)), stops: net.stops.map((q) => { const e = net.edges[q.edge], i = Math.round((q.s / e.length) * (e.y.length - 1)) * 2; return { name: q.name, at: [e.p[i], e.p[i + 1]] as Spot }; }).filter((q) => near(q.at)),
  };
}
export const drain = <T>(gen: Generator<void, T>): T => { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; };

/** The shortest way along lines that share their points, from the point nearest to `a` to the one nearest to `b`. */
export function route(lines: readonly (readonly Spot[])[], a: Spot, b: Spot): Spot[] {
  const at = new Map<string, Spot>(), to = new Map<string, string[]>(), key = ([x, z]: Spot): string => `${x.toFixed(1)}_${z.toFixed(1)}`;
  for (const l of lines) l.forEach((p, i) => { const k = key(p); at.set(k, p); if (!to.has(k)) to.set(k, []); if (i) { const q = key(l[i - 1]); to.get(k)!.push(q); to.get(q)!.push(k); } });
  const nearest = (p: Spot): string => [...at].reduce((m, [k, q]) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d < m[1] ? [k, d] as [string, number] : m; }, ['', Infinity] as [string, number])[0];
  const from = nearest(a), end = nearest(b), far = new Map([[from, 0]]), by = new Map<string, string>(), left = new Set(at.keys());
  for (;;) {
    let k = '', d = Infinity; for (const q of left) { const v = far.get(q) ?? Infinity; if (v < d) { d = v; k = q; } }
    if (!k || k === end) break; left.delete(k); const p = at.get(k)!;
    for (const q of to.get(k)!) { const r = at.get(q)!, v = d + Math.hypot(r[0] - p[0], r[1] - p[1]); if (v < (far.get(q) ?? Infinity)) { far.set(q, v); by.set(q, k); } }
  }
  const out = [at.get(end)!]; for (let k = end; k !== from;) { const p = by.get(k); if (!p) return []; out.unshift(at.get(p)!); k = p; } return out;
}
/** Somebody who walks along a way, among walls and the trunks of trees. Tells where they got to. */
export function walk(way: readonly Spot[], g: (x: number, z: number) => number, walls: readonly (readonly number[])[], trees: readonly Spot[]): { at: Spot; done: boolean; ys: number[] } {
  const ground = new CityGround(net, [], g), id = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  walls.forEach((w, i) => ground.walls.addShape(`wall${i}`, w, undefined, id)); for (const [x, z] of trees) ground.walls.addPost('tree', x, z, g(x, z), g(x, z) + 3);
  const w = new Walker(ground), yaw = (b: Spot): number => Math.atan2(-(b[0] - w.x), -(b[1] - w.z)), ys: number[] = []; w.place(way[0][0], g(...way[0]), way[0][1], 0);
  for (const b of way.slice(1)) { let t = 0; for (; t < 400 && Math.hypot(w.x - b[0], w.z - b[1]) > 0.6; t += 1 / 30) { w.yaw = yaw(b); w.step(1 / 30, { ahead: 1, side: 0, run: true }); ys.push(w.y); } if (t >= 400) return { at: [w.x, w.z], done: false, ys }; }
  return { at: [w.x, w.z], done: true, ys };
}
