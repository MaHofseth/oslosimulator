/** What stands on the footbridge Akrobaten and on Nordenga bru besides their decks: the lattices of steel tubes they are known for. */
import { UNDER, type Works } from '../../decks/model';
import { out, type Deck } from '../../decks';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { PILLARS, type Spot2 } from './plan';

const STEEL = rgb('#a9afb1'), WHITE = rgb('#e6e8e6'), GLASS = rgb('#a9c3c6'), RAIL = rgb('#c9ced0'), PILLAR = rgb('#c4c1b8'), GREEN = rgb('#64803f');
/** A round tube between two places. */
export function tube(m: Mesher, a: Vec, b: Vec, r: number, c: RGB, sides = 6): void {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, k = d.map((v) => v / l), h = Math.hypot(k[0], k[2]), u = h > 0.01 ? [k[2] / h, 0, -k[0] / h] : [1, 0, 0], v = [k[1] * u[2] - k[2] * u[1], k[2] * u[0] - k[0] * u[2], k[0] * u[1] - k[1] * u[0]], first = m.count;
  for (let i = 0; i <= sides; i++) {
    const t = (i / sides) * Math.PI * 2, n = u.map((p, j) => p * Math.cos(t) + v[j] * Math.sin(t));
    m.vertex(a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r, n[0], n[1], n[2], c); m.vertex(b[0] + n[0] * r, b[1] + n[1] * r, b[2] + n[2] * r, n[0], n[1], n[2], c);
    if (i) { const q = first + i * 2; m.idx.push(q - 2, q, q - 1, q, q + 1, q - 1); }
  }
}

/** Akrobaten: a lattice leans in over the walkway from its eastern side, and the other edge hangs from the top of it on thin rods. */
export function acrobat(to: Works, d: Deck, ground: (x: number, z: number) => number): void {
  const at = (s: number, o: number, up: number): Vec => out(d.at(s), o, up) as Vec, from = 5, till = d.length - 4, n = 24, step = (till - from) / n, TOP = 8.6;
  for (let i = 0; i < n; i++) {
    const s = from + step * i, e = s + step, m = s + step / 2, high = (q: number): number => Math.min(TOP, 2.2 + (q - from) * 0.9, 2.2 + (till - q) * 0.9);
    tube(to.steel, at(s, -3.5, -0.15), at(e, -3.5, -0.15), 0.2, STEEL, 8);
    tube(to.steel, at(s, -1.4, high(s)), at(e, -1.4, high(e)), 0.2, STEEL, 8); tube(to.steel, at(s, -2.4, high(s) - 0.2), at(e, -2.4, high(e) - 0.2), 0.1, STEEL, 5);
    tube(to.steel, at(s, -3.5, -0.1), at(m, -1.4, high(m)), 0.12, STEEL, 6); tube(to.steel, at(m, -1.4, high(m)), at(e, -3.5, -0.1), 0.12, STEEL, 6);
    tube(to.steel, at(m, -1.4, high(m)), at(m, 3.1, 0.1), 0.03, STEEL, 3); tube(to.steel, at(s, -1.4, high(s)), at(s, 3.1, 0.1), 0.03, STEEL, 3);
    tube(to.steel, at(s, -3.5, -0.4), at(s, 3.1, -0.4), 0.11, STEEL, 5);
  }
  // Parapets of glass.
  const l = d.stations;
  for (const side of [-1, 1]) for (let i = 1; i < l.length; i++) for (const f of [0, 1]) {
    const [a, b] = f ? [l[i], l[i - 1]] : [l[i - 1], l[i]], p = (q: typeof a, up: number): Vec => out(q, side * 3.02, up) as Vec;
    to.steel.quad(p(a, 0.1), p(b, 0.1), p(b, 1.15), p(a, 1.15), GLASS); to.steel.quad(p(a, 1.15), p(b, 1.15), p(b, 1.21), p(a, 1.21), RAIL);
  }
  // Pale pillars that lean, with flat heads.
  PILLARS.forEach((s, i) => {
    const q = d.at(s), f = out(q, 0, 0), y = ground(f[0], f[2]) - 0.5, lean = i % 2 ? 1.6 : -1.6, foot: Vec = [f[0], y, f[2]];
    for (const o of [-0.35, 0.35]) tube(to.stone, [foot[0] + q.dx * o, y, foot[2] + q.dz * o], at(s + o * 3, lean, -0.75), 0.34, PILLAR, 8);
    const h = at(s, lean * 0.4, -0.95); to.stone.box(h[0], h[1], h[2], q.dx, q.dz, 5, 0.4, 1.6, PILLAR);
  });
}

/** Nordenga bru: white tubes along its outer side, leaning away from the road, with a tall point where it lands in the north. */
export function nordengaTruss(to: Works, d: Deck): void {
  const from = 186, till = 344, n = 16, step = (till - from) / n, at = (s: number, o: number, up: number): Vec => out(d.at(s), o, up) as Vec;
  const high = (s: number): number => { const q = (s - from) / (till - from); return q < 0.16 ? 15 - (q / 0.16) * 8.2 : 6.8 - Math.max(0, q - 0.9) * 40; }, lean = (s: number): number => -6.6 - high(s) * 0.42;
  for (let i = 0; i < n; i++) {
    const s = from + step * i, e = s + step, m = s + step / 2;
    tube(to.steel, at(s, -6.4, -0.6), at(e, -6.4, -0.6), 0.42, WHITE, 8);
    tube(to.steel, at(m, lean(m), high(m)), at(Math.min(e + step / 2, till), lean(Math.min(e + step / 2, till)), high(Math.min(e + step / 2, till))), 0.36, WHITE, 8);
    tube(to.steel, at(s, -6.4, -0.5), at(m, lean(m), high(m)), 0.26, WHITE, 7); tube(to.steel, at(m, lean(m), high(m)), at(e, -6.4, -0.5), 0.26, WHITE, 7);
    tube(to.steel, at(m, -6.4, -0.6), at(m, 5.6, -1.2), 0.2, WHITE, 5);
  }
  const tip = at(from, lean(from) - 1, 17); tube(to.steel, at(from, -6.4, -1), tip, 0.4, WHITE, 8); tube(to.steel, tip, at(from + step / 2, lean(from + step / 2), high(from + step / 2)), 0.3, WHITE, 7);
  for (const s of [from - 34, from - 26, from - 18, from - 10]) tube(to.steel, tip, at(s, -6, 0), 0.05, WHITE, 4);
}

/** Railings as a net with a handrail: these bridges are long, and bars one by one would cost too much. `net` is drawn with the picture of the fences. */
export function nets(net: Mesher, steel: Mesher, d: Deck, c: RGB): void {
  for (const side of [0, 1] as const) if ((d.plan.rails ?? [])[side] !== 'none') for (const l of d.runs(side)) for (let i = 1; i < l.length; i++) {
    const o = (q: (typeof l)[number], off: number, up: number): Vec => out(q, side ? q.r + off : -q.l - off, up) as Vec, [a, b] = side ? [l[i], l[i - 1]] : [l[i - 1], l[i]];
    net.quad(o(a, 0.2, 0), o(b, 0.2, 0), o(b, 0.2, 1.1), o(a, 0.2, 1.1), c, 255, [0, 0, 1, 1]);
    for (const [u, v, w, x] of [[0.25, 1.06, 0.25, 1.14], [0.25, 1.14, 0.15, 1.14], [0.15, 1.14, 0.15, 1.06]]) steel.quad(o(a, u, v), o(b, u, v), o(b, w, x), o(a, w, x), c);
  }
}

/** The round island in the roundabout on Nylandsbrua: grass that rises from the kerb all round, and an underside to it like that of the road. */
export function island(to: Works, d: Deck): void {
  if (!d.isle) return;
  const { rim, middle } = d.isle, v = (p: readonly number[]): Vec => [p[0], p[2], p[1]], low = -Math.min(0.5, d.thick), base = middle[2] - (d.plan.island ?? 0);
  for (let i = 1; i < rim.length; i++) {
    const a = v(rim[i - 1]), b = v(rim[i]), c = v(middle), up = (b[2] - c[2]) * (a[0] - c[0]) - (b[0] - c[0]) * (a[2] - c[2]) > 0, [p, q] = up ? [b, a] : [a, b];
    to.stone.quad(c, p, q, q, GREEN);
    to.stone.quad([c[0], base - 0.14 + low, c[2]], [q[0], q[1] - 0.14 + low, q[2]], [p[0], p[1] - 0.14 + low, p[2]], [p[0], p[1] - 0.14 + low, p[2]], UNDER);
  }
}
export type { Spot2 };
