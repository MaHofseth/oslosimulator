import type { ChunkData } from '../../../map';
import { rgb, type Mesher, type RGB, type Vec } from '../../mesh';
import { dice, prism, sides, type Side, type Spot } from '../gronland/kit';
import { near } from '../gronland/street';
import { inPoly, Lines, out, type Ground } from '../sthanshaugen/kit';
import { person } from '../sthanshaugen/park';
import { bench, lathe, solid, tri } from '../youngstorget/kit';
import { CHAPEL, CROSS, FIGURE, from, GATES, HEDGES, LAWN, MEMORIALS, OUTLINE, OVAL, PLANS, POOL, UNFENCED, V, WHITE } from './plan';
import { layAt } from './stones';

type Roads = ChunkData['roads'];
const GRANITE = rgb('#96938c'), PALE = rgb('#d3d0c6'), DARK = rgb('#77746e'), BRONZE = rgb('#54584c'), IRON = rgb('#2b2f31'), GRAVEL = rgb('#a79d8b'), ASPHALT = rgb('#5d5d5f'), SOIL = rgb('#4c4136'), BLOOM = rgb('#b8343f'), BOX = rgb('#3c5a30');
const LEAVES: readonly RGB[] = ['#6b5a37', '#5f6b36', '#75633f', '#556432'].map((c) => rgb(c));

/** The sides of the outline that have the wire fence. */
export const fenced = (): Side[] => sides(OUTLINE).filter((s) => { const a = OUTLINE.indexOf(s.a), b = OUTLINE.indexOf(s.b), n = OUTLINE.length; return !UNFENCED.has((a + 1) % n === b ? a : b); });
export const WIRE = { foot: 0, high: 1.35, panel: 3, clear: 0.6 } as const;

/**
 * A clipped hedge in pieces as long as it is wide, each with leaves of a slightly different green, open where a path goes through. Tells the middles
 * of its pieces; with `hard` it is a wall as well.
 */
export function* hedge(to: Mesher, hard: number[], h: { p: readonly Spot[]; h: number; w: number }, ways: Lines, g: Ground): Generator<void, Spot[]> {
  const put: Spot[] = [];
  for (let i = 1; i < h.p.length; i++) {
    const [ax, az] = h.p[i - 1], [bx, bz] = h.p[i], long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long, n = Math.max(1, Math.round(long / 1.1)), l = long / n;
    const at = (k: number): Spot => [ax + dx * l * k, az + dz * l * k], free = (k: number): boolean => k >= 0 && k < n && ways.edge(...at(k + 0.5), 4) > h.w / 2 + 0.25;
    for (let k = 0; k < n; k++) {
      if (!free(k)) continue;
      const P = (j: number, r: number, y: number): Vec => { const [x, z] = at(j), wob = (dice(j, r * 3 + y) - 0.5) * 0.14, w = r * (h.w / 2 + wob); return [x - dz * w, g(x, z) + (y ? y * h.h + wob : -0.15), z + dx * w]; };
      const [mx, mz] = at(k + 0.5), mid: Vec = [mx, g(mx, mz) + h.h / 2, mz], c = (s: number): RGB => LEAVES[Math.floor(dice(k, s) * LEAVES.length)];
      for (const r of [-1, 1]) { out(to, P(k, r, 0), P(k + 1, r, 0), P(k + 1, r, 0.55), P(k, r, 0.55), mid, c(r)); out(to, P(k, r, 0.55), P(k + 1, r, 0.55), P(k + 1, r * 0.9, 1), P(k, r * 0.9, 1), mid, c(r + 5)); }
      out(to, P(k, -0.9, 1), P(k + 1, -0.9, 1), P(k + 1, 0.9, 1), P(k, 0.9, 1), mid, c(9));
      if (!free(k - 1)) out(to, P(k, -1, 0), P(k, 1, 0), P(k, 0.9, 1), P(k, -0.9, 1), mid, c(2)); if (!free(k + 1)) out(to, P(k + 1, -1, 0), P(k + 1, 1, 0), P(k + 1, 0.9, 1), P(k + 1, -0.9, 1), mid, c(3));
      solid(hard, mx, mz, dx, dz, l, h.w, mid[1] - h.h / 2 - 0.2, mid[1] + h.h / 2); put.push([mx, mz]);
      if (k % 12 === 11) yield;
    }
  }
  return put;
}

/** Two posts of granite with a cap on either side of the way, and the leaves of an iron gate that stand open. */
function gate(to: Mesher, hard: number[], { at: [x, z], way: [wx, wz], wide }: (typeof GATES)[number], g: Ground): void {
  const l = Math.hypot(wx, wz), fx = wx / l, fz = wz / l;
  for (const s of [-1, 1]) {
    const o = s * (wide / 2 + 0.35), px = x - fz * o, pz = z + fx * o, y = g(px, pz);
    to.box(px, y - 0.3, pz, fx, fz, 0.62, 2.35, 0.62, GRANITE); to.box(px, y + 2.05, pz, fx, fz, 0.8, 0.16, 0.8, DARK); lathe(to, px, pz, [[0.4, y + 2.21], [0, y + 2.5]], GRANITE, 4, Math.atan2(fz, fx) + Math.PI / 4); solid(hard, px, pz, fx, fz, 0.62, 0.62, y, y + 2.3);
    const n = 9, leaf = wide / 2 - 0.1, q = (k: number): Spot => [px + fx * (0.35 + (leaf * k) / n), pz + fz * (0.35 + (leaf * k) / n)]; // swung inwards, along the way
    for (let k = 0; k <= n; k++) { const [a, b] = q(k); to.box(a, y + 0.12, b, fx, fz, 0.03, 1.35 + Math.sin((k / n) * Math.PI) * 0.25, 0.03, IRON); }
    const [a, b] = q(n / 2); for (const h of [0.2, 1.3]) to.box(a, y + h, b, fx, fz, 0.04, 0.05, leaf, IRON); solid(hard, a, b, fx, fz, leaf, 0.06, y, y + 1.5);
  }
}

/** A flat patch on the ground, laid over its shape in small squares: gravel, or a bed. */
export function patch(to: Mesher, p: readonly Spot[], g: Ground, c: RGB, lift = 0.03, size = 2): void {
  const n = p.length, mx = p.reduce((s, q) => s + q[0], 0) / n, mz = p.reduce((s, q) => s + q[1], 0) / n, r = Math.max(...p.map(([x, z]) => Math.hypot(x - mx, z - mz))), rings = Math.max(1, Math.ceil(r / size)), P = (k: number, t: number): Vec => { const [x, z] = p[k % n], a = mx + (x - mx) * t, b = mz + (z - mz) * t; return [a, g(a, b) + lift, b]; };
  for (let k = 0; k < n; k++) for (let j = 0; j < rings; j++) {
    const a = P(k, j / rings), b = P(k + 1, j / rings), d = P(k, (j + 1) / rings), e = P(k + 1, (j + 1) / rings), under: Vec = [mx, a[1] - 50, mz], m = 0.94 + dice(k, j) * 0.1, col: RGB = [c[0] * m, c[1] * m, c[2] * m];
    out(to, a, b, e, d, under, col);
  }
}
const ellipse = (o: Spot, r: number, s: number, n = 28): Spot[] => Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return from(o, Math.cos(a) * r, Math.sin(a) * s); });

/** A headstone of the war graves, all of them alike: white, with a rounded top. */
function white(to: Mesher, x: number, z: number, g: Ground, dx: number, dz: number, h = 0.82): void {
  const y = g(x, z), w = 0.19, P = (r: number, t: number, f: number): Vec => [x + dx * r - dz * f, y + t, z + dz * r + dx * f], mid: Vec = [x, y + 0.4, z], d = 0.045;
  for (const f of [-d, d]) { out(to, P(-w, -0.1, f), P(w, -0.1, f), P(w, h - 0.08, f), P(-w, h - 0.08, f), mid, PALE); out(to, P(-w, h - 0.08, f), P(w, h - 0.08, f), P(0, h, f), P(0, h, f), mid, PALE); }
  for (const r of [-w, w]) { out(to, P(r, -0.1, -d), P(r, -0.1, d), P(r, h - 0.08, d), P(r, h - 0.08, -d), mid, PALE); out(to, P(r, h - 0.08, -d), P(r, h - 0.08, d), P(0, h, d), P(0, h, -d), mid, PALE); }
}

/** The war graves and the memorials. Tells how many headstones there are. */
function* fallen(to: Mesher, beds: Mesher, hard: number[], ways: Lines, g: Ground): Generator<void, number> {
  let n = 0; const line = new Lines(); line.add([...LAWN, LAWN[0]], 0);
  // The Commonwealth's: rows across the lawn, each in a bed of its own, and the cross on its eight-sided steps.
  const [cx, cz] = CROSS, [mx, mz] = [LAWN.reduce((s, p) => s + p[0], 0) / 3, LAWN.reduce((s, p) => s + p[1], 0) / 3];
  const e: Spot = [(LAWN[1][0] - LAWN[0][0]) / 44.54, (LAWN[1][1] - LAWN[0][1]) / 44.54]; // the rows run along the longest side
  const w = Math.sign((mx - LAWN[0][0]) * -e[1] + (mz - LAWN[0][1]) * e[0]), n0: Spot = [-e[1] * w, e[0] * w];
  for (let r = 1.6; r < 26; r += 3.2) for (let t = 0; t < 46; t += 1.02) {
    const x = LAWN[0][0] + e[0] * t + n0[0] * r, z = LAWN[0][1] + e[1] * t + n0[1] * r;
    if (!inPoly(x, z, LAWN) || line.edge(x, z, 3) < 1 || Math.hypot(x - cx, z - cz) < 4 || ways.edge(x, z, 2) < 0.6) continue;
    white(to, x, z, g, e[0], e[1]); beds.box(x + n0[0] * 0.3, g(x, z) - 0.05, z + n0[1] * 0.3, e[0], e[1], 0.42, 0.08, 1.02, SOIL); if (n % 3) lathe(beds, x + n0[0] * 0.32, z + n0[1] * 0.32, [[0.2, g(x, z)], [0.16, g(x, z) + 0.2], [0, g(x, z) + 0.26]], n % 3 === 1 ? BLOOM : BOX, 5); n++;
  }
  yield;
  { const y = g(cx, cz); for (const [r, a, b] of [[2, -0.3, 0.25], [1.5, 0.25, 0.5], [1, 0.5, 0.75]]) lathe(to, cx, cz, [[r, y + a], [r, y + b], [0, y + b]], PALE, 8, Math.PI / 8); lathe(to, cx, cz, [[0.62, y + 0.75], [0.55, y + 1.7], [0, y + 1.7]], PALE, 8, Math.PI / 8); lathe(to, cx, cz, [[0.24, y + 1.7], [0.17, y + 6], [0, y + 6.05]], PALE, 8, Math.PI / 8); to.box(cx, y + 4.75, cz, e[0], e[1], 0.24, 0.3, 1.9, PALE); solid(hard, cx, cz, 1, 0, 2.2, 2.2, y, y + 1.7); }
  // The two beds by the gate towards Majorstuen: white stones close together on low mounds.
  const [wx, wz] = [(WHITE[0][0] + WHITE[3][0]) / 2, (WHITE[0][1] + WHITE[3][1]) / 2]; // the rows run towards Majorstuen
  const f: Spot = [0.86, -0.51];
  for (const bed of [-1, 1]) {
    const m: Spot = [wx + f[0] * bed * 4.6, wz + f[1] * bed * 4.6]; if (!inPoly(...m, WHITE)) continue;
    for (let r = -1; r <= 1; r++) { const o: Spot = [m[0] - f[1] * r * 1.9, m[1] + f[0] * r * 1.9]; beds.box(o[0], g(...o) - 0.12, o[1], f[0], f[1], 0.9, 0.2, 6.6, SOIL); for (let t = -3; t <= 3; t += 0.75) { const x = o[0] + f[0] * t, z = o[1] + f[1] * t; white(to, x, z, g, f[0], f[1], 0.7); if (Math.round(t * 4) % 2 === 0) lathe(beds, x - f[1] * 0.28, z + f[0] * 0.28, [[0.17, g(x, z)], [0, g(x, z) + 0.3]], BLOOM, 5); n++; } }
  }
  { const [x, z] = FIGURE, y = g(x, z); to.box(x, y - 0.2, z, f[0], f[1], 1.1, 0.9, 1.1, DARK); person(to, x, y + 0.7, z, -f[0], -f[1], 1.9, BRONZE, true); solid(hard, x, z, f[0], f[1], 1.1, 1.1, y, y + 2.4); }
  yield;
  for (const { at: [x, z], kind } of MEMORIALS) {
    const y = g(x, z), dx = V[0], dz = V[1];
    if (kind === 'obelisk') { // white granite on two steps, with a band of plain relief left as a darker field, and a bed on either side
      to.box(x, y - 0.4, z, dx, dz, 6, 0.55, 6, PALE); to.box(x, y + 0.15, z, dx, dz, 4.4, 0.25, 4.4, PALE); to.box(x, y + 0.4, z, dx, dz, 2.5, 0.9, 2.5, GRANITE); to.box(x, y + 1.3, z, dx, dz, 1.9, 0.5, 1.9, PALE); lathe(to, x, z, [[1.05, y + 1.8], [0.72, y + 5.6], [0.45, y + 6], [0, y + 6.05]], PALE, 4, Math.atan2(dz, dx) + Math.PI / 4); solid(hard, x, z, dx, dz, 2.5, 2.5, y, y + 5);
      for (const s of [-1, 1]) beds.box(x + dx * s * 4.2, y - 0.1, z + dz * s * 4.2, dx, dz, 4, 0.3, 1.4, BLOOM);
    } else if (kind === 'slab') { to.box(x, y - 0.3, z, dx, dz, 1.4, 0.45, 3.2, DARK); to.box(x, y + 0.15, z, dx, dz, 0.45, 1.75, 2.4, GRANITE); solid(hard, x, z, dx, dz, 2.4, 0.5, y, y + 1.9); }
    else { to.box(x, y - 0.3, z, dx, dz, 1.6, 0.5, 1.6, DARK); to.box(x, y + 0.2, z, dx, dz, 0.75, 2.3, 0.75, GRANITE); to.box(x, y + 2.5, z, dx, dz, 0.9, 0.18, 0.9, PALE); solid(hard, x, z, dx, dz, 0.8, 0.8, y, y + 2.6); }
  }
  return n;
}

/** Benches along the paths inside, green slats on iron, on alternate sides and well apart, where no stone or tree is in the way. */
function* benches(to: Mesher, roads: Roads, ways: Lines, trees: readonly Spot[], hedges: Lines, g: Ground, every = 62): Generator<void, Spot[]> {
  const put: Spot[] = []; let side = 1;
  for (const r of roads) {
    if (r.t !== 'f') continue; yield;
    for (let i = 1, run = every / 2; i < r.p.length / 2; i++) {
      const ax = r.p[i * 2 - 2], az = r.p[i * 2 - 1], bx = r.p[i * 2], bz = r.p[i * 2 + 1], len = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / len, uz = (bz - az) / len;
      for (; run < len; run += every) {
        const o = (r.w / 2 + 0.75) * side, x = ax + ux * run - uz * o, z = az + uz * run + ux * o; side = -side;
        if (len < 4 || !inPoly(x, z, OUTLINE) || ways.edge(x, z, 3) < 0.45 || hedges.edge(x, z, 3) < 1.4 || layAt(x, z) === 'none' && near([...LAWN, LAWN[0]], x, z).d < 1 || PLANS.some((q) => Math.hypot(q.at[0] - x, q.at[1] - z) < 60 && inPoly(x, z, q.p.map(([u, v]) => from(q.at, u, v)))) || trees.some(([a, b]) => Math.abs(a - x) < 1.4 && Math.abs(b - z) < 1.4) || put.some(([a, b]) => Math.hypot(a - x, b - z) < 24)) continue;
        bench(to, x, z, Math.min(g(x + ux * 0.9, z + uz * 0.9), g(x - ux * 0.9, z - uz * 0.9)), ux * -side, uz * -side, true); put.push([x, z]);
      }
      run -= len;
    }
  }
  return put;
}

/** What stands about in the cemetery besides the graves. `stone` and `bush` are seen from further off than `small`. */
export function* yard(to: { stone: Mesher; bush: Mesher; small: Mesher; beds: Mesher; ground: Mesher; water: Mesher }, hard: number[], roads: Roads, ways: Lines, trees: readonly Spot[], g: Ground): Generator<void, { hedges: Lines; benches: Spot[]; headstones: number; pieces: number }> {
  const hedges = new Lines(); let pieces = 0;
  for (const h of HEDGES) { const l = yield* hedge(to.bush, hard, h, ways, g); pieces += l.length; hedges.add(h.p, h.w); yield; }
  for (const q of GATES) gate(to.stone, hard, q, g); yield;
  const headstones = yield* fallen(to.stone, to.beds, hard, ways, g); yield;
  patch(to.ground, [[-5, 10.4], [6, 10.4], [9, 15], [9, 21], [-8, 21], [-8, 15]].map(([u, v]) => from(CHAPEL, u, v)), g, ASPHALT); // the forecourt of the chapel
  // The memorial for children: gravel in an oval, a low ring of stone in the middle with a bed in it, and benches round it.
  patch(to.ground, ellipse(OVAL.at, OVAL.r, OVAL.s), g, GRAVEL); { const [x, z] = OVAL.at, y = g(x, z); lathe(to.stone, x, z, [[2.4, y - 0.2], [2.4, y + 0.38], [2, y + 0.38], [2, y + 0.25], [0, y + 0.3]], GRANITE, 18); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.3 + k * 0.17; lathe(to.beds, x + Math.cos(a) * r, z + Math.sin(a) * r, [[0.34, y + 0.26], [0.26, y + 0.52], [0, y + 0.62]], k % 2 ? BLOOM : PALE, 6); } solid(hard, x, z, 1, 0, 3.8, 3.8, y, y + 0.4); }
  for (const a of [0.4, 1.4, 2.6, 3.9, 5.2]) { const [x, z] = from(OVAL.at, Math.cos(a) * (OVAL.r - 1), Math.sin(a) * (OVAL.s - 1)), l = Math.hypot(x - OVAL.at[0], z - OVAL.at[1]), ox = (x - OVAL.at[0]) / l, oz = (z - OVAL.at[1]) / l; bench(to.small, x, z, g(x, z), oz, -ox, true); }
  // The dark pool on its lawn, with a kerb of granite.
  { const [x, z] = POOL.at, n = 24, ring = Array.from({ length: n }, (_, k): Spot => [x + Math.cos((k / n) * Math.PI * 2) * POOL.r, z + Math.sin((k / n) * Math.PI * 2) * POOL.r]), y = Math.max(g(x, z), ...ring.map((q) => g(...q))) + 0.06, low = Math.min(...ring.map((q) => g(...q))) - 0.2; lathe(to.stone, x, z, [[POOL.r + 0.35, low], [POOL.r + 0.35, y + 0.14], [POOL.r, y + 0.14], [POOL.r, y - 0.1]], GRANITE, n); for (let k = 0; k < n; k++) tri(to.water, [x, y, z], [ring[(k + 1) % n][0], y, ring[(k + 1) % n][1]], [ring[k][0], y, ring[k][1]], [255, 255, 255]); prism(hard, ring, low, y + 0.2); }
  yield;
  // The beds of flowers at the car park by Borgen.
  { const o: Spot = [-1893, -1770]; for (let k = 0; k < 7; k++) { const x = o[0] + k * 1.3, z = o[1] + k * 0.28; if (ways.edge(x, z, 3) < 0.7) continue; lathe(to.beds, x, z, [[0.62, g(x, z) - 0.1], [0.5, g(x, z) + 0.25], [0, g(x, z) + 0.42]], k % 2 ? BLOOM : BOX, 7); } }
  yield;
  const seats = yield* benches(to.small, roads, ways, trees, hedges, g);
  return { hedges, benches: seats, headstones, pieces };
}

/** Rounds that visitors walk: along the longer paths, out on one side and back on the other. */
export function rounds(paths: readonly (readonly number[])[], many = 9): Spot[][] {
  const long = paths.map((l) => { const p: Spot[] = []; for (let i = 1; i + 1 < l.length; i += 2) if (inPoly(l[i], l[i + 1], OUTLINE)) p.push([l[i], l[i + 1]]); return { p, long: p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0) }; }).filter((l) => l.long > 60).sort((a, b) => b.long - a.long).slice(0, many);
  return long.map(({ p }) => { const off = (q: readonly Spot[]): Spot[] => q.map(([x, z], i) => { const [ax, az] = q[Math.max(0, i - 1)], [bx, bz] = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1; return [x - ((bz - az) / l) * 0.45, z + ((bx - ax) / l) * 0.45]; }); return [...off(p), ...off([...p].reverse())]; });
}
