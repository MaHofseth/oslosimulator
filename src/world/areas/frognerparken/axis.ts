import { lamps } from '../../../shade/lamps';
import { rgb, type Vec } from '../../mesh';
import { dice } from '../gronland/kit';
import { drum, out } from '../sthanshaugen/kit';
import { bench, lathe, solid } from '../youngstorget/kit';
import { bearer, column } from './figures';
import { balustrade, block, BRONZE, DARK, face, GLASS, GRANITE, GRASS, hardBlock, IRON, land, over, P, PALE, rect, shape, SOIL, stair, top, turn, Works, type Ground } from './kit';
import { BRIDGE, COLUMNS, ENDS, ENDS_OF_TOP, FLOORS, HILL, LANTERNS, LEVEL, MID, MIDDLE, MONOLITH, NURSERY, pairs, park, PLATFORM, ROUND, SLOPES, STAIRS, SUN, U, V, WATER, WHEEL, type Spot } from './plan';
import { BEDS, BRIDGE_BRONZES, LAWNS, RING, STONE_GROUPS, TREE_GROUPS } from './survey';

const ASPHALT = rgb('#a09d96'), SHRUB = ['#4f6330', '#5b6d34', '#47592c', '#667338'].map((c) => rgb(c)), BLOOMS = ['#b8323f', '#c9485a', '#d98a96', '#7a5fa8', '#c23a35', '#e3c9c4'].map((c) => rgb(c));
const pick = <T>(l: readonly T[], a: number, b: number): T => l[Math.floor(dice(a, b) * l.length)];
const circle = (u: number, v: number, r: number, n: number, from = 0, to = Math.PI * 2): Spot[] => Array.from({ length: n + (to - from < 6.28 ? 1 : 0) }, (_, k) => { const a = from + ((to - from) * k) / n; return [u + Math.cos(a) * r, v + Math.sin(a) * r]; });

/** A tall lantern of bronze with four panes, on a block of granite. */
function lantern(w: Works, u: number, v: number, y: number, block0 = 1.95): void {
  const [x, z] = park(u, v), y1 = y + block0;
  block(w.stone, u - 0.62, u + 0.62, v - 0.62, v + 0.62, y - 0.3, y1, GRANITE); block(w.stone, u - 0.7, u + 0.7, v - 0.7, v + 0.7, y1, y1 + 0.14, PALE);
  for (const a of [-1, 1]) for (const b of [-1, 1]) block(w.metal, u + a * 0.38 - 0.07, u + a * 0.38 + 0.07, v + b * 0.38 - 0.07, v + b * 0.38 + 0.07, y1 + 0.14, y1 + 2.2, IRON);
  for (const h of [0.14, 0.75, 1.5]) block(w.metal, u - 0.46, u + 0.46, v - 0.46, v + 0.46, y1 + h, y1 + h + 0.09, IRON);
  block(w.glow, u - 0.32, u + 0.32, v - 0.32, v + 0.32, y1 + 0.24, y1 + 2.15, GLASS); block(w.metal, u - 0.56, u + 0.56, v - 0.56, v + 0.56, y1 + 2.15, y1 + 2.4, IRON); block(w.metal, u - 0.4, u + 0.4, v - 0.4, v + 0.4, y1 + 2.4, y1 + 2.55, IRON);
  hardBlock(w, u - 0.62, u + 0.62, v - 0.62, v + 0.62, y - 1, y1 + 2.4); lamps.add(x, y1 + 1.4, z, { power: 0.8 });
}
/** A low post of granite with a square lamp on it, as they stand about the terraces. */
function post(w: Works, u: number, v: number, y: number): void {
  block(w.stone, u - 0.24, u + 0.24, v - 0.24, v + 0.24, y - 0.2, y + 1.7, GRANITE); block(w.glow, u - 0.21, u + 0.21, v - 0.21, v + 0.21, y + 1.7, y + 2.15, GLASS); block(w.metal, u - 0.27, u + 0.27, v - 0.27, v + 0.27, y + 2.15, y + 2.24, IRON);
  const [x, z] = park(u, v); lamps.add(x, y + 1.95, z, { reach: 0.8, power: 0.6 }); hardBlock(w, u - 0.24, u + 0.24, v - 0.24, v + 0.24, y - 0.5, y + 2.2);
}

// ---------- the bridge ----------
function* bridge(w: Works, g: Ground): Generator<void> {
  const { v0, v1, left, right, y, arch, out: far } = BRIDGE, deep = WATER.lower - 1, mid = (arch[0] + arch[1]) / 2;
  // The roadway, with a pale gutter on either side.
  for (let v = v0; v < v1 - 1; v += 11) { top(w.flat, left + 1.6, right - 1.6, v, v + 11, y, ASPHALT); for (const [a, b] of [[left, left + 1.6], [right - 1.6, right]]) top(w.paving, a, b, v, v + 11, y, PALE); }
  for (const e of ENDS) top(w.flat, e.left, e.right, e.v0, e.v1, y, ASPHALT);
  land(w, rect(left, right, v0, v1), y); for (const e of ENDS) land(w, rect(e.left, e.right, e.v0, e.v1), y); yield;
  for (const s of [-1, 1]) {
    const u = s < 0 ? left : right, o = u + s * 0.75, water = s < 0 ? WATER.lower : WATER.upper, spring = s < 0 ? 31.4 : 33.9, crown = s < 0 ? 33.9 : 35.1, inner: Spot = [(left + right) / 2, mid];
    // The wall under the parapet in lengths of 7 m, up to the way for the water, which has a round top.
    const wall = (a: number, b: number, y0: number, y1: number): void => { const n = Math.max(1, Math.round((b - a) / 7)); for (let k = 0; k < n; k++) face(w.stone, [o, a + ((b - a) * k) / n], [o, a + ((b - a) * (k + 1)) / n], y0, y1, GRANITE, inner); };
    const e = ENDS.map((q) => (s < 0 ? q.left : q.right));
    wall(v0, arch[0], deep, y); wall(arch[1], v1, deep, y); const n = 10, half = (arch[1] - arch[0]) / 2, at = (k: number): number => mid - Math.cos((k / n) * Math.PI) * half, high = (k: number): number => spring + Math.sin((k / n) * Math.PI) * (crown - spring);
    for (let k = 0; k < n; k++) {
      out(w.stone, P(o, at(k), high(k)), P(o, at(k + 1), high(k + 1)), P(o, at(k + 1), y), P(o, at(k), y), P(MID, mid, y - 1), GRANITE);
      const ceil = (q: number, j: number): Vec => P(q, at(j), high(j)), under = P((o + MID) / 2, mid, -100); // the vault, seen from below
      out(w.stone, ceil(o, k), ceil(o, k + 1), ceil(MID, k + 1), ceil(MID, k), [under[0], 100, under[2]], DARK);
    }
    for (const v of arch) face(w.stone, [o, v], [MID, v], deep, crown, DARK, [MID, v + Math.sign(v - mid) * 5]);
    top(w.water, Math.min(o, MID), Math.max(o, MID), arch[0], arch[1], water, [255, 255, 255]);
    // A pier with steps in front of the arch, that carries the bay over it.
    for (let k = 0; k < 4; k++) block(w.stone, Math.min(o, o + s * (0.4 + (3 - k) * 0.45)), Math.max(o, o + s * (0.4 + (3 - k) * 0.45)), mid - 0.9 + k * 0.12, mid + 0.9 - k * 0.12, water - 1.5 + (k ? 1.5 + (k - 1) * 0.9 : 0), water + 0.4 + k * 0.9 + (k === 3 ? Math.max(0, y - water - 3.6) : 0), GRANITE);
    // The coping, the parapet of balusters between blocks for the figures, and the lanterns.
    for (const [a, b] of [[v0, mid - 2.9], [mid + 2.9, v1]]) block(w.stone, Math.min(u, o), Math.max(u, o), a, b, y - 0.45, y + 0.12, PALE);
    { const [a, b] = [u, u + s * far].sort((p, q) => p - q); block(w.stone, a, b, mid - 2.9, mid + 2.9, y - 0.6, y + 0.12, PALE); }
    const line = u + s * 0.38; balustrade(w, [[line, v0 + 0.7], [line, mid - 2.9]], y + 0.1, { every: 100, ends: false }); balustrade(w, [[line, mid + 2.9], [line, v1 - 0.7]], y + 0.1, { every: 100, ends: false });
    const bay = u + s * (far - 0.4); balustrade(w, [[line, mid - 2.9], [bay, mid - 2.9], [bay, mid + 2.9], [line, mid + 2.9]], y + 0.1, { every: 100 }); yield;
    for (const v of LANTERNS) lantern(w, line, v, y); yield;
    // The forecourts at both ends, with walls down to the banks.
    ENDS.forEach((q, i) => {
      const v = i ? q.v1 : q.v0, near = i ? q.v0 : q.v1, c: Spot = [MID, (q.v0 + q.v1) / 2], edge = e[i];
      face(w.stone, [o, near], [edge, near], deep, y + 0.1, GRANITE, c); face(w.stone, [edge, near], [edge, v], deep, y + 0.1, GRANITE, c);
      balustrade(w, [[u + s * 1.4, near], [edge - s * 0.3, near], [edge - s * 0.3, v]], y, { every: 4 });
    });
    yield;
  }
  // The fall between the ponds, in the dark under the bridge.
  out(w.flat, P(MID, arch[0], WATER.lower), P(MID, arch[1], WATER.lower), P(MID, arch[1], WATER.upper), P(MID, arch[0], WATER.upper), P(MID + 3, mid, 31), rgb('#c9d6d8'));
  // The bronzes: every one on its block, looking in over the roadway.
  const kinds = ['calm', 'runner', 'folded', 'dancer', 'couple', 'lifter', 'calm', 'small', 'wheel', 'folded', 'couple', 'dancer'];
  pairs(BRIDGE_BRONZES).forEach(([u, v], i) => {
    const s = u < MID ? -1 : 1, stamp = Math.hypot(u + 11.1, v - 263.8) < 1, straight = v > BRIDGE.v0 && v < BRIDGE.v1, at = straight && !stamp && Math.abs(v - mid) > 3 ? (s < 0 ? left : right) + s * 0.38 : u, h = stamp ? 1.35 : 1.32, kind = stamp ? 'stamping' : /* a ring stands in the middle of either side */ Math.abs(v - 241.1) < 0.6 ? 'wheel' : kinds[(i * 7 + (s > 0 ? 3 : 0)) % kinds.length];
    if (LANTERNS.some((l) => Math.abs(l - v) < 1.2 && straight)) return; // too close to a lantern to stand there as well
    block(w.stone, at - 0.5, at + 0.5, v - 0.5, v + 0.5, y - 0.4, y + h, GRANITE); block(w.stone, at - 0.56, at + 0.56, v - 0.56, v + 0.56, y + h - 0.12, y + h, PALE); hardBlock(w, at - 0.5, at + 0.5, v - 0.5, v + 0.5, y - 1, y + h + 1.6);
    const [x, z] = park(at, v); w.put.push({ kind, x, y: y + h, z, turn: turn(-s, 0) + (dice(i, 4) - 0.5) * 0.9, k: kind === 'small' || kind === 'stamping' ? 1.15 : 1.08 + dice(i, 9) * 0.1 });
  });
  yield;
  // Four columns of granite at the corners, with a figure and a lizard on each.
  for (const [u, v] of COLUMNS) {
    const [x, z] = park(u, v), y0 = g(x, z); block(w.stone, u - 1.1, u + 1.1, v - 1.1, v + 1.1, y0 - 0.6, y0 + 0.5, DARK); for (let k = 0; k < 6; k++) block(w.stone, u - 0.72, u + 0.72, v - 0.72, v + 0.72, y0 + 0.5 + k * 1.05, y0 + 1.5 + k * 1.05, k % 2 ? GRANITE : PALE);
    block(w.stone, u - 0.66, u + 0.66, v - 0.66, v + 0.66, y0 + 0.5, y0 + 6.8, DARK); block(w.stone, u - 0.95, u + 0.95, v - 0.95, v + 0.95, y0 + 6.8, y0 + 7.15, PALE);
    w.put.push({ kind: 'lizard', x, y: y0 + 7.15, z, turn: turn(u < 0 ? 1 : -1, v < 250 ? 1 : -1), k: 1 }); hardBlock(w, u - 1.1, u + 1.1, v - 1.1, v + 1.1, y0 - 0.5, y0 + 9.5);
  }
  yield;
  // The children's place below: a round floor by the water with a ring of small figures, and one on a column in the middle.
  const { at: [nu, nv], r, y: floor } = NURSERY, gravel = rgb('#b1a48f');
  shape(w.paving, circle(nu, nv, r, 24), () => floor, gravel); land(w, circle(nu, nv, r, 24), floor);
  pairs(RING).forEach(([u, v], i) => {
    const d = Math.hypot(u - nu, v - nv); if (d > 9) return; const [x, z] = park(u, v);
    if (d < 1.5) { lathe(w.stone, x, z, [[0.7, floor - 0.2], [0.7, floor + 0.2], [0.24, floor + 0.3], [0.2, floor + 1.5], [0.34, floor + 1.62], [0, floor + 1.62]], GRANITE, 12); w.put.push({ kind: 'playing', x, y: floor + 1.62, z, turn: 0, k: 0.7 }); solid(w.hard, x, z, 1, 0, 0.6, 0.6, floor, floor + 2.2); return; }
    lathe(w.stone, x, z, [[0.42, floor - 0.2], [0.42, floor + 0.32], [0, floor + 0.32]], GRANITE, 10); w.put.push({ kind: i % 2 ? 'playing' : 'small', x, y: floor + 0.32, z, turn: turn(nu - u, nv - v) + (i % 3 - 1) * 0.5, k: 1 }); solid(w.hard, x, z, 1, 0, 0.6, 0.6, floor, floor + 1.3);
  });
}

// ---------- the fountain ----------
export const POOL = { u0: -11.6, u1: 6.8, v0: 418, v1: 437, high: 38.65 };
function* fountain(w: Works): Generator<void> {
  const y = LEVEL.plaza, { u0, u1, v0, v1, high } = POOL, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, [x, z] = park(mu, mv);
  // The low water outside, on two sides at a time, then the parapet with its panels of bronze, and the pool behind it.
  for (const [a, b, c, d] of [[u0 - 3.4, u1 + 3.4, v0 - 3, v0 - 0.9], [u0 - 3.4, u1 + 3.4, v1 + 0.9, v1 + 3], [u0 - 3.4, u0 - 0.9, v0 - 0.9, v1 + 0.9], [u1 + 0.9, u1 + 3.4, v0 - 0.9, v1 + 0.9]]) top(w.water, a, b, c, d, y + 0.12, [255, 255, 255]);
  const kerb = (a: number, b: number, c: number, d: number): void => { block(w.stone, a, b, c, d, y - 0.1, y + 0.3, PALE); hardBlock(w, a, b, c, d, y - 0.5, y + 0.45); };
  kerb(u0 - 3.9, u1 + 3.9, v0 - 3.5, v0 - 3); kerb(u0 - 3.9, u1 + 3.9, v1 + 3, v1 + 3.5); kerb(u0 - 3.9, u0 - 3.4, v0 - 3, v1 + 3); kerb(u1 + 3.4, u1 + 3.9, v0 - 3, v1 + 3);
  const side = (a: number, b: number, c: number, d: number): void => { block(w.stone, a, b, c, d, y - 0.1, high, DARK); block(w.stone, a - 0.08, b + 0.08, c - 0.08, d + 0.08, high, high + 0.12, GRANITE); hardBlock(w, a, b, c, d, y - 0.5, high + 0.2); };
  side(u0 - 0.9, u1 + 0.9, v0 - 0.9, v0); side(u0 - 0.9, u1 + 0.9, v1, v1 + 0.9); side(u0 - 0.9, u0, v0, v1); side(u1, u1 + 0.9, v0, v1); top(w.water, u0, u1, v0, v1, high - 0.12, [255, 255, 255]); yield;
  for (let k = 0; k < 15; k++) for (const s of [0, 1]) { // the reliefs: plain panels here
    const a = u0 - 0.6 + (k * (u1 - u0 + 1.2)) / 15, b = v0 - 0.6 + (k * (v1 - v0 + 1.2)) / 15; block(w.metal, a + 0.12, a + 1.14, s ? v1 + 0.88 : v0 - 0.98, s ? v1 + 0.98 : v0 - 0.88, y + 0.55, y + 1.3, BRONZE); block(w.metal, s ? u1 + 0.88 : u0 - 0.98, s ? u1 + 0.98 : u0 - 0.88, b + 0.12, b + 1.16, y + 0.55, y + 1.3, BRONZE);
  }
  pairs(TREE_GROUPS).forEach(([u, v], i) => { const a = Math.max(u0 - 0.45, Math.min(u1 + 0.45, u)), b = Math.max(v0 - 0.45, Math.min(v1 + 0.45, v)), [tx, tz] = park(a, b); w.put.push({ kind: i % 2 ? 'tree' : 'bough', x: tx, y: high + 0.12, z: tz, turn: turn(a - mu, b - mv) + dice(i, 3) - 0.5, k: 1.06 }); });
  // The drum, six men, and the basin they carry.
  lathe(w.stone, x, z, [[3.5, y], [3.5, y + 1.9], [3.3, y + 2.1], [3.3, y + 3.1], [3.5, y + 3.25], [3.5, y + 3.4], [0, y + 3.4]], DARK, 24); lathe(w.metal, x, z, [[1, y + 3.4], [0.8, y + 5.6]], BRONZE, 10);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; bearer(w.metal, x + Math.cos(a) * 2, y + 3.4, z + Math.sin(a) * 2, a + 0.5, 1.42); }
  lathe(w.metal, x, z, [[1.4, y + 5.6], [2.7, y + 6], [3.15, y + 6.6], [3.25, y + 7.5], [3.05, y + 7.55], [2.9, y + 7.3]], BRONZE, 24); { const n = 24, l = Array.from({ length: n }, (_, k): Vec => [x + Math.cos((k / n) * 6.2832) * 2.95, y + 7.4, z + Math.sin((k / n) * 6.2832) * 2.95]); for (let k = 0; k < n; k++) w.water.quad([x, y + 7.4, z], l[(k + 1) % n], l[k], l[k], [255, 255, 255]); }
  solid(w.hard, x, z, 1, 0, 6, 6, y - 0.5, y + 7.5);
}
/** The water that falls from the basin, as a curtain in `n` pieces: radius and height at its top, at the drum and in the pool, with u from 0 to 1 round it. */
export const FALL = { at: park((POOL.u0 + POOL.u1) / 2, (POOL.v0 + POOL.v1) / 2), rings: [[3.27, LEVEL.plaza + 7.55], [3.42, LEVEL.plaza + 6.8], [3.62, LEVEL.plaza + 3.4], [3.8, POOL.high - 0.1]] as const };

// ---------- the terraces ----------
/** A gate of iron: two leaves that stand open, each with a tall figure bent out of bars, between posts of granite. */
function gate(w: Works, u: number, v: number, wide: number, y: number, along: Spot): void {
  const [ax, az] = along, inward: Spot = [-az, ax], at = (s: number, d: number): Spot => [u + ax * s + inward[0] * d, v + az * s + inward[1] * d], box = (s: number, d: number, y0: number, h: number, t = 0.05): void => { const [x, z] = park(...at(s, d)); w.iron.box(x, y0, z, V[0], V[1], t, h, t, IRON); };
  for (const s of [-1, 1]) {
    const e = s * (wide / 2 + 0.4), [x, z] = park(...at(e, 0)); w.stone.box(x, y - 0.3, z, V[0], V[1], 0.8, 3.1, 0.8, GRANITE); w.stone.box(x, y + 2.8, z, V[0], V[1], 0.95, 0.18, 0.95, PALE); solid(w.hard, x, z, V[0], V[1], 0.8, 0.8, y - 0.5, y + 3);
    const leaf = wide / 2 - 0.15, hinge = s * (wide / 2 - 0.05), n = 8; for (let k = 0; k <= n; k++) box(hinge, 0.35 + (leaf * k) / n, y + 0.12, 2.5 + Math.sin((k / n) * Math.PI) * 0.35, k === 0 || k === n ? 0.09 : 0.035);
    const [mx, mz] = park(...at(hinge, 0.35 + leaf / 2)), d = park(...at(hinge, 1)), o = park(...at(hinge, 0)); for (const h of [0.15, 1.3, 2.5]) w.iron.box(mx, y + h, mz, d[0] - o[0], d[1] - o[1], 0.06, 0.07, leaf, IRON);
    // The figure in the leaf, flat as a shadow.
    const q = (t: number, y0: number, y1: number, r: number): void => { const [px, pz] = park(...at(hinge, 0.35 + leaf / 2 + t)); w.iron.box(px, y + y0, pz, d[0] - o[0], d[1] - o[1], 0.05, y1 - y0, r, IRON); }; q(0, 0.95, 1.75, 0.34); q(-0.1, 0.2, 0.95, 0.12); q(0.12, 0.2, 0.95, 0.12); q(0, 1.85, 2.12, 0.2); q(-0.27, 1.1, 1.75, 0.09); q(0.27, 1.3, 2.2, 0.09);
    solid(w.hard, mx, mz, d[0] - o[0], d[1] - o[1], leaf, 0.08, y, y + 2.6);
  }
}
/** Shrubs close together over a slope. */
function* thicket(w: Works, u0: number, u1: number, v0: number, v1: number, y: (v: number) => number, high = 0.75): Generator<void> {
  const n = Math.round((u1 - u0) / 1.5), m = Math.round((v1 - v0) / 1.2), q = (i: number, j: number): Vec => { const edge = i === 0 || i === n || j === 0 || j === m, v = v0 + ((v1 - v0) * j) / m; return P(u0 + ((u1 - u0) * i) / n, v, y(v) + (edge ? 0.02 : high * (0.62 + dice(i + u0, j + v0) * 0.6))); };
  for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) w.leaf.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), pick(SHRUB, i, j)); if (i % 8 === 7) yield; }
}
/** A bed: dark soil, and on it flowers close together, as a low thicket that leans in a little at its edges. Leaves and blooms are drawn by its material. */
function bed(w: Works, p: readonly Spot[], y: (u: number, v: number) => number, k: number, high = 0.42): void {
  shape(w.flat, p, (u, v) => y(u, v) + 0.04, SOIL); const c = pick(BLOOMS, k, 1), n = p.length, mu = p.reduce((s, q) => s + q[0], 0) / n, mv = p.reduce((s, q) => s + q[1], 0) / n;
  const inner = (d: number): Spot[] => p.map(([u, v]) => { const l = Math.hypot(mu - u, mv - v) || 1; return [u + ((mu - u) / l) * d, v + ((mv - v) / l) * d]; }), foot = inner(0.15), head = inner(0.32);
  shape(w.bloom, head, (u, v) => y(u, v) + high, c);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, low = (q: Spot): Vec => P(...q, y(...q) + 0.05), top = (q: Spot): Vec => P(...q, y(...q) + high); out(w.bloom, low(foot[i]), low(foot[j]), top(head[j]), top(head[i]), P(mu, mv, y(mu, mv)), c); }
}
const wall = (w: Works, a: Spot, b: Spot, y0: number, y1: number, from: Spot): void => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)), q = (k: number): Spot => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; for (let k = 0; k < n; k++) face(w.stone, q(k), q(k + 1), y0, y1, GRANITE, from); };

function* terraces(w: Works, g: Ground): Generator<void> {
  // The floors, with a wall down to the ground all round; the plaza and the plateau have pictures of their own on top (frognerparken.ts).
  for (const f of FLOORS) {
    const c: Spot = [MID, (f.v0 + f.v1) / 2], { s0, s1 } = MIDDLE, parts: Spot[][] = f.from === undefined ? [[[f.u0, f.u1], [f.v0, f.v1]]] : [[[f.u0, s0], [f.v0, f.v1]], [[s0, s1], [f.from, f.v1]], [[s1, f.u1], [f.v0, f.v1]]];
    for (const [[a, b], [d, e]] of parts) { const n = Math.ceil((b - a) / 17), m = Math.ceil((e - d) / 20); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) top(w.paving, a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, d + ((e - d) * j) / m, d + ((e - d) * (j + 1)) / m, f.y, PALE); land(w, rect(a, b, d, e), f.y); }
    if (f.from !== undefined) for (const [u, x] of [[s0, s0 - 5], [s1, s1 + 5]]) wall(w, [u, f.v0], [u, f.from], f.y - 3.4, f.y, [x, f.v0 + 3]);
    if (f.y === LEVEL.top) continue;
    for (const u of [f.u0, f.u1]) wall(w, [u, f.v0], [u, f.v1], f.y - 3.4, f.y, c); yield;
  }
  for (const s of STAIRS) stair(w, s); yield;
  const { u0, u1, s0, s1 } = MIDDLE, sideL = FLOORS[1].u0, sideR = FLOORS[1].u1;
  for (const [i, s] of SLOPES.entries()) {
    const edge = FLOORS[i + 1].v0, L = i === 2 ? FLOORS[3].u0 : sideL, R = i === 2 ? FLOORS[3].u1 : sideR, [b0, b1] = [s.v0 + 1.4, s.v1 - 1.4];
    // On both sides the next floor begins with a wall; in the middle a slope full of shrubs leads up to it. The stairs lie in the floor, with walls beside them.
    for (const [a, b] of [[L, s0], [s1, R]]) { wall(w, [a, edge], [b, edge], s.from - 0.2, s.to, [MID, edge + 9]); balustrade(w, [[a + 0.3, edge + 0.3], [b, edge + 0.3]], s.to); }
    yield* thicket(w, u0 + 0.3, u1 - 0.3, s.v0, s.v1, (v) => s.from + ((s.to - s.from) * Math.max(0, Math.min(1, (v - s.v0 - 0.6) / (s.v1 - s.v0 - 1.2)))));
    for (const u of [s0, u0, u1, s1]) { const n = 5, h = (v: number): number => s.from + ((s.to - s.from) * Math.max(0, Math.min(1, (v - b0) / (b1 - b0)))); for (let k = 0; k < n; k++) { const v = b0 + ((b1 - b0) * k) / n, e = b0 + ((b1 - b0) * (k + 1)) / n, m = (v + e) / 2; block(w.stone, u - 0.22, u + 0.22, v, e, h(v) - 0.4, h(m) + 0.75, k % 2 ? GRANITE : PALE); hardBlock(w, u - 0.22, u + 0.22, v, e, h(v) - 0.5, h(m) + 0.95); } }
    hardBlock(w, u0 + 0.4, u1 - 0.4, s.v0 + 0.4, s.v1 - 0.4, s.from - 0.5, s.to + 0.6);
    for (const u of [L, R]) { const e = u + (u < 0 ? 0.3 : -0.3); balustrade(w, [[e, edge + 0.3], [e, edge + (i === 1 ? 11 : 7)]], s.to); }
    for (const u of [s0 - 0.6, s1 + 0.6]) post(w, u, b0 - 0.6, s.from); yield;
  }
  // Up to the plateau: walls with a balustrade on them, open where the stairs go through, and the half circles at both ends.
  const e = ENDS_OF_TOP, gates: Spot[] = [[MID, 6.4], [-36.3, 4.2], [30.7, 4.2]], y = LEVEL.top;
  for (const [a, b] of [[-34.2, MID - 3.2], [MID + 3.2, 28.6]]) { wall(w, [a, 553], [b, 553], LEVEL.three - 0.2, y, [MID, 580]); balustrade(w, [[a + 0.9, 553.3], [b - 0.9, 553.3]], y); }
  for (const [a, b] of [[-34, MID - 3.2], [MID + 3.2, 28.6]]) { wall(w, [a, 612.5], [b, 612.5], LEVEL.back - 0.2, y, [MID, 590]); balustrade(w, [[a, 612.2], [b - 0.9, 612.2]], y); wall(w, [a, 622.5], [b, 622.5], LEVEL.low - 0.2, LEVEL.back, [MID, 590]); wall(w, [a, 631.5], [b, 631.5], LEVEL.end - 0.8, LEVEL.low, [MID, 590]); balustrade(w, [[a + 0.4, 622.2], [b - 0.4, 622.2]], LEVEL.back); balustrade(w, [[a + 0.4, 631.2], [b - 0.4, 631.2]], LEVEL.low); }
  for (const [u, wide] of gates) gate(w, u, 553.6, wide, y, [1, 0]); gate(w, MID, 611.9, 6.4, y, [-1, 0]); yield;
  for (const s of [-1, 1]) {
    const cu = s < 0 ? e.left : e.right, arc = circle(cu, e.v, e.r, 26, -Math.PI / 2, Math.PI / 2).map(([u, v]): Spot => [cu + s * Math.abs(u - cu), v]);
    for (let k = 1; k < arc.length; k++) { const m = arc[k - 1], n = arc[k]; { const [o, i] = s > 0 ? [m, n] : [n, m]; w.paving.quad(P(cu, e.v, y), P(...o, y), P(...i, y), P(...i, y), PALE); } face(w.stone, m, n, y - 3.2, y, GRANITE, [cu, e.v]); }
    land(w, [[cu, 553], ...(s > 0 ? arc : [...arc]), [cu, 612.5]], y);
    const fence = arc.map(([u, v]): Spot => [cu + (u - cu) * 0.988, e.v + (v - e.v) * 0.988]); balustrade(w, fence.slice(s < 0 ? 2 : 2, 12), y); balustrade(w, fence.slice(14, 26), y); gate(w, cu + s * (e.r - 0.5), e.v, 4.6, y, [0, s]); yield;
  }
  // Lawns and beds on the floors; those further on follow the ground.
  const h = over(g), on = (q: readonly Spot[]): ((u: number, v: number) => number) => { const v = q.reduce((s, p) => s + p[1], 0) / q.length, u = q.reduce((s, p) => s + p[0], 0) / q.length, f = FLOORS.find((o) => v > o.v0 && v < o.v1 && u > o.u0 && u < o.u1); return f ? () => f.y : h; };
  for (const l of LAWNS) { const q = pairs(l), v = q.reduce((s, p) => s + p[1], 0) / q.length; if (v > 462 && v < 631.5) shape(w.flat, q, (u, t) => on(q)(u, t) + 0.03, GRASS); } yield;
  let k = 0; for (const l of BEDS) { const q = pairs(l); bed(w, q, on(q), k++); if (k % 3 === 0) yield; }
  for (const u of [-25.7, 20.4]) { // a round basin on either side of the second terrace
    const [x, z] = park(u, 505.4), q = LEVEL.two; lathe(w.stone, x, z, [[3.1, q], [3.1, q + 0.45], [2.6, q + 0.45], [2.6, q + 0.1]], GRANITE, 20); const n = 20, l = Array.from({ length: n }, (_, i): Vec => [x + Math.cos((i / n) * 6.2832) * 2.7, q + 0.3, z + Math.sin((i / n) * 6.2832) * 2.7]); for (let i = 0; i < n; i++) w.water.quad([x, q + 0.3, z], l[(i + 1) % n], l[i], l[i], [255, 255, 255]); solid(w.hard, x, z, 1, 0, 5.4, 5.4, q - 0.3, q + 0.6);
  }
  for (const [u, v, q, du] of [[-29.6, 480, LEVEL.one, 1], [27.2, 480, LEVEL.one, -1], [-29.6, 506, LEVEL.two, 1], [27.2, 506, LEVEL.two, -1], [-32, 532, LEVEL.three, 1], [28, 532, LEVEL.three, -1]] as const) { const [x, z] = park(u, v); bench(w.metal, x, z, q, du * U[0], du * U[1], true); }
}

/** The Monolith on its round stairs, with the granite groups in twelve rays round it. */
function* monolith(w: Works): Generator<void> {
  const { u, v } = MONOLITH, [x, z] = park(u, v), { half } = PLATFORM, y0 = LEVEL.top, y1 = LEVEL.platform, y2 = LEVEL.column, n = 40;
  for (let k = 0; k < 5; k++) { const r = half - k * 0.36, h = y0 + ((y1 - y0) * (k + 1)) / 5; block(w.stone, u - r, u + r, v - r, v + r, h - (y1 - y0) / 5, h, k === 4 ? PALE : GRANITE); land(w, rect(u - r, u + r, v - r, v + r), h); } yield;
  for (let k = 0; k < ROUND.n; k++) {
    const r = ROUND.r0 - ((ROUND.r0 - ROUND.r1) * k) / (ROUND.n - 1), next = k + 1 < ROUND.n ? ROUND.r0 - ((ROUND.r0 - ROUND.r1) * (k + 1)) / (ROUND.n - 1) : 0, h = y1 + ((y2 - y1) * (k + 1)) / ROUND.n;
    lathe(w.stone, x, z, [[r, h - (y2 - y1) / ROUND.n], [r, h], [next, h]], k % 2 ? PALE : GRANITE, n); land(w, circle(u, v, r * 0.999, 24), h); if (k % 6 === 5) yield;
  }
  // The groups: three on each ray, on blocks that go down into the stairs.
  const kinds = ['sitting', 'carrying', 'leaning', 'kneeling', 'heap', 'sitting', 'leaning'];
  pairs(STONE_GROUPS).forEach(([a, b], i) => {
    const r = Math.hypot(a - u, b - v), step = Math.ceil(((ROUND.r0 - r) / (ROUND.r0 - ROUND.r1)) * (ROUND.n - 1)), foot = y1 + ((y2 - y1) * Math.max(0, Math.min(ROUND.n, step + 1))) / ROUND.n, h = foot + 0.75, [px, pz] = park(a, b), dx = (px - x) / r, dz = (pz - z) / r;
    w.stone.box(px, y1 - 0.2, pz, dx, dz, 1.35, h - y1 + 0.2, 1.6, GRANITE); solid(w.hard, px, pz, dx, dz, 1.6, 1.35, y1 - 0.4, h + 1.4); w.put.push({ kind: kinds[(i * 5) % kinds.length], x: px, y: h, z: pz, turn: Math.atan2(dz, dx) + (dice(i, 1) - 0.5) * 0.6, k: 1.12 });
  }); yield;
  lathe(w.stone, x, z, [[2.1, y2], [2.1, y2 + 0.5], [1.75, y2 + 0.6], [1.75, y2 + 3], [1.6, y2 + 3.15], [0, y2 + 3.15]], GRANITE, 8, Math.PI / 8); solid(w.hard, x, z, V[0], V[1], 3.5, 3.5, y2 - 0.5, y2 + 17); yield* column(w.people, w.afar, x, y2 + 3.1, z, 14.1);
}

/** Behind the plateau: the sundial, the long steps, and the wheel at the end of the axis. */
function* beyond(w: Works, g: Ground): Generator<void> {
  const [sx, sz] = park(SUN.u, SUN.v), y = g(sx, sz); for (const [r, h] of [[2.6, 0.18], [2, 0.36]]) lathe(w.stone, sx, sz, [[r, y - 0.3], [r, y + h], [0, y + h]], PALE, 12);
  drum(w.stone, sx, sz, 0.95, y + 0.36, y + 1.25, GRANITE, 12); lathe(w.stone, sx, sz, [[1.1, y + 1.25], [1.1, y + 1.4], [0, y + 1.4]], PALE, 12); w.metal.box(sx, y + 1.4, sz, V[0], V[1], 0.05, 0.75, 0.9, BRONZE); solid(w.hard, sx, sz, 1, 0, 1.9, 1.9, y - 0.3, y + 2); yield;
  // The long steps: flights with a floor after each, set into the slope with a kerb on either side.
  const { u0, u1, v0, v1, flights, n } = HILL, long = (v1 - v0) / flights, h0 = g(...park(MID, v0)), h1 = g(...park(MID, v1)), rise = (h1 - h0) / flights;
  for (let k = 0; k < flights; k++) { const a = v0 + k * long, y0 = h0 + k * rise; stair(w, { u0, u1, v0: a, v1: a + 2, y0, y1: y0 + rise, n }); top(w.paving, u0, u1, a + 2, a + long, y0 + rise, PALE); land(w, rect(u0, u1, a + 2, a + long), y0 + rise); for (const u of [u0, u1]) face(w.stone, [u, a + 2], [u, a + long], y0 - 0.6, y0 + rise, GRANITE, [MID, a + 3]); if (k % 2) yield; }
  const [x, z] = park(WHEEL.u, WHEEL.v), top0 = g(x, z); for (const [r, h] of [[2.7, 0.2], [2.2, 0.4]]) lathe(w.stone, x, z, [[r, top0 - 0.4], [r, top0 + h], [0, top0 + h]], PALE, 20); w.stone.box(x, top0 + 0.4, z, U[0], U[1], 0.9, 0.55, 1.5, GRANITE);
  w.put.push({ kind: 'wreath', x, y: top0 + 0.75, z, turn: turn(0, -1), k: 0.94 }); solid(w.hard, x, z, U[0], U[1], 3, 0.9, top0 - 0.3, top0 + 4);

}

/** The lawn behind the main gate has a long bed of roses on either side. OpenStreetMap has the right-hand one; the left one is taken to mirror it. */
function* lawn(w: Works, g: Ground): Generator<void> { let k = 3; for (const [a, b] of [[13.2, 15.6], [-19.6, -17.2]]) for (let v = 47; v < 169; v += 12.2) { bed(w, rect(a, b, v, Math.min(169, v + 12.2)), over(g), k); if (k++ % 3 === 0) yield; } }

/** Everything on the axis from the bridge to the wheel, in small pieces of work. */
export function* axis(w: Works, g: Ground): Generator<void> { yield* lawn(w, g); yield; yield* bridge(w, g); yield; yield* fountain(w); yield; yield* terraces(w, g); yield; yield* monolith(w); yield; yield* beyond(w, g); }
