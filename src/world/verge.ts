/**
 * The banks beside the open metro and the tramways outside town, which nobody mows: high grass and weeds from the stones out to the first street,
 * path, hedge, fence or house, further where the land slopes than where it is flat. How far just there is a guess after pictures from the air, which show
 * a strip of its own colour along all these lines. No graphics: ground.ts paints it, and materials.ts has the shape of a tuft.
 */
import { CENTRE } from './ground';
import { inside } from './index2d';
import type { Tracks } from './tracks';
import type { ChunkData } from '../map';
import type { Forest } from './mesh';

/** From the middle of a track: where it begins, a step outwards, how far it goes on flat land and on a bank, metres; and how steep a bank is. */
const FROM = 3.5, STEP = 1.5, FLAT = 7.5, BANK = 26, STEEP = 0.13;
/** Tufts are drawn within so many metres, in squares of so many. */
const SEEN = 120, SQUARE = 100;
/** The high grass on one side of a track at one place: from the middle of the track, outwards, from and to so many metres. */
export interface Row { x: number; z: number; nx: number; nz: number; to: number }
export interface Land { height(x: number, z: number): number; street(x: number, z: number): boolean; house(x: number, z: number): boolean; /** Whether a tram's track lies on stones there, and not in a street or a lawn. */ stones?(x: number, z: number): boolean }

const hash = (a: number, b: number): number => { const v = Math.sin(a * 53.3 + b * 17.9) * 43758.5453; return v - Math.floor(v); };

/** The rows of the tracks in a chunk, 2 m apart. */
export function verge(tracks: Tracks, key: string, data: Pick<ChunkData, 'hedges' | 'roads'> | undefined, at: Land): Row[] {
  const out: Row[] = []; if (!data) return out;
  const lines = [...(data.hedges ?? []).map(({ p }) => ({ p, by: 0.4 })), ...data.roads.filter((r) => r.t === 'f').map(({ p, w }) => ({ p, by: w / 2 + 0.6 }))]
    .map(({ p, by }) => { const v = [0, 1].map((c) => p.filter((_, i) => i % 2 === c)); return { p, by, box: [Math.min(...v[0]) - by, Math.min(...v[1]) - by, Math.max(...v[0]) + by, Math.max(...v[1]) + by] }; });
  for (const { edge, from, to } of tracks.touching.get(key) ?? []) {
    const e = tracks.net.edges[edge]; if (e.tunnel || e.bridge || e.depot) continue;
    for (const side of [-1, 1]) {
      const list: { row: Row; bank: number }[] = [];
      for (let i = from; i <= to; i++) {
        const { x, z, y, dx, dz } = tracks.at(edge, i), nx = -dz * side, nz = dx * side, spot = (r: number): [number, number] => [x + nx * r, z + nz * r], row: Row = { x, z, nx, nz, to: 0 };
        list.push({ row, bank: 0 }); if ((!e.metro && (inside(x, z, CENTRE) || at.stones?.(x, z) === false)) || tracks.bank.within(x, z)) continue;
        // As far as it is free, and as far as the bank goes.
        let last = y - 0.4, high = 0, bank = 0;
        for (let next = FROM + STEP / 2; next < BANK; next += STEP) {
          const [u, v] = spot(next), h = at.height(u, v); high = high * 0.6 + (Math.abs(h - last) / STEP) * 0.4; last = h;
          if (!bank && next > FLAT && high < STEEP) bank = next - STEP;
          if (tracks.distance(u, v) < next - 0.6 || tracks.platform(u, v) < 1.5 || tracks.cutting.within(u, v, 0.5) || tracks.bank.within(u, v) || at.street(u, v) || at.house(u, v) || at.house(...spot(next + 5))) break;
          const [a, b] = spot(next - STEP); if (lines.some(({ p, by, box }) => crosses(p, by, box, a, b, u, v))) break;
          row.to = next;
        }
        list[list.length - 1].bank = bank || BANK;
      }
      // Where the slope is less for a few metres only, the grass goes on.
      list.forEach(({ row }, i) => { let far = 0; for (let k = Math.max(0, i - 8); k <= Math.min(list.length - 1, i + 8); k++) far = Math.max(far, list[k].bank - Math.abs(k - i) * 0.9); const to = Math.min(row.to, far) + (hash(row.x, row.z) - 0.5) * 0.9; if (row.to >= FROM && to >= FROM) out.push({ ...row, to }); });
    }
  }
  return out;
}
/** Whether the way from a to b crosses a line, or b lies closer to it than `by`. */
function crosses(p: readonly number[], by: number, [l, t, r, b]: readonly number[], ax: number, az: number, bx: number, bz: number): boolean {
  if (Math.max(ax, bx) < l || Math.min(ax, bx) > r || Math.max(az, bz) < t || Math.min(az, bz) > b) return false;
  const turn = (px: number, pz: number, qx: number, qz: number, x: number, z: number): boolean => (qx - px) * (z - pz) > (qz - pz) * (x - px);
  for (let i = 2; i < p.length; i += 2) { const [cx, cz, dx, dz] = [p[i - 2], p[i - 1], p[i], p[i + 1]], ux = dx - cx, uz = dz - cz, t = Math.max(0, Math.min(1, ((bx - cx) * ux + (bz - cz) * uz) / (ux * ux + uz * uz || 1))); if (Math.hypot(cx + ux * t - bx, cz + uz * t - bz) < by || (turn(ax, az, bx, bz, cx, cz) !== turn(ax, az, bx, bz, dx, dz) && turn(cx, cz, dx, dz, ax, az) !== turn(cx, cz, dx, dz, bx, bz))) return true; }
  return false;
}

/** What to paint, `share` of the way out: a piece for each row, wide enough to meet the next one where the track bends. By squares, as each tile paints its own. */
export function strips(rows: readonly Row[], share = 1): number[][][] {
  const by = new Map<string, number[][]>();
  for (const { x, z, nx, nz, to } of rows) {
    const k = `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`, far = 2.6 + (to - 2.6) * share, wide = 1.4 + far * 0.05, at = (r: number, a: number): [number, number] => [x + nx * r - nz * a, z + nz * r + nx * a];
    if (!by.has(k)) by.set(k, []); by.get(k)!.push([...at(2.6, -1.3), ...at(2.6, 1.3), ...at(far, wide), ...at(far, -wide)]);
  }
  return [...by.values()];
}

/** The tufts in the rows of a chunk whose corner is x0, z0: thick by the fence, thinner further out, in clumps of one kind. */
export function tufts(rows: readonly Row[], x0: number, z0: number, size: number, height: (x: number, z: number) => number, taken: (x: number, z: number) => boolean): Forest[] {
  const sets = new Map<string, { matrix: number[]; color: number[]; low: number; high: number }>();
  for (const row of rows) for (let r = FROM + 0.5; r < row.to - 0.2; r += STEP) {
    const q = hash(row.x + r, row.z), s = hash(row.z, row.x + r), off = r + (q - 0.5) * 1.1, x = row.x + row.nx * off + row.nz * (s - 0.5) * 1.8, z = row.z + row.nz * off - row.nx * (s - 0.5) * 1.8;
    const clump = 0.5 + 0.5 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) * Math.cos(z * 0.27 + Math.sin(x * 0.19) * 2); if (q > 0.62 + clump * 0.5) continue;
    if (x < x0 || z < z0 || x >= x0 + size || z >= z0 + size || taken(x, z)) continue;
    const k = `${Math.floor(x / SQUARE)}_${Math.floor(z / SQUARE)}`, y = height(x, z); let set = sets.get(k); if (!set) sets.set(k, set = { matrix: [], color: [], low: y, high: y });
    const up = (0.4 + 0.6 * s * (0.4 + clump)) * (off < 4.6 ? 0.6 : 1), wide = 0.75 + q * 0.6, c = Math.cos(s * 6.28) * wide, d = Math.sin(s * 6.28) * wide, dry = 0.86 + clump * 0.24;
    set.matrix.push(c, 0, -d, 0, 0, up, 0, 0, d, 0, c, 0, x - x0, y - 0.06, z - z0, 1); set.color.push(dry * (0.86 + 0.24 * q), dry, dry * 0.9);
    set.low = Math.min(set.low, y); set.high = Math.max(set.high, y);
  }
  return [...sets].map(([k, { matrix, color, low, high }]) => { const [i, j] = k.split('_').map(Number); return { matrix: new Float32Array(matrix), color: new Float32Array(color), kind: 'tuft' as const, near: SEEN, sphere: [(i + 0.5) * SQUARE - x0, (low + high) / 2, (j + 0.5) * SQUARE - z0, Math.hypot(SQUARE * 0.71, (high - low) / 2) + 1] as [number, number, number, number] }; });
}
