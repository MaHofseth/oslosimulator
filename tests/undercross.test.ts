/** Where a tunnel and track in the open cross, one passes under the other with room between, and the tunnel is the one below. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { inside } from '../src/world/index2d';
import { Cutting } from '../src/world/metro/cutting';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
/** From the rails of the one to those of the other: a train, and the roof and the bed of the track over it. */
const ROOM = 5.6;
/** Past the points where two part the one goes down beside the other: they cross only further along than this from an end they share, or nearly share. */
const PART = 15;

interface Seg { e: number; k: number }
const CELL = 50, cells = new Map<string, Seg[]>(), at = (e: number, k: number): [number, number, number] => { const q = net.edges[e]; return [q.p[2 * k], q.p[2 * k + 1], q.y[k]]; };
net.edges.forEach((e, i) => {
  if (e.tunnel) return;
  for (let k = 1; k < e.y.length; k++) { const [x, z] = at(i, k), c = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!cells.has(c)) cells.set(c, []); cells.get(c)!.push({ e: i, k }); }
});
/** Every place where a tunnel and track in the open cross: x, z, the edges and the heights of their rails. */
function crossings(): { x: number; z: number; tunnel: number; open: number; low: number; high: number }[] {
  const out: ReturnType<typeof crossings> = [];
  net.edges.forEach((e, i) => {
    if (!e.tunnel) return;
    for (let k = 1; k < e.y.length; k++) {
      const [px, pz, py] = at(i, k - 1), [qx, qz, qy] = at(i, k), ux = qx - px, uz = qz - pz, ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of cells.get(`${ci + a},${cj + b}`) ?? []) {
        const [rx, rz, ry] = at(s.e, s.k - 1), [sx, sz, sy] = at(s.e, s.k), vx = sx - rx, vz = sz - rz, den = ux * vz - uz * vx; if (Math.abs(den) < 1e-9) continue;
        const t = ((rx - px) * vz - (rz - pz) * vx) / den, u = ((rx - px) * uz - (rz - pz) * ux) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const f = net.edges[s.e], x = px + ux * t, z = pz + uz * t, ends = [e, f].map((g) => [[g.p[0], g.p[1]], [g.p.at(-2)!, g.p.at(-1)!]]);
        if (ends[0].some((m) => ends[1].some((n) => Math.hypot(m[0] - n[0], m[1] - n[1]) < 5 && Math.hypot(m[0] - x, m[1] - z) < PART))) continue;
        out.push({ x, z, tunnel: i, open: s.e, low: py + (qy - py) * t, high: ry + (sy - ry) * u });
      }
    }
  });
  return out;
}
const all = crossings();

describe('tunnels under track in the open', () => {
  it('pass under it with room for a train and its roof, all over the network', () => {
    expect(all.length).toBeGreaterThan(20);
    expect(all.filter((c) => c.high - c.low < ROOM).map((c) => `tunnel ${c.tunnel} at ${c.low.toFixed(2)} m under edge ${c.open} at ${c.high.toFixed(2)} m, ${c.x.toFixed(0)},${c.z.toFixed(0)}`)).toEqual([]);
  });
  it('as the Ring does under Sognsvannsbanen by Berg, both its tracks, no steeper than 7 %', () => {
    const berg = all.filter((c) => c.x > 550 && c.x < 700 && c.z > -3640 && c.z < -3480), rings = [...new Set(berg.map((c) => c.tunnel))];
    expect(rings.length).toBe(2);
    for (const i of rings) { const e = net.edges[i], h = e.length / (e.y.length - 1), w = Math.max(1, Math.round(10 / h)); for (let k = w; k < e.y.length; k++) expect(Math.abs(e.y[k] - e.y[k - w]) / (w * h), `edge ${i} at sample ${k}`).toBeLessThan(0.0705); }
  });
});

describe('the land over the cuttings', () => {
  it('is cut away over the rails up to the border of a chunk from both sides, as by Berg', () => {
    const cutting = new Cutting(net), size = net.chunkSize, holes = new Map<string, number[][]>(), left: string[] = []; let border = 0;
    net.edges.forEach((e, i) => { for (let r = 0; r + 1 < (e.cut?.length ?? 0); r += 2) for (let k = e.cut![r] + 2; k < e.cut![r + 1] - 1; k++) for (const t of [0, 0.25, 0.5, 0.75]) {
      const x = e.p[2 * k] + (e.p[2 * k + 2] - e.p[2 * k]) * t, z = e.p[2 * k + 1] + (e.p[2 * k + 3] - e.p[2 * k + 1]) * t, off = Math.min(...[x, z].map((v) => Math.abs(v - Math.round(v / size) * size))); if (off > 6 || cutting.bridged(x, z, -1)) continue;
      const key = `${Math.floor(x / size)}_${Math.floor(z / size)}`; if (!holes.has(key)) holes.set(key, cutting.holes(key, size));
      border++; if (!holes.get(key)!.some((h) => inside(x, z, h))) left.push(`edge ${i} at ${x.toFixed(0)},${z.toFixed(0)}`);
    } });
    expect(border).toBeGreaterThan(20);
    expect([...new Set(left)]).toEqual([]);
  });
});

describe('the walls of the Ring down to its tunnel by Berg', () => {
  it('stand clear of every track, with no stub between its two where the cutting of one ends before the other\'s', () => {
    const cutting = new Cutting(net), near: string[] = []; let walls = 0;
    const at = new Map<string, { e: number; k: number }[]>(), cell = (x: number, z: number): string => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
    net.edges.forEach((e, i) => e.y.forEach((_, k) => { const c = cell(e.p[2 * k], e.p[2 * k + 1]); if (!at.has(c)) at.set(c, []); at.get(c)!.push({ e: i, k }); }));
    for (const list of cutting.sections.values()) for (const q of list) for (const [side, reach, wall] of [[-1, q.l, q.wl], [1, q.r, q.wr]] as const) {
      if (!wall || q.x < 450 || q.x > 600 || q.z < -3540 || q.z > -3380) continue; walls++;
      const x = q.x - q.dz * side * (reach + 0.15), z = q.z + q.dx * side * (reach + 0.15);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of at.get(cell(x + a * 10, z + b * 10)) ?? []) {
        const e = net.edges[s.e], ux = e.p[2 * s.k] - x, uz = e.p[2 * s.k + 1] - z; if (Math.abs(ux * q.dx + uz * q.dz) > 1.1) continue; // the sample beside it
        const off = Math.abs(uz * q.dx - ux * q.dz); if (off < 1.9) near.push(`edge ${q.edge} at ${x.toFixed(0)},${z.toFixed(0)}: ${off.toFixed(2)} m from edge ${s.e}`);
      }
    }
    expect(walls).toBeGreaterThan(70);
    expect(near).toEqual([]);
  });
});
