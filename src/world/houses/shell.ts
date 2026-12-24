import * as THREE from 'three';
import { shrink, within, type Spot } from './skeleton';

/**
 * The planes of a pitched roof over any outline, seen from above. Each knows how far in from its eaves (`t`) every corner is; roofs.ts turns that into
 * heights. A house that nearly fills a rectangle gets the planes of the rectangle, cut to its outline, as builders do; others follow their walls (skeleton.ts).
 */
export type Ring = [x: number, z: number][];
export interface Plane { /** Along the eaves, and in from them. */ dx: number; dz: number; nx: number; nz: number; band: number; pts: Spot[]; tris: number[][] }
/** Something along a wall: its corners, and how far in under the roof each is. */
export interface Along { edge: number; pts: Spot[] }
export interface Shell {
  planes: Plane[]; tops: { ring: Spot[]; holes: Spot[][] }[];
  /** Upright walls between the eaves and the roof: the foot, then back over the top. They may reach below the eaves. */ rakes: Along[];
  /** The rim of the roof out over each wall, from the end of the wall to its beginning. */ rims: Along[];
  /** The outline with the eaves, ring by ring as the walls. */ eaves: Ring[]; end: number;
}
export interface Shape {
  /** For each wall whether a slope rises from it; the others end in a gable. */ slopes: boolean[];
  /** How far the roof stands out over each wall. */ over: number[];
  breaks: number[]; cap: number; /** Where the gables begin to lean back. */ turn?: number;
}

const area = (r: readonly (readonly number[])[]): number => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const total = (rings: readonly Ring[]): number => rings.reduce((a, r) => a + area(r), 0);

/** Triangles of an outline, or nothing if they do not cover it exactly once. */
export function fill(ring: readonly (readonly number[])[], holes: readonly (readonly (readonly number[])[])[] = []): number[][] | undefined {
  const all = [...ring, ...holes.flat()], size = area(ring) + holes.reduce((a, h) => a + area(h), 0), v = (r: readonly (readonly number[])[]) => r.map((p) => new THREE.Vector2(p[0], p[1]));
  if (size < -1e-3) return undefined;
  const tris = ring.length === 3 && !holes.length ? [[0, 1, 2]] : THREE.ShapeUtils.triangulateShape(v(ring), holes.map(v)); let sum = 0;
  for (const t of tris) { const a = area(t.map((k) => all[k])); if (a < 0) t.reverse(); sum += Math.abs(a); }
  return Math.abs(sum - size) < 0.01 + size * 1e-3 ? tris : undefined;
}

/** The outline moved out by its own number of metres at each wall; nothing if a wall would turn round. */
export function spread(rings: readonly Ring[], over: readonly number[]): Ring[] | undefined {
  const out: Ring[] = []; let from = 0;
  for (const ring of rings) {
    const n = ring.length, ways = ring.map(([x, z], i) => { const [qx, qz] = ring[(i + 1) % n], l = Math.hypot(qx - x, qz - z); return [(qx - x) / l, (qz - z) / l]; });
    const moved = ring.map(([x, z], i): [number, number] => {
      const j = (i + n - 1) % n, [ax, az] = ways[j], [bx, bz] = ways[i], oa = over[from + j], ob = over[from + i], det = ax * bz - az * bx; // a wall that runs along (dx, dz) looks out to (dz, -dx)
      if (Math.abs(det) < 0.05) { const o = Math.min(oa, ob); return [x + bz * o, z - bx * o]; }
      return [x + (ax * ob - bx * oa) / det, z + (az * ob - bz * oa) / det];
    });
    for (let i = 0; i < n; i++) {
      const p = moved[i], q = moved[(i + 1) % n], w = Math.max(over[from + i], over[from + ((i + n - 1) % n)]);
      if ((q[0] - p[0]) * ways[i][0] + (q[1] - p[1]) * ways[i][1] < 0.02 || Math.hypot(p[0] - ring[i][0], p[1] - ring[i][1]) > w * 2.2 + 1e-6) return undefined;
    }
    out.push(moved); from += n;
  }
  return out;
}

/** A roof whose planes rise from the walls themselves, whatever the outline, courtyards included. */
export function following(rings: readonly Ring[], shape: Shape): Shell | undefined {
  const { slopes, over, breaks, cap, turn } = shape, eaves = spread(rings, over); if (!eaves) return undefined;
  const out = Math.max(...over.map((o, i) => (slopes[i] ? o : 0))), still = new Set(slopes.flatMap((s, i) => (s ? [] : [i])));
  if (slopes.some((s, i) => s && Math.abs(over[i] - out) > 1e-9)) return undefined; // all eaves start at the same time
  const f = shrink(eaves, slopes.map(Number), breaks.map((b) => b + out), cap + out, turn === undefined || !still.size ? undefined : { at: turn + out, edges: still }); if (!f) return undefined;
  const real = (s: Spot): Spot => [s[0], s[1], s[2] - out], planes: Plane[] = [], rakes: Along[] = [], rims: Along[] = []; let sum = 0;
  const flat = eaves.flatMap((r) => r.map((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }));
  const bands = [...breaks.filter((b) => b < cap - 1e-3), ...(turn !== undefined && still.size ? [turn] : [])].sort((a, b) => a - b);
  for (const { edge, band, still: wall, ring } of f.faces) {
    if (wall) {
      const [dx, dz] = flat[edge], o = over[edge], pts = ring.map(real); rakes.push({ edge, pts: pts.map(([x, z, t]): Spot => [x - dz * o, z + dx * o, t]) }); rims.push({ edge, pts: [...pts.slice(1), pts[0]] }); continue;
    }
    const size = area(ring); if (size < -1e-3) return undefined; sum += size; if (size < 1e-4) continue;
    const tris = fill(ring); if (!tris) return undefined;
    const [dx, dz] = flat[edge], low = band ? bands[band - 1] : -Infinity; // a break and a turn count as bands each, but only breaks change the slope
    planes.push({ dx, dz, nx: -dz, nz: dx, band: breaks.filter((b) => b <= low + 1e-6).length, pts: ring.map(real), tris });
  }
  let from = 0; for (const r of eaves) { r.forEach((p, i) => { if (slopes[from + i]) { const q = r[(i + 1) % r.length]; rims.push({ edge: from + i, pts: [[q[0], q[1], -out], [p[0], p[1], -out]] }); } }); from += r.length; }
  for (const t of f.tops) { if (!fill(t.ring, t.holes)) return undefined; sum += area(t.ring) + t.holes.reduce((a, h) => a + area(h), 0); }
  const size = total(eaves); if (Math.abs(sum - size) > 0.02 + size * 1e-3) return undefined;
  return { planes, tops: f.tops.map((t) => ({ ring: t.ring.map(real), holes: t.holes.map((h) => h.map(real)) })), rakes, rims, eaves, end: f.end - out };
}

export interface Box { x: number; z: number; ux: number; uz: number; /** Half-lengths along and across. */ a: number; b: number }
/** The smallest rectangle round an outline, the long way first. */
export function boxOf(ring: Ring): Box & { fill: number } {
  let best: Box | undefined, least = Infinity;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.3) return;
    const ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, z] of ring) { const a = x * ux + z * uz, b = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const size = (a1 - a0) * (b1 - b0); if (size >= least - 1e-6) return; least = size;
    const a = (a0 + a1) / 2, b = (b0 + b1) / 2, long = a1 - a0 >= b1 - b0;
    best = { x: a * ux - b * uz, z: a * uz + b * ux, ux: long ? ux : -uz, uz: long ? uz : ux, a: Math.max(a1 - a0, b1 - b0) / 2, b: Math.min(a1 - a0, b1 - b0) / 2 };
  });
  return { ...(best ?? { x: ring[0][0], z: ring[0][1], ux: 1, uz: 0, a: 1, b: 1 }), fill: Math.abs(area(ring)) / (least || 1) };
}

/** Straight lines that a roof rises from: `t` at a place is how far in it is, plus `lag`. */
export interface Line { nx: number; nz: number; c: number; lag: number }
export const reach = (l: Line, x: number, z: number): number => l.nx * x + l.nz * z - l.c + l.lag;
/** The lines of a rectangle: both long sides, and the ends if the roof slopes there too, from `lag` up. */
export function linesOf(g: Box, ends?: number, single = false): Line[] {
  const line = (nx: number, nz: number, half: number, lag = 0): Line => ({ nx, nz, c: nx * g.x + nz * g.z - half, lag }), out = [line(-g.uz, g.ux, g.b)];
  if (!single) out.push(line(g.uz, -g.ux, g.b)); if (ends !== undefined) out.push(line(g.ux, g.uz, g.a, ends), line(-g.ux, -g.uz, g.a, ends));
  return out;
}

/** A roof of straight planes, cut to the outline. Walls that stand back under a plane go up to it. */
export function across(ring: Ring, lines: readonly Line[], over: readonly number[], breaks: readonly number[], cap: number): Shell | undefined {
  const [eaves] = spread([ring], over) ?? []; if (!eaves) return undefined;
  const planes: Plane[] = [], tops: Shell['tops'] = [], t = (x: number, z: number): number => Math.min(...lines.map((l) => reach(l, x, z))), edges = [0, ...breaks.filter((b) => b < cap - 1e-3)]; let sum = 0, end = 0;
  const whole = fill(eaves); if (!whole) return undefined;
  /** The part of the outline where all of `keep` are above 0; in triangles if it is too bent to be cut in one. */
  const part = (keep: ((p: readonly number[]) => number)[], put: (pts: Spot[], tris: number[][]) => void): void => {
    const cut = (r: Ring): Ring => keep.reduce((q, f) => clip(q, f), r), one = cut(eaves), tris = one.length > 2 ? fill(one) : [];
    const simple = tris && !doubled(one), pieces = simple ? [one] : whole.map((k) => cut(k.map((i) => eaves[i])));
    for (const p of pieces) { if (p.length < 3 || area(p) < 1e-4) continue; const f = p === one && tris ? tris : fan(p); sum += area(p); const pts = p.map(([x, z]): Spot => { const v = t(x, z); end = Math.max(end, v); return [x, z, v]; }); put(pts, f); }
  };
  lines.forEach((l, i) => edges.forEach((low, k) => {
    const high = edges[k + 1] ?? cap, d = (p: readonly number[]): number => reach(l, p[0], p[1]);
    part([...lines.flatMap((m, j) => (j === i ? [] : [(p: readonly number[]) => reach(m, p[0], p[1]) - d(p)])), ...(k ? [(p: readonly number[]) => d(p) - low] : []), ...(high < Infinity ? [(p: readonly number[]) => high - d(p)] : [])],
      (pts, tris) => planes.push({ dx: l.nz, dz: -l.nx, nx: l.nx, nz: l.nz, band: k, pts, tris }));
  }));
  if (cap < Infinity) part(lines.map((l) => (p: readonly number[]) => reach(l, p[0], p[1]) - cap), (pts, tris) => { if (pts.length === tris.length + 2) tops.push({ ring: pts.map(([x, z]): Spot => [x, z, cap]), holes: [] }); else for (const f of tris) tops.push({ ring: f.map((i): Spot => [pts[i][0], pts[i][1], cap]), holes: [] }); });
  const size = area(eaves); if (Math.abs(sum - size) > 0.02 + size * 1e-3) return undefined;
  /** From the end of each side to its beginning, with a corner wherever the roof over it bends. */
  const over2 = (r: Ring): Along[] => r.map((p, i) => {
    const q = r[(i + 1) % r.length], dx = q[0] - p[0], dz = q[1] - p[1], cuts = new Set<number>(), along = lines.map((l) => [reach(l, p[0], p[1]), l.nx * dx + l.nz * dz] as const), cross = (a: number, b: number): void => { const s = -a / b; if (s > 1e-4 && s < 1 - 1e-4) cuts.add(s); };
    along.forEach(([a, b], k) => { for (const [c, d] of along.slice(k + 1)) cross(a - c, b - d); for (const h of [...edges, cap]) if (h < Infinity) cross(a - h, b); });
    const all = [1, ...[...cuts].sort((a, b) => b - a), 0].map((s): Spot => [p[0] + dx * s, p[1] + dz * s, Math.min(cap, t(p[0] + dx * s, p[1] + dz * s))]);
    return { edge: i, pts: all.filter((s, k) => { const a = all[k - 1], b = all[k + 1]; if (!a || !b) return true; const f = Math.hypot(s[0] - a[0], s[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.abs(a[2] + (b[2] - a[2]) * f - s[2]) > 1e-3; }) };
  });
  const rakes = over2(ring).map(({ edge, pts }): Along => { const p = ring[edge], q = ring[(edge + 1) % ring.length]; return { edge, pts: [[p[0], p[1], 0], [q[0], q[1], 0], ...pts] }; });
  return { planes, tops, rakes, rims: over2(eaves), eaves: [eaves], end };
}

function clip(r: Ring, f: (p: readonly number[]) => number): Ring {
  const out: Ring = []; let p = r[r.length - 1], fp = p ? f(p) : 0;
  for (const q of r) { const fq = f(q); if (fp > 0 !== fq > 0) { const s = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); } if (fq > 0) out.push(q); p = q; fp = fq; }
  return out.filter((a, i) => { const b = out[(i + 1) % out.length]; return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1e-5; });
}
const fan = (p: Ring): number[][] => p.slice(2).map((_, i) => [0, i + 1, i + 2]);
/** Whether an outline runs back over itself, as when a cut leaves two pieces joined by a line. */
function doubled(r: Ring): boolean {
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
    const [a, b, c, d] = [r[i], r[(i + 1) % r.length], r[j], r[(j + 1) % r.length]], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], l = Math.hypot(ux, uz), m = Math.hypot(vx, vz);
    if ((ux * vx + uz * vz) / (l * m || 1) > -0.9999 || Math.abs((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / (l || 1) > 1e-3) continue;
    const s = ((c[0] - a[0]) * ux + (c[1] - a[1]) * uz) / l, e = ((d[0] - a[0]) * ux + (d[1] - a[1]) * uz) / l; if (Math.min(l, Math.max(s, e)) - Math.max(0, Math.min(s, e)) > 0.01) return true;
  }
  return false;
}

/** How far in from its eaves a place of the roof is; nothing where there is no roof. */
export function depth(s: Shell, x: number, z: number): number | undefined {
  for (const t of s.tops) if (within(x, z, t.ring) && !t.holes.some((h) => within(x, z, h))) return t.ring[0][2];
  for (const p of s.planes) if (within(x, z, p.pts)) { const o = p.pts[0]; return o[2] + (x - o[0]) * p.nx + (z - o[1]) * p.nz; }
  return undefined;
}
