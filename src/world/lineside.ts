/**
 * Fences along the metro's open tracks. Wherever a train takes its current from a rail beside the track the line is fenced off, but just where the
 * fences stand is a guess: OpenStreetMap has them in some places only, and there its own are kept. No graphics: gardens.ts draws them.
 */
import type { ChunkData } from '../map';
import type { Tracks } from './tracks';

/** So far from the middle of the nearest track, how high, how far from a fence, hedge or wall of the map, and how far above or under the rails at most. */
const OFF = 4.3, HIGH = 1.5, OWN = 5, BANK = 1.7, LEAST = 5;
export interface Ground { height(x: number, z: number): number; street(x: number, z: number): boolean; house(x: number, z: number): boolean }

/** The fences of the track in and just outside a chunk (gardens.ts draws what lies in it), as `hedges` in src/map.ts. */
export function fences(tracks: Tracks, key: string, data: Pick<ChunkData, 'roads' | 'hedges'> | undefined, at: Ground): { p: number[]; h: number; k: 4 }[] {
  const out: { p: number[]; h: number; k: 4 }[] = [], runs = (tracks.touching.get(key) ?? []).filter(({ edge }) => { const e = tracks.net.edges[edge]; return e.third && !e.tunnel && !e.bridge && !e.depot; });
  between(tracks, key, at, out);
  if (!runs.length || !data) return out;
  const lines = [...(data.hedges ?? []).map(({ p }) => ({ p, by: OWN })), ...data.roads.map(({ p, w }) => ({ p, by: w / 2 + 0.7 }))].map((l) => ({ ...l, box: box(l.p, l.by) }));
  for (const { edge, from, to } of runs) for (const side of [-1, 1]) {
    let run: number[] | undefined;
    for (let i = from; i <= to; i++) {
      const a = tracks.at(edge, i), x = a.x - a.dz * OFF * side, z = a.z + a.dx * OFF * side;
      const free = tracks.distance(x, z) > OFF - 0.25 && tracks.platform(x, z) > 2 && !tracks.cutting.within(x, z, 1.5) && Math.abs(at.height(x, z) - a.y) < BANK && !at.street(x, z) && !at.house(x, z)
        && !lines.some(({ p, by, box: [l, t, r, b] }) => x > l && x < r && z > t && z < b && beside(p, x, z, by));
      if (!free) { run = undefined; continue; }
      if (run) run.push(x, z); else out.push({ p: run = [x, z], h: HIGH, k: 4 });
    }
  }
  return out.filter(({ p }) => p.length >= LEAST * 2);
}
/** The trams' own tracks beside the metro's, at Jar and Bekkestua, with a fence between them wherever it leaves room for both (photographs, 2014 to 2016): so far from the trams' at the least, and from the metro's. */
const TRAMS = 1.7, METRO = 2.05, NEAR = 7;
/** The same from the trams' where they lie on a bank: past the foot of it. */
const FOOT = 2.9;
export function between(tracks: Tracks, key: string, at: Ground, out: { p: number[]; h: number; k: 4 }[]): void {
  const { edges } = tracks.net;
  for (const { edge, from, to } of tracks.touching.get(key) ?? []) {
    const e = edges[edge]; if (!e.metro || e.third || e.tunnel || e.bridge) continue;
    for (const side of [-1, 1]) {
      let run: number[] | undefined;
      for (let i = from; i <= to; i++) {
        const a = tracks.at(edge, i), off = tracks.alongside(a, side as 1 | -1, edge, NEAR), least = tracks.bank.within(a.x, a.z) ? FOOT : TRAMS, o = off && off.d >= least + METRO ? Math.max(least, off.d / 2 - 0.15) : undefined;
        const x = a.x - a.dz * (o ?? 0) * side, z = a.z + a.dx * (o ?? 0) * side;
        // Not where another track is nearer, on a platform, or in a bridge's pier.
        if (o === undefined || !edges[off!.edge].third || tracks.distance(x, z) < TRAMS - 0.05 || tracks.platform(x, z) < 1.6 || at.house(x, z)) { run = undefined; continue; }
        if (run) run.push(x, z); else out.push({ p: run = [x, z], h: HIGH, k: 4 });
      }
    }
  }
}
const box = (p: readonly number[], by: number): [number, number, number, number] => { const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i] - by); b[1] = Math.min(b[1], p[i + 1] - by); b[2] = Math.max(b[2], p[i] + by); b[3] = Math.max(b[3], p[i + 1] + by); } return b; };
function beside(p: readonly number[], x: number, z: number, by: number): boolean {
  for (let i = 2; i < p.length; i += 2) { const ux = p[i] - p[i - 2], uz = p[i + 1] - p[i - 1], t = Math.max(0, Math.min(1, ((x - p[i - 2]) * ux + (z - p[i - 1]) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(p[i - 2] + ux * t - x, p[i - 1] + uz * t - z) < by) return true; }
  return false;
}
