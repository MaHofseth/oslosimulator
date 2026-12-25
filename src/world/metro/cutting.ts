/**
 * The metro's cuttings (CUTTING in tools/metro.mjs): Røabanen from the portal at Volvat out to Hovseter lies some metres under the land beside
 * it, between concrete walls with a fence on top, and roads cross it on bridges (`over` in network.json), as does the station building at
 * Hovseter. Here is how far the walls stand from each track, the land to cut away between them (tracks.ts, holes), the floor for whoever goes
 * down there (land.ts), and the walls, floor, bridges and that building as a few plain faces. No graphics but the Mesher's.
 */
import type { NetworkData } from '../../map';
import { rgb, type Mesher, type RGB, type Vec } from '../mesh';

/** From the middle of a track to its wall, where no other track lies beside it in the cutting. */
export const WALL = 2.5;
/** Another track nearer than this shares the cutting, and there is no wall between them. */
const SHARED = 14;
/** The floor under the top of the rails, below the ballast that tracks.ts lays. */
const FLOOR = 0.06;
/** How far under the rails it is closed at its ends: past the floor of a tunnel that goes on there. */
const DEEP = 0.8;
/** How thick the walls are, how far they stand up out of the land, and the fence on top. */
const THICK = 0.3, UP = 0.3, FENCE = 1.2;
/** The underside of a bridge under the road on it, and its parapets over the road. */
const SLAB = 0.9, PARAPET = 1.0;
/** Room over the rails under every bridge, for cameras. */
const UNDER = 3.9;
/** How fast a wall may step out or in, metres across for each metre along, where a platform widens the cutting. */
const TAPER = 0.5;
const CONCRETE = rgb('#9a978f'), COPING = rgb('#b6b3ab'), DARK = rgb('#77746e'), GRAVEL = rgb('#6c665c'), STEEL = rgb('#4b5157');
/** The building on a bridge: its walls, the band of windows round it, and its roof. */
const HOUSE = rgb('#b9ad98'), GLASS = rgb('#3d4a52'), ROOF = rgb('#6f6a63');

/** Across the track at x, z, `dx` and `dz` the way of the road on it, `w` wide along the track; a building on it has its outline `p` and height `h`. */
export interface Bridge { x: number; z: number; dx: number; dz: number; w: number; p?: readonly number[]; h?: number }
/** A cross-section of a track in a cutting: where it is, how far the cutting reaches to its left and right, and whether a wall stands there. */
export interface Section { edge: number; k: number; x: number; y: number; z: number; dx: number; dz: number; l: number; r: number; wl: boolean; wr: boolean }

export class Cutting {
  /** The cross-sections of each track in a cutting, by edge and sample. Crossovers between two tracks have none: the tracks' reach over them. */
  readonly sections = new Map<number, Section[]>();
  readonly bridges: readonly Bridge[];
  private readonly cells = new Map<string, Section[]>();
  private readonly box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];

  constructor(net: Pick<NetworkData, 'edges' | 'stops'> & { over?: NetworkData['over'] }) {
    this.bridges = net.over ?? [];
    const all: Section[] = [];
    net.edges.forEach((e, edge) => {
      if (!e.cut || e.between) return;
      const n = e.y.length - 1, list: Section[] = [];
      for (let i = 0; i < e.cut.length; i += 2) for (let k = e.cut[i]; k <= e.cut[i + 1]; k++) {
        const a = Math.max(0, k - 1), b = Math.min(n, k + 1), dx = e.p[b * 2] - e.p[a * 2], dz = e.p[b * 2 + 1] - e.p[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
        list.push({ edge, k, x: e.p[k * 2], y: e.y[k], z: e.p[k * 2 + 1], dx: dx / l, dz: dz / l, l: WALL, r: WALL, wl: true, wr: true });
      }
      this.sections.set(edge, list); all.push(...list);
    });
    for (const q of all) {
      const key = cell(q.x, q.z); let l = this.cells.get(key); if (!l) this.cells.set(key, l = []); l.push(q);
      this.box[0] = Math.min(this.box[0], q.x - 20); this.box[1] = Math.min(this.box[1], q.z - 20); this.box[2] = Math.max(this.box[2], q.x + 20); this.box[3] = Math.max(this.box[3], q.z + 20);
    }
    // Platforms widen it: their outlines, as far as they reach across.
    const outlines = [...new Set(net.stops.filter((s) => this.sections.has(s.edge) && s.outline).map((s) => s.outline!))];
    for (const q of all) for (const side of [-1, 1] as const) {
      let near = Infinity;
      for (const o of this.around(q.x, q.z, 2)) {
        if (o.edge === q.edge) continue;
        const x = o.x - q.x, z = o.z - q.z, lateral = (z * q.dx - x * q.dz) * side;
        if (Math.abs(x * q.dx + z * q.dz) < 1.5 && lateral > 0.6 && lateral < Math.min(near, SHARED)) near = lateral;
      }
      let reach = near < SHARED ? near / 2 + 0.05 : WALL;
      if (near >= SHARED) for (const p of outlines) for (const across of crossing(p, q)) if (across * side > 0) reach = Math.max(reach, Math.abs(across) + 0.3);
      if (side < 0) { q.l = reach; q.wl = near >= SHARED; } else { q.r = reach; q.wr = near >= SHARED; }
    }
    for (const list of this.sections.values()) for (const run of runs(list)) { open(run, net.edges[run[0].edge].y.length - 1); smooth(run); }
  }

  private *around(x: number, z: number, r = 1): Generator<Section> {
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) yield* this.cells.get(cell(x + a * 10, z + b * 10)) ?? [];
  }

  /** Whether a place lies on a bridge over a cutting, `by` metres or more inside its edges. */
  bridged(x: number, z: number, by = 0): boolean {
    return this.bridges.some((b) => Math.abs(x - b.x) < 40 && Math.abs(z - b.z) < 40 && Math.abs((x - b.x) * -b.dz + (z - b.z) * b.dx) < b.w / 2 - by);
  }

  /** The cross-section a place lies in, between the walls of a cutting, if it does; or within `by` metres outside them. */
  within(x: number, z: number, by = 0): Section | undefined {
    if (x < this.box[0] || z < this.box[1] || x > this.box[2] || z > this.box[3]) return undefined;
    let best: Section | undefined, off = 1.6;
    for (const q of this.around(x, z)) {
      const a = (x - q.x) * q.dx + (z - q.z) * q.dz, lateral = (z - q.z) * q.dx - (x - q.x) * q.dz;
      if (Math.abs(a) < off && lateral > -q.l - 0.02 - by && lateral < q.r + 0.02 + by) { off = Math.abs(a); best = q; }
    }
    return best;
  }

  /** The floor of a cutting open to the sky: nothing on a bridge over it, or outside it. */
  floor(x: number, z: number): number | undefined {
    const q = this.within(x, z);
    return q && !this.bridged(x, z) ? q.y - FLOOR : undefined;
  }

  /** The floor under a bridge over a cutting, for whoever goes through below, and how high one may go there. */
  under(x: number, z: number): { y: number; high: number } | undefined {
    const q = this.within(x, z);
    return q && this.bridged(x, z) ? { y: q.y - FLOOR, high: q.y + UNDER } : undefined;
  }

  /** Pairs of cross-sections that make up a chunk's share: each lies in the chunk of the middle of the pair, `stride` samples apart but closer by the bridges. */
  private pieces(key: string, size: number, stride = 2): [Section, Section][] { return this.pairs(size, stride).get(key) ?? []; }
  private readonly paired = new Map<number, Map<string, [Section, Section][]>>();
  /** All of those, by chunk. */
  private pairs(size: number, stride: number): Map<string, [Section, Section][]> {
    const known = this.paired.get(size * 8 + stride); if (known) return known;
    const out = new Map<string, [Section, Section][]>(); this.paired.set(size * 8 + stride, out);
    for (const list of this.sections.values()) {
      let last: Section | undefined;
      for (let i = 0; i < list.length; i++) {
        const q = list[i], prev = list[i - 1];
        if (prev && prev.k !== q.k - 1) last = undefined; // a gap in the ranges
        if (!last) { last = q; continue; }
        const end = i === list.length - 1 || list[i + 1].k !== q.k + 1, near = this.bridges.some((b) => Math.hypot(q.x - b.x, q.z - b.z) < b.w + 12);
        if (q.k - last.k < stride && !end && !near) continue;
        const mx = (last.x + q.x) / 2, mz = (last.z + q.z) / 2;
        const key = `${Math.floor(mx / size)}_${Math.floor(mz / size)}`, l = out.get(key); if (l) l.push([last, q]); else out.set(key, [[last, q]]);
        last = q;
      }
    }
    return out;
  }

  /** Outlines of the land to cut away over the cuttings in a chunk, as x, z pairs: the bridges keep theirs (`kept`). Those that reach in over its border from the next count too, or a strip of land would be left over the rails there. */
  holes(key: string, size: number): number[][] {
    const [i, j] = key.split('_').map(Number), out: number[][] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [p, q] of this.pieces(`${i + a}_${j + b}`, size)) {
      const l = [at(p, -p.l), at(p, p.r), at(q, q.r), at(q, -q.l)], xs = l.map((c) => c[0]), zs = l.map((c) => c[2]);
      if (Math.max(...xs) > i * size && Math.min(...xs) < (i + 1) * size && Math.max(...zs) > j * size && Math.min(...zs) < (j + 1) * size) out.push(l.flatMap(([x, , z]) => [x, z]));
    }
    return out;
  }

  /** The bridges over the cuttings in a chunk, as outlines of land to keep. */
  kept(key: string, size: number): number[][] {
    return this.bridges.filter((b) => `${Math.floor(b.x / size)}_${Math.floor(b.z / size)}` === key || [-30, 30].some((o) => `${Math.floor((b.x + b.dx * o) / size)}_${Math.floor((b.z + b.dz * o) / size)}` === key)).map((b) => {
      const p = (along: number, across: number): number[] => [b.x + b.dx * along - b.dz * across, b.z + b.dz * along + b.dx * across];
      return [...p(-30, -b.w / 2), ...p(30, -b.w / 2), ...p(30, b.w / 2), ...p(-30, b.w / 2)];
    });
  }

  /** Walls, fences and floor of the cuttings in a chunk, and the bridges over them. `land` is the height of the land beside. */
  draw(out: Mesher, key: string, size: number, land: (x: number, z: number) => number): void {
    for (const [a, b] of this.pieces(key, size)) {
      face(out, at(a, -a.l, -FLOOR), at(a, a.r, -FLOOR), at(b, b.r, -FLOOR), at(b, -b.l, -FLOOR), GRAVEL, [0, 1, 0]);
      for (const side of [-1, 1] as const) {
        if (!(side < 0 ? a.wl || b.wl : a.wr || b.wr)) continue;
        const w = (q: Section): number => (side < 0 ? -q.l : q.r), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, under = this.bridged(mx, mz, -0.4);
        // As high as the land just behind it and a little more, or level with the land under a bridge.
        const top = (q: Section): number => { const [x, , z] = at(q, w(q) + side * (THICK + 0.1)), h = land(x, z) - q.y; return Math.max(0.6, under ? h - 0.03 : h + UP); };
        const low = (q: Section): number => { const [x, , z] = at(q, w(q) + side * (THICK + 0.1)); return Math.min(land(x, z) - q.y, top(q)) - 0.6; };
        const inward: Vec = [a.dz * side, 0, -a.dx * side], outward: Vec = [-a.dz * side, 0, a.dx * side];
        face(out, at(a, w(a), -FLOOR - 0.1), at(b, w(b), -FLOOR - 0.1), at(b, w(b), top(b)), at(a, w(a), top(a)), CONCRETE, inward);
        face(out, at(a, w(a), top(a)), at(b, w(b), top(b)), at(b, w(b) + side * THICK, top(b)), at(a, w(a) + side * THICK, top(a)), COPING, [0, 1, 0]);
        face(out, at(a, w(a) + side * THICK, low(a)), at(b, w(b) + side * THICK, low(b)), at(b, w(b) + side * THICK, top(b)), at(a, w(a) + side * THICK, top(a)), DARK, outward);
        if (under || this.bridged(mx, mz, -1)) continue;
        // A fence on top: posts, and a rail at the top and the foot, seen from both sides.
        const o = side * THICK / 2;
        for (const [p, q] of [[a, b], [b, a]] as const) {
          face(out, at(p, w(p) + o, top(p) + FENCE - 0.05), at(q, w(q) + o, top(q) + FENCE - 0.05), at(q, w(q) + o, top(q) + FENCE), at(p, w(p) + o, top(p) + FENCE), STEEL);
          face(out, at(p, w(p) + o, top(p) + 0.1), at(q, w(q) + o, top(q) + 0.1), at(q, w(q) + o, top(q) + 0.15), at(p, w(p) + o, top(p) + 0.15), STEEL);
        }
        const [x, y, z] = at(a, w(a) + o, top(a));
        out.post(x, y, z, 0.03, FENCE, STEEL, 3);
      }
      // At either end it is closed under its floor and beside it to the back of its walls: a tunnel that goes on there lies a little lower and
      // is a little wider, and from inside one would see the sky past them (Berg).
      const list = this.sections.get(a.edge)!;
      for (const [q, way] of [[a, -1], [b, 1]] as const) {
        const i = list.indexOf(q); if (list[i + way]?.k === q.k + way) continue;
        const out0: Vec = [q.dx * way, 0, q.dz * way];
        face(out, at(q, -q.l - THICK, -FLOOR), at(q, q.r + THICK, -FLOOR), at(q, q.r + THICK, -DEEP), at(q, -q.l - THICK, -DEEP), DARK, out0);
        for (const side of [-1, 1] as const) if (side < 0 ? q.wl : q.wr) {
          const w = side < 0 ? -q.l : q.r, [x, , z] = at(q, w + side * (THICK + 0.1)), up = Math.max(0.6, land(x, z) - q.y + UP);
          face(out, at(q, w, -FLOOR), at(q, w + side * THICK, -FLOOR), at(q, w + side * THICK, up), at(q, w, up), CONCRETE, out0);
        }
      }
    }
    for (const b of this.bridges) if (`${Math.floor(b.x / size)}_${Math.floor(b.z / size)}` === key) this.bridge(out, b, land);
  }

  /** A bridge over a cutting: its underside, the faces of its edges, and a parapet along both sides of the road on it, from wall to wall. */
  private bridge(out: Mesher, b: Bridge, land: (x: number, z: number) => number): void {
    const n: [number, number] = [-b.dz, b.dx], ends = [-1, 1].map((e) => {
      const p = (t: number): [number, number] => [b.x + n[0] * e * b.w / 2 + b.dx * t, b.z + n[1] * e * b.w / 2 + b.dz * t];
      const reach = (way: number): number => { let t = 0; while (Math.abs(t) < 40 && this.within(...p(t + way * 0.25))) t += way * 0.25; return t + way * (THICK + 0.05); };
      const [from, to] = [p(reach(-1)), p(reach(1))], floor = this.within(...p(0))?.y ?? this.within(b.x, b.z)?.y;
      return { e, from, to, floor, hi: [land(...from), land(...to)] };
    });
    const floors = ends.flatMap((q) => (q.floor === undefined ? [] : [q.floor]));
    if (!floors.length) return;
    // A building stands on the bridge under it (tools/metro.mjs gives it one), as high as the land.
    if (b.p && b.h) { house(out, b.p, Math.max(...ends.flatMap((q) => q.hi)), b.h); return; }
    const under = Math.min(...ends.flatMap((q) => q.hi)) - SLAB;
    const [l, r] = ends, v = (p: [number, number], y: number): Vec => [p[0], y, p[1]];
    face(out, v(l.from, under), v(l.to, under), v(r.to, under), v(r.from, under), DARK, [0, -1, 0]);
    for (const q of ends) {
      const away: Vec = [n[0] * q.e, 0, n[1] * q.e], toward: Vec = [-n[0] * q.e, 0, -n[1] * q.e], inset = (p: [number, number], by: number): [number, number] => [p[0] - n[0] * q.e * by, p[1] - n[1] * q.e * by];
      face(out, v(q.from, under), v(q.to, under), v(q.to, q.hi[1] + 0.02), v(q.from, q.hi[0] + 0.02), CONCRETE, away);
      // The parapet, a little in from the edge.
      const [p0, p1, i0, i1] = [inset(q.from, 0), inset(q.to, 0), inset(q.from, 0.25), inset(q.to, 0.25)];
      face(out, v(p0, q.hi[0]), v(p1, q.hi[1]), v(p1, q.hi[1] + PARAPET), v(p0, q.hi[0] + PARAPET), CONCRETE, away);
      face(out, v(i0, q.hi[0]), v(i1, q.hi[1]), v(i1, q.hi[1] + PARAPET), v(i0, q.hi[0] + PARAPET), CONCRETE, toward);
      face(out, v(p0, q.hi[0] + PARAPET), v(p1, q.hi[1] + PARAPET), v(i1, q.hi[1] + PARAPET), v(i0, q.hi[0] + PARAPET), COPING, [0, 1, 0]);
    }
  }
}

const cell = (x: number, z: number): string => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
/** The unbroken stretches of a track's cross-sections. */
function runs(list: Section[]): Section[][] {
  const out: Section[][] = [];
  for (const q of list) if (out.length && out.at(-1)!.at(-1)!.k === q.k - 1) out.at(-1)!.push(q); else out.push([q]);
  return out;
}
/** Where the cutting of the next track ends a sample or two before a track's own, no stub of a wall stands between the two there (Berg). */
function open(run: Section[], n: number): void {
  for (const [side, wall] of [['l', 'wl'], ['r', 'wr']] as const) for (const list of [run, [...run].reverse()]) {
    const k = list.findIndex((q) => !q[wall]); if (k < 1 || k > 3 || list[0].k === 0 || list[0].k === n) continue; // at a tunnel's mouth it stays
    for (let i = 0; i < k; i++) { list[i][side] = list[k][side]; list[i][wall] = false; }
  }
}
/**
 * Walls without kinks: where a platform widens the cutting, its wall steps out no faster than TAPER, is held out over the jogs in the
 * platform's outline, and rounded off; never nearer the track than it was. Sides without a wall (another track beside) are left.
 */
function smooth(run: Section[]): void {
  for (const side of ['l', 'r'] as const) {
    const wall = side === 'l' ? 'wl' : 'wr', v = run.map((q) => q[side]), d = run.map((q, i) => (i ? Math.hypot(q.x - run[i - 1].x, q.z - run[i - 1].z) : 0));
    for (let i = 1; i < v.length; i++) if (run[i][wall] && run[i - 1][wall]) v[i] = Math.max(v[i], v[i - 1] - TAPER * d[i]);
    for (let i = v.length - 2; i >= 0; i--) if (run[i][wall] && run[i + 1][wall]) v[i] = Math.max(v[i], v[i + 1] - TAPER * d[i + 1]);
    const span = (i: number, r: number): number[] => { const out: number[] = []; for (let o = -r; o <= r; o++) { const j = i + o; if (j >= 0 && j < v.length && run[j][wall]) out.push(j); } return out; };
    const high = v.map((x, i) => (run[i][wall] ? Math.max(...span(i, 3).map((j) => v[j])) : x));
    run.forEach((q, i) => { if (q[wall]) { const s = span(i, 2); q[side] = Math.max(q[side], s.reduce((a, j) => a + high[j], 0) / s.length); } });
  }
}
/** A plain building of `h` metres on `y`, its outline x, z pairs: walls, a band of windows a little out from them, and a flat roof. */
function house(out: Mesher, p: readonly number[], y: number, h: number): void {
  const n = p.length / 2, mx = p.filter((_, i) => i % 2 === 0).reduce((a, x) => a + x, 0) / n, mz = p.filter((_, i) => i % 2 === 1).reduce((a, z) => a + z, 0) / n;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [ax, az, bx, bz] = [p[i * 2], p[i * 2 + 1], p[j * 2], p[j * 2 + 1]], l = Math.hypot(bx - ax, bz - az) || 1;
    // Out from the middle.
    let nx = (bz - az) / l, nz = -(bx - ax) / l;
    if (nx * ((ax + bx) / 2 - mx) + nz * ((az + bz) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
    face(out, [ax, y - 0.3, az], [bx, y - 0.3, bz], [bx, y + h, bz], [ax, y + h, az], HOUSE, [nx, 0, nz]);
    if (l < 3) continue;
    // A storey's band of windows, 0.6 m in from the corners and 3 cm out from the wall.
    const at = (f: number, up: number): Vec => [ax + (bx - ax) * f + nx * 0.03, y + up, az + (bz - az) * f + nz * 0.03], t = 0.6 / l;
    for (let f = 0; f + 3.3 <= h - 0.5; f += 3.3) face(out, at(t, f + 0.9), at(1 - t, f + 0.9), at(1 - t, f + 2.6), at(t, f + 2.6), GLASS, [nx, 0, nz]);
  }
  for (let i = 1; i + 1 < n; i++) face(out, [p[0], y + h, p[1]], [p[i * 2], y + h, p[i * 2 + 1]], [p[i * 2 + 2], y + h, p[i * 2 + 3]], [p[i * 2 + 2], y + h, p[i * 2 + 3]], ROOF, [0, 1, 0]);
}
/** A point `side` metres to the right of a cross-section's track, `up` over its rails. */
const at = (q: Section, side: number, up = 0): Vec => [q.x - q.dz * side, q.y + up, q.z + q.dx * side];
/** Where an outline (x, z pairs) crosses the line across a track at a cross-section, in metres to its right. */
function crossing(p: readonly number[], q: Section): number[] {
  const out: number[] = [], n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = p[i * 2] - q.x, az = p[i * 2 + 1] - q.z, bx = p[j * 2] - q.x, bz = p[j * 2 + 1] - q.z;
    const ta = ax * q.dx + az * q.dz, tb = bx * q.dx + bz * q.dz;
    if (ta > 0 === tb > 0) continue;
    const f = ta / (ta - tb), x = ax + (bx - ax) * f, z = az + (bz - az) * f;
    if (Math.hypot(x, z) < 20) out.push(z * q.dx - x * q.dz);
  }
  return out;
}
/** A quad, turned to face `toward` if given, else as its corners come. */
function face(out: Mesher, a: Vec, b: Vec, c: Vec, d: Vec, color: RGB, toward?: Vec): void {
  if (toward) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    if (nx * toward[0] + ny * toward[1] + nz * toward[2] < 0) { out.quad(a, d, c, b, color); return; }
  }
  out.quad(a, b, c, d, color);
}
