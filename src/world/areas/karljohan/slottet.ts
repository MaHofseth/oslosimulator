import { faces, type Face, type Rect } from '../../landmarks/builder';
import { DECAL, GLASS } from './textures';
import { PLAIN, Works, rect, type Hole } from './kit';

/**
 * Det kongelige slott (H.D.F. Linstow, 1849). u = 0 is the corner towards Dronningparken, v = 0 the front of the
 * colonnade, which looks down Karl Johans gate. Heights are metres above sea level, like the terrain.
 * Plan (S) OSM way; heights were measured off photographs taken square on to the front, to about a third of a metre.
 */
const G = 34.1, DEEP = 30.5;            // the hill falls half a metre along the front and more towards the garden
const FRONT: Rect = [0.1, 7, 100.65, 32.35], PORCH: Rect = [37.7, 0, 63.1, 7], GARDEN: Rect = [38.1, 32.3, 62.6, 35.4];
const WINGS: Rect[] = [[0.1, 32.3, 15.3, 73.2], [85.9, 32.3, 100.65, 73.1]];
const STRING = G + 7.3, MAIN = [G + 8.5, G + 11.7], UPPER = [G + 14.3, G + 17.2], ATTIC = [G + 19.2, G + 19.95], CORNICE = G + 20.7, PARAPET = G + 23.2;
const LOW = [G + 1.9, G + 5.1], WING = G + 13.8;

const OCHRE = '#fde6b3', GREY = '#eee8d8', WHITE = '#faf6ea', ROOF = '#79837f', BASE = '#aaa598', IRON = '#4b5654';

export function slottet(): Works {
  const b = new Works();
  for (const [i, f] of faces(FRONT).entries()) {
    // The two outer bays on each side stand a little forward, as three windows do beside five.
    if (i === 0) { storeys(b, f, [3.1, 7.6, 12.1, 17.6, 22, 26.4, 30.8, 35.2, 65.4, 69.8, 74.2, 78.6, 83, 88.4, 92.9, 97.4], (x) => x > 15 && x < 85.5); behind(b, f); }
    else storeys(b, f, i === 2 ? [3, 7.6, 12.2, 17.5, 22, 26.5, 31, 70, 74.5, 79, 83.4, 88.4, 93, 97.6] : [2.9, 6.9, 10.9, 14.9, 18.9, 22.6], () => false);
  }
  for (const u of [0, 85.4]) for (const s of [0, 15.1]) b.post(u + s + 0.1, 6.85, G, CORNICE, 0.07, IRON);
  const top = b.cornice(rect(FRONT), CORNICE, [[0.25, 0.25], [0.3, 0.55], [0.2, 0.75]], WHITE);
  parapet(b, top);
  for (const [i, r] of WINGS.entries()) wing(b, r, i);
  garden(b);
  arcade(b);
  colonnade(b);
  // The royal standard.
  b.tube([{ p: [50.4, PARAPET - 1, 13], r: 0.1 }, { p: [50.4, G + 36.5, 13], r: 0.05 }], '#efece2', 6);
  b.flag(50.5, 13, G + 33.6, 3.6, 2.5, DECAL.standard);
  return b;
}

/** Grey ashlar below, painted render above. `round` says which windows of the ground floor have arched heads. */
function storeys(b: Works, f: Face, at: number[], round: (x: number) => boolean): void {
  const low: Hole[] = [], high: Hole[] = [];
  for (const x of at) {
    low.push({ x, w: 1.45, y0: LOW[0], y1: LOW[1], depth: 0.3, ...(round(x) ? { rise: 0.725, fill: GLASS.chapel } : { fill: GLASS.palace }) }, { x, w: 1.4, y0: G + 0.35, y1: G + 1, depth: 0.2, fill: GLASS.dark });
    const main: Hole = { x, w: 1.45, y0: MAIN[0], y1: MAIN[1], depth: 0.25, fill: GLASS.palace }, upper: Hole = { x, w: 1.45, y0: UPPER[0], y1: UPPER[1], depth: 0.25, fill: GLASS.palace };
    high.push(main, upper);
    b.trim(f, main, 0.28, WHITE, 0.35); b.trim(f, upper, 0.28, WHITE, 0.22);
    if (!round(x)) b.trim(f, low[low.length - 2], 0.24, WHITE);
    for (const d of [-0.62, 0.62]) high.push({ x: x + d, w: 0.75, y0: ATTIC[0], y1: ATTIC[1], depth: 0.2, fill: GLASS.dark });
  }
  b.pierce('stone', f, 0, f.len, DEEP, STRING, GREY, low);
  b.pierce('yellow', f, 0, f.len, STRING, CORNICE, OCHRE, high);
  b.bar(f, -0.1, f.len + 0.1, DEEP, G + 0.15, 0, 0.14, BASE);
  b.bar(f, -0.1, f.len + 0.1, STRING, STRING + 0.45, 0, 0.18, WHITE);
  b.bar(f, -0.06, f.len + 0.06, UPPER[0] - 0.45, UPPER[0] - 0.2, 0, 0.08, WHITE);
  b.bar(f, -0.1, f.len + 0.1, ATTIC[0] - 0.75, ATTIC[0] - 0.4, 0, 0.16, WHITE);
}

/** Solid blocks over the corners and the middle, iron lattice between them. */
function parapet(b: Works, y: number): void {
  const [u0, v0, u1, v1] = FRONT, solid: Rect[] = [[u0, v0, 15.3, v0 + 1], [85.4, v0, u1, v0 + 1], [36.6, v0, 64.2, v0 + 1], [u0, v0 + 1, u0 + 1, 13], [u1 - 1, v0 + 1, u1, 13], [u0, v1 - 6, u0 + 1, v1], [u1 - 1, v1 - 6, u1, v1], [u0 + 1, v1 - 1, 15.3, v1], [85.4, v1 - 1, u1 - 1, v1], [38, v1 - 1, 62.6, v1]];
  for (const r of solid) { b.box('yellow', r, y, PARAPET - 0.25, OCHRE, 1, false); b.box('stone', [r[0] - 0.12, r[1] - 0.12, r[2] + 0.12, r[3] + 0.12], PARAPET - 0.25, PARAPET, WHITE); }
  const [s, e, n, w] = faces([u0 + 0.3, v0 + 0.3, u1 - 0.3, v1 - 0.3]);
  for (const [f, x0, x1] of [[s, 15, 36.3], [s, 63.9, 85.1], [e, 5.7, 19], [n, 15, 37.8], [n, 62.4, 85.1], [w, 6, 19.4]] as const) b.strip(f, x0, x1, y, PARAPET - 0.1, 0, DECAL.lattice, 3.4);
  b.hip([u0 + 0.6, v0 + 0.6, u1 - 0.6, v1 - 0.6], y + 0.1, y + 1.9, ROOF);
  for (const [u, v] of [[12, 20], [30, 22], [42, 24], [59, 24], [71, 22], [89, 20]]) b.box('yellow', [u - 0.7, v - 0.9, u + 0.7, v + 0.9], y, PARAPET + 1.5, '#cfc2a0', 1, false);
  b.block(FRONT, DEEP, PARAPET);
}

/** The lower wings on both sides of the courtyard behind. */
function wing(b: Works, r: Rect, i: number): void {
  for (const [side, f] of faces(r).entries()) {
    if (side === 0) continue;
    const n = side === 2 ? 3 : 9, at = Array.from({ length: n }, (_, k) => ((k + 0.5) / n) * f.len), holes: Hole[] = [], low: Hole[] = [];
    const seen = (side === 3) === (i === 0) || side === 2; // the trams see the outer sides, nobody the yard
    for (const x of at) {
      low.push({ x, w: 1.45, y0: LOW[0], y1: LOW[1], depth: 0.3, fill: GLASS.palace });
      const o: Hole = { x, w: 1.45, y0: MAIN[0], y1: MAIN[1], depth: 0.25, fill: GLASS.palace };
      holes.push(o); if (seen) b.trim(f, o, 0.28, WHITE, 0.3);
    }
    b.pierce('stone', f, 0, f.len, DEEP, STRING, GREY, low);
    b.pierce('yellow', f, 0, f.len, STRING, WING, OCHRE, holes);
    b.bar(f, 0, f.len, STRING, STRING + 0.45, 0, 0.18, WHITE);
  }
  const y = b.cornice(rect(r), WING, [[0.25, 0.2], [0.35, 0.55]], WHITE);
  b.hip([r[0] - 0.5, r[1], r[2] + 0.5, r[3] + 0.5], y, y + 2.2, ROOF);
  b.block(r, DEEP, WING + 1);
}

function garden(b: Works): void {
  const at = [2.9, 7.6, 12.25, 16.9, 21.6];
  for (const [i, f] of faces(GARDEN).entries()) if (i) storeys(b, f, i === 2 ? at : [], () => true);
  const y = b.cornice(rect(GARDEN), CORNICE, [[0.25, 0.25], [0.3, 0.55], [0.2, 0.75]], WHITE);
  b.box('yellow', [GARDEN[0], GARDEN[1] - 0.5, GARDEN[2], GARDEN[3]], y, PARAPET, OCHRE);
}

/** Five arches carry the balcony. */
function arcade(b: Works): void {
  const [u0, v0, u1, v1] = PORCH, floor = G + 0.35, [s, e, , w] = faces(PORCH), y1 = STRING + 0.2, round = { w: 3.35, y0: floor, y1: G + 6, rise: 1.675 };
  const open = (x: number): Hole => ({ x, ...round, depth: 1.1, shade: 0.8 });
  const front = [3.5, 8.1, 12.7, 17.3, 21.9].map(open), side = [open(3.6)];
  for (const [f, holes] of [[s, front], [e, side], [w, side]] as const) {
    b.pierce('stone', f, 0, f.len, DEEP, y1, GREY, holes);
    for (const o of holes) { b.hood('stone', f, o, 0.35, 0.1, WHITE); b.bar(f, o.x - 2.15, o.x - 1.66, G + 4.05, G + 4.35, 0, 0.12, WHITE); b.bar(f, o.x + 1.66, o.x + 2.15, G + 4.05, G + 4.35, 0, 0.12, WHITE); }
    for (let i = 0; i + 1 < holes.length; i++) b.panel('decal', f, holes[i].x + 1.25, holes[i + 1].x - 1.25, G + 5.15, G + 6.75, 0.04, '#ffffff', 1, DECAL.spandrel);
    b.bar(f, -0.1, f.len + 0.1, DEEP, floor + 0.1, 0, 0.14, BASE);
  }
  for (const u of [u0 + 1.1, u1 - 1.1]) b.panel('stone', { u, v: v0 + 1.1, du: 0, dv: 1, len: 5 }, 0, 5, floor, y1, 0, GREY, 0.7);
  b.flat([u0, v0, u1, v1], floor, '#a9a296', 0.8);
  b.box('stone', [u0 - 0.1, v0 - 0.15, u1 + 0.1, v1], y1, y1 + 0.55, WHITE, 1, false);
  b.quad('stone', [u0, y1, v1], [u1, y1, v1], [u1, y1, v0], [u0, y1, v0], WHITE, [0, 0, 0.01, 0.01], 0.55);
  // Broad steps, and the glow of the hall behind the doors.
  b.box('stone', [u0 + 1.4, v0 - 0.7, u1 - 1.4, v0], DEEP, G + 0.2, BASE);
  for (const [u, v, i] of [[40.6, -1.5, 0], [60.9, -1.5, 1]] as const) guard(b, u, v, i);
  b.block([u0, v0, u1, v1], DEEP, y1);
}

/** Windows and doors in the shade behind the arches and columns. */
function behind(b: Works, f: Face): void {
  for (const [i, x] of [41.1, 45.7, 50.3, 54.9, 59.5].entries()) {
    b.panel('glass', f, x - 1.3, x + 1.3, G + 0.35, G + 5.4, 0.05, '#ffffff', 0.75, i === 2 ? GLASS.hall : GLASS.chapel);
    for (const [y0, y1, lid] of [[MAIN[0] + 0.3, MAIN[1], 0.35], [UPPER[0], UPPER[1], 0.22]]) { b.panel('glass', f, x - 0.72, x + 0.72, y0, y1, 0.02, '#ffffff', 0.9, GLASS.palace); b.trim(f, { x, w: 1.45, y0, y1, depth: 0 }, 0.28, WHITE, lid); }
  }
}

function colonnade(b: Works): void {
  const [u0, v0, u1, v1] = PORCH, foot = STRING + 0.75, top = G + 18.9, at = (i: number) => u0 + 1.2 + i * 4.6;
  for (let i = 0; i < 6; i++) b.ionic(at(i), v0 + 1, foot, top, 0.62, WHITE);
  // Square pillars against the wall behind the corner columns.
  for (const u of [at(0), at(5)]) { b.box('yellow', [u - 0.6, v1 - 0.8, u + 0.6, v1], foot, top - 0.5, WHITE, 1, false); b.box('yellow', [u - 0.75, v1 - 0.95, u + 0.75, v1], top - 0.5, top, WHITE, 1, false); }
  for (let i = 0; i < 5; i++) { // iron railing of the balcony
    for (const y of [foot + 0.15, foot + 1]) b.tube([{ p: [at(i) + 0.6, y, v0 + 0.8], r: 0.04 }, { p: [at(i + 1) - 0.6, y, v0 + 0.8], r: 0.04 }], IRON, 4);
    for (let k = 1; k < 16; k++) b.panel('stone', { u: at(i) + 0.6 + k * 0.2125, v: v0 + 0.8, du: 1, dv: 0, len: 1 }, 0, 0.04, foot + 0.15, foot + 1, 0, IRON, 1, PLAIN);
  }
  const beam: Rect = [u0 + 0.3, v0 + 0.2, u1 - 0.3, v1 + 0.5];
  b.box('stone', beam, top, top + 1.1, WHITE);
  b.box('yellow', beam, top + 1.1, top + 2, OCHRE);
  const y = b.cornice(rect(beam), top + 2, [[0.25, 0.2], [0.3, 0.6], [0.15, 0.75]], WHITE);
  const f = { ...faces(beam)[0], v: v0 }, rise = 3.9;
  b.pediment('yellow', f, 0, f.len, y, rise, 12, OCHRE, WHITE, 0.7);
  b.saddle([beam[0] - 0.4, v0 - 0.3, beam[2] + 0.4, 13], y + 0.35, y + rise + 0.72, 'v', ROOF);
  b.palmette((u0 + u1) / 2, v0 + 0.3, y + rise + 0.7, 1.4, '#8d9490');
  for (const u of [beam[0], beam[2]]) b.palmette(u, v0 + 0.3, y + 0.5, 0.9, '#8d9490');
  b.block([u0, v0, u1, v1], top, y + rise);
}

/** Sentry box, white with a red and blue border under its pointed roof, and a guardsman beside it in dark blue with a plumed hat. */
function guard(b: Works, u: number, v: number, side: number): void {
  const y = G - 0.1, [s, e, n, w] = faces([u - 0.55, v - 0.5, u + 0.55, v + 0.5]);
  for (const f of [e, n, w]) b.panel('stone', f, 0, f.len, y - 0.6, y + 2.5, 0, '#f4f3ee', 1, PLAIN);
  for (const [x0, x1, y0, y1] of [[0, 0.16, 0, 2.5], [0.94, 1.1, 0, 2.5], [0.16, 0.94, 2.1, 2.5], [0.16, 0.94, -0.6, 0.15]]) b.panel('stone', s, x0, x1, y + y0, y + y1, 0, '#f4f3ee', 1, PLAIN);
  b.panel('stone', n, 0, n.len, y, y + 2.5, -0.3, '#5c5d5b', 1, PLAIN);
  b.box('stone', [u - 0.68, v - 0.62, u + 0.68, v + 0.62], y + 2.5, y + 2.64, '#8b2b2f');
  b.lathe('top', [u, v], [[0.9, y + 2.64], [0.05, y + 3.25]], '#e8e7e1', 4, Math.PI / 4 - Math.PI, Math.PI / 4 + Math.PI);
  const x = u + (side ? -1.05 : 1.05), navy = '#1b2233';
  for (const d of [-0.1, 0.1]) b.tube([{ p: [x + d, y - 0.1, v - 0.2], r: 0.08 }, { p: [x + d, y + 0.88, v - 0.2], r: 0.1 }], navy, 5);
  b.tube([{ p: [x, y + 0.85, v - 0.2], r: 0.19, r2: 0.14 }, { p: [x, y + 1.15, v - 0.2], r: 0.17, r2: 0.13 }, { p: [x, y + 1.45, v - 0.2], r: 0.23, r2: 0.14 }, { p: [x, y + 1.54, v - 0.2], r: 0.07 }], navy, 7);
  b.box('stone', [x - 0.2, v - 0.36, x + 0.2, v - 0.06], y + 1, y + 1.06, '#e9e7df', 1, false);
  b.egg([x, y + 1.67, v - 0.2], [0.1, 0.13, 0.11], '#d8ab8e', 0, 6);
  b.tube([{ p: [x, y + 1.72, v - 0.2], r: 0.12 }, { p: [x, y + 1.9, v - 0.2], r: 0.1 }], '#15171c', 7);
  b.egg([x + 0.12, y + 1.84, v - 0.2], [0.05, 0.14, 0.09], '#101114', 0, 6);
  for (const d of [-1, 1]) b.tube([{ p: [x + d * 0.22, y + 1.43, v - 0.2], r: 0.07 }, { p: [x + d * 0.29, y + 1.15, v - 0.22], r: 0.06 }, { p: [x + d * 0.25, y + 0.9, v - 0.3], r: 0.045 }], navy, 5);
  b.tube([{ p: [x - 0.28, y + 0.05, v - 0.42], r: 0.025 }, { p: [x - 0.24, y + 1.55, v - 0.3], r: 0.02 }], '#2b2420', 4);
}
