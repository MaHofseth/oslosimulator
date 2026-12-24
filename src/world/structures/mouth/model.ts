/**
 * Draws Akerselva at Bjørvika (plan.ts, land.ts): the water, the quay wall on the west, the boardwalk on its posts and the low wall behind it on
 * the east, the end wall where the river comes out from under the town, and the bridge of Dronning Eufemias gate with its faces, railings and
 * underside. The street on the bridge is the map's ground, which runs on over it.
 */
import { Deck, DECKS, out, type Station } from '../../decks';
import { drawDeck, railing, Works } from '../../decks/model';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import type { Flight } from '../../steps';
import { CHANNEL, CHEEK, OPERA, UNDER, UP, flights } from './land';
import { BED, BOARDS, BOARDWALK, OPERAGATA, SEA, SOFFIT, WATER } from './plan';

export const AT = [1560, 1150] as const;
const GRANITE = ['#8f8b84', '#9a958c', '#88847d', '#a29d93'].map((c) => rgb(c)), COPING = rgb('#b3aea4'), DARK = rgb('#3b3a37'), SHADOW = rgb('#4c4b47');
const CONCRETE = rgb('#b7b3aa'), SOFFIT_GREY = rgb('#8e8b85'), RIVER = rgb('#3a5560');
const WOOD = ['#7c6046', '#745a41', '#82654a'].map((c) => rgb(c)), WOOD_DARK = rgb('#4d3b2b');

/** The land beside the channel, as the ground worker has it (land.ts), from the map's height `coarse`. */
export type Land = (x: number, z: number) => number;

/** Everything there is. `land` gives the height of the land open to the sky, beside the channel and on the bridge. */
export function build(land: Land): { works: Works; water: Mesher; wood: Mesher } {
  const works = new Works(...AT), water = new Mesher(...AT, true), wood = new Mesher(...AT);
  river(water); quay(works, land); boardwalk(wood); bridge(works, land); ends(works, land); steps(works, flights(land), land);
  drawDeck(works, DECKS.find((d) => d.plan === OPERAGATA)!, land); // Operagata goes over on a deck of its own
  return { works, water, wood };
}

const under = (s: number): boolean => s > UNDER[0] + 0.05 && s < UNDER[1] - 0.05;
/** What lies in the channel, as stations cut where the bridge begins and ends. */
function stations(): Station[] {
  // CLEAN2: and where the flights of steps up the bank begin and end, as the wall behind the boardwalk is not there
  const d = CHANNEL.deck, cuts = [...d.stations.map((q) => q.s).filter((s) => UNDER.every((u) => Math.abs(s - u) > 0.4)), ...UNDER, ...UP.flatMap((u) => [u.s - u.wide / 2 - CHEEK, u.s + u.wide / 2 + CHEEK])].sort((a, b) => a - b);
  return cuts.map((s) => d.at(s));
}

/** The water from wall to wall, under the boardwalk too, and as far as the fjord. uv are metres along and across, for the ripples. */
function river(m: Mesher): void {
  const [[ax, az], [bx, bz]] = SEA, keep = (p: readonly number[]): number => (bx - ax) * (p[2] - az) - (bz - az) * (p[0] - ax); // negative on the river's side
  const q = stations();
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i], corners: [number, number, number, number, number][] = [[...out(a, -a.l), a.s, -a.l], [...out(a, a.r), a.s, a.r], [...out(b, b.r), b.s, b.r], [...out(b, -b.l), b.s, -b.l]].map(([x, , z, s, o]) => [x, WATER, z, s, o]);
    // Cut off at the fjord's edge, which has its own water.
    const kept: number[][] = [];
    for (let k = 0; k < 4; k++) {
      const p = corners[k], n = corners[(k + 1) % 4], kp = keep(p), kn = keep(n);
      if (kp <= 0) kept.push(p);
      if ((kp < 0) !== (kn < 0) && kp !== 0 && kn !== 0) { const t = kp / (kp - kn); kept.push(p.map((v, j) => v + (n[j] - v) * t)); }
    }
    if (kept.length < 3) continue;
    const first = m.count;
    for (const [x, y, z, s, o] of kept) m.vertex(x, y, z, 0, 1, 0, RIVER, 0, s, o);
    for (let k = 2; k < kept.length; k++) m.idx.push(first, first + k - 1, first + k); // facing up
  }
}

/** A wall along one side of the channel, its face towards the water, from below the bed to `top`, with a coping. */
function wall(to: Works, a: Station, b: Station, side: -1 | 1, top: (q: Station) => number, coping: boolean): void {
  const w = (q: Station): number => (side < 0 ? -q.l : q.r), [p, r] = side > 0 ? [a, b] : [b, a], c = GRANITE[Math.floor(a.s / 3) % GRANITE.length];
  to.stone.quad(out(r, w(r), BED - 0.3 - r.y), out(p, w(p), BED - 0.3 - p.y), out(p, w(p), top(p) - p.y), out(r, w(r), top(r) - r.y), c);
  if (!coping) return;
  const o = side * 0.45;
  to.stone.quad(out(p, w(p), top(p) - p.y), out(p, w(p) + o, top(p) - p.y), out(r, w(r) + o, top(r) - r.y), out(r, w(r), top(r) - r.y), COPING);
}

/** The quay wall on the west, up to the street, and the low wall behind the boardwalk on the east, up to the bank. Under the bridge both go up to its underside. */
function quay(to: Works, land: Land): void {
  const q = stations(), beyond = (p: Station, side: -1 | 1, o = 0.3): number => { const [x, , z] = out(p, side < 0 ? -p.l - o : p.r + o); return land(x, z); };
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i], mid = (a.s + b.s) / 2, covered = under(mid), up = UP.some((u) => Math.abs(mid - u.s) < u.wide / 2 + CHEEK);
    for (const side of [-1, 1] as const) {
      if (up && side < 0) { wall(to, a, b, side, () => BOARDS - 0.02, false); continue; } // CLEAN2: up to the boards, where the steps begin
      const top = (p: Station): number => (covered ? SOFFIT : Math.max(side < 0 ? BOARDS + 0.12 : BOARDS, beyond(p, side)) + (covered ? 0 : 0.12));
      wall(to, a, b, side, top, !covered);
    }
  }
  // Railings along the top of the quay, where it is high, from end to end but for the bridge.
  for (const [from, till] of [[0.3, UNDER[0] - 0.3], [UNDER[1] + 0.3, OPERA[0] - 0.3], [OPERA[1] + 0.3, CHANNEL.deck.length - 0.3]] as const) { // Operagata's deck has its own
    const line = q.filter((p) => p.s >= from && p.s <= till && beyond(p, 1) - BED > 2.5).map((p): [number, number, number] => { const [x, , z] = out(p, p.r + 0.22); return [x, z, beyond(p, 1) + 0.12]; });
    if (line.length > 1) railing(to, new Deck({ name: '', line, half: [0, 0], beam: 0 }), 'bars', () => 0);
  }
}

/** The boardwalk: planks across, an edge on both sides, and posts down into the water. */
function boardwalk(m: Mesher): void {
  const d = DECKS.find((k) => k.plan === BOARDWALK)!, t = d.thick;
  for (let s = 0; s < d.length - 0.01; s += 1.2) {
    const a = d.at(s), b = d.at(Math.min(d.length, s + 1.2)), c = WOOD[Math.floor(s / 1.2) % WOOD.length];
    m.quad(out(a, -a.l), out(a, a.r), out(b, b.r), out(b, -b.l), c);
    for (const side of [-1, 1] as const) {
      const [p, r] = side > 0 ? [a, b] : [b, a], w = (q: Station): number => (side < 0 ? -q.l : q.r);
      m.quad(out(p, w(p), -t), out(r, w(r), -t), out(r, w(r)), out(p, w(p)), WOOD_DARK); // facing out
    }
  }
  for (let s = 1; s < d.length; s += 3) { const q = d.at(s); for (const o of [-q.l + 0.2, q.r - 0.2]) { const [x, , z] = out(q, o); m.post(x, BED, z, 0.11, BOARDS - t - BED, WOOD_DARK, 5); } }
}

/** The bridge: its faces over the channel with a railing on top, and its underside between them. */
function bridge(to: Works, land: Land): void {
  const d = CHANNEL.deck, street = (q: Station, o: number): number => { const [x, , z] = out(q, o); return land(x, z); };
  for (const [k, s] of UNDER.entries()) {
    const q = d.at(s), way = k ? 1 : -1, wide = (o: number, f: number): Vec => { const [x, y, z] = out(q, o); return [x + q.dx * f, y, z + q.dz * f]; };
    const n = 8, at = Array.from({ length: n + 1 }, (_, i) => -q.l - 0.5 + ((q.l + q.r + 1) * i) / n), top = at.map((o) => street(q, o) + 0.18);
    for (let i = 1; i <= n; i++) {
      // Seen from outside, u is on the left.
      const [u, v] = way > 0 ? [at[i], at[i - 1]] : [at[i - 1], at[i]], [tu, tv] = way > 0 ? [top[i], top[i - 1]] : [top[i - 1], top[i]], f = way * 0.02;
      const lift = (p: Vec, y: number): Vec => [p[0], y, p[2]];
      // The face, from the underside to the edge beam, and the top of the beam.
      to.stone.quad(lift(wide(u, f), SOFFIT - 0.35), lift(wide(v, f), SOFFIT - 0.35), lift(wide(v, f), tv), lift(wide(u, f), tu), CONCRETE);
      to.stone.quad(lift(wide(u, f), tu), lift(wide(v, f), tv), lift(wide(v, -way * 0.6), tv), lift(wide(u, -way * 0.6), tu), COPING);
      // The bottom of the edge beam, which hangs a little below the slab.
      to.stone.quad(lift(wide(v, f), SOFFIT - 0.35), lift(wide(u, f), SOFFIT - 0.35), lift(wide(u, -way * 0.7), SOFFIT - 0.35), lift(wide(v, -way * 0.7), SOFFIT - 0.35), SHADOW);
      to.stone.quad(lift(wide(v, -way * 0.7), SOFFIT - 0.35), lift(wide(u, -way * 0.7), SOFFIT - 0.35), lift(wide(u, -way * 0.7), SOFFIT), lift(wide(v, -way * 0.7), SOFFIT), SHADOW);
    }
    // A railing of bars along the beam, over the water and the boardwalk.
    const line = at.map((o, i): [number, number, number] => { const [x, , z] = wide(o, -way * 0.3); return [x, z, top[i]]; });
    railing(to, new Deck({ name: '', line, half: [0, 0], beam: 0 }), 'bars', () => 0);
  }
  // The underside, from wall to wall.
  const q = stations().filter((p) => p.s >= UNDER[0] - 0.01 && p.s <= UNDER[1] + 0.01);
  for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; to.stone.quad(out(a, a.r, SOFFIT - a.y), out(a, -a.l, SOFFIT - a.y), out(b, -b.l, SOFFIT - b.y), out(b, b.r, SOFFIT - b.y), SOFFIT_GREY); }
}

/** At the north end a wall across, with the dark mouth of the culvert the river comes out of; at the south end the bed meets the fjord's. */
function ends(to: Works, land: Land): void {
  const d = CHANNEL.deck, q = d.at(0), f = 0.02, at = (o: number, y: number, back = 0): Vec => { const [x, , z] = out(q, o); return [x - q.dx * (f + back), y, z - q.dz * (f + back)]; };
  const top = (o: number): number => { const [x, , z] = out(q, o); return Math.max(BOARDS, land(x - q.dx * 0.4, z - q.dz * 0.4)) + 0.12; };
  // The mouth: over the water, between the boardwalk and the quay.
  const [m0, m1, high] = [-2.2, Math.min(q.r - 0.8, 3.8), 2.2], n = 6, cols = Array.from({ length: n + 1 }, (_, i) => -q.l + ((q.l + q.r) * i) / n);
  for (let i = 1; i <= n; i++) {
    const u = cols[i - 1], v = cols[i];
    // what is left of the wall beside and over the mouth, in pieces that end at its sides
    const pieces: [number, number, number, number][] = [];
    if (v <= m0 || u >= m1) pieces.push([u, v, BED - 0.3, 0]);
    else { if (u < m0) pieces.push([u, m0, BED - 0.3, 0]); if (v > m1) pieces.push([m1, v, BED - 0.3, 0]); pieces.push([Math.max(u, m0), Math.min(v, m1), high, 0]); }
    for (const [a, b, lo] of pieces) to.stone.quad(at(b, lo), at(a, lo), at(a, top(a)), at(b, top(b)), GRANITE[i % GRANITE.length]);
    to.stone.quad(at(v, top(v)), at(u, top(u)), at(u, top(u), 0.45), at(v, top(v), 0.45), COPING);
  }
  // Inside the mouth it is dark.
  to.stone.quad(at(m1, BED, 3), at(m0, BED, 3), at(m0, high, 3), at(m1, high, 3), DARK);
  to.stone.quad(at(m1, BED), at(m1, BED, 3), at(m1, high, 3), at(m1, high), SHADOW);
  to.stone.quad(at(m0, BED, 3), at(m0, BED), at(m0, high), at(m0, high, 3), SHADOW);
  to.stone.quad(at(m1, high), at(m1, high, 3), at(m0, high, 3), at(m0, high), SHADOW);
  const line = cols.map((o): [number, number, number] => { const [x, , z] = at(o, 0, 0.22); return [x, z, top(o)]; });
  railing(to, new Deck({ name: '', line, half: [0, 0], beam: 0 }), 'bars', () => 0);
  // The south end: whatever is left between the bed and the bottom of the fjord beyond it is closed.
  const e = d.at(d.length), dark = (o: number, y: number): Vec => { const [x, , z] = out(e, o); return [x, y, z]; }, past = (o: number): number => { const [x, , z] = out(e, o); return land(x + e.dx * 0.1, z + e.dz * 0.1); };
  for (let i = 1; i <= 6; i++) {
    const u = -e.l + ((e.l + e.r) * (i - 1)) / 6, v = -e.l + ((e.l + e.r) * i) / 6, lo = (o: number): number => Math.min(BED, past(o)) - 0.1, hi = (o: number): number => Math.max(BED, past(o));
    to.stone.quad(dark(u, hi(u)), dark(v, hi(v)), dark(v, lo(v)), dark(u, lo(u)), SHADOW);
  }
}

/** A quad facing `want`, whichever way its corners go round. */
function facing(m: Mesher, a: Vec, b: Vec, c: Vec, d: Vec, want: Vec, color: RGB): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0) m.quad(a, b, c, d, color); else m.quad(a, d, c, b, color);
}

/**
 * CLEAN2: the flights of granite steps up the bank (land.ts): each step a block from below the land to its tread, its riser facing the river,
 * between two low walls that come up out of the land beside them, where the land is cut away (ground.ts).
 */
function steps(to: Works, list: readonly Flight[], land: Land): void {
  for (const f of list) {
    const ux = f.head[0][0] - f.foot[0][0], uz = f.head[0][1] - f.foot[0][1], len = Math.hypot(ux, uz), sx = (f.foot[1][0] - f.foot[0][0]) / Math.hypot(f.foot[1][0] - f.foot[0][0], f.foot[1][1] - f.foot[0][1]), sz = (f.foot[1][1] - f.foot[0][1]) / Math.hypot(f.foot[1][0] - f.foot[0][0], f.foot[1][1] - f.foot[0][1]);
    // t from foot to head, k 0 or 1 for either side, o metres out past that side
    const at = (t: number, k: 0 | 1, y: number, o = 0): Vec => { const w = (k ? 1 : -1) * o; return [f.foot[k][0] + ux * t + sx * w, y, f.foot[k][1] + uz * t + sz * w]; };
    const rise = (f.y1 - f.y0) / f.n, below = (t: number): number => f.y0 + (f.y1 - f.y0) * t - 0.45;
    for (let k = 1; k <= f.n; k++) {
      const t0 = (k - 1) / f.n, t1 = k / f.n, top = f.y0 + rise * k;
      facing(to.stone, at(t0, 0, top), at(t0, 1, top), at(t1, 1, top), at(t1, 0, top), [0, 1, 0], GRANITE[k % GRANITE.length]); // the tread
      facing(to.stone, at(t0, 0, k === 1 ? f.y0 : below(t0)), at(t0, 1, k === 1 ? f.y0 : below(t0)), at(t0, 1, top), at(t0, 0, top), [-ux, 0, -uz], COPING); // the riser, the first from the boards
    }
    // The walls beside, a little over the steps and the land, in pieces a metre or so long.
    const n = Math.ceil(len), y = (t: number): number => f.y0 + rise * Math.min(f.n, Math.floor(t * f.n + 1e-6) + 1);
    for (const k of [0, 1] as const) {
      const side: Vec = k ? [sx, 0, sz] : [-sx, 0, -sz], high = (t: number): number => { const [x, , z] = at(t, k, 0, CHEEK + 0.3); return Math.max(y(Math.min(t, 0.999)) + 0.15, land(x, z) + 0.24); }; // as high as the wall behind the boardwalk, at its foot
      for (let i = 1; i <= n; i++) {
        const a = (i - 1) / n, b = i / n, ha = high(a), hb = high(b);
        facing(to.stone, at(a, k, below(a)), at(b, k, below(b)), at(b, k, hb), at(a, k, ha), [-side[0], 0, -side[2]], CONCRETE); // facing the steps
        facing(to.stone, at(a, k, ha), at(b, k, hb), at(b, k, hb, CHEEK), at(a, k, ha, CHEEK), [0, 1, 0], COPING);
        facing(to.stone, at(a, k, below(a), CHEEK), at(b, k, below(b), CHEEK), at(b, k, hb, CHEEK), at(a, k, ha, CHEEK), side, CONCRETE);
      }
      // and its ends, at the boardwalk and at the top
      for (const [t, want] of [[0, [-ux, 0, -uz]], [1, [ux, 0, uz]]] as const) facing(to.stone, at(t, k, below(t)), at(t, k, below(t), CHEEK), at(t, k, high(t), CHEEK), at(t, k, high(t)), want as unknown as Vec, CONCRETE);
    }
    // The land at the head, cut away to the end of the walls, closed under the top step.
    facing(to.stone, at(1, 0, below(1)), at(1, 1, below(1)), at(1, 1, f.y1), at(1, 0, f.y1), [ux, 0, uz], CONCRETE);
  }
}
