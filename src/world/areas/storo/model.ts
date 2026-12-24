/** Draws what belongs to the streets and the railway at Storo: marks on the bridge, tracks, the station, railings, signs over the road and the noise wall. No graphics cards here, so it can be tested. */
import type { NetworkData } from '../../../map';
import { lamps } from '../../../shade/lamps';
import { arrow, mark, railing, word, BLACK, CONCRETE, PLAIN, STEEL, type Works } from '../../decks/model';
import { Deck, out, type DeckPlan, type Spot3, type Station } from '../../decks';
import { bench, bin, name, post, roundel, type Boards } from '../../metro/furniture';
import { line, platform, track, type Into } from '../../metro/track';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { BRIDGE, COVER, ENTRANCES, HALL, PLATFORM, STAIRS } from './plan';
import { RAILS, underground } from './rails';

const BRICK = rgb('#7c4a3c'), STONE = rgb('#b4b1a8'), YELLOW = rgb('#e8b41c'), /** Cloth of steel over the ways in. */ MESH = rgb('#c3cf4e'), PALE = rgb('#dfe3e0'), WOOD = rgb('#b08a5c'), GREEN = rgb('#4f6b3a'), LEAF = rgb('#5f7a45'), DARK = rgb('#3a3d40');

/** Somewhere between two points: t from 0 to 1. */
const deck = (name: string, p: readonly Spot3[], half = 0.1): Deck => new Deck({ name, line: p, half: [half, half], beam: 0, span: null });

/** Stripes of the two signalled crossings on the bridge, and lines to stop at: streets on a bridge get none from the map. */
export function crossings(to: Works, bridge: Deck): void {
  const stripes = (s: number, from: number, till: number): void => { for (let o = from; o + 0.5 <= till; o += 1) mark(to, bridge, { at: o + 0.25, w: 0.5, from: s, to: s + 3.2 }); };
  stripes(4.2, -14.2, -5.2); stripes(4.2, 5.3, 15.6);
  // White bars to stop at, before the stripes.
  const bar = (s: number, a: number, b: number): void => mark(to, bridge, { at: (a + b) / 2, w: b - a, from: s, to: s + 0.5 });
  bar(9, -9.6, -5.3); bar(9, -14.2, -9.9); bar(2.6, 5.3, 15.6);
  // Eastwards there are three lanes before the junction with Ring 3: left, ahead and right.
  for (const s of [16, 36]) [6.85, 10.4, 13.9].forEach((at, i) => arrow(to, bridge, s, at, 1 << i));
  // Which way leads to which road, as OpenStreetMap has it.
  word(to, bridge, 26, 6.85, 'Ring 3'); word(to, bridge, 27.6, 13.9, 'Ring 3'); word(to, bridge, 25, 13.9, 'E6');
}

/** The tracks of the underground with a third rail, and those of Gjøvikbanen without. */
export function* tracks(to: Into, net: Pick<NetworkData, 'edges'>): Generator<void> {
  for (const [k, p] of Object.entries({ ...RAILS, ...underground(net) })) {
    const d = line(`Track ${k}`, p), metro = /west|east|yard/.test(k), near = (z0: number, z1: number): [number, number] => { const s = d.stations.filter((q) => q.z > z0 && q.z < z1); return s.length ? [s[0].s, s[s.length - 1].s] : [0, 0]; };
    const [a, b] = near(-3180, -2780), third = metro ? (k.startsWith('west') ? -1 : 1) : 0;
    if (b > a) { track(to, d, { third, from: a, till: b, half: 1.7, bank: 0.35 }); yield; }
    if (a > 1) track(to, d, { third, from: 0, till: a, half: 1.7, bank: 0.6, sleepers: false });
    if (b < d.length - 1) track(to, d, { third, from: b, till: d.length, half: 1.7, bank: 0.6, sleepers: false });
    yield;
  }
}

const span = (d: Deck, step: number, from = 0, till = d.length): Station[] => { const n = Math.max(1, Math.round((till - from) / step)); return Array.from({ length: n + 1 }, (_, i) => d.at(from + ((till - from) * i) / n)); };

/** A beam from one point to another, also up or down: its sides and what is seen from below. */
function beam(to: Mesher, p: Vec, q: Vec, wide: number, deep: number, c: RGB): void {
  const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, nx = (-(q[2] - p[2]) / l) * wide * 0.5, nz = ((q[0] - p[0]) / l) * wide * 0.5, at = (v: Vec, o: number, d: number): Vec => [v[0] + nx * o, v[1] - d, v[2] + nz * o];
  to.quad(at(p, 1, deep), at(q, 1, deep), at(q, 1, 0), at(p, 1, 0), c); to.quad(at(q, -1, deep), at(p, -1, deep), at(p, -1, 0), at(q, -1, 0), c); to.quad(at(p, 1, deep), at(p, -1, deep), at(q, -1, deep), at(q, 1, deep), c);
}

/** The long roof over the platform: pale and curved above, ribs of timber below, on pairs of thin round columns. */
function roof(to: Works, cover: Deck): void {
  const l = span(cover, 4), y = (o: number, w: number): number => 0.5 * Math.cos((o / w) * 1.35) - 0.4, n = 8;
  for (let i = 1; i < l.length; i++) for (let k = 0; k < n; k++) {
    const a = l[i - 1], b = l[i], o = (q: Station, j: number): number => (q.l + q.r) * (j / n - 0.5), p = (q: Station, j: number, d = 0): Vec => out(q, o(q, j), y(o(q, j), q.l) + d);
    to.stone.quad(p(a, k), p(a, k + 1), p(b, k + 1), p(b, k), PALE); to.stone.quad(p(a, k + 1, -0.1), p(a, k, -0.1), p(b, k, -0.1), p(b, k + 1, -0.1), WOOD);
  }
  for (const side of [-1, 1]) for (let i = 1; i < l.length; i++) { const [a, b] = side > 0 ? [l[i - 1], l[i]] : [l[i], l[i - 1]], h = y(a.l, a.l); to.steel.quad(out(a, a.l * side, h - 0.22), out(b, b.l * side, h - 0.22), out(b, b.l * side, h), out(a, a.l * side, h), STEEL); }
  // Ribs that cross each other like a lattice.
  for (let s = 1.5; s < cover.length - 3.5; s += 1.5) for (const way of [-1, 1]) {
    const a = cover.at(s), b = cover.at(s + 2), A = out(a, -3.6 * way, y(3.6, 4.1) - 0.2), M = out(cover.at(s + 1), 0, y(0, 4.1) - 0.2), B = out(b, 3.6 * way, y(3.6, 4.1) - 0.2);
    for (const [p, q] of [[A, M], [M, B]] as const) beam(to.stone, p, q, 0.08, 0.16, WOOD);
  }
}

/** Everything of the station but its trains. */
export function* station(to: Works, boards: Boards): Generator<void> {
  const floor = new Deck(PLATFORM), cover = new Deck(COVER);
  platform(to, floor, { edges: [true, true] }); yield;
  roof(to, cover); yield;
  for (const q of span(floor, 9, 8, floor.length - 5)) for (const o of [-1.1, 1.1]) { const [x, y, z] = out(q, o); to.steel.post(x, y, z, 0.11, 3.75, PALE, 10); }
  for (const [i, q] of span(floor, 12, 12, floor.length - 8).entries()) { lamps.add(q.x, q.y + 3.4, q.z, { power: 0.9, reach: 1.5 }); to.lamp.box(q.x, q.y + 3.5, q.z, q.dx, q.dz, 0.16, 0.06, 5, PLAIN); if (i % 2) bench(to, q, 0); else bin(to, q, 0); }
  for (const s of [22, 58, 88]) name(to, boards, 'Storo', floor.at(s), 0, true, 2.9);
  // A clock over the platform.
  { const q = floor.at(40); to.steel.box(q.x, q.y + 2.75, q.z, q.dx, q.dz, 0.75, 0.75, 0.14, DARK); to.lamp.box(q.x, q.y + 2.8, q.z, q.dx, q.dz, 0.62, 0.62, 0.16, PLAIN); to.steel.post(q.x, q.y + 3.4, q.z, 0.03, 0.4, STEEL, 5); }
  yield;
  for (const p of STAIRS) stairs(to, p);
  for (const { s, side } of [{ s: 3, side: 2 }, { s: 13.5, side: -2 }]) { const q = deck('', [[2803.4, -2953.2, HALL], [2819.4, -2957.2, HALL]]).at(s); lamps.add(...out(q, side * 0.4, 2.8), { power: 0.8, reach: 1.4 }); }
  for (const z of [-2964, -2972, -2980, -2988]) { const t = (z + 2957.2) / (-2996.4 + 2957.2), x = 2813.4 + (2804.2 - 2813.4) * t; to.lamp.box(x, HALL + 2.35, z, -0.23, -0.97, 0.18, 0.06, 1.4, PLAIN); lamps.add(x, HALL + 2.3, z, { power: 0.6, reach: 1.1 }); }
  yield;
  for (const e of ENTRANCES) entrance(to, e.p, e.top, e.posts); yield;
  // The round sign of the underground, by the bridge and by Storogården.
  roundel(to, boards, new Deck(BRIDGE).at(25.5), 18.9, 3.8); roundel(to, boards, deck('', [[2796, -3003.5, 119], [2806, -3005.8, 119]]).at(2), -1.4, 3.6);
  post(to, deck('', [[2796.5, -2941, 116.3], [2799, -2942, 116.2]]).at(1), -2.4);
}

/** Steps of a flight, each about 17 cm high, between two cheeks with a handrail. */
function stairs(to: Works, p: DeckPlan): void {
  const d = new Deck(p), l = d.stations, { l: left, r: right } = l[0], mid = (right - left) / 2;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], rise = b.y - a.y, n = Math.max(1, Math.round(Math.abs(rise) / 0.172)), long = b.s - a.s;
    for (let k = 0; k < n; k++) { const q = d.at(a.s + (long * (k + 0.5)) / n), h = a.y + (rise * (k + 0.5)) / n; to.stone.box(q.x - q.dz * mid, h - 0.22, q.z + q.dx * mid, q.dx, q.dz, left + right, 0.22, long / n + 0.02, k % 2 ? STONE : CONCRETE); }
  }
  for (const side of [-1, 1]) railing(to, d, 'bars', () => (side < 0 ? 0.04 - left : right - 0.04));
}

/** A roof of lattice over a way into the station, on thin columns. */
function entrance(to: Works, p: readonly (readonly [number, number])[], top: number, posts: readonly Spot3[]): void {
  for (const [x, y, z] of posts) to.steel.post(x, y, z, 0.09, top - y, PALE, 8);
  const n = p.length; let cx = 0, cz = 0; for (const [x, z] of p) { cx += x / n; cz += z / n; }
  let area = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const ring = area > 0 ? [...p].reverse() : [...p];
  for (const t of fan(ring)) { const [a, b, c] = t; to.stone.quad([a[0], top + 0.3, a[1]], [b[0], top + 0.3, b[1]], [c[0], top + 0.3, c[1]], [c[0], top + 0.3, c[1]], PALE); to.stone.quad([c[0], top, c[1]], [b[0], top, b[1]], [a[0], top, a[1]], [a[0], top, a[1]], MESH); }
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    to.steel.quad([a[0], top, a[1]], [b[0], top, b[1]], [b[0], top + 0.3, b[1]], [a[0], top + 0.3, a[1]], MESH);
    if (l > 5) for (let s = 1.5; s < l; s += 3) to.steel.box(a[0] + dx * s, top + 0.04, a[1] + dz * s, dx, dz, 0.06, 0.2, 0.06, STEEL);
  });
}

/** Triangles of an outline, seen from above: ears are cut off one by one. */
export function fan(ring: readonly (readonly [number, number])[]): (readonly [readonly [number, number], readonly [number, number], readonly [number, number]])[] {
  const l = [...ring], out: ReturnType<typeof fan> = [], turn = (a: readonly number[], b: readonly number[], c: readonly number[]): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = 0; l.length > 3 && guard < 400; guard++) for (let i = 0; i < l.length; i++) {
    const a = l[(i + l.length - 1) % l.length], b = l[i], c = l[(i + 1) % l.length];
    if (turn(a, b, c) >= 0 || l.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) < 0 && turn(b, c, p) < 0 && turn(c, a, p) < 0)) continue;
    out.push([a, b, c]); l.splice(i, 1); break;
  }
  if (l.length === 3) out.push([l[0], l[1], l[2]]);
  return out;
}

/** Signs over the street towards Ring 3, on a frame of lattice with its foot beside the south pavement. */
export function gantry(to: Works, q: Station, from: number, till: number, y: number): void {
  const at = (o: number, up: number): Vec => [q.x - q.dz * o, y + up, q.z + q.dx * o];
  for (const o of [from, till]) { const [x, , z] = at(o, 0); to.steel.post(x, y - 0.6, z, 0.16, 7.2, STEEL, 8); }
  for (const up of [5.9, 6.55]) { const [x, h, z] = at((from + till) / 2, up); to.steel.box(x, h, z, -q.dz, q.dx, 0.1, 0.1, till - from, STEEL); }
  for (let o = from, k = 0; o < till - 0.5; o += 0.9, k++) { const [a, b] = [at(o, k % 2 ? 6.6 : 5.95), at(Math.min(till, o + 0.9), k % 2 ? 5.95 : 6.6)]; to.steel.quad(a, b, [b[0], b[1] + 0.06, b[2]], [a[0], a[1] + 0.06, a[2]], STEEL); to.steel.quad(b, a, [a[0], a[1] + 0.06, a[2]], [b[0], b[1] + 0.06, b[2]], STEEL); }
}

/** A noise wall of brick with a coping, along a line on the ground. */
export function noise(to: Works, p: readonly (readonly [number, number])[], ground: (x: number, z: number) => number, high = 2.6): void {
  const d = deck('', p.map(([x, z]) => [x, z, ground(x, z)] as const)), l = d.stations;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], w = 0.18;
    for (const [p, q, o] of [[b, a, -w], [a, b, w]] as const) to.stone.quad(out(p, o, -0.6), out(q, o, -0.6), out(q, o, high), out(p, o, high), BRICK);
    to.stone.quad(out(a, -w - 0.06, high), out(a, w + 0.06, high), out(b, w + 0.06, high), out(b, -w - 0.06, high), STONE);
  }
  for (let s = 0; s <= d.length; s += 5) { const q = d.at(s); to.stone.box(q.x, q.y - 0.6, q.z, q.dx, q.dz, 0.5, high + 0.75, 0.34, STONE); }
}

/** Traffic lights on a pole in yellow and black, with a head towards whoever comes from behind. */
export function signal(to: Works, x: number, y: number, z: number, dx: number, dz: number, arm = 0): void {
  for (let i = 0; i < 4; i++) to.steel.post(x, y + i * 0.45, z, 0.065, 0.45, i % 2 ? BLACK : YELLOW, 8);
  to.steel.post(x, y + 1.8, z, 0.055, arm ? 3.9 : 1.5, STEEL, 8);
  const head = (hx: number, hy: number, hz: number): void => { to.steel.box(hx, hy, hz, dx, dz, 0.32, 0.95, 0.22, BLACK); for (const [k, c] of [[0, '#5a1512'], [1, '#5a4312'], [2, '#1f9c52']] as const) to.paint.box(hx - dx * 0.115, hy + 0.7 - k * 0.3, hz - dz * 0.115, dx, dz, 0.18, 0.18, 0.02, rgb(c)); };
  head(x - dx * 0.16, y + 2.3, z - dz * 0.16);
  if (arm) { to.steel.box(x - dz * arm * 0.5, y + 5.6, z + dx * arm * 0.5, -dz, dx, 0.08, 0.08, Math.abs(arm), STEEL); head(x - dz * arm, y + 4.9, z + dx * arm); }
}

/** Low bushes in rows where the ground over the mouths of the tunnel is planted. */
export function bushes(to: Mesher, p: readonly (readonly [number, number, number])[], size = 0.9): void {
  p.forEach(([x, y, z], i) => { const r = size * (0.75 + ((i * 37) % 10) / 20), c: RGB = i % 3 ? GREEN : LEAF; for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + i, b = a + Math.PI / 3, e = (t: number, w: number, h: number): Vec => [x + Math.cos(t) * r * w, y + h * r, z + Math.sin(t) * r * w]; to.quad(e(b, 0.85, -0.2), e(a, 0.85, -0.2), e(a, 1, 0.55), e(b, 1, 0.55), c); to.quad(e(b, 1, 0.55), e(a, 1, 0.55), [x, y + r * 1.1, z], [x, y + r * 1.1, z], c); } });
}
