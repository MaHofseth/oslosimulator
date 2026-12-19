import { Builder, drum, faces, type Face, type Opening, type Point, type Rect, type Spot } from './builder';
import { DECAL, GLASS } from './textures';

/**
 * Stortingsbygningen (Emil Victor Langlet, 1866). The frame comes from the OSM footprint: v = 0 is the front towards
 * Eidsvolls plass, u = 0 the side towards Karl Johans gate and u = 62 the side towards Stortingsgata, where the trams run.
 * Heights are metres above sea level, like the terrain. Plan (S) OSM way 29132806; (S) also marks other sources,
 * (P) was measured off photographs to about half a metre, (E) is an estimate.
 */
const WIDE = 62.2;                       // (S)
const DEEP = 3;                          // foundations, well under any ground around it
const PLINTH = 14, EAVES = 25.8, PEAK = 27.8; // (P) the wings; the street is at 9 in front and 13 at the back (S, Kartverket)
const PLATFORM = 12.1;                   // (S) Kartverket, in front of the entrance
const FRONT = { u: 31.3, v: 19.2, r: 13.75, bays: 9, string: 20, sill: 21.2, arcade: 26.9, top: 30 }; // (S) plan and nine doors; (P) heights
const REAR = { u: 31.4, v: 46, r: 10.6, bays: 7, top: 27.4 }; // (S) plan; (E) the rest
const SIDE = { upper: [20.7, 24], main: [16.2, 18.9], low: [14.35, 15.4] }; // (P) windows of the wings

const BRICK = '#f4ebd3', ARCH = '#e0d3b0', GRANITE = '#ada199', PALE = '#bcb0a8', ROOF = '#57504b', COPPER = '#6da08e', DARK = '#1f2427', BRONZE = '#3c443f';

export function stortinget(): Builder {
  const b = new Builder();
  for (const s of [-1, 1] as const) { wing(b, s); link(b, s); }
  middle(b);
  rotunda(b);
  rear(b);
  hill(b);
  return b;
}

/** The two wings mirror each other. `d` is the distance in from the outer side; s is -1 towards Karl Johans gate. */
const span = (s: number, d0: number, v0: number, d1: number, v1: number): Rect => (s < 0 ? [d0, v0, d1, v1] : [WIDE - d1, v0, WIDE - d0, v1]);

function wing(b: Builder, s: -1 | 1): void {
  const end = 61, body = span(s, 0.8, 0, 11.4, end), [, east, back, west] = faces(body), outer = s < 0 ? west : east, inner = s < 0 ? east : west;
  // Distances along the side walls, from v. The face of the side towards Karl Johans gate runs the other way.
  const on = (f: Face) => (v: number): number => (f.dv > 0 ? v : end - v);
  const strip = (f: Face, v0: number, v1: number): [number, number] => { const a = on(f)(v0), c = on(f)(v1); return a < c ? [a, c] : [c, a]; };

  // Long side towards the street.
  const rows = [...bays(b, outer, ...strip(outer, 5, 24), 4), ...bays(b, outer, ...strip(outer, 41, end), 4)];
  const centre = on(outer)(32.6);
  for (const d of [-2.1, 0, 2.1]) {
    rows.push(...tall(b, outer, centre + d, 1.25, SIDE.upper[0], SIDE.upper[1] + 0.2), ...tall(b, outer, centre + d, 1.25, SIDE.main[0] - 0.6, SIDE.main[1]));
    b.ledge('stone', outer, centre + d - 0.8, centre + d + 0.8, SIDE.main[0] - 0.85, SIDE.main[0] - 0.6, 0, 0.18, GRANITE);
  }
  b.wall('yellow', outer, 0, end, PLINTH, EAVES, BRICK, rows);
  b.ledge('stone', outer, centre - 4.1, centre + 4.1, SIDE.upper[0] - 0.35, SIDE.upper[0] - 0.1, 0, 0.2, PALE);
  gable(b, outer, centre - 4.2, centre + 4.2, EAVES, 1.9, 0.1);
  // Piers on both sides of the gable, with quoins and a small roof of their own.
  for (const [v0, v1] of [[24, 28.4], [36.8, 41]]) {
    const [x0, x1] = strip(outer, v0, v1), m = (x0 + x1) / 2;
    b.ledge('yellow', outer, x0, x1, PLINTH, EAVES + 0.7, 0, 0.7, BRICK);
    for (const x of [x0 + 0.3, x1 - 0.3]) quoins(b, outer, x, 0.7, EAVES + 0.4);
    window(b, outer, m, 0.8, SIDE.upper[0], SIDE.upper[1], 0.7); window(b, outer, m, 0.8, SIDE.main[0], SIDE.main[1], 0.7);
    b.ledge('stone', outer, x0 - 0.15, x1 + 0.15, EAVES + 0.7, EAVES + 1, -0.4, 0.9, PALE);
    cap(b, outer, m, EAVES + 1, 0.3, 1.1, 2);
  }
  plinth(b, outer, 0, end, [5, 24, 41, 61].map(on(outer)));
  for (const v of [24, 36.8]) b.ledge('stone', outer, ...strip(outer, v, v + 4.3), DEEP, PLINTH, 0.15, 0.85, GRANITE);

  // The corner pavilion stands a little proud of the side, with a low gable to each street.
  const corner = span(s, 0.35, 0, 11.4, 5), [f, cornerEast, , cornerWest] = faces(corner), side = s < 0 ? cornerWest : cornerEast;
  front11(b, f);
  b.panel('yellow', side, 0, 5, PLINTH, EAVES, 0, BRICK);
  gable(b, side, 0, 5, EAVES, 1.1, 0);
  quoins(b, side, s < 0 ? 4.62 : 0.38, 0, EAVES - 0.6); quoins(b, side, s < 0 ? 0.3 : 4.7, 0, EAVES - 0.6);
  b.ledge('stone', side, -0.15, 5.1, DEEP, PLINTH, 0, 0.15, GRANITE);

  // Towards the square in front of the rotunda, and the yard behind.
  const court = strip(inner, 4.4, 18.6);
  b.wall('yellow', inner, 0, end, PLATFORM - 1, EAVES, BRICK, [...bays(b, inner, ...court, 3), ...plainBays(inner, ...strip(inner, 46.4, end), 3)]);
  b.ledge('stone', inner, ...strip(inner, 0, 18.6), DEEP, PLINTH, 0, 0.15, GRANITE);
  quoins(b, inner, s < 0 ? 0.38 : end - 0.38, 0, EAVES - 0.6);
  b.wall('yellow', back, 0, back.len, DEEP, EAVES, BRICK);

  // End pavilion towards the street behind, beside the office block from the 1950s.
  const tail = span(s, 0.85, end, 5.6, 66.9);
  for (const t of faces(tail)) { b.wall('yellow', t, 0, t.len, PLINTH, EAVES, BRICK, plainBays(t, 0.4, t.len - 0.4, 1)); b.ledge('stone', t, -0.1, t.len + 0.1, DEEP, PLINTH, 0, 0.12, GRANITE); cornice(b, t, 0, t.len); for (const x of [0.3, t.len - 0.3]) quoins(b, t, x, 0, EAVES - 0.6, false); }
  b.flat(tail, EAVES + 0.35, ROOF);

  // Low roof with its ridge along the wing, copper over the pavilions.
  const [u0, , u1] = body;
  b.saddle([u0 - 0.6, 5, u1 + 0.6, 24], EAVES + 0.3, PEAK - 0.1, 'v', ROOF);
  b.saddle([u0 - 0.6, 41, u1 + 0.6, end], EAVES + 0.3, PEAK - 0.1, 'v', ROOF);
  b.saddle([u0 - 0.9, 0.1, u1 + 0.6, 5], EAVES + 0.3, PEAK + 0.12, 'v', COPPER);
  b.saddle([u0 - 0.2, 24, u1 + 0.6, 41], EAVES + 0.35, PEAK + 0.15, 'v', COPPER);
  // The gable over the middle of the long side has a roof of its own.
  b.saddle(span(s, 0.2, 28.4, 6, 36.8), EAVES + 0.3, EAVES + 2.2, 'u', COPPER);
  b.shape('yellow', back, [[0, EAVES], [back.len, EAVES], [back.len / 2, PEAK]], 0, BRICK);
  b.block(body, DEEP, PEAK - 0.5); b.block(tail, DEEP, EAVES);
}

/** End wall of a wing, 11 m wide: three arched windows over three lancets, and a portal in the plinth. */
function front11(b: Builder, f: Face): void {
  const m = f.len / 2, open: Opening[] = [];
  for (const d of [-1.6, 0, 1.6]) {
    open.push(...tall(b, f, m + d, 1.15, 21.1, 23.8));
    open.push({ x: m + d, w: 0.55, y0: 16.3, y1: 18.6, depth: 0.3, arch: true, fill: GLASS.arch });
    // Pointed hoods, and a small diamond below each lancet.
    for (const e of [-1, 1]) b.rake('yellow', f, e < 0 ? [m + d - 0.62, 18.45] : [m + d, 19.25], e < 0 ? [m + d, 19.25] : [m + d + 0.62, 18.45], 0.2, 0, 0.1, ARCH);
    b.shape('stone', f, [[m + d - 0.24, 15.5], [m + d, 15.15], [m + d + 0.24, 15.5], [m + d, 15.85]], 0.05, '#6b5f5a');
  }
  b.wall('yellow', f, 0, f.len, PLINTH, EAVES, BRICK, open);
  b.ledge('stone', f, m - 2.9, m + 2.9, 20.75, 21, 0, 0.28, PALE);
  for (let i = 0; i < 12; i++) b.slab('yellow', f, m - 2.7 + i * 0.47, m - 2.47 + i * 0.47, 20.2, 20.55, 0, 0.2, ARCH, 1, false);
  b.ledge('yellow', f, m - 2.8, m + 2.8, 20.55, 20.75, 0, 0.22, ARCH);
  gable(b, f, 0, f.len, EAVES, PEAK - EAVES, 0);
  for (const x of [0.38, f.len - 0.38]) quoins(b, f, x, 0, EAVES - 0.6);

  // Granite plinth with the portal in a gabled frame.
  const small = (x: number): Opening => ({ x, w: 0.95, y0: 12.3, y1: 13.2, depth: 0.25, fill: GLASS.dark });
  const sill = f.u < 20 ? 11.2 : 9.7; // the ramp rises towards the middle and the street falls towards Stortingsgata
  b.wall('stone', { ...f, v: f.v - 0.15 }, -0.15, f.len + 0.15, DEEP, PLINTH, GRANITE, [small(m - 3.1), small(m + 3.1), { x: m, w: 1.7, y0: sill, y1: sill + 2.9, depth: 0.6, fill: GLASS.wood, shade: 0.6 }]);
  for (const e of [-1, 1]) b.slab('stone', f, m + e * 1.35 - 0.45, m + e * 1.35 + 0.45, DEEP, sill + 3.1, 0.15, 0.45, PALE);
  b.shape('stone', f, [[m - 1.8, sill + 3.1], [m + 1.8, sill + 3.1], [m + 1.8, sill + 3.5], [m, sill + 4.2], [m - 1.8, sill + 3.5]], 0.45, PALE);
  b.rake('stone', f, [m - 1.95, sill + 3.4], [m, sill + 4.15], 0.25, 0, 0.6, GRANITE); b.rake('stone', f, [m, sill + 4.15], [m + 1.95, sill + 3.4], 0.25, 0, 0.6, GRANITE);
  b.ledge('stone', f, -0.2, f.len + 0.2, PLINTH, PLINTH + 0.22, 0, 0.22, PALE);
}

/** A round-headed window with a brick arch round it. */
function tall(b: Builder, f: Face, x: number, w: number, y0: number, y1: number, css = ARCH): Opening[] {
  b.archivolt('yellow', f, x, y1 - w / 2, w / 2 + 0.04, 0.2, 0.08, css);
  return [{ x, w, y0, y1, depth: 0.32, arch: true, fill: GLASS.arch }];
}

/** The same on a projecting pier, where the wall cannot be cut: a shallow blind window. */
function window(b: Builder, f: Face, x: number, w: number, y0: number, y1: number, out: number): void {
  const r = w / 2, head = Array.from({ length: 7 }, (_, i): Spot => [x + Math.cos((i / 6) * Math.PI) * r, y1 - r + Math.sin((i / 6) * Math.PI) * r]);
  b.shape('stone', f, [[x - r, y0], [x + r, y0], ...head], out + 0.02, DARK);
  b.archivolt('yellow', { ...f, u: f.u + f.dv * out, v: f.v - f.du * out }, x, y1 - r, r, 0.2, 0.08, ARCH);
}

/** Bays with two windows on each floor, parted by flat strips, under a frieze of corbels. Returns the openings. */
function bays(b: Builder, f: Face, x0: number, x1: number, n: number): Opening[] {
  const out: Opening[] = [], step = (x1 - x0) / n;
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * step, a = Math.max(x0, x - 0.22), c = Math.min(x1, x + 0.22);
    b.slab('yellow', f, a, c, PLINTH, EAVES - 0.5, 0, 0.2, BRICK);
    cap(b, f, (a + c) / 2, EAVES + 0.35, 0.1, 0.6, 0.5);
  }
  for (let i = 0; i < n; i++) {
    const m = x0 + (i + 0.5) * step;
    for (const d of [-0.78, 0.78]) {
      out.push(...tall(b, f, m + d, 1.12, SIDE.upper[0], SIDE.upper[1]), ...tall(b, f, m + d, 1.12, SIDE.main[0], SIDE.main[1]));
      out.push({ x: m + d, w: 1.02, y0: SIDE.low[0], y1: SIDE.low[1], depth: 0.3, fill: GLASS.sash });
      b.panel('decal', f, m + d - 0.5, m + d + 0.5, SIDE.low[1] + 0.08, SIDE.main[0] - 0.12, 0.05, '#ffffff', 1, DECAL.panel);
    }
    const a = x0 + i * step + 0.22, c = a + step - 0.44;
    b.slab('stone', f, a, c, SIDE.upper[0] - 0.25, SIDE.upper[0] - 0.05, 0, 0.2, PALE);
    for (let k = 0; k < 7; k++) { const q = a + ((k + 0.5) / 7) * (c - a); b.slab('yellow', f, q - 0.12, q + 0.12, SIDE.upper[0] - 0.65, SIDE.upper[0] - 0.25, 0, 0.14, ARCH, 1, false); }
  }
  cornice(b, f, x0, x1);
  return out;
}

/** Windows only, for walls that few will see. */
function plainBays(f: Face, x0: number, x1: number, n: number): Opening[] {
  const step = (x1 - x0) / n, out: Opening[] = [];
  for (let i = 0; i < n; i++) for (const d of [-0.75, 0.75]) for (const [y0, y1] of [SIDE.upper, SIDE.main]) out.push({ x: x0 + (i + 0.5) * step + d, w: 1.05, y0, y1, depth: 0.3, arch: true, fill: GLASS.arch });
  return f.len > 0 ? out : [];
}

/** Corbels carrying a brick band and a stone moulding. */
function cornice(b: Builder, f: Face, x0: number, x1: number): void {
  const n = Math.round((x1 - x0) / 0.72);
  for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0); b.slab('yellow', f, x - 0.14, x + 0.14, EAVES - 1.1, EAVES - 0.5, 0, 0.28, BRICK, 1, false); }
  b.slab('yellow', f, x0, x1, EAVES - 0.5, EAVES + 0.05, 0, 0.36, BRICK);
  b.slab('stone', f, x0, x1, EAVES + 0.05, EAVES + 0.35, 0, 0.6, PALE);
}

/** A low gable: brick field, corbels that climb with it, a raking stone moulding and carved stone on the peak. */
function gable(b: Builder, f: Face, x0: number, x1: number, y: number, rise: number, out: number): void {
  const m = (x0 + x1) / 2, half = m - x0, at = (x: number) => y + rise * (1 - Math.abs(x - m) / half);
  b.shape('yellow', f, [[x0, y], [x1, y], [m, y + rise]], out, BRICK);
  const n = Math.round((half * 2) / 0.72);
  for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * half * 2; b.slab('yellow', f, x - 0.14, x + 0.14, at(x) - 1.15, at(x) - 0.4, out, out + 0.3, BRICK, 1, false); }
  for (const e of [-1, 1]) for (const [layer, h, dy, o, css] of [['yellow', 0.45, -0.42, 0.36, BRICK], ['stone', 0.3, 0.03, 0.6, PALE]] as const) {
    const foot: Spot = [m + e * (half + 0.15), y + dy], top: Spot = [m, y + rise + dy];
    b.rake(layer, f, e < 0 ? foot : top, e < 0 ? top : foot, h, out - 0.3, out + o, css);
  }
  cap(b, f, m, y + rise + 0.3, out, 0.9, 0.8);
  for (const x of [x0 + 0.1, x1 - 0.1]) cap(b, f, x, y + 0.35, out, 0.7, 0.55);
}

/** Carved stone on a peak or a parapet: a block with a leafy, pointed top. */
function cap(b: Builder, f: Face, x: number, y: number, out: number, h: number, w: number): void {
  b.slab('stone', f, x - w / 2, x + w / 2, y, y + h * 0.35, out - 0.25, out + 0.3, GRANITE);
  const p = b.at(f, x, y, out);
  b.tube([{ p: [p[0], y + h * 0.35, p[2]], r: w * 0.42 }, { p: [p[0], y + h * 0.7, p[2]], r: w * 0.36 }, { p: [p[0], y + h, p[2]], r: w * 0.08 }], GRANITE, 5);
}

/** Granite blocks up a corner, every second one standing out. */
function quoins(b: Builder, f: Face, x: number, out: number, top: number, fine = true): void {
  const n = fine ? Math.round((top - PLINTH) / 0.75) : 1, h = (top - PLINTH) / n;
  for (let i = 0; i < n; i++) b.slab('stone', f, x - 0.38, x + 0.38, PLINTH + i * h + (fine ? 0.02 : 0), PLINTH + (i + 1) * h, out, out + (i % 2 ? 0.13 : 0.07), PALE, i % 2 ? 1 : 0.93, i % 2 > 0);
}

/** Granite plinth along the street, with pairs of small windows where the ground leaves room for them. */
function plinth(b: Builder, f: Face, x0: number, x1: number, [a, c, d, e]: number[]): void {
  const open: Opening[] = [];
  for (const [p, q] of [[a, c], [d, e]]) for (let i = 0; i < 4; i++) for (const s of [-0.7, 0.7]) open.push({ x: p + ((i + 0.5) / 4) * (q - p) + s, w: 0.85, y0: 12.5, y1: 13.5, depth: 0.25, fill: GLASS.dark });
  const set: Face = { ...f, u: f.u + f.dv * 0.15, v: f.v - f.du * 0.15 };
  b.wall('stone', set, x0, x1, DEEP, PLINTH, GRANITE, open);
  b.ledge('stone', f, x0, x1, PLINTH, PLINTH + 0.22, 0, 0.22, PALE);
}

/** The short walls between the rotunda and the wings. */
function link(b: Builder, s: -1 | 1): void {
  const f = faces(span(s, 11.4, 18.6, 18.4, 46.4))[0], open: Opening[] = [];
  for (let i = 0; i < 3; i++) { const x = (s < 0 ? 0.95 : 2) + i * 1.75; open.push(...tall(b, f, x, 1.1, SIDE.upper[0], SIDE.upper[1]), ...tall(b, f, x, 1.1, SIDE.main[0], SIDE.main[1])); }
  b.wall('yellow', f, 0, f.len, PLATFORM - 1, EAVES, BRICK, open);
  b.slab('stone', f, 0, f.len, SIDE.upper[0] - 0.3, SIDE.upper[0] - 0.05, 0, 0.2, PALE);
  b.slab('stone', f, 0, f.len, DEEP, PLINTH - 0.4, 0, 0.15, GRANITE);
  cornice(b, f, 0, f.len);
}

/** The bar that joins the wings, seen mostly as a roof and as the wall towards the yard. */
function middle(b: Builder): void {
  const rect: Rect = [11.4, 18.6, 50.8, 46.4], north = faces(rect)[2];
  b.wall('yellow', north, 0, north.len, DEEP, EAVES, BRICK, [...plainBays(north, 0.5, 9, 2), ...plainBays(north, 30.4, 38.9, 2)]);
  cornice(b, north, 0, north.len);
  b.saddle(rect, EAVES + 0.3, EAVES + 1.5, 'u', ROOF);
  b.block(rect, DEEP, EAVES);
}

/** The chamber: nine bays of doors, coupled windows and an arcade round half a circle. */
function rotunda(b: Builder): void {
  const { u, v, r, bays: n, string, sill, arcade, top } = FRONT, f = drum(u, v, r, -Math.PI, 0), step = f.len / n, open: Opening[] = [];
  const course = (y0: number, y1: number, out: number, css = PALE) => b.lathe('stone', [u, v], [[r, y0], [r + out, y0 + (y1 - y0) * 0.4], [r + out, y1], [r, y1 + 0.05]], css, 36, -Math.PI, 0);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * step, mid = i === (n - 1) / 2, spring = 16.35;
    open.push({ x, w: 2.5, y0: PLATFORM, y1: spring + 1.25, depth: 0.55, arch: true, fill: mid ? GLASS.oak : GLASS.black, shade: 0.75 });
    b.archivolt('yellow', f, x, spring, 1.27, 0.34, 0.16, ARCH); b.archivolt('yellow', f, x, spring, 1.66, 0.34, 0.08, BRICK, 0.94);
    for (const e of [-1, 1]) b.slab('stone', f, x + e * 1.62 - 0.36, x + e * 1.62 + 0.36, spring - 0.22, spring, 0, 0.2, PALE);

    // Round window over each door.
    const disc = (q: number) => Array.from({ length: 12 }, (_, k): Spot => [x + Math.cos((k / 12) * Math.PI * 2) * q, 19 + Math.sin((k / 12) * Math.PI * 2) * q]);
    b.shape('stone', f, disc(0.62), 0.04, GRANITE); b.shape('stone', f, disc(0.44), 0.08, DARK);

    // Coupled windows with a slender column, a rosette, and one large arch over both.
    for (const d of [-0.62, 0.62]) { open.push({ x: x + d, w: 1, y0: sill, y1: 24.1, depth: 0.35, arch: true, fill: GLASS.arch }); b.archivolt('stone', f, x + d, 23.6, 0.5, 0.12, 0.08, GRANITE); }
    b.post(...flat(b.at(f, x, 0, 0.1)), sill, 23.5, 0.1, PALE);
    b.panel('decal', f, x - 0.36, x + 0.36, 24.12, 24.84, 0.05, '#ffffff', 1, DECAL.rosette);
    b.archivolt('yellow', f, x, 23.6, 1.36, 0.32, 0.14, ARCH);
    for (const e of [-1, 1]) b.slab('stone', f, x + e * 1.3 - 0.18, x + e * 1.3 + 0.18, sill, 23.6, 0, 0.1, GRANITE);

    // Arcade under the roof, three to a bay, between small columns on brackets.
    for (const d of [-1.38, 0, 1.38]) { open.push({ x: x + d, w: 0.95, y0: arcade, y1: 28.75, depth: 0.4, arch: true, fill: GLASS.arch }); b.archivolt('stone', f, x + d, 28.27, 0.48, 0.13, 0.09, GRANITE); }
    const p = b.at(f, i * step, 0, 0.16);
    b.tube([{ p: [p[0], 25.6, p[2]], r: 0.05 }, { p: [p[0], 26.4, p[2]], r: 0.24 }, { p: [p[0], 26.5, p[2]], r: 0.15 }, { p: [p[0], 28.9, p[2]], r: 0.15 }], PALE, 6);
    for (let k = 0; k < 6; k++) b.slab('yellow', f, (i + (k + 0.5) / 6) * step - 0.14, (i + (k + 0.5) / 6) * step + 0.14, 28.95, 29.4, 0, 0.3, BRICK, 1, false);
    for (let k = 0; k < 3; k++) b.slab('stone', f, (i + (k + 0.5) / 3) * step - 0.12, (i + (k + 0.5) / 3) * step + 0.12, string - 0.4, string, 0, 0.22, PALE);
    for (const k of [0, 0.5]) cap(b, f, (i + k) * step, top, 0.25, 0.5, 0.4);
  }
  b.wall('yellow', f, 0, f.len, DEEP, top - 0.6, BRICK, open);
  course(string, string + 0.75, 0.32); course(sill - 0.3, sill - 0.05, 0.16); course(arcade - 0.3, arcade - 0.05, 0.14);
  b.lathe('yellow', [u, v], [[r, EAVES], [r, top - 0.6]], BRICK, 18, 0, Math.PI);
  b.lathe('yellow', [u, v], [[r, top - 0.65], [r + 0.36, top - 0.6], [r + 0.36, top - 0.3]], BRICK, 48);
  b.lathe('stone', [u, v], [[r + 0.3, top - 0.32], [r + 0.62, top - 0.2], [r + 0.62, top]], PALE, 48);
  // Low copper cone with ribs.
  b.lathe('top', [u, v], [[r + 0.62, top], [0.7, top + 3.4]], COPPER, 48);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); b.tube([{ p: [u + c * (r + 0.3), top + 0.1, v + s * (r + 0.3)], r: 0.07 }, { p: [u + c * 0.7, top + 3.42, v + s * 0.7], r: 0.07 }], '#5c8c7c', 3); }
  b.tube([{ p: [u, top + 3.2, v], r: 0.8 }, { p: [u, top + 3.8, v], r: 0.7 }, { p: [u, top + 4.3, v], r: 0.2 }], COPPER, 8);
  b.post(u, v, top + 4, top + 12, 0.08, '#d8dad8', 5);
  for (const [w, h] of [[r * 2, r * 1.1], [r * 1.5, r * 1.75]]) b.block([u - w / 2, v - h / 2, u + w / 2, v + h / 2], DEEP, top + 1);
}
const flat = (p: Point): [number, number] => [p[0], p[2]];

/** The smaller copy at the back, where the Lagting used to sit. */
function rear(b: Builder): void {
  const { u, v, r, bays: n, top } = REAR, f = drum(u, v, r, 0, Math.PI), step = f.len / n, open: Opening[] = [];
  for (let i = 0; i < n; i++) for (const d of [-0.62, 0.62]) for (const [y0, y1] of [SIDE.upper, SIDE.main]) open.push({ x: (i + 0.5) * step + d, w: 1, y0, y1, depth: 0.3, arch: true, fill: GLASS.arch });
  b.wall('yellow', f, 0, f.len, DEEP, top - 0.5, BRICK, open);
  b.lathe('stone', [u, v], [[r, 20], [r + 0.2, 20.1], [r + 0.2, 20.5], [r, 20.5]], PALE, 24, 0, Math.PI);
  b.lathe('yellow', [u, v], [[r, EAVES], [r, top - 0.5]], BRICK, 12, -Math.PI, 0);
  b.lathe('stone', [u, v], [[r, top - 0.55], [r + 0.5, top - 0.3], [r + 0.5, top]], PALE, 36);
  b.lathe('top', [u, v], [[r + 0.5, top], [0.4, top + 2.6]], COPPER, 36);
  b.box('yellow', [29.7, 55.5, 33.6, 61], DEEP, 21, BRICK);
  b.block([u - r, v, u + r, v + r * 0.8], DEEP, top);
}

/** Løvebakken: the platform in front of the doors, the ramps down on both sides, and the lions at their feet. */
function hill(b: Builder): void {
  const edge = -9, top = PLATFORM, a = 24.3, c = 38.1, paving = '#8d8680';
  b.box('stone', [a, edge, c, 19], DEEP, top, GRANITE, 1, false);
  b.flat([a + 0.4, edge + 0.4, c - 0.4, 19], top + 0.02, paving);
  const f = faces([0, edge, WIDE, edge + 1])[0];
  for (const s of [-1, 1] as const) {
    // The feet meet the game's ground, which is 1 m higher than the real one towards Karl Johans gate.
    const [u0, u1] = s < 0 ? [3.6, a] : [c, 58.6], foot = s < 0 ? 11.1 : 8.95, y0 = s < 0 ? foot : top, y1 = s < 0 ? top : foot, back = -0.6;
    b.shape('stone', f, [[u0, DEEP], [u1, DEEP], [u1, y1], [u0, y0]], 0, GRANITE);
    b.quad('top', [u0, y0, edge], [u1, y1, edge], [u1, y1, back + 0.7], [u0, y0, back + 0.7], paving, [0, 0, 5, 2.4]);
    const end = faces([u0, edge, u1, back])[s < 0 ? 3 : 1]; b.panel('stone', end, 0, end.len, DEEP, foot, 0, GRANITE);
    const step = (y1 - y0) / (u1 - u0), from = s < 0 ? u0 + 1.4 : u0, to = s < 0 ? u1 : u1 - 1.4;
    b.balustrade(f, from, to, y0 + step * (from - u0), y0 + step * (to - u0), 1.05, PALE, 0.08);
    // Upper platform between the rotunda and the wing, with its own wall above the ramp.
    const court: Rect = s < 0 ? [11.4, back, a, 18.6] : [c, back, 50.8, 18.6], wall = faces(court)[0];
    b.box('stone', court, DEEP, top, GRANITE, 0.96, false);
    b.balustrade(wall, 0, wall.len, top, top, 1, PALE);
    lion(b, s < 0 ? u0 + 0.2 : u1 - 0.2, edge + 0.2, foot, s);

    // Pedestals with planters by the middle, and a lamp standard beside each inner one.
    const m = (a + c) / 2;
    for (const d of [4.6, 6.5]) {
      const q = m + s * d;
      b.box('stone', [q - 0.55, edge - 0.3, q + 0.55, edge + 0.8], DEEP, top + 1.35, PALE, 1, false);
      b.box('stone', [q - 0.68, edge - 0.43, q + 0.68, edge + 0.93], top + 1.35, top + 1.55, PALE);
      b.tube([{ p: [q, top + 1.55, edge + 0.25], r: 0.25 }, { p: [q, top + 1.75, edge + 0.25], r: 0.18 }, { p: [q, top + 2.2, edge + 0.25], r: 0.5 }], BRONZE, 8);
      b.egg([q, top + 2.5, edge + 0.25], [0.5, 0.55, 0.5], '#3f5a34');
    }
    const q = m + s * 5.55, z = edge + 0.25;
    b.box('stone', [q - 0.4, z - 0.4, q + 0.4, z + 0.4], DEEP, top + 1.2, GRANITE);
    b.tube([{ p: [q, top + 1.2, z], r: 0.3 }, { p: [q, top + 1.6, z], r: 0.12 }, { p: [q, top + 4.2, z], r: 0.08 }], BRONZE, 6);
    for (const [du, dv, h] of [[0, 0, 4.9], [0.55, 0, 4.1], [-0.55, 0, 4.1], [0, 0.55, 4.1], [0, -0.55, 4.1]]) {
      b.tube([{ p: [q, top + 3.6, z], r: 0.04 }, { p: [q + du, top + h - 0.3, z + dv], r: 0.04 }], BRONZE, 3);
      b.egg([q + du, top + h, z + dv], [0.2, 0.27, 0.2], '#e9e4d2', 0, 6);
    }
  }
  b.balustrade(f, a, c, top, top, 1.05, PALE, 0.08);
  for (const i of [-1, 0, 1]) b.ledge('stone', faces([26.4 + i * 0.4, 4.6, 36.2 - i * 0.4, 6])[0], 0, 9.8 - i * 0.8, top, top + 0.08 * (i + 2), -2, 0.8 - i * 0.35, PALE);
  b.block([3.6, edge, 58.6, 0], DEEP, PLATFORM - 1.5); b.block([11.4, -0.6, 50.8, 19], DEEP, PLATFORM);
}

/** Lion by Christopher Borch, lying on its pedestal with the head away from the building. 3 m long (P). */
function lion(b: Builder, u: number, v: number, ground: number, s: number): void {
  const c = '#b9b2a8', y = ground + 2.1, at = (d: number, h: number, o = 0): Point => [u + s * d, y + h, v + o]; // d counts towards the head
  b.box('stone', [u - 1.8, v - 0.85, u + 1.8, v + 0.85], DEEP, ground + 0.35, GRANITE);
  b.box('stone', [u - 1.55, v - 0.65, u + 1.55, v + 0.65], ground + 0.35, ground + 1.8, PALE, 1, false);
  b.box('stone', [u - 1.75, v - 0.8, u + 1.75, v + 0.8], ground + 1.8, y, PALE);
  b.tube([{ p: at(-1.35, 0.4), r: 0.35, r2: 0.42 }, { p: at(-0.9, 0.5), r: 0.48, r2: 0.52 }, { p: at(0, 0.5), r: 0.42, r2: 0.46 }, { p: at(0.6, 0.65), r: 0.5, r2: 0.55 }, { p: at(0.95, 0.75), r: 0.35, r2: 0.4 }], c, 9);
  // Mane, muzzle, and forelegs stretched out in front.
  b.egg(at(0.75, 1.1), [0.52, 0.66, 0.56], c, 0, 10); b.egg(at(1.05, 1.42), [0.36, 0.36, 0.32], c); b.egg(at(1.32, 1.3), [0.2, 0.19, 0.2], c);
  for (const o of [-0.34, 0.34]) { b.tube([{ p: at(0.6, 0.3, o), r: 0.2 }, { p: at(1.6, 0.16, o), r: 0.16 }], c, 6); b.egg(at(-0.85, 0.35, o * 1.3), [0.5, 0.36, 0.2], c); b.tube([{ p: at(-0.9, 0.14, o * 1.5), r: 0.13 }, { p: at(-0.3, 0.14, o * 1.5), r: 0.13 }], c, 5); }
  b.tube([{ p: at(-1.5, 0.3), r: 0.09 }, { p: at(-1.6, 0.1, -0.4), r: 0.07 }, { p: at(-1.1, 0.1, -0.62), r: 0.09 }], c, 5);
}
