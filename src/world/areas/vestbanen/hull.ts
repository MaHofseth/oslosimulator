import { Lines, Shape, type Tint } from './shape';

/*
 * What boats are put together from. A boat lies with its bow towards −z and its waterline at y = 0; under half a metre nothing is drawn,
 * as the water is not clear. Sizes in metres.
 */
export type P3 = readonly [number, number, number];
export const GLASS = '#16242e';

export interface HullPlan {
  len: number; beam: number;
  /** Height of the side amidships, and how much it rises to bow and stern. */
  free: number; bow: number; stern: number;
  /** How far the stem and the stern lean out over the water. */
  rake: number; aft?: number;
  /** Over which part of the length it narrows forward and aft, and the width of a flat stern (0 when it is pointed). */
  fine: number; run: number; transom: number;
  /** Width at the waterline against the deck's. */
  flare?: number;
  /** Colours from the bottom up, each from a height on, which may follow the height of the side there. */
  paint: readonly (readonly [(side: number) => number, Tint])[];
  /** The side goes on this far above the deck. */
  bulwark?: number; deck: Tint; inner?: Tint; cap?: Tint;
  n?: number;
}
export interface Hull { plan: HullPlan; side: (t: number) => number; half: (t: number, y: number) => number; z: (t: number, y: number) => number; /** A point on the rail, on starboard (1) or port (−1). */ rail: (t: number, side: 1 | -1, up?: number, within?: number) => P3; t: (z: number) => number }

export function hull(s: Shape, o: HullPlan, dye = 0): Hull {
  const { len, beam, flare = 0.86, aft = 0, bulwark = 0, n = 14 } = o, low = 0.62, K = -0.5, at0 = s.dye;
  const side = (t: number): number => o.free + (t < low ? o.bow * ((low - t) / low) ** 2 : o.stern * ((t - low) / (1 - low)) ** 2);
  const taper = (t: number, power: number): number => Math.min(t < o.fine ? 1 - (1 - t / o.fine) ** power : 1, t > 1 - o.run ? o.transom + (1 - o.transom) * (1 - ((t - 1 + o.run) / o.run) ** (power + 0.2)) : 1);
  const level = (t: number, y: number): number => Math.max(0, Math.min(1.1, (y - K) / (side(t) - K)));
  const half = (t: number, y: number): number => { const v = level(t, y) ** 0.75; return (beam / 2) * (taper(t, 1.55) * flare * (1 - v) + taper(t, 2.3) * v); };
  const z = (t: number, y: number): number => { const v = level(t, y), a = -len / 2 + o.rake * (1 - v) ** 1.25; return a + t * (len / 2 - aft * (1 - v) - a); };
  const ts = Array.from({ length: n + 1 }, (_, i) => (1 - Math.cos((i / n) * Math.PI)) / 2 * 0.6 + (i / n) * 0.4);
  const ring = (y: (sd: number) => number, thin = 0): P3[] => {
    const one = (t: number, k: 1 | -1): P3 => { const q = y(side(t)); return [k * Math.max(0, half(t, q) - thin), q, z(t, q) + (t === 0 ? thin : t === 1 ? -thin : 0)]; };
    return [...[...ts].reverse().map((t) => one(t, 1)), ...ts.slice(1).map((t) => one(t, -1))];
  };
  const rows = [...o.paint.map(([y]) => ring(y)), ring((sd) => sd)];
  s.dye = dye;
  s.skin(rows, (r) => o.paint[r][1]);
  if (o.transom) rows.slice(1).forEach((b, r) => { const a = rows[r], e = a.length - 1; s.quad(a[e], a[0], b[0], b[e], o.paint[r][1]); });
  s.dye = at0;
  const deck = ring((sd) => sd - bulwark, bulwark ? 0.06 : 0.02), e = deck.length - 1;
  for (let i = 0; i < n; i++) s.quad(deck[e - i], deck[i], deck[i + 1], deck[e - i - 1], o.deck);
  const top = rows[rows.length - 1];
  if (bulwark) {
    const inner = ring((sd) => sd, 0.1);
    s.skin([deck, inner], () => o.inner ?? '#e8e6df', true);
    if (o.transom) s.quad(deck[0], deck[e], inner[e], inner[0], o.inner ?? '#e8e6df');
    for (let i = 0; i < e; i++) s.quad(top[i], top[i + 1], inner[i + 1], inner[i], o.cap ?? '#e8e6df');
    if (o.transom) s.quad(top[e], top[0], inner[0], inner[e], o.cap ?? '#e8e6df');
  }
  return { plan: o, side, half, z, t: (q) => Math.max(0, Math.min(1, (q + len / 2) / len)), rail: (t, k, up = 0, within = 0.08) => { const y = side(t); return [k * Math.max(0, half(t, y) - within), y + up, z(t, y)]; } };
}

/** A wall seen from outside, from its left end to its right. */
export interface Wall { x: number; z: number; ux: number; uz: number; l: number }
export const wallOf = (a: readonly [number, number], b: readonly [number, number]): Wall => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0], z: a[1], ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l, l }; };
const on = (w: Wall, t: number, y: number, o: number): P3 => [w.x + w.ux * t - w.uz * o, y, w.z + w.uz * t + w.ux * o];
/** The walls of a house from its outline. */
export const walls = (plan: readonly (readonly [number, number])[]): Wall[] => { const turn = plan.reduce((s, q, i) => { const r = plan[(i + 1) % plan.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) > 0, p = turn ? [...plan].reverse() : plan; return p.map((a, i) => wallOf(a, p[(i + 1) % p.length])); };
export interface Panes { y0: number; y1: number; w: number; gap: number; css?: Tint; /** Rounded ones. */ round?: boolean; frame?: Tint; from?: number; to?: number; out?: number }
/** As many windows as fit on a wall, in a row. */
export function panes(s: Shape, w: Wall, { y0, y1, w: wide, gap, css = GLASS, round, frame, from = 0.25, to = w.l - 0.25, out = 0.03 }: Panes): void {
  const n = Math.floor((to - from + gap) / (wide + gap) + 1e-6), start = (from + to - n * wide - (n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    const a = start + i * (wide + gap), b = a + wide, fan = (g: number, c: Tint, o: number): void => {
      const x0 = a - g, x1 = b + g, l = y0 - g, h = y1 + g;
      if (!round) { s.quad(on(w, x0, l, o), on(w, x1, l, o), on(w, x1, h, o), on(w, x0, h, o), c); return; }
      const r = Math.min(x1 - x0, h - l) / 2, p: P3[] = [];
      for (const [cx, cy, q] of [[x1 - r, l + r, -1.5708], [x1 - r, h - r, 0], [x0 + r, h - r, 1.5708], [x0 + r, l + r, 3.1416]]) for (const k of [0, 0.5, 1]) p.push(on(w, cx + Math.cos(q + k * 1.5708) * r, cy + Math.sin(q + k * 1.5708) * r, o));
      for (let k = 2; k < p.length; k++) s.tri(p[0], p[k - 1], p[k], c);
    };
    if (frame !== undefined) fan(0.07, frame, out); fan(0, css, frame !== undefined ? out * 2 : out);
  }
}
/** A deckhouse with windows all round where its walls are long enough, and a roof that sticks out a little. */
export function cabin(s: Shape, plan: readonly (readonly [number, number])[], y0: number, y1: number, css: Tint, win?: Panes, roof: Tint = css, eaves = 0.12): void {
  s.prism(plan, y0, y1, css, null);
  if (win) for (const w of walls(plan)) if (w.l > win.w + 0.5) panes(s, w, win);
  const cx = plan.reduce((a, q) => a + q[0], 0) / plan.length, cz = plan.reduce((a, q) => a + q[1], 0) / plan.length;
  const wide = plan.map(([x, z]): [number, number] => { const l = Math.hypot(x - cx, z - cz) || 1; return [x + ((x - cx) / l) * eaves, z + ((z - cz) / l) * eaves]; });
  s.prism(wide, y1, y1 + 0.1, roof);
  if (eaves > 0.05) s.prism([...wide].map(([x, z]): [number, number] => [x, z]), y1 - 0.001, y1, roof, null);
}
/** Both sides of an outline given for x > 0, from the front backwards. */
export const both = (p: readonly (readonly [number, number])[]): [number, number][] => [...p.map(([x, z]): [number, number] => [x, z]), ...[...p].reverse().filter(([x]) => x > 0.01).map(([x, z]): [number, number] => [-x, z])];
/** An open railing along points, with a post every so often. */
export function railing(s: Shape, p: readonly P3[], h: number, css: Tint, bars = 2, r = 0.022): void {
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / 2));
    for (let k = 1; k <= bars; k++) { const y = (h * k) / bars; s.bar([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], r, css, r, 3); }
    for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, q: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; s.bar(q, [q[0], q[1] + h, q[2]], r, css, r, 3); }
  }
}
/** Along the rail of a hull between two places, on one side or round an end. */
export const rails = (h: Hull, t0: number, t1: number, side: 1 | -1, n = 6, up = 0): P3[] => Array.from({ length: n + 1 }, (_, i) => h.rail(t0 + ((t1 - t0) * i) / n, side, up));
/** A fender hanging at the side: a long round one, or a tyre. */
export function fender(s: Shape, h: Hull, t: number, side: 1 | -1, css: Tint = '#e9e7e0', big = 1): void { const y = Math.min(1, h.side(t) * 0.55), x = side * (h.half(t, y) + 0.13 * big), z = h.z(t, y); s.bar([x, y - 0.35 * big, z], [x, y + 0.35 * big, z], 0.13 * big, css, 0.13 * big, 6, true); s.bar([x, y + 0.35 * big, z], h.rail(t, side), 0.012, '#ddd', 0.012, 3); }
export const lifebuoy = (s: Shape, x: number, y: number, z: number, axis: 'x' | 'z'): void => { s.hoop([x, y, z], axis, 0.3, 0.07, '#e2571e', '#f4f2ec'); };

/** A mast with square sails: the yards from below with half their length, the sails furled on them. */
export function squareMast(s: Shape, w: Lines, h: Hull, z: number, top: number, yards: readonly (readonly [number, number])[], o: { wood: Tint; yard: Tint; sail: Tint; r?: number }): void {
  const t = h.t(z), deck = h.side(t) - (h.plan.bulwark ?? 0), r = o.r ?? 0.24, third = deck + (top - deck) * 0.42, fourth = deck + (top - deck) * 0.72;
  s.bar([0, deck, z], [0, third + 0.6, z], r, o.wood, r * 0.85, 7); s.bar([0, third - 0.6, z - 0.22], [0, fourth, z - 0.22], r * 0.72, o.yard, r * 0.5, 6); s.bar([0, fourth - 0.5, z - 0.4], [0, top, z - 0.4], r * 0.45, o.yard, r * 0.16, 5, true);
  s.prism([[-1.1, z - 0.7], [1.1, z - 0.7], [0.9, z + 0.9], [-0.9, z + 0.9]], third - 0.75, third - 0.6, o.wood);
  for (const [y, l] of yards) {
    const q = z - 0.55;
    s.bar([-l, y, q], [0, y, q], 0.06, o.yard, 0.13, 5); s.bar([0, y, q], [l, y, q], 0.13, o.yard, 0.06, 5);
    s.bar([-l * 0.93, y + 0.14, q + 0.05], [0, y + 0.2, q + 0.05], 0.07, o.sail, 0.22, 5); s.bar([0, y + 0.2, q + 0.05], [l * 0.93, y + 0.14, q + 0.05], 0.22, o.sail, 0.07, 5);
    for (const k of [-1, 1]) { w.line([k * l, y, q], [0, y + 1.9, z]); w.line([k * l * 0.95, y - 0.5, q + 0.1], [k * l * 0.3, y - 0.75, q + 0.1], [0, y - 0.3, q]); w.line([k * l, y, q], h.rail(Math.min(0.98, t + 0.2), k as 1 | -1)); }
  }
  for (const k of [1, -1] as const) {
    const foot = [0, 0.018, 0.036, 0.054].map((d) => h.rail(Math.min(0.97, t + d), k, 0.1)), head: P3 = [k * 0.25, third - 0.6, z];
    for (const f of foot) w.line(f, head);
    for (let i = 1; i < 14; i++) { const u = i / 15, a = foot[0], b = foot[3], m = (p: P3): P3 => [p[0] + (head[0] - p[0]) * u, p[1] + (head[1] - p[1]) * u, p[2] + (head[2] - p[2]) * u]; w.line(m(a), m(b)); }
    w.line([k * 1.05, third - 0.65, z], [0, fourth - 0.4, z - 0.3]); w.line([k * 1.05, third - 0.65, z + 0.5], [0, fourth - 0.4, z - 0.3]);
    w.line(h.rail(Math.min(0.97, t + 0.075), k, 0.1), [0, fourth, z - 0.3]); w.line(h.rail(Math.min(0.97, t + 0.09), k, 0.1), [0, top - 1, z - 0.4]);
  }
}
/** A mast with a gaff sail, let down and tied up between boom and gaff. */
export function gaffMast(s: Shape, w: Lines, h: Hull, z: number, top: number, boom: number, o: { wood: Tint; sail: Tint; r?: number }): void {
  const t = h.t(z), deck = h.side(t) - (h.plan.bulwark ?? 0), r = o.r ?? 0.17, y = deck + 2.1, e = z + boom;
  s.bar([0, deck, z], [0, top * 0.74, z], r, o.wood, r * 0.8, 7); s.bar([0, top * 0.7, z - 0.2], [0, top, z - 0.2], r * 0.6, o.wood, r * 0.25, 5, true); s.bar([0, top * 0.72, z - 0.1], [0, top * 0.745, z - 0.1], r * 1.5, '#e9e5da', r * 1.5, 6, true);
  s.bar([0, y, z + 0.15], [0, y + 0.25, e], 0.09, o.wood, 0.07, 6, true); s.bar([0, y + 0.75, z + 0.15], [0, y + 0.95, e - 0.8], 0.07, o.wood, 0.05, 5, true);
  s.bar([0, y + 0.38, z + 0.3], [0, y + 0.5, z + boom * 0.5], 0.27, o.sail, 0.24, 7); s.bar([0, y + 0.5, z + boom * 0.5], [0, y + 0.6, e - 0.6], 0.24, o.sail, 0.08, 7, true);
  w.line([0, y + 0.25, e], [0, top * 0.74, z]); w.line([0, y + 0.95, e - 0.8], [0, top * 0.72, z]);
  for (const k of [1, -1] as const) {
    const foot = [0, 0.025, 0.05].map((d) => h.rail(Math.min(0.97, t + d), k, 0.05)), head: P3 = [k * 0.15, top * 0.72, z];
    for (const f of foot) w.line(f, head);
    for (let i = 1; i < 12; i++) { const u = i / 13, m = (p: P3): P3 => [p[0] + (head[0] - p[0]) * u, p[1] + (head[1] - p[1]) * u, p[2] + (head[2] - p[2]) * u]; w.line(m(foot[0]), m(foot[2])); }
    w.line(h.rail(Math.min(0.97, t + 0.07), k, 0.05), [0, top, z - 0.2]);
  }
}
