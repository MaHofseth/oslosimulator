import type { Face, Opening, Point } from '../../landmarks/builder';
import { PLAIN, face } from '../../jernbanetorget/kit';
import { Model, disc, type P2 } from './kit';
import { DECAL, WINDOW } from './textures';

/**
 * Oslo Børs (Christian Heinrich Grosch, 1829; the southern wing with the long portico 1911). Frame from the OSM footprint: v = 0 is the portico
 * towards Tollbugata. Heights are measured off photographs of the southern portico, which is 18.1 m wide on the map.
 */
const G = 2.5, DEEP = -1, EAVES = G + 7.7, RIDGE = G + 13.2;
const CREAM = '#f3ead2', BASE = '#a7a39b', TILES = '#50565f', DARK = '#3c3f44';

export function borsen(): Model {
  const m = new Model();
  const p: P2[] = [[0, 3.8], [33.7, 3.8], [33.7, 55.5], [0, 55.5]];
  p.forEach((a, i) => {
    const f = face(a, p[(i + 1) % 4]), ends = i % 2 === 0, n = 15, xs = ends ? [2, 5.3, f.len - 5.3, f.len - 2] : Array.from({ length: n }, (_, k) => ((k + 0.5) / n) * f.len);
    // The middle of the south side is left to the portico.
    for (const [x0, x1] of i === 2 ? [[0, 7.6], [25.7, f.len]] : [[0, f.len]]) m.wall('stone', f, x0, x1, DEEP, EAVES, CREAM, floors(m, xs.filter((x) => x > x0 && x < x1)));
    for (const x of xs) trim(m, f, x);
    m.slab('stone', f, 0, f.len, DEEP, G + 0.6, 0, 0.1, BASE); m.slab('stone', f, 0, f.len, G + 3.9, G + 4.15, 0, 0.08, CREAM); m.slab('stone', f, -0.35, f.len + 0.35, EAVES - 0.35, EAVES, 0, 0.45, CREAM);
  });
  // Hipped roof of blue-black tiles.
  const o = 0.55, [a, b, c, d]: Point[] = [[-o, EAVES, 3.8 - o], [33.7 + o, EAVES, 3.8 - o], [33.7 + o, EAVES, 55.5 + o], [-o, EAVES, 55.5 + o]], s: Point = [16.85, RIDGE, 17], t: Point = [16.85, RIDGE, 42];
  m.slope(a, b, s, s, TILES); m.slope(b, c, t, s, TILES); m.slope(c, d, t, t, TILES, 0.95); m.slope(d, a, s, t, TILES, 1.04);
  for (const [u, v] of [[12, 20], [21, 30], [12, 40]]) m.crate('stone', face([u, v], [u + 1.1, v]), 0, 1.1, RIDGE - 3, RIDGE + 0.9, -0.8, 0, CREAM, 0.9);

  // South: six free columns. North: four columns between solid corners.
  portico(m, face([26.1, 61.2], [8, 61.2]), 5.7, [0.95, 4.2, 7.4, 10.7, 13.9, 17.15], 0);
  portico(m, face([7.5, 0.1], [26.2, 0.1]), 3.7, [5.1, 8, 10.7, 13.6], 4.1);
  m.block([0, 3.8, 33.7, 55.5], DEEP, EAVES + 2); m.block([8, 55.5, 26, 61.2], G + 6.5, G + 10); m.block([7.5, 0, 26.2, 3.8], DEEP, G + 9);
  return m;
}

const floors = (m: Model, xs: number[]): Opening[] => [...m.row(xs, 1.25, G + 1.35, G + 3.45, WINDOW.white, false, 0.18), ...m.row(xs, 1.35, G + 4.95, G + 7, WINDOW.white, false, 0.18)];
const trim = (m: Model, f: Face, x: number) => { for (const y of [G + 1.35, G + 4.95]) m.slab('stone', f, x - 0.85, x + 0.85, y - 0.16, y, 0, 0.14, CREAM, 1.03); };

/** Greek Doric front: fluted columns without a foot, a plain beam with the name, and a pediment with the clock. `solid` is the width of wall at each corner. */
function portico(m: Model, f: Face, deep: number, columns: number[], solid: number): void {
  const c = f.len / 2, beam = G + 6.85, top = G + 8.4, peak = G + 11.5, back: Face = { ...f, u: f.u - f.dv * deep, v: f.v + f.du * deep };
  m.crate('stone', f, 0, f.len, DEEP, G + 0.12, -deep, 0.35, BASE);
  for (const x of columns) {
    const q = m.at(f, x, 0, solid ? -0.75 : -0.72), r = solid ? 0.52 : 0.6, n = 20;
    for (let i = 0; i < n; i++) { // flat flutes with a shadow at every other edge
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, e = (a: number, y: number, k: number): Point => [q[0] + Math.cos(a) * r * k, y, q[2] + Math.sin(a) * r * k], y1 = G + 3, y2 = beam - 0.5;
      const shade = i % 2 ? 1 : 0.86;
      m.quad('stone', e(a0, G + 0.1, 1), e(a1, G + 0.1, 1), e(a1, y1, 0.95), e(a0, y1, 0.95), CREAM, PLAIN, shade); m.quad('stone', e(a0, y1, 0.95), e(a1, y1, 0.95), e(a1, y2, 0.8), e(a0, y2, 0.8), CREAM, PLAIN, shade);
    }
    m.tube([{ p: [q[0], beam - 0.5, q[2]], r: r * 0.8 }, { p: [q[0], beam - 0.24, q[2]], r: r * 1.12 }], CREAM, 14); m.crate('stone', { ...f, u: q[0], v: q[2] }, -r * 1.2, r * 1.2, beam - 0.24, beam, -r * 1.2, r * 1.2, CREAM);
  }
  // Wall behind the columns, with the door in the middle.
  const inset = solid ? 2.4 : deep, w: Face = { ...f, u: f.u - f.dv * inset, v: f.v + f.du * inset }, xs = solid ? [c - 3, c + 3] : [2.5, 5.8, c + 3.25, c + 6.55];
  m.wall('stone', w, 0, f.len, G, beam, CREAM, [...floors(m, xs), ...m.row([c], 1.35, G + 4.95, G + 7 - 0.2, WINDOW.white, false, 0.18), { x: c, w: 2, y0: G + 0.12, y1: G + 3.7, depth: 0.3, fill: WINDOW.portico }]);
  m.quad('stone', m.at(back, 0, beam, 0), m.at(back, f.len, beam, 0), m.at(f, f.len, beam, 0), m.at(f, 0, beam, 0), CREAM, PLAIN, 0.7);
  if (solid) for (const [x0, x1, x] of [[0, solid, 2], [f.len - solid, f.len, f.len - 2]]) { m.wall('stone', f, x0, x1, DEEP, beam, CREAM, m.row([x], 1, G + 1.35, G + 2.9, WINDOW.white)); const i = x0 ? x0 : x1, j = face([m.at(f, i, 0, 0)[0], m.at(f, i, 0, 0)[2]], [m.at(f, i, 0, -inset)[0], m.at(f, i, 0, -inset)[2]]); m.panel('stone', j, 0, j.len, G, beam, 0, CREAM, 0.9); m.slab('stone', f, x0, x1, DEEP, G + 0.6, 0, 0.1, BASE); }
  for (const x of [0, f.len]) { // returns, with the beam carried round
    const a = m.at(f, x, 0, 0), b = m.at(back, x, 0, 0), g = x ? face([a[0], a[2]], [b[0], b[2]]) : face([b[0], b[2]], [a[0], a[2]]);
    m.panel('stone', g, 0, g.len, solid ? DEEP : beam, top, 0, CREAM, 0.97); m.slab('stone', g, 0, g.len, top - 0.3, top, 0, 0.5, CREAM);
  }
  m.panel('stone', f, 0, f.len, beam, top, 0, CREAM); m.slab('stone', f, 0, f.len, beam + 0.24, beam + 0.34, 0, 0.1, CREAM); m.panel('decal', f, c - 3.3, c + 3.3, beam + 0.36, beam + 1.11, 0.14, '#ffffff', 1, DECAL.borsen);
  const n = 21; for (let i = 0; i < n; i++) m.slab('stone', f, ((i + 0.2) * f.len) / n, ((i + 0.8) * f.len) / n, top - 0.38, top - 0.26, 0, 0.5, CREAM, 0.95, false);
  m.slab('stone', f, -0.5, f.len + 0.5, top - 0.26, top, 0, 0.6, CREAM);
  m.shape('stone', f, [[0, top], [f.len, top], [c, peak - 0.3]], 0, CREAM, 0.97); m.rake('stone', f, [-0.5, top], [c, peak], 0.3, -0.2, 0.6, CREAM); m.rake('stone', f, [c, peak], [f.len + 0.5, top], 0.3, -0.2, 0.6, CREAM);
  m.shape('stone', f, disc(c, top + 1.4, 0.86, 18), 0.08, CREAM, 1.08); m.panel('decal', f, c - 0.66, c + 0.66, top + 0.74, top + 2.06, 0.12, '#ffffff', 1, DECAL.dial);
  const run = deep + 8, q = (x: number, y: number, out: number): Point => m.at(f, x, y, out);
  m.slope(q(-0.55, top + 0.28, -run), q(-0.55, top + 0.28, 0.6), q(c, peak + 0.32, 0.6), q(c, peak + 0.32, -run), TILES); m.slope(q(f.len + 0.55, top + 0.28, 0.6), q(f.len + 0.55, top + 0.28, -run), q(c, peak + 0.32, -run), q(c, peak + 0.32, 0.6), TILES);
  m.slab('stone', f, -0.55, f.len + 0.55, top, top + 0.06, 0, 0.62, DARK);
}
