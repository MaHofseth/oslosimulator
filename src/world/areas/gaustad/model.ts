import { Kind, lamps } from '../../../shade/lamps';
import type { NetworkData } from '../../../map';
import { Deck, out, type Station } from '../../decks';
import { drawDeck, lamp, Works } from '../../decks/model';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { BACK, GAUSTAD, TOE, WALL, bank, fromStreet, toStreet } from './plan';

const CONCRETE = rgb('#a9a69e'), DARK = rgb('#8c8982'), COPING = rgb('#b8b5ad'), STEEL = rgb('#8f979b'), YELLOW = rgb('#e0b23c'), PAINT = rgb('#e9e9e4'), WHITE = rgb('#ffffff'), BROWN = rgb('#6d4a37'), UNDER = rgb('#75879b');
export const CORNER = [-585, -3038] as const;
/** The columns stand in a row between the platform and the street, `SPACING` apart so that the shelter has its place between two of them. */
const ROW = 3.55, RADIUS = 0.33, SPACING = 7.3, SHELTER = [-587.8, -3023.9] as const;

const decks = GAUSTAD.map((p) => new Deck(p)), [west, east, cycle] = decks;
/** The underside of the slab over a place, if the road is there at all. `more` reaches outside the edges, or stays inside if below 0. */
export function slab(x: number, z: number, more = 0.45): number | undefined {
  let y: number | undefined;
  for (const d of decks) { const f = d.find(x, z, more); if (f) y = Math.min(y ?? Infinity, f.y - d.thick); }
  return y;
}
/** Between which places south and north the slab covers a line along the street. */
export function covered(v: number): [from: number, to: number] {
  const on = (u: number): boolean => slab(...fromStreet(u, v)) !== undefined, edge = (off: number, under: number): number => { for (let i = 0; i < 5; i++) { const m = (off + under) / 2; if (on(m)) under = m; else off = m; } return under; };
  let a = 0, b = 130; while (a < 130 && !on(a)) a += 4; while (b > a && !on(b)) b -= 4;
  return [edge(a - 4, a), edge(b + 4, b)];
}
export function columns(): [x: number, z: number, top: number][] {
  const [from, to] = covered(ROW), { u } = toStreet(...SHELTER), l: [number, number, number][] = [];
  for (let k = -6; k <= 6; k++) { const q = u + (k + 0.5) * SPACING; if (q > from + 1 && q < to - 1) { const [x, z] = fromStreet(q, ROW); l.push([x, z, slab(x, z)! + 0.35]); } }
  return l;
}
/** The wall beside the platform towards Rikshospitalet, from south to north, with the height of its top. */
export function wall(): { x: number; z: number; top: number; under: boolean }[] {
  const l: { x: number; z: number; top: number; under: boolean }[] = [];
  for (let u = 0; u <= 130; u++) {
    const [x, z] = fromStreet(u, WALL), y = bank(...fromStreet(u, WALL + 0.15));
    const under = slab(x, z, 0); // there it ends inside the slab
    if (y !== undefined && y > 99.7) l.push({ x, z, top: under === undefined ? y + 0.12 : under + 0.35, under: under !== undefined });
  }
  return l;
}

/** A ribbon along a deck between two lines, each so many metres to the right of its middle. */
function ribbon(to: Mesher, d: Deck, a: (q: Station) => number, b: (q: Station) => number, up: number, from: number, till: number, c: RGB): void {
  const cuts = [from, ...d.stations.map((q) => q.s).filter((s) => s > from + 0.1 && s < till - 0.1), till].map((s) => d.at(s));
  for (let i = 1; i < cuts.length; i++) to.quad(out(cuts[i - 1], a(cuts[i - 1]), up), out(cuts[i - 1], b(cuts[i - 1]), up), out(cuts[i], b(cuts[i]), up), out(cuts[i], a(cuts[i]), up), c);
}

export interface Built { works: Works; grass: Mesher; cobbles: Mesher; fence: Mesher }

/** All of the bridge, a piece at a time. `ground` is the land on the map, without the banks. */
export function* build(net: NetworkData, ground: (x: number, z: number) => number): Generator<void, Built> {
  const w = new Works(...CORNER), grass = new Mesher(...CORNER), cobbles = new Mesher(...CORNER, true), fence = new Mesher(...CORNER), land = (x: number, z: number): number => Math.max(ground(x, z), bank(x, z) ?? -Infinity);
  for (const d of decks) { drawDeck(w, d, land); yield; }
  // One flat underside for all three. Its colour is cold, as the light that comes up from the street is brown.
  for (const d of decks) for (let i = 1; i < d.stations.length; i++) {
    const a = d.stations[i - 1], b = d.stations[i], left = (q: Station): number => -q.l - 0.5, right = (q: Station): number => q.r + 0.44, low = -d.thick - 0.02;
    if (d.open(a.s) && d.open(b.s)) w.stone.quad(out(a, right(a), low), out(a, left(a), low), out(b, left(b), low), out(b, right(b), low), UNDER);
  }

  // The two roads meet in a double crash barrier with a fence on it, so that nobody crosses, and lamps with two arms.
  const edge = (q: Station): number => -q.l - 0.5;
  for (let i = 1; i < west.stations.length; i++) { const a = west.stations[i - 1], b = west.stations[i]; fence.quad(out(a, edge(a), 0.9), out(b, edge(b), 0.9), out(b, edge(b), 2), out(a, edge(a), 2), WHITE); }
  for (let i = 1; i < cycle.stations.length; i++) {
    const a = cycle.stations[i - 1], b = cycle.stations[i], paved = [a, b].every((q) => { const { v } = toStreet(q.x, q.z); return v > BACK - 4 && v < WALL + 4; });
    ribbon(paved ? w.stone : grass, cycle, (q) => -q.l - 0.5, () => -2.2, 0.13, a.s, b.s, paved ? COPING : WHITE);
    w.stone.quad(out(b, -2.2, -0.05), out(b, -2.2, 0.13), out(a, -2.2, 0.13), out(a, -2.2, -0.05), CONCRETE);
  }
  for (const s of [14, 54, 94]) { const q = west.at(s), [x, , z] = out(q, edge(q)), f = east.find(x, z, 1.5); lamp(w, q, edge(q)); if (f) lamp(w, east.at(f.s), f.side); }
  // Yellow lines towards those who come the other way.
  ribbon(w.paint, west, () => -3.68, () => -3.53, 0.015, 0, west.length, YELLOW); ribbon(w.paint, east, () => -5.18, () => -5.03, 0.015, 0, east.length, YELLOW);
  for (let s = 1; s + 1 < cycle.length; s += 4) ribbon(w.paint, cycle, () => -0.65, () => -0.55, 0.015, s, s + 1, YELLOW);
  ribbon(w.paint, cycle, () => 0.95, () => 1.15, 0.015, 0, cycle.length, PAINT);
  yield;

  // The slope of cobbles on the west side. The low wall at its top carries the slab.
  const N = 26, M = 5, range = Array.from({ length: M + 1 }, (_, k) => { const v = TOE + ((BACK - TOE) * k) / M, [a, b] = covered(v); return { v, a, b }; });
  const on = (k: number, i: number): readonly [p: Vec, u: number, v: number] => { const { v, a, b } = range[k], u = a + ((b - a) * i) / N, [x, z] = fromStreet(u, v); return [[x, 99.15 + (TOE - v) * 0.63, z], u, v]; };
  for (let k = 0; k < M; k++) for (let i = 0; i < N; i++) {
    const base = cobbles.count;
    for (const [p, u, v] of [on(k, i), on(k, i + 1), on(k + 1, i + 1), on(k + 1, i)]) cobbles.vertex(...p, 0.51, 0.84, 0.15, rgb('#cfccc6'), 255, u / 3, (v * 1.18) / 3);
    cobbles.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const [from, to] = covered(BACK), n = Math.ceil(to - from);
  for (let i = 0; i < n; i++) { const [[ax, az], [bx, bz]] = [i, i + 1].map((k) => fromStreet(from + ((to - from) * k) / n, BACK)); w.stone.quad([ax, 103.6, az], [bx, 103.6, bz], [bx, slab(bx, bz)! + 0.3, bz], [ax, slab(ax, az)! + 0.3, az], CONCRETE); }
  yield;

  // The wall on the other side, with a coping and a railing where one can walk up to it.
  const l = wall();
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], la = Math.min(ground(a.x, a.z), a.top) - 0.6, lb = Math.min(ground(b.x, b.z), b.top) - 0.6, r = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / r, dz = (b.z - a.z) / r;
    const o = (q: { x: number; z: number }, f: number, y: number): Vec => [q.x - dz * f, y, q.z + dx * f]; // f metres away from the tracks
    w.stone.quad(o(b, 0, lb), o(a, 0, la), o(a, 0, a.top), o(b, 0, b.top), CONCRETE);
    for (let y = 101; y < Math.min(a.top, b.top) - 0.3; y += 1.6) w.stone.quad(o(b, -0.01, y), o(a, -0.01, y), o(a, -0.01, y + 0.03), o(b, -0.01, y + 0.03), DARK);
    if (a.under || b.under) continue;
    w.stone.quad(o(a, -0.05, a.top), o(a, 0.3, a.top), o(b, 0.3, b.top), o(b, -0.05, b.top), COPING);
    w.stone.quad(o(a, 0.3, a.top), o(a, 0.3, a.top - 0.5), o(b, 0.3, b.top - 0.5), o(b, 0.3, b.top), COPING);
    for (const y of [0.5, 1.05]) {
      const p = (q: typeof a, f: number, h: number): Vec => o(q, f, q.top + y + h);
      w.steel.quad(p(b, 0.1, 0), p(a, 0.1, 0), p(a, 0.1, 0.06), p(b, 0.1, 0.06), STEEL); w.steel.quad(p(a, 0.15, 0), p(b, 0.15, 0), p(b, 0.15, 0.06), p(a, 0.15, 0.06), STEEL); w.steel.quad(p(a, 0.1, 0.06), p(a, 0.15, 0.06), p(b, 0.15, 0.06), p(b, 0.1, 0.06), STEEL);
    }
    if (i % 2) w.steel.box(...o(a, 0.12, a.top), dx, dz, 0.05, 1.05, 0.05, STEEL);
  }
  yield;

  // Columns, and the kerb they stand on where the platform has ended.
  for (const [x, z, top] of columns()) { const y = ground(x, z) - 0.5; w.stone.post(x, y, z, RADIUS, top - y, DARK, 18); }
  for (let u = toStreet(-583, -3046.6).u, last = covered(ROW)[1]; u < last; u += 2) {
    const p = (f: number, v: number, up: number): Vec => { const [x, z] = fromStreet(u + f, v); return [x, ground(...fromStreet(u + f, ROW)) + up, z]; }, I = ROW - 0.48, O = ROW + 0.48;
    w.stone.quad(p(0, O, 0.14), p(2, O, 0.14), p(2, I, 0.14), p(0, I, 0.14), COPING); w.stone.quad(p(2, I, -0.3), p(0, I, -0.3), p(0, I, 0.14), p(2, I, 0.14), CONCRETE); w.stone.quad(p(0, O, -0.3), p(2, O, -0.3), p(2, O, 0.14), p(0, O, 0.14), CONCRETE);
  }
  // Lamps under the slab over the street and the platforms, and what the wires hang from.
  for (const v of [-0.5, 4.75, 13]) {
    const [a, b] = covered(v), count = Math.round((b - a) / 8);
    for (let i = 0; i < count; i++) { const u = a + ((i + 0.5) * (b - a)) / count, [x, z] = fromStreet(u, v), [nx, nz] = fromStreet(u + 1, v), y = slab(x, z)!, f = Math.hypot(nx - x, nz - z); w.steel.box(x, y - 0.1, z, (nx - x) / f, (nz - z) / f, 0.3, 0.12, 1.1, STEEL); w.lamp.box(x, y - 0.12, z, (nx - x) / f, (nz - z) / f, 0.2, 0.03, 1, WHITE); lamps.add(x, y - 0.15, z, { kind: Kind.tunnel, power: 1.2 }); }
  }
  for (const id of [14, 171]) {
    const p = net.edges[id].p;
    for (let i = 2, since = 5; i < p.length; i += 2) {
      if (p[i + 1] > -3005 || p[i + 1] < -3072) continue;
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], d = Math.hypot(dx, dz) || 1, y = slab(p[i], p[i + 1], -0.3); since += d;
      if (y === undefined || since < 6) continue;
      since = 0; w.steel.box(p[i], y - 0.06, p[i + 1], dx / d, dz / d, 0.7, 0.08, 0.12, STEEL); w.steel.box(p[i], y - 0.14, p[i + 1], dx / d, dz / d, 0.08, 0.1, 0.16, BROWN);
    }
  }
  yield;

  // The banks, drawn where they come out of the land.
  const G = 1.5, spot = (u: number, v: number): { p: Vec; n: Vec; over: boolean; seen: boolean } => {
    const [x, z] = fromStreet(u, v === TOE ? v - 0.02 : v === WALL ? v + 0.02 : v), y = bank(x, z), g = ground(x, z), up = y ?? g, a = ((bank(x + 0.5, z) ?? up) - (bank(x - 0.5, z) ?? up)), b = ((bank(x, z + 0.5) ?? up) - (bank(x, z - 0.5) ?? up)), l = Math.hypot(a, 1, b);
    return { p: [x, Math.max(y ?? -Infinity, g - 0.6), z], n: [-a / l, 1 / l, -b / l], over: y !== undefined && y > g + 0.25, seen: slab(x, z, 0.6) === undefined };
  };
  for (const [first, way, count] of [[TOE, -1, 30], [WALL, 1, 34]] as const) {
    let before: ReturnType<typeof spot>[] = [];
    for (let k = 0; k <= count; k++) {
      const row = Array.from({ length: 82 }, (_, i) => spot(i * G - 2, first + way * k * G));
      if (k) for (let i = 1; i < row.length; i++) {
        const four = way < 0 ? [before[i - 1], before[i], row[i], row[i - 1]] : [row[i - 1], row[i], before[i], before[i - 1]];
        if (!four.some((q) => q.over) || !four.some((q) => q.seen)) continue;
        const at = grass.count;
        for (const { p, n } of four) { const t = 225 + 30 * Math.abs(Math.sin(p[0] * 12.9 + p[2] * 78.2)); grass.vertex(...p, ...n, [t, t, t]); }
        grass.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
      }
      before = row; if (k % 3 === 2) yield;
    }
  }
  return { works: w, grass, cobbles, fence };
}
