import * as THREE from 'three';
import type { ChunkData, NetworkData } from '../../../map';
import type { Terrain } from '../../terrain';
import { area, COAST, cut, deckY, FINGERS, FINGER, fingerY, harbour, LAND, PIERS, QUAY, SEA, stranden, STRANDEN, type Pier, type Spot } from './plan';
import type { Paving } from './stone';

/*
 * The ground of the harbour. On land it lies exactly on the map's ground, cut along the same triangles (as in karljohansgate/paving.ts),
 * but is kept level out to the true edge of the quay. Streets, rails, lawns and basins are cut out of it piece by piece, so nothing
 * lies in the same plane as something else.
 */

/** Which paving lies where, and along which direction its courses run. The first that fits counts. */
interface Zone { kind: Paving; css: string; dx: number; dz: number; p: Spot[] }
const unit = (x: number, z: number): [number, number] => { const l = Math.hypot(x, z); return [x / l, z / l]; };
/** Directions of the courses: along Stranden, and along the front of Rådhusplassen. */
const S = [STRANDEN.ux, STRANDEN.uz] as const, R = unit(148.7, 60.2);
const band = (s0: number, s1: number, d0: number, d1: number, kind: Paving, css = '#ffffff'): Zone => ({ kind, css, dx: S[0], dz: S[1], p: [stranden(s0, d0), stranden(s1, d0), stranden(s1, d1), stranden(s0, d1)] });
/** Rådhusplassen has long bands of dark setts that frame its fields. `a` runs along the quay, `b` up to the town hall. */
const SQUARE = { x: 186.5, z: 831.2 }, onSquare = (a: number, b: number): Spot => [SQUARE.x + R[0] * a + R[1] * b, SQUARE.z + R[1] * a - R[0] * b];
const line = (a0: number, b0: number, a1: number, b1: number): Zone => ({ kind: 'setts', css: '#b9b6b2', dx: a1 - a0 > b1 - b0 ? R[0] : R[1], dz: a1 - a0 > b1 - b0 ? R[1] : -R[0], p: [onSquare(a0, b0), onSquare(a1, b0), onSquare(a1, b1), onSquare(a0, b1)] });
/** The dished stone channel between paving and boardwalk is modelled apart, so nothing is laid there. */
export const CHANNEL = 0.9;
const ZONES: Zone[] = [
  band(-8, STRANDEN.length, -10, -CHANNEL, 'large'), band(-8, STRANDEN.length + 12, -23.5, -10, 'middle'), band(-8, 330, -130, -23.5, 'small'), band(288, 400, -130, 30, 'middle'),
  ...[0, 1, 2, 3, 4, 5, 6].map((i) => line(-14 + i * 28, 4, -13.2 + i * 28, 92)), ...[0, 1, 2, 3].map((i) => line(-13.2, 4 + i * 23, 170, 4.8 + i * 23)),
  { kind: 'asphalt', css: '#ffffff', dx: 0, dz: 1, p: [[356, 942], [400, 942], [440, 1400], [240, 1400], [240, 1150], [356, 1141]] },
  { kind: 'rows', css: '#ffffff', dx: R[0], dz: R[1], p: [[-100, 1500], [-100, 600], [600, 600], [600, 1500]] },
  { kind: 'middle', css: '#ffffff', dx: -0.2, dz: 0.98, p: [[-400, 1500], [-400, 600], [-100, 600], [-100, 1500]] },
];

export class Sheet {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly uv: number[] = []; readonly col: number[] = [];
  private readonly c = new THREE.Color();
  /** A flat convex piece, its corners in any order round, painted on the side its normal points to. */
  piece(p: readonly (readonly [number, number, number])[], uv: readonly (readonly [number, number])[], n: readonly [number, number, number], css: string): void {
    this.c.set(css);
    const [a, b, d] = p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
    for (let i = 2; i < p.length; i++) for (const k of flip ? [0, i, i - 1] : [0, i - 1, i]) { this.pos.push(...p[k]); this.nor.push(...n); this.uv.push(...uv[k]); this.col.push(this.c.r, this.c.g, this.c.b); }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), f = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k);
    return g.setAttribute('position', f(this.pos, 3)).setAttribute('normal', f(this.nor, 3)).setAttribute('uv', f(this.uv, 2)).setAttribute('color', f(this.col, 3));
  }
}
export type Sheets = Partial<Record<Paving, Sheet>>;
const sheet = (o: Sheets, k: Paving): Sheet => (o[k] ??= new Sheet());

interface Block { p: Spot[]; box: [number, number, number, number] }
const block = (p: Spot[]): Block => { const q = area(p) < 0 ? [...p].reverse() : p, xs = p.map((a) => a[0]), zs = p.map((a) => a[1]); return { p: q, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }; };
const ribbon = (ax: number, az: number, bx: number, bz: number, r0: number, r1: number): Spot[] => { const [x, z] = unit(bx - ax, bz - az); return [[ax - z * r0, az + x * r0], [bx - z * r0, bz + x * r0], [bx - z * r1, bz + x * r1], [ax - z * r1, az + x * r1]]; };
/** Splits a convex piece by a convex shape: what lies in it, and the pieces round about. */
function split(piece: Spot[], by: Block): { within: Spot[]; round: Spot[][] } {
  const round: Spot[][] = []; let left = piece;
  for (let i = 0; i < by.p.length && left.length > 2; i++) {
    const a = by.p[i], b = by.p[(i + 1) % by.p.length], nx = b[1] - a[1], nz = -(b[0] - a[0]), c = nx * a[0] + nz * a[1], out = cut(left, -nx, -nz, -c);
    if (out.length > 2 && Math.abs(area(out)) > 2e-4) round.push(out);
    left = cut(left, nx, nz, c);
  }
  return { within: left.length > 2 && Math.abs(area(left)) > 2e-4 ? left : [], round };
}
const triangles = (p: Spot[], holes: Spot[][] = []): Spot[][] => { const v = (q: Spot[]) => q.map(([x, z]) => new THREE.Vector2(x, z)), all = [p, ...holes].flat(); return THREE.ShapeUtils.triangulateShape(v(p), holes.map(v)).map((t) => t.map((i) => all[i])); };
const pairs = (p: number[]): Spot[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);

/** Half the width of the slot left for a rail, and how far from the middle of the track it lies. */
export const RAIL = { at: 0.7, half: 0.06 }, TRACK = 1.28;
/** Centre lines of the open tracks round the harbour, in pieces that follow the curves to 2 cm. */
export function tracks(net: NetworkData): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const e of net.edges) {
    if (e.tunnel || e.bridge) continue;
    const p = pairs(e.p); let from = 0;
    if (!p.some(([x, z]) => x > -140 && x < 460 && z > 700 && z < 900)) continue;
    const off = (a: number, b: number): number => { const [ux, uz] = unit(p[b][0] - p[a][0], p[b][1] - p[a][1]); let far = 0; for (let i = a + 1; i < b; i++) far = Math.max(far, Math.abs((p[i][0] - p[a][0]) * uz - (p[i][1] - p[a][1]) * ux)); return far; };
    for (let i = 1; i < p.length; i++) if (i === p.length - 1 || off(from, i + 1) > 0.02) { const [a, b] = [p[from], p[i]]; if (Math.max(a[0], b[0]) > -140 && Math.min(a[0], b[0]) < 460 && Math.max(a[1], b[1]) > 690 && Math.min(a[1], b[1]) < 910) out.push([...a, ...b]); from = i; }
  }
  return out;
}

/** The paving on land, a few squares at a time. */
export function* pave(terrain: Terrain, net: NetworkData, out: Sheets): Generator<void> {
  const cut1: Block[] = [], rails: Block[] = [], beds: (Zone & Block)[] = [], seen = new Set<string>();
  for (const { data } of terrain.cells.values()) {
    for (const r of (data as ChunkData | undefined)?.roads ?? []) if (r.t === 'r') {
      const p = pairs(r.p), w = r.w / 2 + 0.25;
      for (let i = 1; i < p.length; i++) {
        const key = [...p[i - 1], ...p[i]].join();
        if (seen.has(key) || Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) < 1e-3) continue;
        seen.add(key); cut1.push(block(ribbon(...p[i - 1], ...p[i], -w, w)));
        for (const q of [p[i - 1], p[i]]) cut1.push(block(Array.from({ length: 12 }, (_, k): Spot => [q[0] + Math.cos(k * 0.5236) * w * 1.035, q[1] + Math.sin(k * 0.5236) * w * 1.035])));
      }
    }
    for (const a of data?.areas ?? []) if (a.t !== 'p') for (const t of triangles(pairs(a.p), a.o.map(pairs))) cut1.push(block(t));
    yield;
  }
  for (const t of tracks(net)) {
    const [dx, dz] = unit(t[2] - t[0], t[3] - t[1]), more = 0.08; // in bends the pieces reach over each other, or a wedge would be left
    for (const s of [-1, 1]) rails.push(block(ribbon(t[0] - dx * more, t[1] - dz * more, t[2] + dx * more, t[3] + dz * more, s * RAIL.at - RAIL.half, s * RAIL.at + RAIL.half)));
    const b = block(ribbon(...t, -TRACK, TRACK)); beds.push({ kind: 'setts', css: '#f2eee6', dx: -dz, dz: dx, ...b });
  }
  const blocks = [...cut1, ...rails, block([stranden(-8, -CHANNEL), stranden(STRANDEN.length - 1, -CHANNEL), stranden(STRANDEN.length - 1, 0), stranden(-8, 0)])], zones: (Zone & Block)[] = [...beds, ...ZONES.map((z) => ({ ...z, ...block(z.p) }))];
  yield;
  const G = 10, near = <T extends Block>(list: T[], x: number, z: number): T[] => list.filter(({ box }) => box[0] < x + G && box[2] > x && box[1] < z + G && box[3] > z), h = (x: number, z: number): number => terrain.height(x, z) ?? QUAY;
  const squares = new Map<string, Spot[][]>();
  for (const t of triangles(LAND)) {
    const xs = t.map((q) => q[0]), zs = t.map((q) => q[1]);
    for (let i = Math.floor(Math.min(...xs) / G); i * G < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...zs) / G); j * G < Math.max(...zs); j++) {
      const x = i * G, z = j * G, p = cut(cut(cut(cut(t, -1, 0, -x), 1, 0, x + G), 0, -1, -z), 0, 1, z + G);
      if (p.length > 2) { const k = `${i} ${j}`, l = squares.get(k); if (l) l.push(p); else squares.set(k, [p]); }
    }
  }
  yield;
  let count = 0;
  for (const [key, parts] of squares) {
    const [i, j] = key.split(' ').map(Number), x = i * G, z = j * G, a = h(x, z), b = h(x + G, z), c = h(x, z + G), d = h(x + G, z + G), away = near(blocks, x, z), where = near(zones, x, z);
    for (const part of parts) for (const upper of [true, false]) {
      const s = upper ? 1 : -1, half = cut(part, s, s, s * (x + z + G));
      if (half.length < 3) continue;
      // The plane of this half: y = k + gx x + gz z.
      const gx = (upper ? b - a : d - c) / G, gz = (upper ? c - a : d - b) / G, k = (upper ? a : d) - gx * (upper ? x : x + G) - gz * (upper ? z : z + G), l = Math.hypot(gx, 1, gz);
      for (const flat of [false, true]) {
        // Where the map's ground dips towards the water the paving goes on level.
        let pieces = [flat ? cut(half, gx, gz, QUAY - k) : cut(half, -gx, -gz, k - QUAY)].filter((p) => p.length > 2 && Math.abs(area(p)) > 2e-4);
        for (const o of away) pieces = pieces.flatMap((p) => split(p, o).round);
        for (const zone of where) {
          const rest: Spot[][] = [];
          for (const p of pieces) {
            const { within, round } = split(p, zone);
            rest.push(...round);
            if (within.length) sheet(out, zone.kind).piece(within.map(([px, pz]) => [px, flat ? QUAY : k + gx * px + gz * pz, pz]), within.map((q) => course(q, zone)), flat ? [0, 1, 0] : [-gx / l, 1 / l, -gz / l], zone.css);
          }
          pieces = rest;
          if (!pieces.length) break;
        }
      }
    }
    if (++count % 3 === 0) yield;
  }
}
/** Metres along and across the courses. */
const course = ([x, z]: Spot, { dx, dz }: { dx: number; dz: number }): [number, number] => [x * dx + (z - 900) * dz, (z - 900) * dx - x * dz];

/** Pieces of an outline a metre or two long: where they are, the way they run and the way out, over the water. */
interface Rim { ax: number; az: number; bx: number; bz: number; nx: number; nz: number; /** How high it is on the other side. */ beyond: number }
function rim(p: readonly Spot[], closed: boolean, y: number, left: number, most = 2): Rim[] {
  const out: Rim[] = [];
  for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / most)), nx = (-(b[1] - a[1]) / l) * left, nz = ((b[0] - a[0]) / l) * left;
    for (let k = 0; k < n; k++) {
      const at = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [ax, az] = at(k / n), [bx, bz] = at((k + 1) / n), [mx, mz] = at((k + 0.5) / n);
      const beyond = harbour(mx + nx * 0.25, mz + nz * 0.25, -3);
      if (beyond < y - 0.04) out.push({ ax, az, bx, bz, nx, nz, beyond });
    }
  }
  return out;
}
const COPE = { wide: 0.7, up: 0.035 };
const WEED = '#5a5b4b';
/** Walls down into the water, the coping along the edge, and the decks of piers and jetties. */
export function* edges(out: Sheets): Generator<void> {
  const top = (d: Pier, kind: Paving, dx: number, dz: number, css = '#ffffff'): void => { for (const t of triangles(d.p)) sheet(out, kind).piece(t.map(([x, z]) => [x, deckY(d, x, z), z]), t.map((q) => course(q, { dx, dz })), [0, 1, 0], css); };
  const wall = (r: Rim, y: number, low: number, kind: Paving, css: string, off = 0): void => {
    const u = course([r.ax, r.az], { dx: r.nz, dz: -r.nx })[0], l = Math.hypot(r.bx - r.ax, r.bz - r.az), w = (r.bx - r.ax) * r.nz - (r.bz - r.az) * r.nx > 0 ? l : -l;
    const ax = r.ax + r.nx * off, az = r.az + r.nz * off, bx = r.bx + r.nx * off, bz = r.bz + r.nz * off;
    sheet(out, kind).piece([[ax, low, az], [bx, low, bz], [bx, y, bz], [ax, y, az]], [[u, low], [u + w, low], [u + w, y], [u, y]], [r.nx, 0, r.nz], css);
  };
  const cope = (r: Rim, y: number): void => {
    const u = course([r.ax, r.az], { dx: r.nz, dz: -r.nx })[0], l = Math.hypot(r.bx - r.ax, r.bz - r.az), w = (r.bx - r.ax) * r.nz - (r.bz - r.az) * r.nx > 0 ? l : -l, h = y + COPE.up, i = COPE.wide;
    const s = sheet(out, 'large'), a = [r.ax + r.nx * 0.05, r.az + r.nz * 0.05], b = [r.bx + r.nx * 0.05, r.bz + r.nz * 0.05], c = [r.bx - r.nx * i, r.bz - r.nz * i], d = [r.ax - r.nx * i, r.az - r.nz * i];
    s.piece([[a[0], h, a[1]], [b[0], h, b[1]], [c[0], h, c[1]], [d[0], h, d[1]]], [[u, 0.15], [u + w, 0.15], [u + w, 0.9], [u, 0.9]], [0, 1, 0], '#d8d4cc');
    s.piece([[a[0], y - 0.3, a[1]], [b[0], y - 0.3, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]], [[u, 0.2], [u + w, 0.2], [u + w, 0.5], [u, 0.5]], [r.nx, 0, r.nz], '#c9c5bd');
    s.piece([[d[0], y, d[1]], [c[0], y, c[1]], [c[0], h, c[1]], [d[0], h, d[1]]], [[u, 0.2], [u + w, 0.2], [u + w, 0.24], [u, 0.24]], [-r.nx, 0, -r.nz], '#c9c5bd');
  };
  const stones = (r: Rim, y: number): void => { const low = Math.max(-1.2, r.beyond), mid = SEA + 0.45; if (low < mid) { wall(r, y, mid, 'rows', '#b9b5ac'); wall(r, mid, low, 'rows', WEED); } else wall(r, y, low, 'rows', '#b9b5ac'); };
  let count = 0;
  for (const r of rim(COAST, false, QUAY, 1)) { stones(r, QUAY); cope(r, QUAY); if (++count % 80 === 0) yield; }
  yield;
  // Under the boardwalks the old quay is still there, in the shade.
  for (const r of rim(COAST, false, 9, 1, 8)) if (r.beyond > 0) stones({ ...r, beyond: -1.2 }, QUAY - 0.5);
  yield;
  for (const d of PIERS) {
    const way = area(d.p) > 0 ? -1 : 1;
    let long = unit(1, 0), most = 0; // along its longest side
    d.p.forEach((a, i) => { const b = d.p[(i + 1) % d.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > most) { most = l; long = unit(b[0] - a[0], b[1] - a[1]); } });
    if (d.slope) long = unit(d.slope.b[0] - d.slope.a[0], d.slope.b[1] - d.slope.a[1]);
    if (d.make === 'stone') { top(d, 'rows', -long[1], long[0], '#f4f2ee'); for (const r of rim(d.p, true, d.y, way)) { stones(r, d.y); cope(r, d.y); } }
    else if (d.make === 'plank') {
      const stranden0 = Math.abs(long[0] * S[0] + long[1] * S[1]) > 0.98, steps = stranden0 && d.p.length === 4 && d.y < QUAY;
      top(d, 'boards', ...(steps ? long : [-long[1], long[0]] as [number, number]), steps ? '#fff2dc' : '#ffffff');
      for (const r of rim(d.p, true, d.y, way)) wall(r, d.y, Math.max(r.beyond, d.y - 0.42), 'boards', '#b09b80');
    } else {
      if (d.slope) top(d, 'boards', -long[1], long[0], '#b9b6b0'); else top(d, 'boards', -long[1], long[0], '#e4dfd6');
      for (const r of rim(d.p, true, d.y, way)) if (!d.slope) wall(r, d.y, SEA - 0.4, 'asphalt', '#e0ddd6');
      else { const low = (x: number, z: number) => deckY(d, x, z); sheet(out, 'asphalt').piece([[r.ax, low(r.ax, r.az) - 0.16, r.az], [r.bx, low(r.bx, r.bz) - 0.16, r.bz], [r.bx, low(r.bx, r.bz), r.bz], [r.ax, low(r.ax, r.az), r.az]], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]], [r.nx, 0, r.nz], '#c9ccce'); }
    }
    yield;
  }
  for (const f of FINGERS) {
    const [ax, az, bx, bz] = f, y = fingerY(f), [dx, dz] = unit(bx - ax, bz - az), p: Spot[] = ribbon(ax, az, bx, bz, -FINGER, FINGER);
    sheet(out, 'boards').piece(p.map(([x, z]) => [x, y, z]), p.map((q) => course(q, { dx: -dz, dz: dx })), [0, 1, 0], '#e4dfd6');
    for (const [i, n] of [[0, [dz, -dx]], [2, [-dz, dx]], [1, [dx, dz]]] as const) { const [a, b] = [p[i], p[(i + 1) % 4]]; sheet(out, 'asphalt').piece([[a[0], y - 0.3, a[1]], [b[0], y - 0.3, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]], [n[0], 0, n[1]], '#c9ccce'); }
  }
  // The channel along Stranden: smooth pale stone, a little hollow.
  const s = sheet(out, 'large'), dip = [[-CHANNEL, 0], [-CHANNEL * 0.72, -0.035], [-CHANNEL * 0.28, -0.035], [0, 0]];
  for (let k = 1; k < dip.length; k++) {
    const [d0, y0] = dip[k - 1], [d1, y1] = dip[k], end = STRANDEN.length - 1, q = [stranden(-8, d0), stranden(end, d0), stranden(end, d1), stranden(-8, d1)], up = (y1 - y0) / (d1 - d0), l = Math.hypot(up, 1);
    s.piece(q.map(([x, z], i) => [x, QUAY + (i < 2 ? y0 : y1), z]), [[0, 0.1 + k * 0.28], [end + 8, 0.1 + k * 0.28], [end + 8, 0.38 + k * 0.28], [0, 0.38 + k * 0.28]], [(-up * STRANDEN.nx) / l, 1 / l, (-up * STRANDEN.nz) / l], '#cbc7be');
  }
}
