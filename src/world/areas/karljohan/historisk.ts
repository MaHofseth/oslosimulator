import { drum, faces, type Face, type Rect, type Spot } from '../../landmarks/builder';
import { DECAL, GLASS } from './textures';
import { PLAIN, Works, type Hole, type Leaves, type Plan } from './kit';

/**
 * Historisk museum (Henrik Bull, 1902), buff brick on rough granite. v = 0 is the front towards Frederiks gate, u = 0 the
 * end towards Kristian Augusts gate, where the trams pass eight metres away. The plan is OSM's, with every rounded corner.
 * Heights were measured off photographs taken square on to the front, to about a third of a metre.
 */
const G = 12.3, DEEP = 9.5;              // 12.7 in front, 11.4 at the far corner by Tullinløkka
const GRANITE = G + 4.9, SILL = G + 3.2, STRING = G + 8, FRIEZE = G + 17.6, EAVES = G + 19.3, HIGH = G + 21;
const ROW = { cellar: [G + 0.35, G + 1.65], ground: [G + 3.7, G + 6.9], lancet: [G + 9.3, G + 12], panel: [G + 12.3, G + 13.2], upper: [G + 13.4, G + 16.6] } as const;
const WIDE = 2.85; // windows of the ground floor
const ENDS: Rect[] = [[0, 0.6, 9, 23.8], [74, 0.05, 83, 23.6]], BODY: Rect = [8.9, 2.95, 74, 20.95];
const MID = { u: 41.3, half: 5.05, v: 3.1, r: 1.45, wall: 1.75 }; // the round towers on both sides of the entrance

const BRICK = '#fbf6ea', ROUGH = '#a9a8a3', SMOOTH = '#bdbab2', PALE = '#c9c1b1', METAL = '#4d4340', LEAD = '#5a5552', IRON = '#33302e';

export function historiskMuseum(leaves: Leaves, place: (u: number, v: number) => [number, number]): Works {
  const b = new Works('buff');
  const [front, , back] = faces(BODY), step = (74 - 48) / 5;
  // Five bays on each side of the entrance; five on each side of the stairs at the back.
  const at = [0, 1, 2, 3, 4].map((i) => (i + 0.5) * step);
  storeys(b, front, 0, 25.7, at.map((x) => x + 0.05)); storeys(b, front, 39.1, 65.1, at.map((x) => x + 39.1));
  const rear = [0, 1, 2, 3, 4].map((i) => (i + 0.5) * 5.5);
  storeys(b, back, 0, 27.6, rear); storeys(b, back, 37.6, 65.1, rear.map((x) => x + 37.6));
  const bay: Rect = [BODY[2] - 37.6, 20.9, BODY[2] - 27.6, 22]; // the projection at the back
  for (const [i, f] of faces(bay).entries()) if (i) { storeys(b, f, 0, f.len, i === 2 ? [5] : []); if (i === 2) corbels(b, f, 0, f.len, EAVES - 0.6); }
  b.box('yellow', [bay[0], bay[1] - 3, bay[2], bay[3]], EAVES, HIGH - 0.6, BRICK, 1, false); b.box('top', [bay[0] - 0.6, bay[1] - 3, bay[2] + 0.6, bay[3] + 0.6], HIGH - 0.6, HIGH - 0.35, METAL);
  eaves(b, [[front, 0, 25.7], [front, 39.1, 65.1], [back, 0, 27.6], [back, 37.6, 65.1]]);
  b.hip([BODY[0] - 6, BODY[1] - 0.7, BODY[2] + 6, BODY[3] + 0.7], EAVES + 0.3, EAVES + 2.6, METAL);
  for (const [u, v] of [[16, 9], [27, 14], [55, 9], [67, 14]]) { b.box('yellow', [u - 1, v - 0.6, u + 1, v + 0.6], EAVES + 1, HIGH + 1.6, BRICK, 0.95, false); b.box('stone', [u - 1.1, v - 0.7, u + 1.1, v + 0.7], HIGH + 1.6, HIGH + 1.8, LEAD); }
  for (const [i, r] of ENDS.entries()) pavilion(b, r, i);
  entrance(b);
  for (const u of [34.45, 48.15]) b.post(u, 2.85, G, EAVES, 0.08, IRON, 5);
  garden(b, leaves, place);
  b.block(BODY, DEEP, EAVES + 1);
  return b;
}

/** The same wall `back` metres further in. */
const set = (f: Face, back: number): Face => ({ ...f, u: f.u - f.dv * back, v: f.v + f.du * back });

/** Granite with half-round cellar windows, the ground floor, and two storeys gathered under one brick arch in each bay. `back` sets these in from the wall below. */
function storeys(b: Works, f: Face, x0: number, x1: number, at: number[], attic = false, back = 0): void {
  const stone: Hole[] = [], brick: Hole[] = [], high: Hole[] = [], top = attic ? HIGH : EAVES, upper = set(f, back);
  for (const x of at) {
    const cellar: Hole = { x, w: 1.95, y0: ROW.cellar[0], y1: ROW.cellar[1], depth: 0.45, rise: 0.97, fill: GLASS.vent, shade: 0.7 };
    const low: Hole = { x, w: WIDE, y0: ROW.ground[0], y1: ROW.ground[1], depth: 0.4, rise: 0.75, fill: GLASS.low };
    stone.push(cellar); brick.push(low);
    b.hood('stone', f, cellar, 0.62, 0.1, SMOOTH, ROW.cellar[0] - 0.4);
    b.hood('yellow', f, low, 0.4, 0.09, BRICK, undefined, 1.06);
    b.slab('stone', f, x - WIDE / 2 - 0.2, x + WIDE / 2 + 0.2, ROW.ground[0] - 0.28, ROW.ground[0], 0, 0.16, SMOOTH);
    group(b, upper, x, high);
  }
  // The rough granite reaches halfway up the windows of the ground floor, so both walls are cut by them.
  b.pierce('stone', f, x0, x1, DEEP, ROW.ground[0], ROUGH, stone);
  const cut = at.map((x): Hole => ({ x, w: WIDE, y0: ROW.ground[0], y1: GRANITE, depth: 0.4, shade: 0.85 }));
  b.pierce('stone', f, x0, x1, ROW.ground[0], GRANITE, ROUGH, cut);
  b.pierce('yellow', f, x0, x1, GRANITE, STRING, BRICK, brick.map((o) => ({ ...o, y0: GRANITE, fill: undefined })));
  b.pierce('yellow', upper, x0, x1, STRING, top, BRICK, high);
  for (const x of at) b.panel('glass', f, x - WIDE / 2, x + WIDE / 2, ROW.ground[0], ROW.ground[1], -0.39, '#ffffff', 0.95, GLASS.low);
  const gaps = at.map((x) => [x - WIDE / 2 - 0.3, x + WIDE / 2 + 0.3] as const);
  let x = x0;
  for (const [a, z] of [...gaps, [x1, x1]]) { if (a > x) b.bar(f, x, a, SILL - 0.2, SILL + 0.15, 0, 0.1, SMOOTH); x = z; }
  b.bar(f, x0, x1, DEEP, G + 0.1, 0, 0.12, SMOOTH);
  b.bar(f, x0, x1, STRING, STRING + 0.32, -back, 0.24, SMOOTH);
  if (at.length > 1) corbels(b, upper, x0, x1, FRIEZE);
}

/** Three lancets between stone posts, a carved panel, and a wide window with a flattened head. */
function group(b: Works, f: Face, x: number, holes: Hole[], wide = 2.95): void {
  const w = wide * 0.27;
  for (const d of [-1, 0, 1]) holes.push({ x: x + d * wide * 0.36, w, y0: ROW.lancet[0], y1: ROW.lancet[1], depth: 0.35, rise: w / 2, fill: GLASS.lancet });
  for (const d of [-0.5, 0.5]) b.bar(f, x + d * wide * 0.36 - 0.13, x + d * wide * 0.36 + 0.13, ROW.lancet[0], ROW.lancet[1] - 0.2, 0, 0.1, PALE);
  for (const d of [-1, 0, 1]) b.hood('stone', f, { x: x + d * wide * 0.36, w, y1: ROW.lancet[1] }, 0.12, 0.07, PALE);
  b.bar(f, x - wide / 2 - 0.1, x + wide / 2 + 0.1, ROW.lancet[0] - 0.25, ROW.lancet[0], 0, 0.18, SMOOTH);
  b.bar(f, x - wide / 2, x + wide / 2, ROW.panel[0], ROW.panel[1], 0, 0.06, PALE);
  b.panel('decal', f, x - wide / 2, x + wide / 2, ROW.panel[0] + 0.05, ROW.panel[1] - 0.05, 0.08, '#ffffff', 1, DECAL.panel);
  b.bar(f, x - wide / 2 - 0.05, x + wide / 2 + 0.05, ROW.upper[0] - 0.16, ROW.upper[0], 0, 0.14, SMOOTH);
  const o: Hole = { x, w: wide, y0: ROW.upper[0], y1: ROW.upper[1], depth: 0.4, rise: 1.1, fill: GLASS.top };
  holes.push(o);
  b.hood('yellow', f, o, 0.34, 0.1, BRICK, STRING + 1.05, 1.05);
}

/** Round-arched corbel table under the eaves: the brick band stands out, and its lower edge is a row of small arches. */
function corbels(b: Works, f: Face, x0: number, x1: number, y: number): void {
  const n = Math.max(2, Math.round((x1 - x0) / 0.92)), w = (x1 - x0) / n, r = w * 0.34, out = 0.24, top = y + 0.75, p = (q: Spot, o: number) => b.at(f, q[0], q[1], o);
  for (let i = 0; i < n; i++) {
    const m = x0 + (i + 0.5) * w, a = m - w / 2, c = m + w / 2, ring: Spot[] = [[m - r, y], [m - r * 0.71, y + r * 0.71], [m, y + r], [m + r * 0.71, y + r * 0.71], [m + r, y]];
    b.shape('yellow', f, [[a, y - 0.3], [m - r, y - 0.3], [m - r, y], [m - r, top], [a, top]], out, BRICK);
    b.shape('yellow', f, [[m + r, y - 0.3], [c, y - 0.3], [c, top], [m + r, top]], out, BRICK);
    for (let k = 0; k < 4; k++) { const s = ring[k], t = ring[k + 1]; b.shape('yellow', f, [s, t, [t[0], top], [s[0], top]], out, BRICK); b.quad('yellow', p(s, 0), p(t, 0), p(t, out), p(s, out), BRICK, [0, 0, 0.05, 0.05], 0.6); }
    b.quad('yellow', p([m - r, y - 0.3], out), p([m - r, y - 0.3], 0), p([m - r, y], 0), p([m - r, y], out), BRICK, [0, 0, 0.05, 0.05], 0.75);
    b.quad('yellow', p([m + r, y - 0.3], 0), p([m + r, y - 0.3], out), p([m + r, y], out), p([m + r, y], 0), BRICK, [0, 0, 0.05, 0.05], 0.75);
    b.quad('yellow', p([m + r - w, y - 0.3], 0), p([m - r, y - 0.3], 0), p([m - r, y - 0.3], out), p([m + r - w, y - 0.3], out), BRICK, [0, 0, 0.05, 0.05], 0.6);
    b.panel('stone', f, m - r, m + r, y - 0.35, y + r, 0.01, '#7a6548', 0.9, PLAIN); // the hollows are always in shade
  }
  b.slab('yellow', f, x0, x1, top, top + 0.35, 0, 0.36, BRICK, 1.05);
}

function eaves(b: Works, runs: [Face, number, number][]): void {
  for (const [f, x0, x1] of runs) {
    b.slab('stone', f, x0, x1, EAVES - 0.3, EAVES, 0, 0.5, METAL, 1, false); b.slab('stone', f, x0, x1, EAVES, EAVES + 0.3, -0.5, 0.95, METAL);
  }
}

/** End pavilion: taller than the rest, with a round tower at each corner that grows out of the wider ground floor. */
function pavilion(b: Works, r: Rect, i: number): void {
  const [u0, v0, u1, v1] = r, R = 1.45;
  // Walls between the corners. Corners in the order front left, front right, back right, back left.
  const long = v1 - v0, f = faces(r), [a, z] = [R, 9 - R];
  const at = (n: number, len: number, from: number) => Array.from({ length: n }, (_, k) => from + ((k + 0.5) / n) * (len - 2 * from));
  for (const [k, w] of f.entries()) {
    const gable = k === (i ? 1 : 3), court = k === (i ? 3 : 1);
    if (court) { // only the ends of this side show beyond the wings
      for (const [p, q] of k === 1 ? [[R, 2.5], [long - 3, long - R]] : [[R, 2.8], [long - 3, long - R]]) { b.panel('stone', w, p, q, DEEP, GRANITE, 0, ROUGH); b.panel('yellow', w, p, q, GRANITE, HIGH, 0, BRICK); b.bar(w, p, q, STRING, STRING + 0.32, 0, 0.24, SMOOTH); }
      b.panel('yellow', w, R, long - R, EAVES - 1, HIGH, 0, BRICK);
    } else if (gable) { storeys(b, w, a, long - R, at(3, long, R + 1.2), true); small(b, w, at(5, long, R + 1)); }
    else { const up = set(w, 0.55); storeys(b, w, a, z, [4.5], true, 0.55); corbels(b, up, a + 1.05, z - 1.05, FRIEZE); small(b, up, [3.25, 4.5, 5.75]); }
  }
  for (const [u, v, a0, on] of [[u0 + R, v0 + R, -Math.PI, 1], [u1 - R, v0 + R, -Math.PI / 2, -1], [u1 - R, v1 - R, 0, 1], [u0 + R, v1 - R, Math.PI / 2, -1]] as const) turret(b, u, v, R, a0, on);
  // Flat roof with deep eaves that follow the round corners.
  const round: Plan = [[u0 + R, v0 + R, -Math.PI], [u1 - R, v0 + R, -Math.PI / 2], [u1 - R, v1 - R, 0], [u0 + R, v1 - R, Math.PI / 2]].flatMap(([u, v, t]) => [0, 1, 2, 3, 4].map((k): [number, number] => [u + Math.cos(t + (k / 4) * Math.PI / 2) * R, v + Math.sin(t + (k / 4) * Math.PI / 2) * R]));
  b.belt(round, HIGH - 0.3, HIGH, 0.35, METAL); b.belt(round, HIGH, HIGH + 0.3, 0.85, METAL);
  b.hip([u0 - 0.5, v0 - 0.5, u1 + 0.5, v1 + 0.5], HIGH + 0.28, HIGH + 1.7, METAL);
  b.block(r, DEEP, HIGH);
}

/** Small attic windows under the roof of the pavilions. */
const small = (b: Works, f: Face, at: number[]): void => { for (const x of at) { b.panel('glass', f, x - 0.35, x + 0.35, HIGH - 1.25, HIGH - 0.55, 0.02, '#ffffff', 0.8, GLASS.dark); b.bar(f, x - 0.45, x + 0.45, HIGH - 1.4, HIGH - 1.25, 0, 0.1, SMOOTH); } };

/** A round tower at the corner: a quarter of it shows below, more above, where the wall beside it steps back. `on` is the way round to that wall. */
function turret(b: Works, u: number, v: number, r: number, a0: number, on: 1 | -1): void {
  const a1 = a0 + Math.PI / 2, n = 6, [c0, c1] = on > 0 ? [a0, a1 + 1] : [a0 - 1, a1], wall = drum(u, v, r, c0, c1);
  b.lathe('stone', [u, v], [[r + 0.12, DEEP], [r + 0.12, G + 0.1], [r, G + 0.1], [r, SILL - 0.2], [r + 0.1, SILL - 0.2], [r + 0.1, SILL + 0.15], [r, SILL + 0.15], [r, GRANITE]], ROUGH, n, a0, a1);
  b.lathe('yellow', [u, v], [[r, GRANITE], [r, STRING]], BRICK, n, a0, a1);
  b.lathe('stone', [u, v], [[r, STRING], [r + 0.24, STRING], [r + 0.24, STRING + 0.32]], SMOOTH, n, a0, a1);
  b.lathe('top', [u, v], [[r + 0.24, STRING + 0.32], [r, STRING + 0.75]], LEAD, n, a0, a1);
  b.lathe('yellow', [u, v], [[r, STRING + 0.3], [r, HIGH]], BRICK, 9, c0, c1);
  for (const y of [ROW.lancet[1] + 0.6, ROW.upper[1] + 0.4]) b.bar(wall, 0.2, wall.len - 0.2, y, y + 0.1, 0, 0.03, '#8f7a55'); // thin dark courses
}

/** Two round towers with lead caps, the great window between them, the waved gable, and the portal below. */
function entrance(b: Works): void {
  const { u, half, v, r, wall } = MID, f: Face = { u: u - half, v: wall, du: 1, dv: 0, len: half * 2 }, m = half;
  for (const s of [-1, 1]) {
    const c: Spot = [u + s * half, v], [a0, a1] = s < 0 ? [-Math.PI * 1.02, -Math.PI * 0.06] : [-Math.PI * 0.94, Math.PI * 0.02], R = r + 0.22;
    b.lathe('stone', c, [[R + 0.12, DEEP], [R + 0.12, G + 0.2], [R, G + 0.2], [R, SILL - 0.2], [R + 0.1, SILL - 0.2], [R + 0.1, SILL + 0.15], [R, SILL + 0.15], [R, G + 5.2]], ROUGH, 12, a0, a1);
    b.lathe('yellow', c, [[R, G + 5.2], [R, STRING]], BRICK, 12, a0, a1);
    b.lathe('stone', c, [[R, STRING], [R + 0.2, STRING], [R + 0.2, STRING + 0.32]], SMOOTH, 12, a0, a1);
    b.lathe('top', c, [[R + 0.2, STRING + 0.32], [r, STRING + 0.85]], LEAD, 12, a0, a1);
    b.lathe('yellow', c, [[r, STRING + 0.6], [r, HIGH - 0.6]], BRICK, 16);
    b.lathe('stone', c, [[r, FRIEZE], [r + 0.1, FRIEZE], [r + 0.1, FRIEZE + 0.18], [r, FRIEZE + 0.18]], PALE, 14, a0, a1);
    // Caps: a lip, a ring of little piers with dark openings, and a dome like a helmet with a spike.
    b.lathe('top', c, [[r, HIGH - 0.75], [r + 0.55, HIGH - 0.35], [r + 0.55, HIGH - 0.1], [r - 0.15, HIGH + 0.35]], METAL, 16);
    b.lathe('stone', c, [[r - 0.2, HIGH + 0.2], [r - 0.2, HIGH + 1]], '#332c2a', 12);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.post(c[0] + Math.cos(a) * (r - 0.16), c[1] + Math.sin(a) * (r - 0.16), HIGH + 0.2, HIGH + 1, 0.13, METAL, 5); }
    b.lathe('top', c, [[r + 0.05, HIGH + 0.95], [r + 0.2, HIGH + 1.1], [r - 0.1, HIGH + 1.5], [r - 0.75, HIGH + 1.85], [0.14, HIGH + 2.05], [0.2, HIGH + 2.25], [0.04, HIGH + 3.3]], METAL, 14, -Math.PI, Math.PI, true);
    b.block([c[0] - r, v - r, c[0] + r, v + r], DEEP, HIGH + 1.5);
  }
  // The wall between, with the great window. Its arch is as wide as the towers allow.
  const great: Hole = { x: m, w: 6.1, y0: G + 9.1, y1: G + 17.1, depth: 0.7, rise: 3.05, fill: GLASS.great }, door: Hole = { x: m, w: 2.8, y0: G + 1.7, y1: G + 5.9, depth: 0.7, rise: 1.4, fill: GLASS.portal, shade: 0.6 };
  b.pierce('stone', f, 0, f.len, DEEP, G + 5.2, ROUGH, [{ ...door, y1: G + 5.2, rise: undefined, fill: undefined }, ...[-3, 3].map((d): Hole => ({ x: m + d, w: 0.9, y0: G + 3.6, y1: G + 5.2, depth: 0.4, fill: GLASS.dark }))]);
  b.pierce('yellow', f, 0, f.len, G + 5.2, HIGH - 1.6, BRICK, [{ ...door, y0: G + 5.2, w: 2.8, rise: 1.4, y1: G + 5.9, fill: undefined }, great]);
  b.panel('glass', f, m - 1.4, m + 1.4, door.y0, door.y1, -0.68, '#ffffff', 1, GLASS.portal);
  b.hood('yellow', f, great, 0.45, 0.14, BRICK, STRING + 0.5, 1.05);
  for (const d of [-1.62, 1.62]) { // posts with a figure on each
    b.bar(f, m + d - 0.2, m + d + 0.2, great.y0, G + 13, -0.45, 0.12, PALE);
    b.bar(f, m + d - 0.3, m + d + 0.3, G + 12.8, G + 13.1, -0.45, 0.22, SMOOTH);
    const p = b.at(f, m + d, 0, -0.1); b.tube([{ p: [p[0], G + 13.1, p[2]], r: 0.19, r2: 0.15 }, { p: [p[0], G + 14, p[2]], r: 0.14, r2: 0.12 }, { p: [p[0], G + 14.5, p[2]], r: 0.2, r2: 0.13 }, { p: [p[0], G + 14.65, p[2]], r: 0.06 }], PALE, 6); b.egg([p[0], G + 14.82, p[2]], [0.1, 0.14, 0.11], PALE, 0, 6);
  }
  corbels(b, f, 0.6, f.len - 0.6, FRIEZE + 0.1);
  gable(b, { ...f, v: wall - 0.1 });
  // String course and a narrow balcony, with the two banners on slanting poles.
  b.bar(f, 1.3, f.len - 1.3, STRING, STRING + 0.32, 0, 0.5, SMOOTH);
  for (const d of [-2.4, 2.4]) { b.tube([{ p: [u + d, STRING + 0.9, wall], r: 0.04 }, { p: [u + d * 1.1, STRING + 3.4, wall - 2.2], r: 0.03 }], IRON, 4); const [a, c, e, g] = DECAL.flag; b.quad('decal', [u + d * 1.02, STRING + 0.05, wall - 0.45], [u + d * 1.08, STRING + 0.75, wall - 1.95], [u + d * 1.09, STRING + 3.2, wall - 2.05], [u + d * 1.02, STRING + 1.7, wall - 0.6], '#ffffff', [a, c, e, g]); }
  portal(b, f, m);
}

/** The gable swings up between the towers in a slow wave. The arms stand in a half circle in the middle. */
function gable(b: Works, f: Face): void {
  const m = f.len / 2, y = HIGH - 1.7, n = 16, half = m - 0.9, up = (t: number) => y + 0.55 + 2 * (1 - smooth(Math.min(1, Math.max(0, (Math.abs(t) - 0.18) / 0.72)))), line: Spot[] = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [m + t * half, up(t)]; });
  for (let i = 0; i < n; i++) {
    const [p, q] = [line[i], line[i + 1]];
    b.shape('yellow', f, [[p[0], y - 0.6], [q[0], y - 0.6], q, p], 0, BRICK);
    b.rake('top', f, p, q, 0.28, -1.8, 0.45, METAL);
    b.quad('top', b.at(f, p[0], p[1], -1.7), b.at(f, q[0], q[1], -1.7), b.at(f, q[0], EAVES + 1.2, -8), b.at(f, p[0], EAVES + 1.2, -8), METAL, [0, 0, 0.2, 2]);
  }
  b.panel('decal', f, m - 1.55, m + 1.55, y - 0.15, y + 1.45, 0.05, '#ffffff', 1, DECAL.arms);
  b.hood('stone', f, { x: m, w: 3.1, y1: y + 1.4, rise: 1.5 }, 0.16, 0.1, PALE);
  for (const s of [-1, 1]) { b.panel('glass', f, m + s * 2.75 - 0.4, m + s * 2.75 + 0.4, y - 0.1, y + 0.5, 0.03, '#ffffff', 0.8, GLASS.dark); b.bar(f, m + s * 2.75 - 0.5, m + s * 2.75 + 0.5, y - 0.26, y - 0.1, 0, 0.1, SMOOTH); }
}
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Granite portal with a heavy arch on short columns, and the steps: up from the left behind a balustrade, then straight in. */
function portal(b: Works, f: Face, m: number): void {
  const land = G + 1.05, floor = G + 1.7, p = (x: number, y: number, o: number) => b.at(f, x, y, o);
  b.hood('stone', f, { x: m, w: 2.8, y1: G + 5.9, rise: 1.4 }, 0.55, 0.45, SMOOTH, floor);
  b.hood('stone', f, { x: m, w: 4.1, y1: G + 6.6, rise: 1.5 }, 0.42, 0.95, SMOOTH, undefined, 1.05);
  b.hood('stone', f, { x: m, w: 4.94, y1: G + 7.02, rise: 1.75 }, 0.16, 1.1, ROUGH);
  for (const s of [-1, 1]) {
    const x = m + s * 2.3;
    b.bar(f, x - 0.38, x + 0.38, G + 4.1, G + 5.3, 0, 1, SMOOTH); b.bar(f, x - 0.46, x + 0.46, G + 5.3, G + 5.55, 0, 1.1, ROUGH);
    const c = p(x, 0, 0.6); b.tube([{ p: [c[0], G + 2.2, c[2]], r: 0.2 }, { p: [c[0], G + 4.1, c[2]], r: 0.24 }], PALE, 8);
    b.bar(f, x - 0.4, x + 0.4, DEEP, G + 2.2, 0, 1, ROUGH);
    // Cheek of the upper steps, curling down to a block.
    b.rake('stone', f, s < 0 ? [x - 0.5, G + 1.5] : [x - 0.4, G + 1.5], s < 0 ? [x + 0.4, G + 1.5] : [x + 0.5, G + 1.5], 0.01, 0, 0.01, SMOOTH);
    const side: Face = { u: p(x, 0, 0)[0] + (s < 0 ? -0.3 : 0.3), v: f.v, du: 0, dv: s < 0 ? -1 : 1, len: 3 }, g = s < 0 ? side : { ...side, v: f.v - 3 };
    b.rake('stone', g, s < 0 ? [0.8, G + 2.4] : [0, G + 1.25], s < 0 ? [3, G + 1.25] : [2.2, G + 2.4], 0.35, -0.6, 0, SMOOTH);
    for (let k = 0; k < 4; k++) { const d = 0.9 + k * 0.55; b.bar(f, x - 0.3, x + 0.3, land - 0.5, G + 2.35 - k * 0.3, d - 0.1, d + 0.5, SMOOTH); }
  }
  b.slab('stone', f, m - 0.35, m + 0.35, G + 5.7, G + 7.3, 0.4, 1.2, SMOOTH);
  b.steps(f, m - 2, m + 2, land, floor, -0.3, 1.8, SMOOTH);
  // Landing and its front wall with balusters.
  const x0 = m - 2.6, x1 = m + 4.1, out = 4.4;
  b.bar(f, x0, x1, DEEP, land, 0, out, ROUGH);
  b.balustrade({ ...f, v: f.v - out }, x0 + 0.3, x1, land, land, 0.95, SMOOTH, 0, 0.35);
  b.bar(f, x1 - 0.4, x1, land, land + 0.95, 0.9, out, SMOOTH);
  for (const x of [x0 + 0.1, x1 - 0.3]) { b.bar(f, x - 0.35, x + 0.45, DEEP, land + 1.15, out - 0.6, out + 0.2, SMOOTH); b.bar(f, x - 0.42, x + 0.52, land + 1.15, land + 1.32, out - 0.67, out + 0.27, ROUGH); }
  for (let i = 0; i < 6; i++) b.bar(f, x0 - 0.35 * (i + 1), x0 - 0.35 * i, DEEP, land - 0.17 * (i + 1) + 0.02, 2.2, out - 0.4, SMOOTH);
  b.block([f.u + x0, f.v - out, f.u + x1, f.v], DEEP, land + 0.9);
}

/** What stands on the pavement in Frederiks gate: trees in beds of beech hedge, bicycle hoops, bollards and the museum's boards. */
function garden(b: Works, leaves: Leaves, place: (u: number, v: number) => [number, number]): void {
  for (const u of [13, 23, 33, 50, 60, 70]) {
    const y = 12.75 - Math.max(0, u - 40) * 0.008, v = -6.9;
    b.box('stone', [u - 2.4, v - 0.9, u + 2.4, v + 0.9], y - 1, y + 0.22, SMOOTH);
    b.box('top', [u - 2.2, v - 0.7, u + 2.2, v + 0.7], y + 0.2, y + 1, '#5d7a3c', 1, false);
    b.tube([{ p: [u, y, v], r: 0.13 }, { p: [u + 0.1, y + 3.4, v], r: 0.1 }, { p: [u, y + 5, v + 0.1], r: 0.05 }], '#57493c', 6);
    const [x, z] = place(u, v); for (const [dx, dy, dz, r] of [[0, 5.1, 0, 1.6], [0.9, 4.3, 0.5, 1.15], [-0.8, 4.5, -0.6, 1.2]]) leaves.add(x + dx, y + dy, z + dz, r, 1.15);
  }
  for (const u of [12, 17.5, 23, 28.5, 54, 59.5, 65, 70.5]) b.lathe('stone', [u, -2.2], [[0.11, G], [0.11, G + 1.2], [0.02, G + 1.32]], IRON, 8);
  for (const [u, v] of [[31.6, 0.9], [32.7, 0.75], [50, 0.8]]) { b.box('stone', [u - 0.45, v - 0.1, u + 0.45, v + 0.1], G - 1, G + 2.7, '#3d423f'); b.panel('decal', { u: u - 0.4, v: v - 0.12, du: 1, dv: 0, len: 0.8 }, 0, 0.8, G + 1.9, G + 2.4, 0, '#ffffff', 1, DECAL.museum); }
}
