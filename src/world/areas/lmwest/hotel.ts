import { type Cell, type Face, type Point } from '../../landmarks/builder';
import { PLAIN, face, grow, walls, type Plan } from '../../jernbanetorget/kit';
import { ahead, type P2 } from '../stortorvet/kit';
import { Landmark } from './kit';

/**
 * Holmenkollen Park Hotel: the timber sanatorium in dragon style (Balthazar Lange, 1894), with a tower, deep eaves and dragons on its gables, and
 * the long wings of later years that bend along the hillside behind it. Outlines are OpenStreetMap's, every roof the survey's. The south and east
 * of the old house are from photographs, its west and all windows of the new wings are taken to be like what one sees there.
 */
const Y = (h: number): number => 330 + h, FOOT = 326;
const RED = '#b05046', BOARD = '#8a3a33', OCHRE = '#c08a4c', POST = '#a9573f', SLATE = '#6b7277', STONE = '#8d877d', NEW = '#965148', DARK = '#4c2d2a', ROOF = '#7f8386', RAIL = '#5c322d', SASH = '#5e6a66';
const PANE: Cell = [0.65, 0.775, 0.73, 0.9];

export function hotel(): Landmark {
  const m = new Landmark();
  old(m); wings(m); hub(m); hall(m);
  return m;
}

/** A window with a broad frame and a little roof over it. */
function light(m: Landmark, f: Face, x: number, w: number, y0: number, y1: number): void {
  m.panel('stone', f, x - w / 2 - 0.17, x + w / 2 + 0.17, y0 - 0.12, y1 + 0.2, 0.05, OCHRE, 1, PLAIN); m.panel('glass', f, x - w / 2, x + w / 2, y0, y1, 0.08, '#ffffff', 0.95, PANE);
  for (const [a, b, c, d] of [[x - 0.04, x + 0.04, y0, y1], [x - w / 2, x + w / 2, y1 - (y1 - y0) * 0.32, y1 - (y1 - y0) * 0.32 + 0.07]]) m.panel('stone', f, a, b, c, d, 0.1, SASH, 1, PLAIN);
  m.bar(f, x - w / 2 - 0.26, x + w / 2 + 0.26, y1 + 0.2, y1 + 0.32, 0, 0.18, OCHRE); m.bar(f, x - w / 2 - 0.22, x + w / 2 + 0.22, y0 - 0.2, y0 - 0.12, 0, 0.14, OCHRE);
}
/** The storeys of the old house: from sill to head. */
const FLOORS = [[7.9, 10], [11.45, 13.5], [14.85, 16.7]] as const;
/** A timber wall on its foot of stone, with boards at the floors, posts between the windows, and as many windows as asked for in each storey. */
function timber(m: Landmark, f: Face, top: number, n: readonly number[], posts = true): void {
  m.panel('yellow', f, 0, f.len, Y(6.6), Y(top), 0, RED); m.slab('stone', f, 0, f.len, FOOT, Y(6.75), 0, 0.12, STONE);
  for (const h of [10.65, 14.1]) if (h < top - 0.3) m.bar(f, 0, f.len, Y(h), Y(h + 0.26), 0, 0.12, BOARD);
  n.forEach((many, i) => { for (let j = 0; j < many; j++) light(m, f, ((j + 0.5) / many) * f.len, 1.12, Y(FLOORS[i][0]), Y(FLOORS[i][1])); });
  const between = Math.max(1, n[0]), head = n[2] && n[2] !== n[0] ? 14.1 : top; if (posts) for (let j = 0; j <= between; j++) { const x = Math.min(f.len - 0.12, Math.max(0.12, (j / between) * f.len)); m.slab('stone', f, x - 0.11, x + 0.11, Y(6.75), Y(head - 0.05), 0, 0.09, POST, 1, false); }
}
/** Plain slabs of slate. */
const slate = (m: Landmark, a: Point, b: Point, c: Point, d: Point, k = 1): void => { m.quad('top', a, b, c, d, SLATE, [0, 0, Math.hypot(b[0] - a[0], b[2] - a[2]) / 3, Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / 3], k); };
/** Carved crest along a ridge: a board with teeth. */
function crest(m: Landmark, a: P2, b: P2, y: number): void {
  const f = face(a, b); m.bar(f, 0, f.len, y - 0.06, y + 0.1, -0.06, 0.06, BOARD);
  for (let x = 0.4; x < f.len - 0.2; x += 0.55) m.panel('stone', f, x - 0.15, x + 0.15, y + 0.1, y + 0.32, 0, BOARD, 1, PLAIN);
}
/** The head of a dragon that rears over the point of a gable. */
function dragon(m: Landmark, f: Face, x: number, y: number, out: number, s = 1): void {
  const at = (o: number, h: number, r: number): { p: Point; r: number } => ({ p: m.at(f, x, y + h * s, out + o * s), r: r * s });
  m.tube([at(-0.7, -0.1, 0.16), at(0, 0.2, 0.18), at(0.12, 0.7, 0.16), at(-0.05, 1.1, 0.14), at(0.12, 1.42, 0.17), at(0.62, 1.42, 0.06)], BOARD, 6); m.tube([at(0.02, 1.45, 0.1), at(-0.35, 1.85, 0.02)], BOARD, 5);
}

/**
 * A saddle roof of slate over a rectangle, with boards along its gables. `lo` and `hi` are how far it stands out over its two ends, or nothing
 * where it runs into another roof; those ends get a gable of timber and a dragon. Along `gap` the eaves on the near side stop at the wall, as a bay stands there.
 */
function saddle(m: Landmark, [u0, v0, u1, v1]: readonly [number, number, number, number], along: 'u' | 'v', eaves: number, top: number, lo?: number, hi?: number, gap?: P2, o = 0.95): void {
  const half = (along === 'u' ? v1 - v0 : u1 - u0) / 2, mid = along === 'u' ? (v0 + v1) / 2 : (u0 + u1) / 2, drop = Y(eaves) - ((top - eaves) / half) * o, T = Y(top), a = (along === 'u' ? u0 : v0) - (lo ?? 0), b = (along === 'u' ? u1 : v1) + (hi ?? 0);
  const p = (t: number, y: number, s: number): Point => (along === 'u' ? [t, y, s] : [s, y, t]), near = (along === 'u' ? v0 : u0) - o, far = (along === 'u' ? v1 : u1) + o;
  const wall = along === 'u' ? v0 : u0, piece = (s: number, t: number, at = near, y = drop): [Point, Point, Point, Point] => [p(s, y, at), p(t, y, at), p(t, T, mid), p(s, T, mid)];
  const sides = [[p(b, drop, far), p(a, drop, far), p(a, T, mid), p(b, T, mid)], ...(gap ? [piece(a, gap[0]), piece(...gap, wall, Y(eaves)), piece(gap[1], b)] : [piece(a, b)])] as [Point, Point, Point, Point][];
  for (const [i, q] of sides.entries()) {
    const [c0, c1, c2, c3] = along === 'u' ? q : [q[1], q[0], q[3], q[2]]; slate(m, c0, c1, c2, c3, i ? 1 : 0.95);
    const low = (z: Point): Point => [z[0], z[1] - 0.16, z[2]]; m.quad('stone', low(c1), low(c0), low(c3), low(c2), BOARD, PLAIN, 0.8); m.quad('stone', low(c0), low(c1), c1, c0, OCHRE, PLAIN, 0.8);
  }
  crest(m, along === 'u' ? [a, mid] : [mid, a], along === 'u' ? [b, mid] : [mid, b], T);
  for (const [over, end] of [[lo, 0], [hi, 1]] as const) {
    if (over === undefined) continue; const at = end ? (along === 'u' ? u1 : v1) : along === 'u' ? u0 : v0;
    const f = along === 'u' ? (end ? face([at, v0], [at, v1]) : face([at, v1], [at, v0])) : end ? face([u1, at], [u0, at]) : face([u0, at], [u1, at]), w = f.len;
    m.shape('yellow', f, [[0, Y(eaves)], [w, Y(eaves)], [w / 2, T]], 0, RED); const g = ahead(f, over), foot = drop - 0.32;
    m.rake('stone', g, [-o, foot], [w / 2, T - 0.32], 0.4, -0.06, 0.06, POST); m.rake('stone', g, [w / 2, T - 0.32], [w + o, foot], 0.4, -0.06, 0.06, POST);
    // The point of the gable is boarded, on a beam with brackets.
    const y = T - (top - eaves) * 0.42, x = (half * 0.42); m.shape('stone', ahead(f, over - 0.15), [[w / 2 - x, y], [w / 2 + x, y], [w / 2, T - 0.2]], 0, BOARD); m.bar(f, w / 2 - x - 0.3, w / 2 + x + 0.3, y - 0.2, y + 0.04, over - 0.28, over - 0.06, OCHRE);
    for (const s of [-1, 1]) { const e = w / 2 + s * x; m.rod(m.at(f, e, y - 0.2, over - 0.15), m.at(f, e, y - 1.3, 0.05), 0.08, OCHRE); }
    dragon(m, f, w / 2, T + 0.05, over);
  }
}
/** A veranda before a wall: decks at `decks`, posts with arches between them, railings, and a roof of its own at `lid` if it has one. */
function veranda(m: Landmark, f: Face, x0: number, x1: number, out: number, decks: readonly number[], top: number, lid = false): void {
  const n = Math.max(2, Math.round((x1 - x0) / 1.75)), w = (x1 - x0) / n;
  decks.forEach((d, i) => {
    const ceiling = decks[i + 1] ?? top, head = Y(ceiling) - 0.25; m.bar(f, x0 - 0.1, x1 + 0.1, Y(d) - 0.22, Y(d), 0, out + 0.1, OCHRE, 0.95);
    const a = m.at(f, x0, 0, out), b = m.at(f, x1, 0, out), c = m.at(f, x1, 0, 0), e = m.at(f, x0, 0, 0), rails: Face[] = [face([a[0], a[2]], [b[0], b[2]]), face([b[0], b[2]], [c[0], c[2]]), face([e[0], e[2]], [a[0], a[2]])];
    for (const g of rails) { m.bar(g, 0, g.len, Y(d) + 0.92, Y(d) + 1.02, -0.05, 0.05, OCHRE); m.panel('stone', g, 0, g.len, Y(d) + 0.12, Y(d) + 0.86, 0, RED, 0.9, PLAIN); for (let x = 0.2; x < g.len; x += 0.42) m.panel('stone', g, x, x + 0.1, Y(d) + 0.12, Y(d) + 0.86, 0.02, OCHRE, 0.9, PLAIN); }
    const g = rails[0]; for (let j = 0; j <= n; j++) m.bar(g, Math.max(0, j * w - 0.09), Math.min(g.len, j * w + 0.09), Y(d), Y(ceiling) - 0.1, -0.09, 0.09, OCHRE);
    for (let j = 0; j < n; j++) m.archivolt('stone', g, (j + 0.5) * w, head - w / 2 + 0.05, w / 2 - 0.12, 0.14, 0.05, OCHRE, 0.95); m.bar(g, 0, g.len, head + 0.05, head + 0.25, -0.08, 0.08, OCHRE);
  });
  if (lid) { const a = m.at(f, x0 - 0.3, Y(top), out + 0.4), b = m.at(f, x1 + 0.3, Y(top), out + 0.4), c = m.at(f, x1 + 0.3, Y(top + 0.8), 0), d = m.at(f, x0 - 0.3, Y(top + 0.8), 0); slate(m, a, b, c, d); m.quad('stone', [b[0], b[1] - 0.1, b[2]], [a[0], a[1] - 0.1, a[2]], [d[0], d[1] - 0.1, d[2]], [c[0], c[1] - 0.1, c[2]], BOARD, PLAIN, 0.8); }
}

function old(m: Landmark): void {
  // The west end, with a gable to the south under the tower, and the wing that runs north from it.
  timber(m, face([0, 13.1], [0, 0]), 16.7, [4, 4, 2]); timber(m, face([0, 0], [5.7, 0]), 16.7, [2, 2]); timber(m, face([14.4, 0], [20, 0]), 16.7, [2, 2]); timber(m, face([20, 0], [20, 13.1]), 16.7, [0, 0, 2], false); timber(m, face([20, 13.1], [18.8, 13.1]), 16.7, [0]);
  saddle(m, [0, 0, 20, 13.1], 'u', 16.7, 20.4, 1.5, 0.9, [5.7, 14.4]);
  const bay = face([5.7, -0.75], [14.4, -0.75]); timber(m, bay, 17.2, [4, 4, 3]); timber(m, face([5.7, 0], [5.7, -0.75]), 17.2, [0], false); timber(m, face([14.4, -0.75], [14.4, 0]), 17.2, [0], false);
  saddle(m, [5.7, -0.75, 14.4, 6.5], 'v', 17.2, 19.8, 1.3); veranda(m, bay, 0.5, 8.2, 2, [7, 10.75], 14.2); m.bar(bay, 0.4, 8.3, FOOT, Y(6.8), 0, 2, STONE);
  timber(m, face([0, 35.4], [0, 26.3]), 14.5, [3, 3]); timber(m, face([0, 16.6], [0, 13.1]), 14.5, [1, 1]); timber(m, face([18.8, 13.1], [18.8, 33.5]), 14.6, [6, 6]);
  saddle(m, [0, 13.1, 18.8, 38], 'v', 14.5, 19.4, undefined, undefined, [16.6, 26.3]);
  const west = face([-0.75, 26.3], [-0.75, 16.6]); timber(m, west, 14.6, [3, 3]); timber(m, face([0, 26.3], [-0.75, 26.3]), 14.6, [0], false); timber(m, face([-0.75, 16.6], [0, 16.6]), 14.6, [0], false); saddle(m, [-0.75, 16.6, 9, 26.3], 'u', 14.6, 17.4, 1.2); saddle(m, [10, 17.2, 18.9, 26], 'u', 14.6, 17.3, undefined, 1.1);
  // The lower house between, and the one to the east with its great gable.
  timber(m, face([20, 1.4], [33.3, 1.4]), 15.2, [5, 5]); timber(m, face([33.3, 13.1], [20, 13.1]), 15.2, [5, 5]); saddle(m, [18, 1.4, 35, 13.1], 'u', 15.2, 18.5);
  const front = face([33.3, 0], [47.5, 0]); timber(m, front, 17.85, [0, 0, 4], false); for (const x of [8.2, 11.6]) for (const [a, b] of [FLOORS[0], FLOORS[1]]) light(m, front, x, 1.12, Y(a), Y(b)); for (const x of [1.4, 3.4, 5.4]) for (const [a, b] of [FLOORS[0], FLOORS[1]]) light(m, front, x, 1.05, Y(a), Y(b));
  light(m, front, 7.1, 0.7, Y(18.4), Y(19.3)); for (const x of [0.12, 6.7, 14.08]) m.slab('stone', front, x - 0.11, x + 0.11, Y(6.75), Y(17.8), 0, 0.09, POST, 1, false);
  veranda(m, front, 0.4, 6.4, 1.6, [7, 10.75], 14.1, true); m.bar(front, 0.3, 6.5, FOOT, Y(6.8), 0, 1.6, STONE);
  timber(m, face([47.5, 0], [47.5, 5.3]), 17.85, [2, 2]); timber(m, face([47.5, 12.6], [47.5, 19.6]), 17.85, [2, 2]); timber(m, face([47.5, 19.6], [33.3, 19.6]), 17.85, [5, 5, 3]); timber(m, face([33.3, 19.6], [33.3, 13.1]), 17.85, [2, 2]); timber(m, face([33.3, 1.4], [33.3, 0]), 17.85, [0], false); timber(m, face([33.3, 13.1], [33.3, 1.4]), 17.85, [0], false);
  saddle(m, [33.3, 0, 47.5, 19.6], 'v', 17.85, 21.9, 1.3, 1.1);
  const east = face([49.1, 5.3], [49.1, 12.6]); timber(m, east, 17.9, [2, 2, 2]); timber(m, face([47.5, 5.3], [49.1, 5.3]), 17.9, [0], false); timber(m, face([49.1, 12.6], [47.5, 12.6]), 17.9, [0], false); saddle(m, [41, 5.3, 49.1, 12.6], 'u', 17.9, 20.2, undefined, 1.1);
  tower(m, 9.6, 6.4);
  for (const [u, v, h] of [[4, 9.4, 21.4], [26, 7.25, 20.2], [9.4, 31, 21], [40.4, 14.5, 23.4]]) { m.box('stone', [u - 0.45, v - 0.45, u + 0.45, v + 0.45], Y(h - 3.2), Y(h), '#7d6a60'); m.box('stone', [u - 0.55, v - 0.55, u + 0.55, v + 0.55], Y(h), Y(h + 0.14), STONE); }
  m.block([0, -0.75, 20, 13.1], FOOT, Y(18)); m.block([-0.75, 13.1, 18.8, 35.4], FOOT, Y(17)); m.block([20, 1.4, 33.3, 13.1], FOOT, Y(17)); m.block([33.3, 0, 49.1, 19.6], FOOT, Y(19));
}

/** The tower: a foot of slate, a storey with small gables all round, a smaller one, and a slim spire. */
function tower(m: Landmark, u: number, v: number): void {
  const sq = (r: number): Plan => [[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]];
  const skirt = (r0: number, h0: number, r1: number, h1: number): void => { const a = sq(r0), b = sq(r1); a.forEach((q, i) => { const j = (i + 1) % 4; slate(m, [q[0], Y(h0), q[1]], [a[j][0], Y(h0), a[j][1]], [b[j][0], Y(h1), b[j][1]], [b[i][0], Y(h1), b[i][1]], 0.94 + 0.08 * (i % 2)); }); };
  const storey = (r: number, h0: number, h1: number, w: number): void => { for (const f of walls(sq(r))) {
    m.panel('yellow', f, 0, f.len, Y(h0), Y(h1), 0, RED); m.bar(f, 0, f.len, Y(h0) - 0.1, Y(h0) + 0.1, 0, 0.14, OCHRE); m.bar(f, 0, f.len, Y(h0 + 0.8), Y(h0 + 0.9), 0, 0.1, OCHRE); light(m, f, f.len / 2, w, Y(h0 + 0.95), Y(h1 - 0.75));
    for (const x of [0.1, f.len - 0.1]) m.slab('stone', f, x - 0.1, x + 0.1, Y(h0), Y(h1), 0, 0.07, OCHRE, 1, false);
  } };
  /** The eaves over a storey, with a gable on each side that leans out over the window. */
  const hat = (r: number, o: number, h: number, r1: number, h1: number): void => {
    skirt(r + o, h - 0.35, r1, h1); const under = sq(r + o); m.quad('stone', ...(under.slice().reverse().map(([a, b]): Point => [a, Y(h - 0.37), b]) as [Point, Point, Point, Point]), BOARD, PLAIN, 0.8);
    for (const f of walls(sq(r))) { const x = f.len / 2, g = r * 0.95, top = h + g * 0.95, e = (q: number, y: number, d: number): Point => m.at(f, x + q, Y(y), d);
      m.shape('stone', ahead(f, o * 0.55), [[x - g, Y(h - 0.3)], [x + g, Y(h - 0.3)], [x, Y(top)]], 0, RED); const b = -r * 0.7, c = o + 0.25;
      slate(m, e(-g - 0.25, h - 0.55, b), e(-g - 0.25, h - 0.55, c), e(0, top + 0.12, c), e(0, top + 0.12, b)); slate(m, e(g + 0.25, h - 0.55, c), e(g + 0.25, h - 0.55, b), e(0, top + 0.12, b), e(0, top + 0.12, c), 0.94);
      const edge = ahead(f, c); m.rake('stone', edge, [x - g - 0.25, Y(h - 0.72)], [x, Y(top - 0.06)], 0.2, -0.05, 0.05, POST); m.rake('stone', edge, [x, Y(top - 0.06)], [x + g + 0.25, Y(h - 0.72)], 0.2, -0.05, 0.05, POST); dragon(m, f, x, Y(top + 0.1), c, 0.5); }
  };
  skirt(3.25, 18, 2.75, 22.7); storey(2.6, 22.6, 25.6, 1.1); hat(2.6, 0.85, 25.6, 1.75, 28); storey(1.55, 27.8, 29.7, 0.6); hat(1.55, 0.6, 29.7, 1.05, 30.7); skirt(1.12, 30.5, 0.09, 35.4);
  m.egg([u, Y(35.5), v], [0.22, 0.22, 0.22], '#3d4144'); m.post(u, v, Y(35.4), Y(37.3), 0.04, '#3d4144', 5); m.egg([u, Y(36.3), v], [0.13, 0.13, 0.13], '#3d4144'); m.panel('stone', face([u - 0.1, v], [u + 0.9, v]), 0, 1, Y(36.75), Y(37.05), 0, '#3d4144', 1, PLAIN);
}

/** One of the new wings: along the line from a to b, with the roof as [how far left of the line, height] from right to left, over walls down to `low`. */
function wing(m: Landmark, a: P2, b: P2, from: number, to: number, roof: readonly P2[], low: number, balconies: 'left' | 'right' | 'both', ends = 3): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (x: number, s: number): P2 => [a[0] + t[0] * x - t[1] * s, a[1] + t[1] * x + t[0] * s], first = roof[0], last = roof[roof.length - 1];
  const right = face(at(from, first[0]), at(to, first[0])), left = face(at(to, last[0]), at(from, last[0])), L = to - from;
  for (const [f, eaves, out] of [[right, first[1], balconies !== 'left'], [left, last[1], balconies !== 'right']] as const) {
    m.panel('yellow', f, 0, L, FOOT - 1, Y(eaves), 0, NEW); m.bar(f, 0, L, Y(eaves) - 0.22, Y(eaves), 0, 0.5, DARK); const n = Math.round(L / 3.7), w = L / n;
    for (let h = eaves - 2.75; h > low - 0.6; h -= 2.95) for (let j = 0; j < n; j++) {
      const x = (j + 0.5) * w; m.panel('stone', f, x - 1.32, x + 1.32, Y(h), Y(h + 2.15), 0.03, DARK, 1, PLAIN); for (const s of [-1, 1]) m.panel('glass', f, x + s * 0.64 - 0.58, x + s * 0.64 + 0.58, Y(h + (out ? 0.05 : 0.75)), Y(h + 2.05), 0.06, '#ffffff', 0.86 + 0.14 * (((j * 7 + Math.round(h) * 5) % 4) / 3), PANE);
      if (out) { m.bar(f, x - w / 2 + 0.12, x + w / 2 - 0.12, Y(h - 0.14), Y(h), 0, 1.25, '#8d8881'); m.bar(f, x - w / 2 + 0.12, x + w / 2 - 0.12, Y(h), Y(h + 0.95), 1.17, 1.25, RAIL); m.slab('stone', f, x + w / 2 - 0.1, x + w / 2 + 0.1, Y(h - 0.1), Y(h + 2.7), 0, 1.25, NEW, 0.9, false); }
    }
  }
  const s0 = first[0], s1 = last[0], wide = s1 - s0, front = face(at(to, s0), at(to, s1)), back = face(at(from, s1), at(from, s0)), low1 = Math.min(first[1], last[1]);
  for (const [f, turn] of [[front, false], [back, true]] as const) {
    m.panel('yellow', f, 0, wide, FOOT - 1, Y(low1), 0, NEW);
    // The end follows the steps of the roof, field by field.
    for (let i = 0; i + 1 < roof.length; i++) { const [p, q] = [roof[i], roof[i + 1]]; if (q[0] - p[0] < 0.2) continue; const [x0, y0, x1, y1] = turn ? [s1 - q[0], q[1], s1 - p[0], p[1]] : [p[0] - s0, p[1], q[0] - s0, q[1]]; m.shape('yellow', f, [[x0, Y(low1)], [x1, Y(low1)], [x1, Y(y1)], [x0, Y(y0)]], 0, NEW); }
    for (let h = low1 - 2.75; h > low - 0.6; h -= 2.95) for (let j = 0; j < ends; j++) { const x = ((j + 0.5) / ends) * wide; m.panel('stone', f, x - 0.75, x + 0.75, Y(h + 0.6), Y(h + 2.1), 0.03, DARK, 1, PLAIN); m.panel('glass', f, x - 0.67, x + 0.67, Y(h + 0.68), Y(h + 2.02), 0.06, '#ffffff', 0.92, PANE); }
  }
  for (let i = 0; i + 1 < roof.length; i++) {
    const o = 0.5, g = 0.4, p = roof[i], q = roof[i + 1]; if (q[0] - p[0] < 0.2) { m.panel('stone', face(at(to, q[0]), at(from, q[0])), 0, L, Y(Math.min(p[1], q[1])), Y(Math.max(p[1], q[1])), 0, DARK, 1, PLAIN); continue; }
    const tilt = (q[1] - p[1]) / (q[0] - p[0]), [s2, y2] = i === 0 ? [p[0] - o, p[1] - tilt * o] : p, [s3, y3] = i + 2 === roof.length ? [q[0] + o, q[1] + tilt * o] : q, k = (x: number, s: number, y: number): Point => { const z = at(x, s); return [z[0], Y(y), z[1]]; };
    if (tilt > 0) m.seam(k(from - g, s2, y2), k(to + g, s2, y2), k(to + g, s3, y3), k(from - g, s3, y3), ROOF); else m.seam(k(to + g, s3, y3), k(from - g, s3, y3), k(from - g, s2, y2), k(to + g, s2, y2), ROOF, 0.95);
  }
  m.prism([at(from, s0), at(to, s0), at(to, s1), at(from, s1)], FOOT - 1, Y(low1));
}

function wings(m: Landmark): void {
  const plain: P2[] = [[-7.4, 17.2], [0.4, 21], [8, 17.2]];
  const long = (a: P2, b: P2, from: number, to: number): void => { // with a broad dormer towards the valley
    wing(m, a, b, from, to, plain, 8.2, 'both'); const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = (x: number, s: number): P2 => [a[0] + t[0] * x - t[1] * s, a[1] + t[1] * x + t[0] * s], f = face(at(to, 7.2), at(from, 7.2));
    for (const [x0, x1] of [[3, f.len / 2 - 1.5], [f.len / 2 + 1.5, f.len - 3]]) { m.crate('yellow', f, x0, x1, Y(17.3), Y(20.6), -5.8, 0, NEW); m.crate('top', f, x0 - 0.3, x1 + 0.3, Y(20.6), Y(20.78), -5.8, 0.4, ROOF); const n = Math.round((x1 - x0) / 3.7); for (let j = 0; j < n; j++) { const x = x0 + ((j + 0.5) / n) * (x1 - x0); m.panel('stone', f, x - 1.25, x + 1.25, Y(18), Y(20.2), 0.03, DARK, 1, PLAIN); m.panel('glass', f, x - 1.15, x + 1.15, Y(18.1), Y(20.1), 0.06, '#ffffff', 0.92, PANE); } }
  };
  long([-7.5, 63.5], [-32, 88], -1, 37); long([-34, 91], [-49, 124], -3, 36);
  // The square house at the far end, under a flat roof with sloping edges.
  const far: Plan = [[-67.5, 147.8], [-62.4, 131.1], [-60.8, 125.9], [-41.2, 130.8], [-39.7, 132.4], [-43.7, 149.4], [-47.2, 157.4], [-56.4, 154.6], [-64.6, 149.6]];
  for (const f of walls(far)) { m.panel('yellow', f, 0, f.len, FOOT - 1, Y(18.9), 0, NEW); const n = Math.floor(f.len / 3.4); for (let h = 16; h > 7; h -= 2.95) for (let j = 0; j < n; j++) { const x = ((j + 0.5) / n) * f.len; m.panel('stone', f, x - 1.15, x + 1.15, Y(h + 0.1), Y(h + 2.1), 0.03, DARK, 1, PLAIN); m.panel('glass', f, x - 1.05, x + 1.05, Y(h + 0.2), Y(h + 2), 0.06, '#ffffff', 0.9, PANE); } }
  m.loft(grow(far, 0.5), Y(18.7), grow(far, -2.2), Y(21), ROOF); m.cap(grow(far, -2.2), Y(21), ROOF); m.prism(far, FOOT - 1, Y(19));
  // The wing higher up the slope, in three bends, with a step along its roofs; and a low way over to it.
  const high: P2[] = [[-5.9, 27.7], [4.4, 29.6], [4.5, 27.7], [11.8, 26]];
  wing(m, [10, 92], [-3, 106], -6, 18, high, 14.6, 'left'); wing(m, [-4, 105], [-20, 139], 1.5, 35.7, [[-7.3, 27.6], ...high.slice(1)], 14.6, 'left'); wing(m, [-20, 139], [-27, 157], 0.5, 17, [[-7.9, 27.5], ...high.slice(1, 3), [10.2, 26.2]], 16, 'left');
  wing(m, [-4.4, 71.5], [6.4, 82.4], 0, 16, [[-1.8, 11.6], [1.8, 11.8]], 9, 'right', 1);
  // The two to the east, stepped in the same way.
  wing(m, [28, 44.6], [71, 44.6], 0, 42.4, [[-5.4, 16.4], [3.4, 20.9], [3.5, 19.4], [11.1, 17]], 10.5, 'right'); wing(m, [75, 49], [110, 62], -2, 37.3, [[-7.8, 16.9], [0.5, 21], [0.6, 19.3], [8.3, 17]], 9, 'right');
  const step: Plan = [[28, 33.5], [70.4, 33.6], [70.4, 39.2], [28, 39.2]]; m.panel('yellow', walls(step)[0], 0, 42.4, FOOT, Y(11.4), 0, NEW); for (let j = 0; j < 11; j++) m.panel('glass', walls(step)[0], j * 3.8 + 0.7, j * 3.8 + 3.7, Y(8.1), Y(10.6), 0.04, '#ffffff', 0.9, PANE); m.cap(step, Y(11.4), '#8b8780'); m.block([28, 33.5, 70.4, 39.2], FOOT, Y(11.4));
}

/** Where all the wings meet: a broad house under one low roof, with the entrance on its west side. */
function hub(m: Landmark): void {
  const p: Plan = [[0, 35.4], [18.8, 33.4], [28.1, 33.5], [28.1, 60.2], [24.1, 70.3], [12.2, 76], [-3, 69.9], [-11.3, 56], [0, 46]];
  for (const [i, f] of walls(p).entries()) {
    m.panel('yellow', f, 0, f.len, FOOT, Y(15.4), 0, NEW); m.bar(f, 0, f.len, Y(15.2), Y(15.4), 0, 0.5, DARK); if (i === 0) continue;
    const n = Math.max(1, Math.floor(f.len / 3)); for (const [a, b] of [[8.2, 10.8], [12, 14.4]]) for (let j = 0; j < n; j++) { const x = ((j + 0.5) / n) * f.len; m.panel('stone', f, x - 1.2, x + 1.2, Y(a), Y(b), 0.03, DARK, 1, PLAIN); m.panel('glass', f, x - 1.1, x + 1.1, Y(a + 0.1), Y(b - 0.1), 0.06, '#ffffff', 0.95, PANE); }
  }
  const e = grow(p, 0.6); e.forEach((a, i) => { const b = e[(i + 1) % e.length], c: Point = [8.5, Y(19.7), 53]; m.seam([a[0], Y(15.4), a[1]], [b[0], Y(15.4), b[1]], c, c, ROOF, 0.93 + 0.09 * (i % 2)); });
  const door = walls(p)[8]; m.bar(door, 1, door.len - 1, Y(10.9), Y(11.2), 0, 4.5, DARK); for (const x of [1.5, door.len - 1.5]) m.bar(door, x - 0.12, x + 0.12, FOOT, Y(10.9), 4.1, 4.35, NEW);
  m.prism(p, FOOT, Y(17));
}

/** The halls to the south-east: one low flat roof with a sloping edge along the front. */
function hall(m: Landmark): void {
  const p: Plan = [[61.8, 2.1], [90.7, 1.9], [90.9, 10.9], [96.3, 11], [96.2, 28.9], [70.4, 28.7], [70.4, 33.6], [56.4, 33.4], [56.5, 10.9], [61.8, 11.1]], low = 8.3, top = 11.9;
  for (const [i, f] of walls(p).entries()) {
    const y = i === 0 ? low : top; m.panel('yellow', f, 0, f.len, FOOT - 3, Y(y), 0, NEW); m.bar(f, 0, f.len, Y(y) - 0.25, Y(y) + 0.05, 0, 0.35, DARK);
    const n = Math.floor(f.len / 3.4); for (let j = 0; j < n; j++) { const x = ((j + 0.5) / n) * f.len; m.panel('stone', f, x - 1.45, x + 1.45, Y(5.2), Y(7.7), 0.03, DARK, 1, PLAIN); for (const s of [-1, 1]) m.panel('glass', f, x + s * 0.7 - 0.64, x + s * 0.7 + 0.64, Y(5.3), Y(7.6), 0.06, '#ffffff', 0.92, PANE); }
  }
  m.seam([61.3, Y(low), 1.6], [91.2, Y(low), 1.4], [90.8, Y(top), 9], [61.8, Y(top), 9], ROOF);
  for (const [u, s] of [[61.8, -1], [90.75, 1]] as const) { const a: Point = [u, Y(low), 2], b: Point = [u, Y(low), 9], c: Point = [u, Y(top), 9]; if (s > 0) m.quad('stone', a, b, c, c, NEW, PLAIN); else m.quad('stone', b, a, c, c, NEW, PLAIN); }
  m.cap([[61.8, 9], [90.9, 9], [90.9, 10.9], [96.3, 11], [96.2, 28.9], [70.4, 28.7], [70.4, 33.6], [56.4, 33.4], [56.5, 10.9], [61.8, 11.1]], Y(top), '#8b8780'); for (const [a, b, c, d] of [[74, 20, 79, 23], [84, 15, 87, 21]]) m.box('stone', [a, b, c, d], Y(top - 0.1), Y(top + 1.3), '#9a9c9c');
  m.prism(p, FOOT - 3, Y(top));
}
