import { faces, type Face, type Rect } from '../../landmarks/builder';
import { DECAL, GLASS } from './textures';
import { Works, lantern, rect, type Hole } from './kit';

/**
 * The old university (C.H. Grosch with advice from K.F. Schinkel, 1852): three buildings round Universitetsplassen,
 * painted white in this century. Plans are OSM's; heights were measured off photographs to about a third of a metre.
 */
const WHITE = '#ece8dc', TRIM = '#f4f1e8', GRANITE = '#b3a797', CAPS = '#4a4944', ROOF = '#7f8b8e', BASE = '#a59d92', HEDGE = '#4f6b3a';

/** Heights over the ground at the front. */
interface Levels { g: number; deep: number; low: readonly [number, number]; high: readonly [number, number]; eaves: number }
const levels = (g: number, deep: number): Levels => ({ g, deep, low: [g + 3.1, g + 6.7], high: [g + 9, g + 12.7], eaves: g + 14.9 });

/** Plain render with tall windows between flat strips. `x0` to `x1` is divided into `n` bays. */
function bays(b: Works, f: Face, L: Levels, x0: number, x1: number, n: number, strips = true): void {
  const step = (x1 - x0) / n, holes: Hole[] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * step;
    for (const [y0, y1] of [L.low, L.high]) holes.push({ x, w: 1.5, y0, y1, depth: 0.3, fill: GLASS.study });
    holes.push({ x, w: 1.3, y0: L.g + 0.75, y1: L.g + 1.55, depth: 0.25, fill: GLASS.dark });
    if (strips) for (const [y0, y1] of [L.low, L.high]) { b.bar(f, x - 0.95, x + 0.95, y0 - 0.22, y0, 0, 0.14, TRIM); b.bar(f, x - 0.85, x + 0.85, y1 + 0.05, y1 + 0.3, 0, 0.1, TRIM); }
  }
  b.pierce('yellow', f, x0, x1, L.deep, L.eaves, WHITE, holes);
  if (strips) for (let i = 0; i <= n; i++) {
    const x = Math.min(x1 - 0.45, Math.max(x0 + 0.45, x0 + i * step));
    b.bar(f, x - 0.42, x + 0.42, L.low[0] - 0.4, L.eaves - 1.1, 0, 0.1, WHITE);
    b.bar(f, x - 0.5, x + 0.5, L.eaves - 1.1, L.eaves - 0.8, 0, 0.17, TRIM);
  }
  b.bar(f, x0, x1, L.deep, L.g + 0.55, 0, 0.12, BASE);
  b.bar(f, x0, x1, L.low[0] - 0.75, L.low[0] - 0.4, 0, 0.16, TRIM);
  b.bar(f, x0, x1, L.eaves - 0.8, L.eaves - 0.55, 0, 0.1, TRIM);
}

/** The broad white eaves with a gutter along the edge, and a low roof of grey metal. */
function roof(b: Works, r: Rect, y: number, rise: number, keep?: (f: Face) => boolean): void {
  const top = b.cornice(rect(r), y, [[0.25, 0.25], [0.2, 0.75], [0.25, 0.95]], TRIM, keep), [u0, v0, u1, v1] = r;
  b.hip([u0 - 0.9, v0 - 0.9, u1 + 0.9, v1 + 0.9], top, top + rise, ROOF);
}
const chimney = (b: Works, u: number, v: number, y: number): void => { b.box('yellow', [u - 0.6, v - 0.8, u + 0.6, v + 0.8], y, y + 2.6, '#c9c2b2', 1, false); b.box('stone', [u - 0.7, v - 0.9, u + 0.7, v + 0.9], y + 2.6, y + 2.8, '#6e6a63'); };

/** The building in the middle: a granite temple front with four Ionic columns, and the Aula behind. */
export function domusMedia(): Works {
  const b = new Works(), L = levels(9.5, 7), main: Rect = [4.35, 3.85, 72.1, 24], mid: Rect = [4.35, 24, 72.1, 54.4], aula: Rect = [28.5, 54.4, 47.6, 83.1], ends: Rect[] = [[0, 21.7, 4.35, 36.6], [72.1, 21.5, 76.4, 36.4]];
  const [s, e, , w] = faces(main), porch: Rect = [27.5, 0, 48.8, 3.85];
  bays(b, s, L, 0, porch[0] - main[0], 6); bays(b, s, L, porch[2] - main[0], s.len, 6);
  bays(b, e, L, 0, e.len, 5); bays(b, w, L, 0, w.len, 5);
  roof(b, main, L.eaves, 2.6);
  // The back is plain and mostly hidden behind the trees of the garden.
  const low: Levels = { ...L, eaves: L.eaves - 1.5, high: [L.high[0], L.high[1] - 0.6] };
  for (const [i, f] of faces(mid).entries()) if (i) bays(b, f, low, 0, f.len, i === 2 ? 14 : 7, false);
  roof(b, mid, low.eaves, 2);
  for (const r of ends) { for (const f of faces(r)) bays(b, f, low, 0, f.len, f.len > 10 ? 4 : 1, false); roof(b, r, low.eaves, 1.2); b.block(r, L.deep, low.eaves); }
  for (const [i, f] of faces(aula).entries()) if (i) bays(b, f, low, 0, f.len, i === 2 ? 4 : 6, false);
  roof(b, aula, low.eaves, 2.2);
  for (const u of [14, 22, 54, 62]) chimney(b, u, 14, L.eaves + 2);
  for (const r of [main, mid, aula]) b.block(r, L.deep, L.eaves);

  // Porch: piers at the corners, columns between them, and the hall in deep shade behind.
  const [u0, v0, u1] = porch, floor = L.g + 1.1, top = L.g + 12.2, back = 9.5, m = (u0 + u1) / 2;
  for (const u of [u0, u1 - 2]) {
    b.box('stone', [u, v0 + 0.2, u + 2, 5], L.deep, top - 0.75, GRANITE, 1, false);
    b.box('stone', [u - 0.12, v0 + 0.08, u + 2.12, 5], top - 0.75, top, CAPS, 1, false);
    b.box('stone', [u - 0.15, v0, u + 2.15, 5], L.deep, floor + 0.25, BASE);
  }
  for (let i = 0; i < 4; i++) b.ionic(m + (i - 1.5) * 4, v0 + 1.2, floor, top, 0.72, GRANITE, CAPS, 16);
  const hall: Face = { u: u0 + 2, v: back, du: 1, dv: 0, len: u1 - u0 - 4 };
  b.panel('stone', hall, 0, hall.len, floor, top, 0, '#8f8578', 0.62);
  for (let i = 0; i < 5; i++) { const x = hall.len / 2 + (i - 2) * 3.3; b.panel('glass', hall, x - 0.9, x + 0.9, floor, floor + 4.3, 0.06, '#ffffff', 0.5, GLASS.study); b.panel('glass', hall, x - 0.9, x + 0.9, floor + 6.2, top - 0.9, 0.06, '#ffffff', 0.5, GLASS.study); }
  b.box('stone', [u0 + 2, 6.6, u1 - 2, back], floor + 5, floor + 5.7, '#8f8578', 0.75); // gallery across the hall
  for (let i = 0; i < 4; i++) b.post(m + (i - 1.5) * 4, 6.9, floor, top, 0.3, '#9c9284', 8);
  for (const [u, d] of [[u0 + 2, 1], [u1 - 2, -1]] as const) b.panel('stone', { u, v: d > 0 ? back : v0 + 1, du: 0, dv: -d, len: back - v0 - 1 }, 0, back - v0 - 1, floor, top, 0, '#a2978a', 0.7);
  b.flat([u0, v0, u1, back], floor, '#9d9488', 0.9);
  b.quad('stone', [u0, top, back], [u1, top, back], [u1, top, v0], [u0, top, v0], '#8f8578', [0.3, 0.4, 0.3, 0.4], 0.5);
  b.box('stone', [u0, v0 + 0.1, u1, 6], top, top + 1.5, GRANITE, 1, false);
  const y = b.cornice(rect([u0, v0 + 0.1, u1, 6]), top + 1.5, [[0.2, 0.15], [0.25, 0.5]], '#8d8475');
  const f: Face = { u: u0, v: v0, du: 1, dv: 0, len: u1 - u0 }, rise = 4;
  b.pediment('stone', f, 0, f.len, y, rise, 8, GRANITE, '#8d8475', 0.7);
  b.panel('decal', f, 1.9, f.len - 1.9, y + 0.1, y + rise - 0.35, -0.3, '#ffffff', 1, DECAL.pediment);
  b.saddle([u0 - 0.5, v0 - 0.35, u1 + 0.5, 14], y + 0.3, y + rise + 0.72, 'v', ROOF);
  b.palmette(m, v0 + 0.3, y + rise + 0.7, 1.5, '#e4e0d4'); for (const u of [u0, u1]) b.palmette(u, v0 + 0.3, y + 0.5, 1, '#e4e0d4');
  b.tube([{ p: [m, y + rise, 4], r: 0.07 }, { p: [m, y + rise + 7, 4], r: 0.04 }], '#eeeae0', 5);
  b.steps(f, 1.6, f.len - 1.6, L.g, floor, -0.2, 2.2, BASE);
  for (const u of [u0 - 0.4, u1 + 0.4]) lantern(b, u, -1.4, L.g, 2.6, 0);
  b.block(porch, L.deep, y + rise);
  for (const [a, z] of [[main[0], u0 - 1.6], [u1 + 1.6, main[2]]]) border(b, a, z, main[1], a < 20 ? 10 : 9.2);
  return b;
}

/** Low terrace with a hedge and a strip of flowers along the foot of a wall. */
function border(b: Works, u0: number, u1: number, v: number, y: number): void {
  b.box('stone', [u0, v - 3, u1, v - 0.1], y - 2, y + 0.3, BASE);
  b.box('top', [u0 + 0.3, v - 1.1, u1 - 0.3, v - 0.3], y + 0.3, y + 1, HEDGE, 1, false);
  b.box('top', [u0 + 0.3, v - 1.9, u1 - 0.3, v - 1.2], y + 0.3, y + 0.5, '#d9b53a', 1, false);
}

/** The two that face each other across the square: four fluted pilasters over a flight of steps, and three green doors. */
function side(b: Works, L: Levels, f: Face, x0: number, x1: number, left: number, right: number): void {
  const p: Rect = [f.u + x0, 0, f.u + x1, 2.1], m = (x1 - x0) / 2, floor = L.g + 2, front = faces(p)[0], step = 3.9;
  bays(b, f, L, left, x0, 3); bays(b, f, L, x1, right, 3);
  const holes: Hole[] = [];
  for (const d of [-step, 0, step]) {
    holes.push({ x: m + d, w: 1.95, y0: floor, y1: floor + 4.9, depth: 0.4, fill: GLASS.green }, { x: m + d, w: 1.75, y0: L.high[0], y1: L.high[1], depth: 0.3, fill: GLASS.study });
    b.bar(front, m + d - 1.1, m + d + 1.1, L.high[0] - 0.3, L.high[0], 0, 0.15, TRIM);
    b.panel('decal', front, m + d - 1.2, m + d + 1.2, floor + 5.15, floor + 5.75, 0.03, '#ffffff', 1, DECAL.scroll);
  }
  b.pierce('yellow', front, 0, front.len, L.deep, L.eaves, WHITE, holes);
  for (const f2 of [faces(p)[1], faces(p)[3]]) b.panel('yellow', f2, 0, f2.len, L.deep, L.eaves, 0, WHITE);
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const x = m + i * step, top = L.eaves - 1.5;
    b.bar(front, x - 0.75, x + 0.75, L.g + 1.4, floor + 0.5, 0, 0.42, TRIM);
    b.bar(front, x - 0.62, x + 0.62, floor + 0.5, top - 0.75, 0, 0.3, WHITE);
    for (let k = -2; k <= 2; k++) b.bar(front, x + k * 0.23 - 0.06, x + k * 0.23 + 0.06, floor + 0.6, top - 0.85, 0.3, 0.36, TRIM);
    b.bar(front, x - 0.72, x + 0.72, top - 0.75, top, 0, 0.42, '#cbc5b8'); b.panel('decal', front, x - 0.7, x + 0.7, top - 0.72, top - 0.05, 0.44, '#ffffff', 1, DECAL.scroll);
  }
  b.bar(front, 0, front.len, L.eaves - 1.5, L.eaves - 1, 0, 0.36, TRIM);
  b.bar(front, 0, front.len, L.eaves - 1, L.eaves, 0, 0.3, WHITE);
  const y = b.cornice(rect([p[0], p[1] - 0.3, p[2], p[3]]), L.eaves, [[0.2, 0.2], [0.2, 0.6]], TRIM), rise = 2.7;
  b.pediment('yellow', { ...front, v: -0.3 }, 0, front.len, y, rise, 8, WHITE, TRIM, 0.6);
  b.saddle([p[0] - 0.5, -0.65, p[2] + 0.5, 12], y + 0.3, y + rise + 0.62, 'v', ROOF);
  b.palmette(p[0] + m, 0.2, y + rise + 0.6, 1.4, '#d8d3c6'); for (const u of [p[0], p[2]]) b.palmette(u, 0.2, y + 0.4, 1, '#d8d3c6');
  // Steps between granite blocks, two rails, and a lamp on each block.
  b.steps(front, 1.7, front.len - 1.7, L.g, floor, -0.1, 4.4, BASE);
  for (const x of [0, front.len - 1.7]) { b.box('stone', [p[0] + x, -3.4, p[0] + x + 1.7, 0], L.deep, floor - 0.15, GRANITE); lantern(b, p[0] + x + 0.85, -2.6, floor - 0.15, 2, 0); }
  for (const d of [-1.95, 1.95]) { const u = p[0] + m + d; b.tube([{ p: [u, L.g + 0.95, -4.3], r: 0.03 }, { p: [u, floor + 0.95, -0.5], r: 0.03 }], CAPS, 4); for (const [v, t] of [[-4.3, L.g], [-0.5, floor - 0.1]]) b.tube([{ p: [u, t, v], r: 0.03 }, { p: [u, t + 1, v], r: 0.03 }], CAPS, 4); }
  b.block(p, L.deep, y + rise);
}

/** Urbygningen, on the left of someone leaving the middle building. The half-round hall looks into the garden. */
export function domusAcademica(): Works {
  const b = new Works(), L = levels(8.2, 5), body: Rect = [16.5, 2.05, 56.5, 46.9], [s, e, n, w] = faces(body);
  side(b, L, s, 12.7, 27.1, 0.6, 40);
  bays(b, e, L, 0, e.len, 9); bays(b, n, L, 0, n.len, 8, false);
  // The garden side on both sides of the hall.
  bays(b, w, L, 0, 6.5, 1, false); bays(b, w, L, 38.5, w.len, 1, false); b.panel('yellow', w, 6.5, 38.5, L.eaves - 2.5, L.eaves, 0, WHITE);
  b.panel('yellow', s, 0, 0.6, L.deep, L.eaves, 0, WHITE);
  roof(b, body, L.eaves, 3);
  const c = [16.5, 24.35] as const, r = 15.7, high = L.eaves - 2.6, ring: Face = { u: c[0], v: c[1], du: 0, dv: 0, len: Math.PI * r, round: { r, a0: Math.PI / 2 } };
  const holes: Hole[] = Array.from({ length: 9 }, (_, i) => ({ x: ((i + 0.5) / 9) * ring.len, w: 1.5, y0: L.g + 6.2, y1: L.g + 9.6, depth: 0.3, fill: GLASS.study }));
  b.pierce('yellow', ring, 0, ring.len, L.deep, high, WHITE, holes);
  b.lathe('stone', [...c], [[r, high], [r + 0.3, high + 0.2], [r + 0.7, high + 0.25], [r + 0.7, high + 0.5]], TRIM, 24, Math.PI / 2, Math.PI * 1.5);
  b.lathe('top', [...c], [[r + 0.7, high + 0.5], [0, high + 3.2]], ROOF, 24, Math.PI / 2, Math.PI * 1.5);
  for (const u of [30, 46]) chimney(b, u, 24, L.eaves + 2.4);
  b.block(body, L.deep, L.eaves); b.block([2, 12, 16.5, 37], L.deep, high);
  return b;
}

/** The old library. */
export function domusBibliotheca(): Works {
  const b = new Works(), L = levels(10.2, 7.5), body: Rect = [0.05, 2.15, 40, 47.1], [s, e, n, w] = faces(body), low: Levels = { ...L, eaves: L.g + 5.4, low: [L.g + 1.4, L.g + 4.2], high: [L.g + 1.4, L.g + 4.2] };
  side(b, L, s, 12.4, 27, 0, 39.9);
  bays(b, e, L, 0, e.len, 9); bays(b, w, L, 0, w.len, 9); bays(b, n, L, 0, n.len, 8, false);
  roof(b, body, L.eaves, 3);
  const link: Rect = [40, 3.5, 52.2, 10.2];
  for (const [i, f] of faces(link).entries()) if (i !== 3) { const at = i === 1 ? [3.3] : [3, 6.1, 9.2]; b.pierce('yellow', f, 0, f.len, L.deep, low.eaves, WHITE, at.map((x) => ({ x, w: 1.4, y0: low.low[0], y1: low.low[1], depth: 0.25, fill: GLASS.study }))); b.bar(f, 0, f.len, L.deep, L.g + 0.5, 0, 0.1, BASE); }
  roof(b, link, low.eaves, 1);
  for (const u of [12, 28]) chimney(b, u, 24, L.eaves + 2.4);
  b.block(body, L.deep, L.eaves); b.block(link, L.deep, low.eaves);
  return b;
}
