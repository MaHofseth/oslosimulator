/**
 * Helsfyr's two houses in the street. In the west a round one of red brick: a drum with a kiosk in it, a wide cone of metal round it on posts
 * with an open porch in front, a ring of windows over that and a smaller cone with a T on top. In the east a long low one by the buses;
 * no photograph of its outside was found, so its brick and its windows are a guess from the walls round about.
 */
import type { Face, Point } from '../../landmarks/builder';
import { face, grow } from '../../jernbanetorget/kit';
import { CONCRETE, DARK, STEEL, Station } from './kit';
import { PANE, SIGN } from './pictures';
import { HELSFYR, HELSFYR_EAST, outline, type P2 } from './plan';

const RAD = Math.PI / 180, METAL = '#8b9496', ZINC = '#6d7678', FELT = '#5c5d5b';
/** Metres from the middle: the eaves, the brick at the back under them, the posts, and the drum. */
export const EAVES = 10.2, BACK = 9.7, POSTS = 9.45, DRUM = 5.2;
/** Over the porch: the eaves, where the cone meets the drum, the top of the windows over it, and the top of the upper cone. */
export const RIM = 3.95, SILL = 5.75, HEAD = 7.05, TIP = 8.75;
/** The wing on the right, from front to back. */
const WING = { u0: 9.35, u1: 12.75, v0: -3.2, v1: 6.3 } as const;
/** The sector of the cone over the way in is of glass, from and to these degrees; -90 is the front. */
const GLASS = [-44, 0] as const;

const spot = (r: number, a: number, y: number): Point => [Math.cos(a * RAD) * r, y, Math.sin(a * RAD) * r];
/** The wall of a drum: x runs along it from the angle `a0` on. */
const drum = (r: number, a0: number, a1: number): Face => ({ u: 0, v: 0, du: 1, dv: 0, len: (a1 - a0) * RAD * r, round: { r, a0: a0 * RAD } });

export function helsfyr(): Station {
  const m = new Station(), G = HELSFYR.ground, F = G + 0.12, white = '#ffffff';
  // The porch: brick paving behind a kerb of granite.
  m.lathe('top', [0, 0], [[10.35, F], [DRUM - 0.1, F]], '#8d6b60', 40, -Math.PI, 0); m.lathe('yellow', [0, 0], [[10.75, G - 1.6], [10.75, F + 0.16], [10.35, F + 0.16], [10.35, F - 0.05]], '#a8a59d', 40, -178 * RAD, -2 * RAD);
  // The drum: a foot of concrete, the kiosk's tall panes, and brick up to the ring of windows.
  const f = drum(DRUM, -180, 0), n = 22, w = f.len / n;
  m.lathe('yellow', [0, 0], [[DRUM + 0.14, F - 0.1], [DRUM + 0.14, F + 0.32], [DRUM - 0.06, F + 0.32]], CONCRETE, 40, -Math.PI, 0);
  for (let i = 0; i < n; i++) m.panel('glass', f, i * w, (i + 1) * w, F + (i === 17 || i === 18 ? 0.02 : 0.32), F + 2.62, i === 17 || i === 18 ? 0.16 : -0.02, white, 0.94 + 0.1 * ((i * 3) % 4) / 4, i === 17 || i === 18 ? PANE.door : PANE.tall);
  m.lathe('yellow', [0, 0], [[DRUM - 0.05, F + 2.62], [DRUM + 0.03, F + 2.62], [DRUM + 0.03, F + 2.78], [DRUM - 0.05, F + 2.78]], CONCRETE, 40, -Math.PI, 0);
  m.lathe('brick', [0, 0], [[DRUM, F + 2.78], [DRUM, G + SILL + 0.1]], white, 40, -Math.PI, 0);
  // The brick at the back under the eaves, and its two ends beside the porch.
  m.lathe('brick', [0, 0], [[BACK, G - 2], [BACK, G + RIM + 0.12]], white, 44, 0, Math.PI);
  const left = face([-BACK, 0], [-DRUM + 0.05, 0]), right = face([DRUM - 0.05, 0], [BACK, 0]), L = left.len, high = (r: number): number => G + RIM + ((BACK - r) / (EAVES - DRUM)) * (SILL - RIM);
  m.shape('brick', left, [[0, G - 2], [L, G - 2], [L, high(DRUM)], [0, high(BACK)]], 0, white);
  SIGN.poster.forEach((c, i) => { const x = 0.55 + i * 1.25; m.panel('decal', left, x, x + 0.94, F + 0.95, F + 2.35, 0.03, white, 1, c); });
  // The way in on the right: sliding doors under a beam of concrete, the sign on the brick over it.
  m.shape('brick', right, [[0, F + 2.95], [L, F + 2.95], [L, high(BACK)], [0, high(DRUM)]], 0, white);
  m.slab('yellow', right, 0, L, F + 2.62, F + 2.95, -0.3, 0.03, CONCRETE); m.panel('brick', right, 0, 0.35, G - 2, F + 2.62, 0, white); m.panel('brick', right, L - 0.35, L, G - 2, F + 2.62, 0, white);
  m.panel('glass', right, 0.35, L - 0.35, F, F + 2.62, -0.24, white, 1, PANE.slide); m.panel('decal', right, L / 2 - 1.5, L / 2 + 1.5, F + 3.05, F + 3.53, 0.09, white, 1, SIGN.name('Helsfyr')); m.bar(right, L / 2 - 1.52, L / 2 + 1.52, F + 3.03, F + 3.55, 0, 0.08, '#9fa3a2');
  // The wide cone: metal, and glass on dark rafters over the way in.
  const span = (a: number, b: number, k: number): void => {
    m.tiles.lathe('top', [0, 0], [[EAVES, G + RIM + 0.14], [DRUM - 0.02, G + SILL + 0.14]], METAL, k, a * RAD, b * RAD);
    m.lathe('stone', [0, 0], [[DRUM, G + SILL], [EAVES - 0.08, G + RIM]], '#574a42', k, a * RAD, b * RAD, false, 0.9);
  };
  span(-180, GLASS[0], 32); span(GLASS[1], 180, 40);
  for (let i = 0, k = 8; i <= k; i++) {
    const a = GLASS[0] + ((GLASS[1] - GLASS[0]) * i) / k, b = a + (GLASS[1] - GLASS[0]) / k, t = 0.8;
    const p = (r: number, at: number, y: number): Point => spot(r, at, G + RIM + ((EAVES - r) / (EAVES - DRUM)) * (SILL - RIM) + y);
    for (const s of [-1, 1]) m.quad('stone', p(EAVES - 0.1, a + (s * t) / 4, -0.14), p(DRUM, a + (s * t) / 2, -0.14), p(DRUM, a + (s * t) / 2, 0.1), p(EAVES - 0.1, a + (s * t) / 4, 0.1), DARK, [0, 0, 1, 1]);
    m.quad('stone', p(EAVES - 0.1, a - t / 4, -0.14), p(EAVES - 0.1, a + t / 4, -0.14), p(DRUM, a + t / 2, -0.14), p(DRUM, a - t / 2, -0.14), DARK, [0, 0, 1, 1], 0.8);
    if (i < k) for (const [r0, r1] of [[EAVES - 0.05, 8.5], [8.5, 6.8], [6.8, DRUM]]) { m.pane(p(r0, a, 0.13), p(r0, b, 0.13), p(r1, b, 0.13), p(r1, a, 0.13)); m.pipe([p(r1, a, 0.06), p(r1, b, 0.06)], 0.03, DARK, 4); }
  }
  m.lathe('stone', [0, 0], [[EAVES - 0.1, G + RIM - 0.14], [EAVES + 0.06, G + RIM - 0.1], [EAVES + 0.1, G + RIM + 0.2], [EAVES - 0.06, G + RIM + 0.2]], ZINC, 72);
  for (const r of [9.5, 9.72]) m.pipe(Array.from({ length: 41 }, (_, i) => spot(r, (i * 360) / 40, G + RIM + 0.14 + ((EAVES - r) / (EAVES - DRUM)) * (SILL - RIM) + 0.13)), 0.018, '#9aa1a2', 3);
  // Posts of steel with feet of concrete.
  for (const a of [-166, -131, -96, -61, -26]) { const [u, , v] = spot(POSTS, a, 0); m.post(u, v, F, G + RIM + 0.12, 0.115, STEEL, 10); m.box('yellow', [u - 0.24, v - 0.24, u + 0.24, v + 0.24], F - 0.3, F + 0.3, CONCRETE); m.prism(square(u, v, 0.24), F - 0.3, G + RIM); }
  // The ring of windows and the upper cone.
  const ring = drum(DRUM - 0.12, -180, 180), k = 36, s = ring.len / k;
  for (let i = 0; i < k; i++) m.panel('glass', ring, i * s, (i + 1) * s, G + SILL + 0.1, G + HEAD, 0, white, 0.92 + 0.14 * (((i * 5) % 7) / 7), PANE.clere);
  m.lathe('stone', [0, 0], [[DRUM - 0.12, G + HEAD - 0.04], [DRUM + 0.55, G + HEAD]], '#574a42', 48, -Math.PI, Math.PI, false, 0.9);
  m.lathe('stone', [0, 0], [[DRUM + 0.55, G + HEAD - 0.04], [DRUM + 0.62, G + HEAD - 0.02], [DRUM + 0.64, G + HEAD + 0.24], [DRUM + 0.5, G + HEAD + 0.24]], ZINC, 48);
  m.tiles.lathe('top', [0, 0], [[DRUM + 0.55, G + HEAD + 0.2], [0.95, G + TIP]], METAL, 48);
  for (const r of [5, 5.2]) m.pipe(Array.from({ length: 37 }, (_, i) => spot(r, i * 10, G + HEAD + 0.52)), 0.018, '#9aa1a2', 3);
  for (let i = 0; i < 18; i++) m.pipe([spot(5.1, i * 20, G + HEAD + 0.3), spot(5.1, i * 20, G + HEAD + 0.54)], 0.02, '#9aa1a2', 3);
  m.lathe('stone', [0, 0], [[0.95, G + TIP - 0.1], [0.95, G + TIP + 0.32], [0.62, G + TIP + 0.42], [0, G + TIP + 0.46]], ZINC, 16);
  // The T in a cube on its pole, turned a little.
  m.post(0, 0, G + TIP + 0.4, G + TIP + 1.05, 0.05, STEEL, 8);
  { const y = G + TIP + 1.05, q = [225, 315, 45, 135].map((a): P2 => [Math.cos((a + 12) * RAD) * 0.6, Math.sin((a + 12) * RAD) * 0.6]); q.forEach((a, i) => m.panel('decal', face(a, q[(i + 1) % 4]), 0, face(a, q[(i + 1) % 4]).len, y, y + 0.85, 0.01, white, 1, SIGN.tee)); q.forEach((a, i) => m.panel('stone', face(a, q[(i + 1) % 4]), 0, face(a, q[(i + 1) % 4]).len, y, y + 0.85, 0, '#c9cccb')); m.cap(q, y + 0.85, '#9ba0a2'); }
  // The railing on the kerb, open where the path comes in on the left.
  const kerb = (a: number, b: number): Point[] => Array.from({ length: Math.round((b - a) / 9) + 1 }, (_, i) => spot(10.55, a + ((b - a) * i) / Math.round((b - a) / 9), F + 0.16));
  m.rail(kerb(-128, -22), '#8f9698', { bars: 2 }); m.rail(kerb(-176, -158), '#8f9698', { bars: 2 });
  // The kiosk's lamps on the brick, and those over the doors.
  for (const a of [-125, -72]) { const [u, y, v] = spot(DRUM + 0.12, a, F + 3.5), [x, , z] = spot(DRUM + 0.32, a, 0); m.pipe([[u, y, v], [x, y - 0.12, z]], 0.07, '#3a3f42', 6); m.lamps.push([x, y - 0.1, z]); } m.lamps.push([7.4, F + 2.9, -0.6]);

  // The wing: brick, with a roof of metal bent over it from the drum's side, and glass in front.
  const { u0, u1, v0, v1 } = WING, eaves = G + 3.5, p: P2[] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [front, side, rear, inner] = p.map((a, i) => face(a, p[(i + 1) % 4]));
  const bow = (t: number): [number, number] => [u0 + (u1 - u0 + 0.3) * Math.sin(t * Math.PI / 2), eaves - 0.12 + 1.75 * Math.cos(t * Math.PI / 2)], arc = Array.from({ length: 9 }, (_, i) => bow(i / 8));
  m.panel('brick', side, 0, side.len, G - 2, eaves, 0, white); m.panel('brick', inner, 0, inner.len, G - 2, eaves + 1.5, 0, white);
  for (const [g, sign] of [[front, 1], [rear, -1]] as const) {
    if (sign > 0) { m.panel('brick', g, 0, 0.35, G - 2, F + 2.62, 0, white); m.panel('brick', g, g.len - 0.35, g.len, G - 2, F + 2.62, 0, white); m.slab('yellow', g, 0, g.len, F + 2.62, F + 2.9, -0.2, 0.03, CONCRETE); m.panel('glass', g, 0.35, g.len - 0.35, F, F + 2.62, -0.2, white, 1, PANE.slide); m.panel('yellow', g, 0.35, g.len - 0.35, G - 1.6, F, 0, CONCRETE); }
    const low = sign > 0 ? F + 2.9 : G - 2, x = (u: number): number => (sign > 0 ? u - u0 : u1 - u);
    for (let i = 1; i < arc.length; i++) { const [a, b] = [arc[i - 1], arc[i]].map(([u, y]) => [Math.min(u, u1), y] as const), q: [number, number][] = [[x(a[0]), low], [x(b[0]), low], [x(b[0]), b[1]], [x(a[0]), a[1]]]; m.shape('brick', g, sign > 0 ? q : [q[1], q[0], q[3], q[2]], 0, white); }
  }
  for (let i = 1; i < arc.length; i++) { const [a, b] = [arc[i - 1], arc[i]]; m.tiles.quad('top', [b[0], b[1] + 0.12, v0 - 0.45], [b[0], b[1] + 0.12, v1 + 0.2], [a[0], a[1] + 0.12, v1 + 0.2], [a[0], a[1] + 0.12, v0 - 0.45], METAL, [0, 0, (v1 - v0) / 2, 0.2]); m.quad('stone', [a[0], a[1], v0 - 0.45], [b[0], b[1], v0 - 0.45], [b[0], b[1] + 0.13, v0 - 0.45], [a[0], a[1] + 0.13, v0 - 0.45], ZINC, [0, 0, 1, 1]); m.quad('stone', [b[0], b[1], v1 + 0.2], [a[0], a[1], v1 + 0.2], [a[0], a[1] + 0.13, v1 + 0.2], [b[0], b[1] + 0.13, v1 + 0.2], ZINC, [0, 0, 1, 1]); m.quad('stone', [a[0], a[1], v0 - 0.45], [a[0], a[1], v1 + 0.2], [b[0], b[1], v1 + 0.2], [b[0], b[1], v0 - 0.45], '#574a42', [0, 0, 1, 1]); }
  // What one bumps into: the drum with the brick behind it, and the wing.
  m.prism([...Array.from({ length: 13 }, (_, i): P2 => { const [u, , v] = spot(DRUM, -180 + i * 15, 0); return [u, v]; }), ...Array.from({ length: 17 }, (_, i): P2 => { const [u, , v] = spot(BACK, i * 11.25, 0); return [u, v]; })], G - 2, G + SILL); m.prism(p, G - 2, eaves + 1);
  return m;
}
const square = (u: number, v: number, r: number): P2[] => [[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]];

/** The outline of the low house in the east, on the map. */
export const EAST = [[4098.7, 650.9], [4101.9, 656.8], [4107.7, 654.9], [4112.7, 656.9], [4117.5, 658.8], [4116.4, 661.7], [4132.5, 667.6], [4132.5, 671.1], [4137.9, 673.3], [4144.2, 657.2], [4138.7, 655.1], [4117.1, 646.6], [4112.8, 645], [4107.8, 642.6]] as const;
export const EAST_HIGH = 3.6;
export function helsfyrEast(): Station {
  const m = new Station(), G = HELSFYR_EAST.ground, p = outline(HELSFYR_EAST, EAST), top = G + EAST_HIGH, white = '#ffffff';
  p.forEach((a, i) => {
    const f = face(a, p[(i + 1) % p.length]), l = f.len, door = l > 4.9 && l < 5.4 && f.du > 0.8 && f.u > -8, long = l > 11;
    m.panel('yellow', f, 0, l, G - 2, G + 0.3, 0.02, CONCRETE);
    if (door || (long && f.du < -0.8)) {
      // A way in: sliding doors in a front of glass, under the sign.
      const x = l / 2, half = 2.1; m.wall('brick', f, 0, l, G + 0.3, top - 0.5, white, [{ x, w: half * 2, y0: G + 0.3, y1: G + 2.6, depth: 0.25 }]); m.panel('glass', f, x - half, x + half, G + 0.02, G + 2.6, -0.2, white, 1, PANE.slide); m.panel('stone', f, x - half, x + half, G - 0.1, G + 0.3, -0.24, DARK);
      m.bar(f, x - 1.42, x + 1.42, G + 2.62, G + 3.08, 0, 0.08, '#9fa3a2'); m.panel('decal', f, x - 1.4, x + 1.4, G + 2.62, G + 3.07, 0.09, white, 1, SIGN.name('Helsfyr')); m.lamps.push(m.at(f, x, G + 2.9, 0.7));
      if (long) for (const s of [-1, 1]) windows(m, f, x + s * (half + 0.7), x + s * (l / 2 - 0.8), G);
    } else {
      m.panel('brick', f, 0, l, G + 0.3, top - 0.5, 0, white); if (l > 5) windows(m, f, 0.8, l - 0.8, G);
    }
  });
  m.lid(p, top - 0.5, top, 0.7, '#5a6165', FELT, '#8c8478'); m.belt(grow(p, 0.7) as P2[], top - 0.02, top + 0.05, 0.03, '#a3a8a8');
  for (const [u, v, w, h] of [[6, 5, 1.1, 0.8], [13, 6.5, 0.7, 1.1], [-8, 8, 0.9, 0.6]]) m.box('stone', [u - w, v - w / 2, u + w, v + w / 2], top, top + h, '#9ea3a3');
  m.prism(p, G - 2, top); return m;
}
/** A band of windows high in the brick, from x0 to x1 whichever way round. */
function windows(m: Station, f: Face, x0: number, x1: number, G: number): void {
  const a = Math.min(x0, x1), b = Math.max(x0, x1); if (b - a < 1.5) return;
  m.bar(f, a - 0.06, b + 0.06, G + 1.32, G + 1.42, 0, 0.09, '#9b978c'); m.strip(f, a, b, G + 1.42, G + 2.62, 1.9, PANE.ribbon, -0.02); m.bar(f, a - 0.06, b + 0.06, G + 2.62, G + 2.72, 0, 0.06, DARK);
}
