/**
 * Raised sidewalks with kerbs of granite along the streets of the built-up town. The terrain stays as it is: they lie on top.
 * Streets come from the map as lines with widths. The edge of all of them together is worked out, its corners are rounded, and
 * a strip is laid along it as wide as houses, rails, platforms and other streets leave room for. No graphics in here.
 */
import type { NetworkData } from '../map';
import { bare, sill } from './sidewalks/places';
import { FALL, OVER, type Strip } from './sidewalks/walks';
import { plainOf } from './plain';
import type { Platform, Tracks as Rails } from './stops/layout';
import { carried } from './decks';
import { kerbed } from './street/roads';
import type { Cell } from './terrain';
import type { Tracks } from './tracks';

/** Heights over the street: the kerb, where it is lowered, and along the walls of hand-made houses, whose doors know nothing of it. */
export const KERB = 0.12, LOW = 0.02, SILL = 0.03;
const WIDE = 2.7, MOST = 5, LEAST = 0.55, ROUND = 4.5; // metres: usual width, up to a house that stands back, and the radius of corners
/** Between two streets, as between the halves of one: so wide is an island at most, and so far from kerb to kerb it is paved all over. Wider or green ones have a rim of stone. */
const ISLAND = 13, SOLID = 7, BORDER = 0.7;
/** Below this there is no island beside a place where there is no room for one at all. */
const THIN = 2.2;
/** Metres: the squares in which scraps of ground are looked for, and how many of them to each side make a place broad enough to be kept. */
const NET = 0.3, BROAD = 3;
const HALO = 45, REACH = 12, STEP = 2.5, GRID = 10, CELL = 10;
/** From the middle of any track, and from the side of a tram on it. */
export const RAILS = 2.1, TRAM = 0.35;
/** So wide, to each side, is the street that rails take with them. */
const BAND = RAILS + 0.15;

/** A place along a kerb. `n` points away from the street, `r0` and `r1` say where the strip begins and ends. */
interface Sample { x: number; z: number; nx: number; nz: number; s: number; r0: number; r1: number; on: boolean; hard: boolean; h: number; k: number; wall: number; /** How high its back may be. */ top: number; /** To another street close by that asphalt goes on to. */ seam: number; /** Of the place after a corner that was cut off: the points of the old edge between. */ tip?: number[] }
type Seg = [ax: number, az: number, bx: number, bz: number, ...rest: number[]];
interface Crossing { s: number; half: number; drive: boolean }
/** What the painter needs: ground that turns into street, and the line of the kerb with how raised it is. */
export interface Laid { /** Places between two streets so close to each other that asphalt goes on from one to the other. */ seams: [number, number][]; strips: Strip[]; street: number[][]; kerbs: number[][]; /** Pieces of the neighbours' strips by the border, which may reach over it. */ over: Strip[]; /** Zebra crossings, from kerb to kerb. */ zebra: number[][] }

/** Line segments by the squares they run through. */
class Net {
  private readonly cells = new Map<number, number[]>(); private readonly seen: number[] = []; private turn = 0;
  constructor(readonly list: Seg[], pad = 0) {
    list.forEach((g, n) => {
      this.seen.push(0);
      const l = Math.hypot(g[2] - g[0], g[3] - g[1]), steps = Math.max(1, Math.ceil(l / (CELL / 2))), done = new Set<number>();
      for (let i = 0; i <= steps; i++) { const x = g[0] + ((g[2] - g[0]) * i) / steps, z = g[1] + ((g[3] - g[1]) * i) / steps; for (let a = Math.floor((x - pad - 1) / CELL); a * CELL <= x + pad + 1; a++) for (let b = Math.floor((z - pad - 1) / CELL); b * CELL <= z + pad + 1; b++) done.add(a * 100003 + b); }
      for (const k of done) { const c = this.cells.get(k); if (c) c.push(n); else this.cells.set(k, [n]); }
    });
  }
  near(x0: number, z0: number, x1: number, z1: number, f: (g: Seg, n: number) => void): void {
    const turn = ++this.turn;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (const n of this.cells.get(i * 100003 + j) ?? []) if (this.seen[n] !== turn) { this.seen[n] = turn; f(this.list[n], n); }
  }
}

/** A piece of street as a shape without dents, with round ends. Its inside is to the left of every side. */
function shape([ax, az, bx, bz, half]: Seg): number[] {
  const l = Math.hypot(bx - ax, bz - az), t = Math.atan2(bz - az, bx - ax), n = half > 6 ? 14 : 6, out: number[] = [];
  if (!l) return out;
  for (const [x, z, from] of [[ax, az, t + Math.PI / 2], [bx, bz, t - Math.PI / 2]]) for (let i = 0; i <= n; i++) { const a = from + (Math.PI * i) / n; out.push(x + Math.cos(a) * half, z + Math.sin(a) * half); }
  return out;
}

const away = ([ax, az, bx, bz]: Seg, x: number, z: number): number => { const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(ax + ux * t - x, az + uz * t - z); };

/** The parts of a line that lie on a street. */
function over(p: readonly number[], all: Seg[]): number[][] {
  const xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const streets = all.filter(([ax, az, bx, bz, h]) => Math.min(ax, bx) - h < x1 && Math.max(ax, bx) + h > x0 && Math.min(az, bz) - h < z1 && Math.max(az, bz) + h > z0);
  const out: number[][] = [], on = (x: number, z: number): boolean => streets.some((g) => away(g, x, z) < g[4] - 0.05); let run: number[] | undefined;
  for (let i = 3; i < p.length; i += 2) {
    const dx = p[i - 1] - p[i - 3], dz = p[i] - p[i - 2], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let k = 0; k < n; k++) {
      const at = (f: number): [number, number] => [p[i - 3] + (dx * f) / n, p[i - 2] + (dz * f) / n];
      if (!on(...at(k + 0.5))) { run = undefined; continue; }
      if (!run) out.push((run = [...at(k)])); else if (k) run.length -= 2;
      run.push(...at(k + 1));
    }
  }
  return out;
}

/** The outer edge of all streets together, as lines with the street to their left. */
function edges(streets: Seg[]): number[][] {
  const shapes = streets.map(shape), boxes = streets.map(([ax, az, bx, bz, h]) => [Math.min(ax, bx) - h, Math.min(az, bz) - h, Math.max(ax, bx) + h, Math.max(az, bz) + h]), net = new Net(streets, Math.max(6, ...streets.map((s) => s[4])) + 1), pieces: Seg[] = [];
  shapes.forEach((p, i) => {
    const x0 = Math.min(streets[i][0], streets[i][2]), x1 = Math.max(streets[i][0], streets[i][2]), z0 = Math.min(streets[i][1], streets[i][3]), z1 = Math.max(streets[i][1], streets[i][3]), others: number[] = [];
    const h = streets[i][4];
    net.near(x0 - h, z0 - h, x1 + h, z1 + h, (_, n) => { if (n !== i) others.push(n); });
    for (let k = 0; k < p.length; k += 2) {
      const ax = p[k], az = p[k + 1], bx = p[(k + 2) % p.length], bz = p[(k + 3) % p.length], dx = bx - ax, dz = bz - az;
      if (Math.hypot(dx, dz) < 1e-4) continue;
      let open: number[] = [0, 1];
      for (const n of others) {
        const q0 = boxes[n]; if (q0[0] > Math.max(ax, bx) || q0[2] < Math.min(ax, bx) || q0[1] > Math.max(az, bz) || q0[3] < Math.min(az, bz)) continue;
        const q = shapes[n], slack = n < i ? -1e-5 : 1e-5; // of two edges in the same place, one is kept
        let t0 = 0, t1 = 1;
        for (let m = 0; m < q.length && t0 < t1; m += 2) {
          const cx = q[m], cz = q[m + 1], ex = q[(m + 2) % q.length] - cx, ez = q[(m + 3) % q.length] - cz, l = Math.hypot(ex, ez);
          if (l < 1e-9) continue;
          const d = (ex * (az - cz) - ez * (ax - cx)) / l - slack, e = (ex * dz - ez * dx) / l;
          if (Math.abs(e) < 1e-9) { if (d <= 0) t1 = -1; } else if (e > 0) t0 = Math.max(t0, -d / e); else t1 = Math.min(t1, -d / e);
        }
        if (t1 <= t0) continue;
        const left: number[] = [];
        for (let m = 0; m < open.length; m += 2) { if (open[m] < t0) left.push(open[m], Math.min(open[m + 1], t0)); if (open[m + 1] > t1) left.push(Math.max(open[m], t1), open[m + 1]); }
        open = left;
        if (!open.length) break;
      }
      for (let m = 0; m < open.length; m += 2) if ((open[m + 1] - open[m]) * Math.hypot(dx, dz) > 1e-3) pieces.push([ax + dx * open[m], az + dz * open[m], ax + dx * open[m + 1], az + dz * open[m + 1]]);
    }
  });
  // Joined where one ends and the next begins.
  const T = 0.05, at = (x: number, z: number): number => Math.floor(x / T) * 1e7 + Math.floor(z / T), starts = new Map<number, number[]>(), used = new Uint8Array(pieces.length), fed = new Uint8Array(pieces.length);
  pieces.forEach((p, i) => { const k = at(p[0], p[1]), l = starts.get(k); if (l) l.push(i); else starts.set(k, [i]); });
  const next = pieces.map(([, , x, z], i) => {
    let best = -1, d = T;
    for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) for (const j of starts.get(at(x + a, z + b)) ?? []) { const e = Math.hypot(pieces[j][0] - x, pieces[j][1] - z); if (j !== i && e < d) { d = e; best = j; } }
    if (best >= 0) fed[best] = 1;
    return best;
  });
  const lines: number[][] = [];
  for (const loose of [true, false]) for (let i = 0; i < pieces.length; i++) if (!used[i] && (!loose || !fed[i])) {
    const line = [pieces[i][0], pieces[i][1]];
    for (let j = i; j >= 0 && !used[j]; j = next[j]) { used[j] = 1; line.push(pieces[j][2], pieces[j][3]); }
    lines.push(line);
  }
  return lines;
}

/** Leaves out points that hardly matter. */
function thin(p: number[], least: number): number[] {
  const keep = new Uint8Array(p.length / 2); keep[0] = keep[keep.length - 1] = 1;
  const split = (a: number, b: number): void => {
    let far = least, at = -1; const ux = p[b * 2] - p[a * 2], uz = p[b * 2 + 1] - p[a * 2 + 1], l = ux * ux + uz * uz;
    for (let i = a + 1; i < b; i++) { const x = p[i * 2] - p[a * 2], z = p[i * 2 + 1] - p[a * 2 + 1], t = l ? Math.max(0, Math.min(1, (x * ux + z * uz) / l)) : 0, d = Math.hypot(x - ux * t, z - uz * t); if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; split(a, at); split(at, b); }
  };
  split(0, keep.length - 1);
  return p.filter((_, i) => keep[i >> 1]);
}

/** Corners of the blocks are rounded as kerbs are, which gives some ground to the street. */
function round(p: number[], street: number[][]): number[] {
  const n = p.length / 2, closed = Math.hypot(p[0] - p[n * 2 - 2], p[1] - p[n * 2 - 1]) < 0.06, out: number[] = [], m = closed ? n - 1 : n;
  for (let i = 0; i < m; i++) {
    const [x, z] = [p[i * 2], p[i * 2 + 1]];
    if (!closed && (!i || i === m - 1)) { out.push(x, z); continue; }
    const a = (i + m - 1) % m, b = (i + 1) % m, ux = x - p[a * 2], uz = z - p[a * 2 + 1], vx = p[b * 2] - x, vz = p[b * 2 + 1] - z, lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz); // below 0: round the corner of a block, with the street to the left
    if (turn > -0.3 || lu < 0.1 || lv < 0.1) { out.push(x, z); continue; }
    const half = Math.min(-turn, 2.6) / 2, t = Math.min(ROUND * Math.tan(half), lu * 0.48, lv * 0.48), r = t / Math.tan(half);
    const ax = x - (ux / lu) * t, az = z - (uz / lu) * t, cx = ax + (uz / lu) * r, cz = az - (ux / lu) * r, steps = Math.max(2, Math.ceil(-turn / 0.3)), arc: number[] = [];
    const from = Math.atan2(az - cz, ax - cx);
    for (let k = 0; k <= steps; k++) { const w = from + (turn * k) / steps; arc.push(cx + Math.cos(w) * r, cz + Math.sin(w) * r); }
    street.push([x, z, ...arc]); out.push(...arc);
  }
  if (closed) out.push(out[0], out[1]);
  return out;
}

export interface Town {
  size: number;
  cells: ReadonlyMap<string, Cell>;
  /** Tracks at street level, as pieces of line. */
  lines: readonly Seg[];
  /** Outlines of houses with models of their own. */
  halls: readonly number[][];
  /** Outlines of the platforms. */
  platforms: readonly number[][];
  depots: readonly number[][];
  tracks: Pick<Tracks, 'distance'>;
  rails: Pick<Rails, 'near'>;
  /** Cubic metres of houses to the square metre. */
  density: (x: number, z: number) => number;
  height: (x: number, z: number) => number;
}

/** What does not change while the game runs. */
export function plots(net: NetworkData, platforms: readonly Pick<Platform, 'runs' | 'items'>[]): Pick<Town, 'lines' | 'halls' | 'platforms' | 'depots'> {
  const outlines = platforms.flatMap((p) => [
    ...p.runs.filter((r) => r.length > 1).flatMap((r) => r.slice(1).map((b, i) => { const a = r[i]; return [[a, a.e], [b, b.e], [b, b.w], [a, a.w]].flatMap(([s, q]) => { const { x, z, nx, nz } = s as typeof a; return [x + nx * (q as number), z + nz * (q as number)]; }); })),
    ...p.items.filter((i) => i.house).map((i) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => { const r = i.r + (a * i.across) / 2, q = (b * i.along) / 2; return [i.x + i.nx * r + i.tx * q, i.z + i.nz * r + i.tz * q]; })),
  ]);
  const lines: Seg[] = [];
  for (const e of net.edges) if (!e.tunnel && !e.bridge) { const p = thin(e.p, 0.04); for (let i = 3; i < p.length; i += 2) { const n = Math.ceil(Math.hypot(p[i - 1] - p[i - 3], p[i] - p[i - 2]) / 12); for (let k = 0; k < n; k++) lines.push([k, k + 1].flatMap((f) => [p[i - 3] + ((p[i - 1] - p[i - 3]) * f) / n, p[i - 2] + ((p[i] - p[i - 2]) * f) / n]) as unknown as Seg); } }
  return { lines, halls: [...net.depots.flatMap((d) => d.buildings.map((b) => b.p)), ...(net.landmarks ?? []).map((l) => l.p)], platforms: outlines, depots: net.depots.flatMap((d) => (d.area ? [d.area] : [])) };
}

export function sidewalks(key: string, t: Town): Laid {
  const [ci, cj] = key.split('_').map(Number), { size } = t, x0 = ci * size, z0 = cj * size, streets: Seg[] = [], ways: Seg[] = [], walls: Seg[] = [], out: Laid = { seams: [], strips: [], street: [], kerbs: [], over: [], zebra: [] };
  const close = (ax: number, az: number, bx: number, bz: number, by = HALO): boolean => Math.max(ax, bx) > x0 - by && Math.min(ax, bx) < x0 + size + by && Math.max(az, bz) > z0 - by && Math.min(az, bz) < z0 + size + by;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const c = t.cells.get(`${ci + a}_${cj + b}`);
    if (!c?.data) continue;
    // A street is in every chunk it touches, so each gives what lies in its own square, and in those beside it that are not on the map.
    const squares = [[0, 0]]; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if ((u || v) && !t.cells.get(`${c.i + u}_${c.j + v}`)?.data) squares.push([u, v]);
    for (const r of c.data.roads) for (let i = 3; i < r.p.length; i += 2) for (const [u, v] of squares) {
      const g = cut(r.p[i - 3], r.p[i - 2], r.p[i - 1], r.p[i], (c.i + u) * size, (c.j + v) * size, size);
      if (!g || !close(g[0], g[1], g[2], g[3])) continue;
      if (kerbed(r)) streets.push([...g, r.w / 2]); else ways.push([...g, r.w / 2, r.t === 'r' ? 1 : 0]);
    }
    // The streets of the town away from the lines have no kerbs of their own, but where one meets a street that has, its kerb goes down.
    for (const r of plainOf(c.data, c.i * size, c.j * size).roads) for (let i = 3; i < r.p.length; i += 2) if (close(r.p[i - 3], r.p[i - 2], r.p[i - 1], r.p[i])) ways.push([r.p[i - 3], r.p[i - 2], r.p[i - 1], r.p[i], r.w / 2, r.t === 'r' ? 1 : 0]);
    for (const h of c.data.buildings) ring(h.p, 0);
  }
  function ring(p: readonly number[], own: number, n = 0): void { if (close(p[0], p[1], p[0], p[1], 250)) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (close(p[j], p[j + 1], p[i], p[i + 1], 20)) walls.push([p[j], p[j + 1], p[i], p[i + 1], own, n]); }
  if (!streets.length) return out;
  // Rails that run along the side of a street belong to it, so that its edge goes round them as smoothly as round everything else.
  const roads = new Net(streets.slice(), 1 + Math.max(...streets.map((g) => g[4])) + BAND);
  for (const [ax, az, bx, bz] of t.lines) if (close(ax, az, bx, bz)) {
    const x = (ax + bx) / 2, z = (az + bz) / 2; let gap = Infinity;
    roads.near(x, z, x, z, (g) => { gap = Math.min(gap, away(g, x, z) - g[4]); });
    if (gap > -BAND && gap < BAND + LEAST) { streets.push([ax, az, bx, bz, BAND]); out.street.push(shape([ax, az, bx, bz, BAND])); }
  }
  for (const c of t.cells.get(key)?.data?.roads ?? []) if (c.t === 'x' && !c.u) out.zebra.push(...over(c.p, streets));
  const greens = [...t.cells.values()].filter((c) => Math.abs(c.i - ci) < 2 && Math.abs(c.j - cj) < 2).flatMap((c) => c.data?.areas.filter((a) => (a.t === 'g' || a.t === 'f') && a.p.length > 5) ?? []).map(({ p }) => ({ p, box: [0, 1].flatMap((o) => { const v = p.filter((_, i) => i % 2 === o); return [Math.min(...v), Math.max(...v)]; }) }));
  const green = (x: number, z: number): boolean => greens.some(({ p, box }) => x > box[0] && x < box[1] && z > box[2] && z < box[3] && within(x, z, p));
  for (const h of t.halls) ring(h, 1);
  for (const d of t.depots) ring(d, 2);
  t.platforms.forEach((p, n) => ring(p, 3, n));
  const lines = edges(streets).map((l) => { const bends: number[][] = []; return { line: round(thin(l, 0.06), bends), bends }; }), crossings = new Net(ways);
  const kerbs: Seg[] = []; for (const { line: l } of lines) for (let i = 3; i < l.length; i += 2) kerbs.push([l[i - 3], l[i - 2], l[i - 1], l[i]]);
  const wall = new Net(walls), kerb = new Net(kerbs), paved = new Net(streets, Math.max(...streets.map((g) => g[4])));

  for (const { line, bends } of lines) {
    const list = sample(line, crossings);
    if (list.length < 3) continue;
    // Measured every other metre and at every bend; the places between have the least of both sides.
    const last = list.length - 1, keys = [0]; for (let i = 1; i < last; i++) { const p = list[i], q = list[keys[keys.length - 1]]; if (p.s - q.s > 1.9 || p.nx * q.nx + p.nz * q.nz < 0.97) keys.push(i); } keys.push(last);
    keys.forEach((i, n) => {
      const j = keys[n - 1] ?? i, p = list[i], q = list[j]; room(p, Math.max(p.s - q.s, list[keys[n + 1] ?? i].s - p.s) + 0.1);
      for (let m = j + 1; m < i; m++) Object.assign(list[m], { r0: Math.max(p.r0, q.r0), r1: Math.min(p.r1, q.r1), on: p.on && q.on, hard: p.hard || q.hard, wall: Math.min(p.wall, q.wall), top: Math.min(p.top, q.top) });
    });
    for (const p of list) if (p.top < KERB) { p.k = Math.min(p.k, p.top); if (p.top < SILL) p.h = Math.min(p.h, 0.08); }
    // Two streets that draw close grow into one before the strip between them is too narrow for its kerbs.
    for (const way of [1, -1]) { let since = Infinity; for (let i = way > 0 ? 0 : list.length - 1; i >= 0 && i < list.length; i += way) { const p = list[i], q = list[i - way]; if (p.seam && p.seam < 2 * LEAST) since = 0; else if (q) since += Math.abs(p.s - q.s); if (p.seam && p.seam < THIN && since < 9) p.on = false; } }
    for (let i = 0, last = -1; i < list.length; i++) if (list[i].seam) { if (last >= 0 && i - last > 1 && list[i].s - list[last].s < 7 && list.slice(last + 1, i).every((p) => !p.on)) for (let k = last + 1; k < i; k++) list[k].seam = Math.max(list[last].seam, list[i].seam); last = i; }
    settle(list);
    list.forEach((p, i) => { // where no kerb has room on a narrow island there is asphalt, no scraps of ground
      const q = list[i + 1]; if (!q?.seam || !p.seam || (p.on && q.on) || !close(p.x, p.z, q.x, q.z, 10)) return;
      const least = p.on || q.on ? Math.min(p.seam, q.seam) : Infinity, a = Math.min(p.seam, least) + 0.15, b = Math.min(q.seam, least) + 0.15; out.street.push([p.x, p.z, q.x, q.z, q.x + q.nx * b, q.z + q.nz * b, p.x + p.nx * a, p.z + p.nz * a]);
      if (!p.on) out.seams.push([p.x, p.z]); if (!p.on && !q.on) out.seams.push([(p.x + q.x) / 2, (p.z + q.z) / 2]);
    });
    const before = out.street.length;
    tips(list);
    bevel(list);
    lay(list);
    scraps(list, before);
    // A corner becomes street where the kerb goes round it, and where there is none, too, or its tip would stick out into the street: but for lawns and what is paved by hand.
    for (const b of bends) { const m = 2 + ((b.length - 2) >> 2 << 1); if (list.some((p) => p.on && Math.abs(p.x - b[m]) < 0.3 && Math.abs(p.z - b[m + 1]) < 0.3) || !(green(b[m], b[m + 1]) || bare(b[m], b[m + 1], t.height))) out.street.push(grown(b)); }
  }
  return out;

  /** Places along an edge: every other metre, at bends, where a crossing begins and ends, and where the triangles of the ground meet. */
  function sample(l: number[], net: Net): Sample[] {
    const list: Sample[] = [], cross: Crossing[] = []; let s = 0;
    for (let i = 3; i < l.length; i += 2) {
      const ax = l[i - 3], az = l[i - 2], dx = l[i - 1] - ax, dz = l[i] - az, len = Math.hypot(dx, dz);
      if (len > 1e-3) net.near(Math.min(ax, ax + dx) - 1, Math.min(az, az + dz) - 1, Math.max(ax, ax + dx) + 1, Math.max(az, az + dz) + 1, ([px, pz, qx, qz, half, drive]) => {
        const ux = qx - px, uz = qz - pz, det = dx * uz - dz * ux, lu = Math.hypot(ux, uz), sin = Math.abs(det) / (len * lu);
        if (sin < 0.4) return; // along the street, not over it
        const u = ((px - ax) * uz - (pz - az) * ux) / det, v = ((px - ax) * dz - (pz - az) * dx) / det;
        if (u >= -1e-6 && u <= 1 + 1e-6 && v >= -0.4 / lu && v <= 1 + 0.4 / lu) cross.push({ s: s + u * len, half: Math.min(half / sin, 5), drive: !!drive });
      });
      s += len;
    }
    const extra = cross.flatMap((c) => [c.s - c.half - RAMP, c.s - c.half, c.s + c.half, c.s + c.half + RAMP]).sort((a, b) => a - b);
    s = 0; let e = 0, px = 0, pz = 0;
    for (let i = 3; i < l.length; i += 2) {
      const ax = l[i - 3], az = l[i - 2], dx = l[i - 1] - ax, dz = l[i] - az, len = Math.hypot(dx, dz);
      if (len < 1e-3) continue;
      const cuts = [0], n = Math.ceil(len / STEP); for (let k = 1; k < n; k++) cuts.push((len * k) / n);
      for (const [p, d] of [[ax, dx], [az, dz], [ax + az, dx + dz]]) if (Math.abs(d) > 1e-6) for (let g = Math.ceil(Math.min(p, p + d) / GRID); g * GRID < Math.max(p, p + d); g++) cuts.push(((g * GRID - p) / d) * len);
      while (e < extra.length && extra[e] < s) e++;
      for (; e < extra.length && extra[e] < s + len; e++) cuts.push(extra[e] - s);
      cuts.sort((a, b) => a - b);
      const nx = dz / len, nz = -dx / len; let last = -1;
      for (const c of cuts) {
        if (c - last < 0.12 && last >= 0 && !border(ax + (dx * c) / len, size) && !border(az + (dz * c) / len, size)) continue;
        last = c;
        // At a bend the way out is halfway between those of the two sides.
        const bend = !c && list.length, mx = bend ? nx + px : nx, mz = bend ? nz + pz : nz, m = Math.hypot(mx, mz) || 1;
        list.push(one(ax + (dx * c) / len, az + (dz * c) / len, mx / m, mz / m, s + c));
      }
      px = nx; pz = nz; s += len;
    }
    const a = list[0], z = list[list.length - 1], shut = Math.hypot(l[0] - l[l.length - 2], l[1] - l[l.length - 1]) < 0.06;
    if (a && z) {
      const [ex, ez] = [l[l.length - 2], l[l.length - 1]];
      if (shut) { const mx = px + a.nx, mz = pz + a.nz, m = Math.hypot(mx, mz) || 1; a.nx = mx / m; a.nz = mz / m; }
      list.push(one(ex, ez, shut ? a.nx : px, shut ? a.nz : pz, s));
    }
    for (const c of cross) for (const at of shut ? [c.s, c.s + s, c.s - s] : [c.s]) {
      let i = 0; for (let j = list.length; i < j;) { const m = (i + j) >> 1; if (list[m].s < at - c.half - RAMP) i = m + 1; else j = m; }
      for (; i < list.length; i++) {
        const p = list[i], d = Math.abs(p.s - at) - c.half; if (d > RAMP + 1e-6) break;
        const up = Math.max(0, d / RAMP); p.h = Math.min(p.h, LOW + (KERB - LOW) * up); if (c.drive) p.k = Math.min(p.k, 0.05 + (KERB - 0.05) * up);
      }
    }
    return list;
  }

  function inStreet(x: number, z: number): boolean { let hit = false; paved.near(x, z, x, z, (g) => { hit ||= away(g, x, z) < g[4] - 0.04; }); return hit; }

  /** Says whether a place near (x, z), where `n` points away from the street, is in the way of a tram. */
  function swept(x: number, z: number, nx: number, nz: number, y: number): (px: number, pz: number) => boolean {
    const near = t.rails.near(x + nx * 1.5, z + nz * 1.5, y, 6), swing = TRAM + 0.25 + Math.min(0.3, 7 * near.turn(x, z, 7)); // `gap` is for the SL18, and the long ends of the SL95 swing out further in a bend
    return (px, pz) => { const d = near.distance(px, pz); return d < RAILS + 0.1 || (d < 5.8 && [0, -1, 1].some((f) => near.gap(px - nz * f, pz + nx * f) < swing)); };
  }

  /** How much room there is at a place, with all that stands within `by` metres along the street. */
  function room(p: Sample, by: number): void {
    const d = t.density(p.x, p.z);
    if (!close(p.x, p.z, p.x, p.z, 26) || t.depots.some((d) => within(p.x, p.z, d))) { p.hard = true; return; }
    const rural = d < 0.5;
    let house = REACH, own = false, from = 0, to = MOST, other = Infinity, bank = false; const { x, z, nx, nz } = p, spans = new Map<number, [number, number]>(), mx = x + nx * REACH, mz = z + nz * REACH;
    /** Where between `lo` and `hi` a segment lies in front of the place. */
    const meet = (g: Seg, f: (lo: number, hi: number) => void): void => {
      let a = (g[0] - x) * -nz + (g[1] - z) * nx, r = (g[0] - x) * nx + (g[1] - z) * nz, b = (g[2] - x) * -nz + (g[3] - z) * nx, q = (g[2] - x) * nx + (g[3] - z) * nz;
      if (a > b) [a, b, r, q] = [b, a, q, r];
      if (a > by || b < -by) return;
      const w = b - a > 1e-6 ? (q - r) / (b - a) : 0, u = a < -by ? r + w * (-by - a) : r, v = b > by ? q - w * (b - by) : q;
      f(Math.min(u, v), Math.max(u, v));
    };
    const x2 = Math.max(x, mx) + by, x1 = Math.min(x, mx) - by, z2 = Math.max(z, mz) + by, z1 = Math.min(z, mz) - by;
    kerb.near(x1, z1, x2, z2, (g) => {
      const l = Math.hypot(g[2] - g[0], g[3] - g[1]) || 1; if (((g[3] - g[1]) / l) * nx - ((g[2] - g[0]) / l) * nz > -0.3) return; // not the far side of the block
      meet(g, (lo) => { if (lo > -0.2) other = Math.min(other, Math.max(0, lo)); });
    });
    if ((rural && other > ISLAND) || (rural && carried(x - 0.5, z, x + 0.5, z))) { p.hard = true; return; }
    wall.near(x1, z1, x2, z2, (g) => meet(g, (lo, hi) => {
      if (g[4] !== 3 && (hi < -2 || lo > REACH)) return;
      if (g[4] === 3) { const s = spans.get(g[5]); if (s) { s[0] = Math.min(s[0], lo); s[1] = Math.max(s[1], hi); } else spans.set(g[5], [lo, hi]); }
      else if (g[4] === 2) to = Math.min(to, lo - 0.3);
      else if (lo < house) { house = Math.max(0, lo); own = g[4] === 1; }
    }));
    // The strip runs behind a platform by the street, and ends before one that is further away.
    for (const [lo, hi] of spans.values()) if (hi > 0.02 && lo < 2.2) from = Math.max(from, hi + 0.03); else if (lo > 0) to = Math.min(to, lo - 0.05);
    const island = other < ISLAND && house > other - 0.3;
    to = Math.min(to, other / 2, island ? (other > SOLID || green(x + (nx * other) / 2, z + (nz * other) / 2) ? BORDER : MOST) : house < MOST ? house : WIDE);
    // Rails: the strip gives way to them on either side.
    const y = t.height(x, z);
    if (t.tracks.distance(x, z, y) < to + 4) {
      const tight = swept(x, z, nx, nz, y), bad = (r: number): boolean => tight(x + nx * r, z + nz * r);
      let clear = -1, shift = from;
      for (let r = 0; r <= to + 0.4; r += 0.3) if (!bad(r)) { if (clear < 0) { clear = r; shift = Math.max(from, r); } } else { if (clear >= 0 && r - 0.6 - shift > LEAST) { to = Math.min(to, r - 0.6); break; } clear = -1; }
      if (clear < 0) to = 0; else from = shift;
    }
    if (house > 0.6 && to > 0.3 && [0, 0.5, 1].some((f) => bare(x + nx * (from + (to - from) * f), z + nz * (from + (to - from) * f), t.height))) to = 0;
    // Two edges in the same place leave only one behind, so the far one may be missing: nothing is laid in a street all the same.
    for (let r = from + 0.3; r < to + 0.4; r += 0.45) { const px = x + nx * Math.min(r, to), pz = z + nz * Math.min(r, to); if (inStreet(px, pz)) { to = Math.max(0, r - 0.8); break; } }
    if (to > 0.3 && Math.abs(t.height(x + nx * to, z + nz * to) - t.height(x + nx * from, z + nz * from)) > (to - from) * 0.3) { to = 0; bank = true; }
    p.r0 = from; p.r1 = to; p.wall = house - to < 0.6 ? 1 : 0;
    if (p.wall && own) p.top = SILL;
    const low = sill(x + nx * to, z + nz * to); if (low !== undefined) p.top = Math.min(p.top, low);
    const mx2 = x + (nx * other) / 2, mz2 = z + (nz * other) / 2; if (island && !bank && other < SOLID && !green(mx2, mz2) && !bare(mx2, mz2, t.height)) p.seam = other;
    p.hard = to - from < LEAST;
    p.on = !p.hard && (island || (house < REACH && other > house && d > 0.8) || (d > 1.3 && other > 14));
  }

  /** Ends and gaps that make sense, and no sudden changes. */
  function settle(list: Sample[]): void {
    const runs = (on: boolean, longest: number, ok: (p: Sample) => boolean): void => {
      for (let i = 0; i < list.length;) {
        if (list[i].on !== on) { i++; continue; }
        let j = i; while (j < list.length && list[j].on === on) j++;
        if (i && j < list.length && list[j - 1].s - list[i].s < longest && list.slice(i, j).every(ok)) for (let k = i; k < j; k++) list[k].on = !on;
        i = j;
      }
    };
    runs(false, 22, (p) => !p.hard); runs(true, 6, () => true);
    // Round a tight corner the backs meet in its middle, and those beside it are mitred.
    for (let i = 0, j = 0; i < list.length; i++) {
      while (j < list.length - 1 && (j <= i || list[j].s - list[i].s < 0.7)) j++;
      const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, close = -((b.nx - a.nx) * dx + (b.nz - a.nz) * dz) / l;
      if (close > 0.12 && b.s - a.s < 4) { const most = l / close - FALL - 0.02; for (let k = i; k <= j; k++) list[k].r1 = Math.min(list[k].r1, Math.max(most, list[k].r0 + 0.3)); }
    }
    for (const way of [1, -1]) for (let i = way > 0 ? 1 : list.length - 2; i >= 0 && i < list.length; i += way) {
      const p = list[i], q = list[i - way], d = Math.abs(p.s - q.s);
      if (p.hard || q.hard) continue;
      p.r1 = Math.min(p.r1, q.r1 + d); p.r0 = Math.max(p.r0, q.r0 - d * 0.22); p.k = Math.min(p.k, q.k + d * 0.12);
    }
    for (const p of list) if (p.on && (p.r1 - p.r0 < 0.25 || inStreet(p.x + p.nx * p.r1, p.z + p.nz * p.r1))) p.on = false;
    runs(true, 3, () => true);
  }

  /** A narrow island is asphalt all over, for its kerbs to stand on: nothing of the ground shows where they end. So are the pointed ends of others. */
  function tips(list: Sample[]): void {
    const n = list.length - 1; if (n < 3 || Math.hypot(list[0].x - list[n].x, list[0].z - list[n].z) > 0.06) return;
    const size = (run: Sample[]): number => run.reduce((sum, p, i) => { const q = run[(i + 1) % run.length]; return sum + (p.x * q.z - q.x * p.z) / 2; }, 0), whole = size(list), a = list[0], b = list[1];
    if (whole * ((b.x - a.x) * a.nz - (b.z - a.z) * a.nx) < 0) return; // round a block of houses, not round an island
    const fill = (run: Sample[]): void => {
      const soft = run.filter((p) => { const r = Math.min(p.seam || 2, SOLID) / 2, x = p.x + p.nx * r, z = p.z + p.nz * r; return green(x, z) || bare(x, z, t.height); }).length;
      if (soft * 4 > run.length) return;
      out.street.push(run.flatMap((p) => [p.x - p.nx * 0.15, p.z - p.nz * 0.15])); for (const p of run) if (!p.on) out.seams.push([p.x, p.z]);
    };
    if ((2 * Math.abs(whole)) / list[n].s < SOLID / 2) { fill(list.slice(0, n)); return; }
    const first = list.findIndex((p) => p.on); if (first < 0) return;
    for (let i = 1; i < n;) {
      if (list[(first + i) % n].on) { i++; continue; }
      let j = i; while (j < n && !list[(first + j) % n].on) j++;
      const run = Array.from({ length: j - i + 2 }, (_, k) => list[(first + i - 1 + k) % n]), p = run[0], q = run[run.length - 1], area = size(run);
      if (area * whole > 0 && Math.abs(area) < 30 && Math.hypot(p.x - q.x, p.z - q.z) < SOLID) fill(run);
      i = j;
    }
  }

  /** What is left of the ground on an island in small or narrow pieces, between the asphalt and where its kerbs end, becomes asphalt. Looked for in a net of small squares. */
  function scraps(list: Sample[], from: number): void {
    const n = list.length - 1; if (n < 3 || Math.hypot(list[0].x - list[n].x, list[0].z - list[n].z) > 0.06) return;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, whole = 0; list.forEach((p, i) => { const q = list[i + 1] ?? list[0]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); whole += (p.x * q.z - q.x * p.z) / 2; });
    const a = list[0], b = list[1]; if (Math.abs(whole) > 700 || whole * ((b.x - a.x) * a.nz - (b.z - a.z) * a.nx) < 0) return;
    x0 -= NET; z0 -= NET; const w = Math.ceil((x1 - x0) / NET) + 2, h = Math.ceil((z1 - z0) / NET) + 2, cells = new Uint8Array(w * h).fill(1); // 1 asphalt, 2 ground, 3 paved, 4 ground that has been looked at
    const paint = (p: readonly number[], v: number, only = 0): void => { // row by row, from side to side
      let lo = Infinity, hi = -Infinity; for (let i = 1; i < p.length; i += 2) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
      for (let j = Math.max(0, Math.floor((lo - z0) / NET)); j < h && z0 + j * NET <= hi; j++) {
        const z = z0 + (j + 0.5) * NET, xs: number[] = []; for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) if (p[i + 1] > z !== p[k + 1] > z) xs.push(p[i] + ((z - p[i + 1]) / (p[k + 1] - p[i + 1])) * (p[k] - p[i]));
        xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / NET - 0.5)); i < w && x0 + (i + 0.5) * NET < xs[k + 1]; i++) if (!only || cells[j * w + i] === only) cells[j * w + i] = v;
      }
    };
    paint(list.slice(0, n).flatMap((p) => [p.x, p.z]), 2);
    for (const p of out.street.slice(from)) paint(p, 1, 2);
    for (let i = 1; i <= n; i++) { const p = list[i - 1], q = list[i]; if (p.on && q.on) paint([p.x, p.z, q.x, q.z, q.x + q.nx * (q.r1 + FALL), q.z + q.nz * (q.r1 + FALL), p.x + p.nx * (p.r1 + FALL), p.z + p.nz * (p.r1 + FALL)], 3, 2); }
    for (let c = 0; c < cells.length; c++) if (cells[c] === 2) {
      const all = [c]; let open = false, wide = false; cells[c] = 4;
      for (let k = 0; k < all.length; k++) for (const d of [-1, 1, -w, w]) { const o = all[k] + d; if (cells[o] === 2) { cells[o] = 4; all.push(o); } else open ||= cells[o] === 1; }
      if (!open) continue;
      if (all.length * NET * NET > 4) wide = all.some((o) => { for (let j = -BROAD; j <= BROAD; j++) for (let i = -BROAD; i <= BROAD; i++) if ((cells[o + j * w + i] ?? 1) !== 4) return false; return true; });
      const at = (o: number): [number, number] => [x0 + ((o % w) + 0.5) * NET, z0 + (Math.floor(o / w) + 0.5) * NET];
      if (wide || all.filter((o, i) => i % 5 === 0 && (green(...at(o)) || bare(...at(o), t.height))).length * 5 * 4 > all.length) continue;
      const rows = new Map<number, number[]>(); for (const o of all) { const j = Math.floor(o / w), l = rows.get(j); if (l) l.push(o % w); else rows.set(j, [o % w]); }
      for (const [j, l] of rows) { l.sort((a, b) => a - b); for (let i = 0, k = 0; i < l.length; i = k) { k = i + 1; while (k < l.length && l[k] === l[k - 1] + 1) k++; const e = NET * 0.7, u = x0 + l[i] * NET - e, v = x0 + (l[k - 1] + 1) * NET + e, s = z0 + j * NET - e, r = z0 + (j + 1) * NET + e; out.street.push([u, s, v, s, v, r, u, r]); } }
      for (let i = 0; i < all.length; i += 12) out.seams.push(at(all[i]));
    }
  }

  /** Where rails push the kerb back round a corner that is too tight for a strip, the corner is cut off straight. A gap there would leave its tip sticking out into the street. */
  function bevel(list: Sample[]): void {
    const at = (p: Sample, r: number): [number, number] => [p.x + p.nx * r, p.z + p.nz * r];
    for (let i = 1; i < list.length - 1; i++) {
      if (list[i].on || !list[i - 1].on) continue;
      let j = i; while (j < list.length && !list[j].on) j++;
      const a = list[i - 1], b = list[j]; if (!b) return;
      const turn = a.nx * b.nz - a.nz * b.nx, gap = list.slice(i, j);
      if (b.s - a.s < 9 && turn < -0.3 && a.nx * b.nx + a.nz * b.nz > -0.5) {
        const p = at(a, a.r0), q = at(b, b.r0), v = at(b, b.r1), u = at(a, a.r1), c = [p, q, v, u], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const whole = c.every((o, k) => { const r = c[(k + 1) % 4], s = c[(k + 2) % 4]; return (r[0] - o[0]) * (s[1] - r[1]) - (r[1] - o[1]) * (s[0] - r[0]) < -0.02; });
        // Where rails are too near for a corner there may be room for one that is cut off.
        const room = (): boolean => { if (b.s - a.s < 4.5 && gap.every((p) => !p.hard)) return true; if (l > 4) return false; const bad = swept(a.x, a.z, a.nx, a.nz, t.height(a.x, a.z)); return [0.2, 0.4, 0.6, 0.8].every((f) => !bad(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f)); };
        if (l > 0.3 && whole && room() && [0.25, 0.5, 0.75].every((f) => !inStreet(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f) && !inStreet(u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f))) { b.tip = gap.flatMap((o) => [o.x, o.z]); list.splice(i, j - i); }
        // If not, its tip is street all the same, up to the line from one kerb to the other.
        else if (l < 4 && !gap.some((o) => green(o.x, o.z) || bare(o.x, o.z, t.height))) { out.street.push(grown([a.x, a.z, ...gap.flatMap((o) => [o.x, o.z]), b.x, b.z, ...q, ...p])); out.seams.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); }
      }
    }
  }

  function lay(list: Sample[]): void {
    for (let i = 0; i < list.length;) {
      if (!list[i].on) { i++; continue; }
      let j = i; while (j < list.length && list[j].on) j++;
      if (j - i > 1) {
        const all = slim(list.slice(i, j));
        const shut = i === 0 && j === list.length && Math.hypot(list[0].x - list[j - 1].x, list[0].z - list[j - 1].z) < 0.06;
        const push = (to: Strip, p: Sample): void => { to.p.push(p.x + p.nx * p.r0, p.z + p.nz * p.r0, p.nx, p.nz, p.r1 - p.r0, p.h, p.k, p.wall, p.s); };
        // Only what lies in this chunk is kept. The places where the ground's triangles meet include its border.
        let run: Strip | undefined;
        const paint: number[] = [];
        for (let k = 0; k < all.length; k++) {
          const p = all[k], q = all[k + 1];
          if (close(p.x, p.z, p.x, p.z, 10)) paint.push(p.x + p.nx * p.r0, p.z + p.nz * p.r0, p.h);
          else if (paint.length) out.kerbs.push(paint.splice(0));
          if (q && (p.r0 > 0.05 || q.r0 > 0.05 || q.tip) && close(p.x, p.z, q.x, q.z, 10)) out.street.push([p.x, p.z, ...(q.tip ?? []), q.x, q.z, q.x + q.nx * q.r0, q.z + q.nz * q.r0, p.x + p.nx * p.r0, p.z + p.nz * p.r0]);
          const here = q && mine((p.x + q.x) / 2, (p.z + q.z) / 2);
          if (here) { if (!run) { run = { p: [], from: k === 0 && !shut, to: false }; push(run, p); } push(run, q); if (k === all.length - 2) run.to = !shut; }
          if (q && !here && close(p.x, p.z, q.x, q.z, OVER)) { const piece: Strip = { p: [], from: k === 0 && !shut, to: k === all.length - 2 && !shut }; push(piece, p); push(piece, q); out.over.push(piece); }
          if (run && (!here || k === all.length - 2)) { out.strips.push(run); run = undefined; }
        }
        if (paint.length) out.kerbs.push(paint);
      }
      i = j;
    }
  }
  function mine(x: number, z: number): boolean { return x >= x0 && x < x0 + size && z >= z0 && z < z0 + size; }

  /** Without the places that lie on a straight line between their neighbours, on the ground as well as seen from above. */
  function slim(list: Sample[]): Sample[] {
    const all = list.map((p) => { const r = (p.r0 + p.r1) / 2, v = [p.r0, r, p.r1].flatMap((q) => [p.x + p.nx * q, p.z + p.nz * q]); return [...v, t.height(v[0], v[1]), t.height(v[2], v[3]), t.height(v[4], v[5]), p.h, p.k]; });
    const edge = (p: Sample, i: number): boolean => border(p.x, size) || border(p.z, size) || !!p.tip || !!list[i + 1]?.tip, kept = [0];
    for (let i = 1; i < list.length - 1; i++) {
      const a = kept[kept.length - 1], b = i + 1, span = list[b].s - list[a].s; let fits = span < 14 && !edge(list[i], i);
      for (let k = a + 1; fits && k < b; k++) { const f = (list[k].s - list[a].s) / span; for (let m = 0; fits && m < 11; m++) fits = Math.abs(all[k][m] - all[a][m] - (all[b][m] - all[a][m]) * f) < (m < 6 ? 0.03 : 0.008); }
      if (!fits) kept.push(i);
    }
    kept.push(list.length - 1);
    return kept.map((i) => list[i]);
  }
}
/** A shape a hand wider all round, so that no thin line of ground is left between two that meet. */
function grown(p: number[]): number[] {
  const n = p.length / 2; let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 2) { mx += p[i] / n; mz += p[i + 1] / n; }
  return p.map((v, i) => { const x = p[i - (i % 2)] - mx, z = p[i - (i % 2) + 1] - mz, l = Math.hypot(x, z) || 1; return v + ((i % 2 ? z : x) / l) * 0.2; });
}
const RAMP = 1, border = (v: number, size: number): boolean => Math.abs(v / size - Math.round(v / size)) * size < 1e-3;
const one = (x: number, z: number, nx: number, nz: number, s: number): Sample => ({ x, z, nx, nz, s, r0: 0, r1: 0, on: false, hard: false, h: KERB, k: KERB, wall: 0, top: KERB, seam: 0 });

/** The part of a line inside a square. */
function cut(ax: number, az: number, bx: number, bz: number, x: number, z: number, size: number): [number, number, number, number] | undefined {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  for (const [p, d, lo] of [[ax, dx, x], [az, dz, z]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p >= lo + size) return undefined; continue; } const a = (lo - p) / d, b = (lo + size - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return t1 - t0 > 1e-6 && (t1 - t0) * Math.hypot(dx, dz) > 0.01 ? [ax + dx * t0, az + dz * t0, ax + dx * t1, az + dz * t1] : undefined;
}
function within(x: number, z: number, p: readonly number[]): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  return hit;
}
