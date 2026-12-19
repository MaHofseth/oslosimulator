import { Builder, faces, figure, type Face, type Opening, type Point, type Rect, type Spot } from './builder';
import { DECAL, GLASS } from './textures';

/**
 * Nationaltheatret (Henrik Bull, 1899). The frame comes from the OSM footprint: v = 0 is the main front towards
 * Johanne Dybwads plass, u = 0 the side towards Stortingsgata, where the trams run, and u = 42 the side towards
 * Karl Johans gate. Heights are metres above sea level, like the terrain. Plan (S) OSM way 4368869; (S) also marks other
 * sources, (P) was measured off photographs to about half a metre (a metre from the attic up), (E) is an estimate.
 */
const DEEP = 2;                          // foundations, well under any ground around it
const GROUND = 7;                        // (S) Kartverket, in front of the main entrance
const CORNICE = 22;                      // (S) OSM gives the building 15 m; photographs agree
const BASE = 11.8, LOW = [8.6, 10.7], MAIN = [12.8, 15.5], UPPER = [16.9, 19], PARAPET = 24; // (P)
const FRONT = { terrace: GROUND + 6, cornice: 25.3, peak: 28.5 }; // (P)
const ATTIC = { ledge: 27.6, top: 29.8 }, DOME = 39, SPIRE = 47.5; // (P)

// Plan. The centre of the front is narrower than OSM has it, where the side porches are counted in (P).
const WIDE: Rect = [0, 45.1, 42.45, 63.15], STEP: Rect = [2, 39.4, 40.4, 45.1], BACK: Rect = [2.1, 63.15, 40.5, 68.5], REAR: Rect = [6.4, 68.5, 36.3, 70.7];
const HALL: Rect = [4.1, 15.5, 38.75, 39.4], WINGS: Rect = [2.1, 8.2, 41.2, 15.5], CENTRE: Rect = [11.2, 5.1, 32.8, 15.5];

const BRICK = '#f4d5a6', ARCH = '#e9c796', GRANITE = '#bfbcb4', PALE = '#d3cfc5', ROUGH = '#aaa79f', METAL = '#a3abae', FELT = '#57555a', SLATE = '#6b7077', BRONZE = '#5d7f70', STEEL = '#8592a0', DARK = '#1f2427';

export function nationaltheatret(): Builder {
  const b = new Builder();
  street(b);
  temple(b);
  behind(b);
  hall(b);
  wings(b);
  front(b);
  dome(b);
  statues(b);
  for (const [r, top] of [[WIDE, PARAPET], [STEP, PARAPET], [BACK, PARAPET], [REAR, PARAPET], [HALL, 21], [WINGS, CORNICE], [CENTRE, FRONT.peak - 1]] as const) b.block(r, DEEP, top);
  return b;
}

const seq = (n: number, from: number, step: number): number[] => Array.from({ length: n }, (_, i) => from + i * step);

/** Granite ground floor, brick above it, string courses and cornice. `open` cuts both; corners run on by the cornice's depth. */
function storeys(b: Builder, f: Face, open: Opening[], top = PARAPET, corners = true): void {
  const e = corners ? 0.7 : 0;
  b.wall('stone', f, 0, f.len, DEEP, BASE, GRANITE, open.filter((o) => o.y0 < BASE));
  b.wall('yellow', f, 0, f.len, BASE, top, BRICK, open.filter((o) => o.y0 >= BASE));
  b.slab('stone', f, corners ? -0.2 : 0, f.len + (corners ? 0.2 : 0), BASE - 0.3, BASE + 0.25, 0, 0.2, PALE);
  b.slab('stone', f, 0, f.len, UPPER[0] - 0.45, UPPER[0] - 0.2, 0, 0.1, PALE);
  b.slab('stone', f, 0, f.len, 20.1, 20.7, 0, 0.1, PALE);
  moulding(b, f, -e, f.len + e, CORNICE);
}

/** Cornice on a row of small brackets. */
function moulding(b: Builder, f: Face, x0: number, x1: number, y: number): void {
  const n = Math.round((x1 - x0) / 0.9);
  for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0); b.slab('stone', f, x - 0.16, x + 0.16, y - 0.8, y - 0.45, 0, 0.5, PALE, 0.95, false); }
  b.slab('stone', f, x0, x1, y - 0.45, y - 0.05, 0, 0.7, PALE);
  b.slab('top', f, x0, x1, y - 0.05, y + 0.05, 0, 0.75, METAL);
}

/** One axis of windows: square, round-headed with a stone arch, square, and a small lunette in the parapet. */
function axis(b: Builder, f: Face, x: number, w = 1.15, lunette = true): Opening[] {
  b.archivolt('stone', f, x, MAIN[1] - w / 2, w / 2 + 0.03, 0.24, 0.1, PALE);
  b.slab('stone', f, x - 0.16, x + 0.16, MAIN[1] - 0.1, MAIN[1] + 0.42, 0, 0.2, PALE);
  b.slab('stone', f, x - w / 2 - 0.2, x + w / 2 + 0.2, UPPER[1], UPPER[1] + 0.25, 0, 0.14, PALE);
  b.slab('stone', f, x - w / 2 - 0.2, x + w / 2 + 0.2, MAIN[0] - 0.25, MAIN[0] - 0.02, 0, 0.16, PALE);
  return [
    { x, w, y0: LOW[0], y1: LOW[1], depth: 0.35, fill: GLASS.sash }, { x, w, y0: MAIN[0], y1: MAIN[1], depth: 0.3, arch: true, fill: GLASS.arch },
    { x, w, y0: UPPER[0], y1: UPPER[1], depth: 0.3, fill: GLASS.sash }, ...(lunette ? [{ x, w: 1, y0: 22.65, y1: 23.2, depth: 0.25, arch: true, fill: GLASS.dark }] : []),
  ];
}

/** Towards Stortingsgata: seven plain axes on the widest part, with short steps back on both sides of it. */
function street(b: Builder): void {
  const main = faces(WIDE)[3], step = faces(STEP)[3], back = faces(BACK)[3];
  storeys(b, main, seq(7, main.len / 2 - 7.2, 2.4).flatMap((x) => axis(b, main, x)));
  b.slab('stone', main, -0.1, main.len + 0.1, PARAPET - 0.2, PARAPET, 0, 0.2, METAL);
  for (const f of [step, faces(STEP)[1]]) storeys(b, f, axis(b, f, f.len / 2), PARAPET, false);
  for (const f of [back, faces(BACK)[1]]) backDoor(b, f, f === back);
  for (const r of [WIDE, STEP, BACK]) {
    for (const i of [0, 2]) storeys(b, faces(r)[i], [], PARAPET);
    b.flat(r, PARAPET, FELT);
  }
  // Skylights on the flat roof behind the stage.
  for (const u of [10, 15.5, 27, 32.5]) b.box('stone', [u - 1.6, 65, u + 1.6, 67.2], PARAPET, PARAPET + 0.9, '#8fa0a8');
  for (const u of [5.2, 37.2]) b.box('stone', [u - 1, 50, u + 1, 56], PARAPET, PARAPET + 1.3, '#a9aeb0');
}

/** Towards the back corners: a door in a tall stone frame with a window over it, and one common axis. */
function backDoor(b: Builder, f: Face, left: boolean): void {
  const x = left ? f.len - 1.5 : 1.5, other = left ? 1.6 : f.len - 1.6;
  storeys(b, f, [...axis(b, f, other), { x, w: 1.3, y0: 8.4, y1: 11.2, depth: 0.5, fill: GLASS.wood }, { x, w: 1.2, y0: 12.9, y1: 15.2, depth: 0.3, fill: GLASS.sash }, { x, w: 1.1, y0: 17, y1: 18.8, depth: 0.3, fill: GLASS.sash }], PARAPET, false);
  for (const e of [-0.95, 0.95]) b.slab('stone', f, x + e - 0.22, x + e + 0.22, BASE, 19, 0, 0.25, PALE);
  b.shape('stone', f, [[x - 1.4, 15.4], [x + 1.4, 15.4], [x + 1.4, 15.7], [x, 16.5], [x - 1.4, 15.7]], 0.35, PALE);
  b.slab('stone', f, x - 1.4, x + 1.4, 15.2, 15.45, 0, 0.45, PALE);
  b.archivolt('stone', f, x, 19, 0.75, 0.42, 0.3, PALE);
}

/** Towards Karl Johans gate: four columns and a pediment on a rusticated base. */
function temple(b: Builder): void {
  const f = faces(WIDE)[1], m = f.len / 2, half = 7.1;
  storeys(b, f, [...[-3.25, 0, 3.25].flatMap((d) => axis(b, f, m + d, 1.25, false)), ...[-8.05, 8.05].flatMap((d) => axis(b, f, m + d, 0.8))]);
  for (let y = GROUND; y < BASE - 0.5; y += 0.6) for (const [a, c] of [[-half, -4.1], [-2.4, -0.85], [0.85, 2.4], [4.1, half]]) b.slab('stone', f, m + a, m + c, y, y + 0.5, 0, 0.14, GRANITE, 0.97);
  for (const d of [-4.9, -1.63, 1.63, 4.9]) column(b, b.at(f, m + d, 0, 0.35), BASE + 0.3, 20, 0.5, [f.du, f.dv]);
  for (const e of [-1, 1]) b.slab('stone', f, m + e * 6.2 - 0.75, m + e * 6.2 + 0.75, BASE + 0.25, 20, 0, 0.45, PALE);
  b.slab('stone', f, m - half, m + half, 20, 20.75, 0, 0.75, PALE); b.slab('yellow', f, m - half, m + half, 20.75, 21.25, 0, 0.6, BRICK);
  moulding(b, { ...f, u: f.u + 0.6 }, m - half - 0.5, m + half + 0.5, CORNICE);
  pediment(b, f, m, half + 0.6, CORNICE, 2.4, 0.6, 1.4);
  b.panel('decal', f, m - 2.6, m + 2.6, CORNICE + 0.15, CORNICE + 1.75, 0.68, '#ffffff', 1, DECAL.pediment);
  b.saddle([WIDE[2] - 6, f.v + m - half - 0.5, WIDE[2] + 1.2, f.v + m + half + 0.5], CORNICE + 0.1, CORNICE + 2.5, 'u', METAL);
  group(b, b.at(f, m, CORNICE + 2.6, 0.7), 1.5);
}

/** Gable with raking mouldings. `out` is where its field stands, `deep` how far the mouldings reach. */
function pediment(b: Builder, f: Face, m: number, half: number, y: number, rise: number, out: number, deep: number): void {
  b.shape('yellow', f, [[m - half, y], [m + half, y], [m, y + rise]], out, BRICK);
  for (const e of [-1, 1]) {
    const foot = (dy: number): Spot => [m + e * half, y + dy], top = (dy: number): Spot => [m, y + rise + dy];
    for (const [dy, h, o] of [[-0.2, 0.25, deep - 0.4], [0.05, 0.3, deep]]) b.rake('stone', f, e < 0 ? foot(dy) : top(dy), e < 0 ? top(dy) : foot(dy), h, out - 0.3, o, PALE);
  }
}

/** Ionic column with base, swelling shaft and a pair of scrolls along the direction of its wall. */
function column(b: Builder, [u, , v]: Point, y0: number, y1: number, r: number, [du, dv]: [number, number]): void {
  const h = y1 - y0, ring = (y: number, q: number) => ({ p: [u, y, v] as Point, r: q });
  b.tube([ring(y0, r * 1.4), ring(y0 + r * 0.4, r * 1.4), ring(y0 + r * 0.5, r * 1.12), ring(y0 + r * 0.8, r * 1.15), ring(y0 + r * 0.9, r), ring(y0 + h * 0.4, r * 0.99), ring(y1 - r * 1.2, r * 0.86), ring(y1 - r * 0.9, r * 0.95)], PALE, 14);
  for (const e of [-1, 1]) {
    const cu = u + du * e * r * 0.95, cv = v + dv * e * r * 0.95;
    b.tube([{ p: [cu - dv * r, y1 - r * 0.75, cv + du * r], r: r * 0.42 }, { p: [cu + dv * r, y1 - r * 0.75, cv - du * r], r: r * 0.42 }], PALE, 8);
  }
  b.box('stone', [u - r * 1.25, v - r * 1.15, u + r * 1.25, v + r * 1.15], y1 - r * 0.4, y1, PALE);
}

/** Carved group on a gable or a corner of the roof; from the street only its outline counts. */
function group(b: Builder, [u, y, v]: Point, h: number, css = ROUGH): void {
  b.box('stone', [u - h * 0.4, v - h * 0.35, u + h * 0.4, v + h * 0.35], y - 0.4, y + h * 0.2, css);
  b.egg([u, y + h * 0.45, v], [h * 0.3, h * 0.35, h * 0.28], css, 0, 6); b.egg([u, y + h * 0.88, v], [h * 0.14, h * 0.18, h * 0.14], css, 0, 6);
  for (const [a, c] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.egg([u + a * h * 0.32, y + h * 0.5, v + c * h * 0.3], [h * 0.16, h * 0.3, h * 0.14], css, 0, 6);
}

/** The end towards Nationaltheatret station: a great arched window in three parts under a gable with the coat of arms. */
function behind(b: Builder): void {
  const f = faces(REAR)[2], m = f.len / 2, spring = 17.2, big = 3.2;
  const open: Opening[] = [{ x: m, w: big * 2, y0: BASE + 0.3, y1: spring + big, depth: 0.5, arch: true, fill: GLASS.hall }];
  for (const d of [-12.4, -9.3, 9.3, 12.4]) open.push(...axis(b, f, m + d));
  storeys(b, f, open);
  for (const i of [1, 3]) storeys(b, faces(REAR)[i], [], PARAPET, false);
  b.flat(REAR, PARAPET, FELT);
  b.archivolt('stone', f, m, spring, big, 0.6, 0.25, PALE);
  for (const d of [-1.1, 1.1]) b.slab('stone', f, m + d - 0.2, m + d + 0.2, BASE + 0.3, spring + 2.9, -0.5, 0.1, PALE);
  b.slab('stone', f, m - big, m + big, spring - 0.35, spring + 0.1, -0.5, 0.12, PALE);
  pediment(b, f, m, 7.6, CORNICE, 2.6, 0.5, 1.3);
  b.saddle([REAR[0] + m - 8.1, REAR[3] - 3, REAR[0] + m + 8.1, REAR[3] + 1.1], CORNICE + 0.1, CORNICE + 2.8, 'v', FELT);
  b.panel('decal', f, m - 1.5, m + 1.5, 20.6, 23.6, 0.95, '#ffffff', 1, DECAL.arms);
  // Balustrade between two groups, and the round chimney of yellow brick.
  const r: Face = { ...f, v: REAR[3] - 0.6 };
  b.balustrade(r, m - 5, m + 5, PARAPET, PARAPET, 1, PALE);
  for (const d of [-5.6, 5.6]) group(b, b.at(r, m + d, PARAPET + 0.5, 0), 2.3);
  b.lathe('yellow', [21.8, 67.6], [[1.2, PARAPET], [1.12, 31.6]], ARCH, 14);
  b.lathe('stone', [21.8, 67.6], [[1.12, 31.4], [1.3, 31.6], [1.3, 32.1], [0.9, 32.1], [0.9, 31]], '#b9a98c', 14);

  // Low annex with a flat roof and a stone portal.
  for (const [rect, top] of [[[10.9, 70.7, 31.9, 81.8], 13.6], [[12.2, 81.8, 30.6, 86.9], 13.2]] as const) {
    for (const [i, g] of faces(rect).entries()) {
      const door = i === 2 && rect[3] > 85;
      b.wall('yellow', g, 0, g.len, DEEP, top, BRICK, door ? [{ x: g.len / 2, w: 1.9, y0: 9, y1: 12, depth: 0.5, fill: GLASS.wood }] : i % 2 ? seq(3, g.len / 2 - 2.2, 2.2).map((x) => ({ x, w: 1.2, y0: 10.6, y1: 12.3, depth: 0.25, fill: GLASS.sash })).filter((o) => o.x > 1 && o.x < g.len - 1) : []);
      b.slab('stone', g, -0.1, g.len + 0.1, DEEP, 9.6, 0, door ? 0 : 0.12, GRANITE); b.slab('stone', g, -0.3, g.len + 0.3, top - 0.35, top + 0.15, 0, 0.3, PALE);
      if (door) {
        for (const e of [-1.4, 1.4]) b.slab('stone', g, g.len / 2 + e - 0.45, g.len / 2 + e + 0.45, DEEP, 12.4, 0, 0.6, PALE);
        b.slab('stone', g, g.len / 2 - 2, g.len / 2 + 2, 12.4, 14.4, 0, 0.7, PALE); b.archivolt('stone', g, g.len / 2, 14.4, 0.7, 0.5, 0.6, PALE); group(b, b.at(g, g.len / 2, 14.6, 0.1), 1.1);
        for (const k of [0, 1, 2]) b.slab('stone', g, g.len / 2 - 2.6 - k * 0.3, g.len / 2 + 2.6 + k * 0.3, DEEP, 9 - k * 0.15, 0, 1 + k * 0.35, GRANITE);
      }
    }
    b.flat(rect, top, FELT); b.block(rect, DEEP, top);
  }
}

/** The auditorium: a lower front tier with arched windows and a portal, a wall set back above it, and metal roofs. */
function hall(b: Builder): void {
  const tier = 16.5, eaves = 20, [u0, v0, u1, v1] = HALL, set = 1.3;
  for (const i of [1, 3]) {
    const f = faces(HALL)[i], m = f.len / 2, low: Opening[] = [], main: Opening[] = [], xs = seq(8, m - 9.8, 2.8);
    xs.forEach((x) => {
      low.push({ x, w: 1.1, y0: LOW[0], y1: LOW[1], depth: 0.35, fill: GLASS.sash });
      main.push({ x, w: 1.2, y0: MAIN[0] - 0.2, y1: MAIN[1] - 0.2, depth: 0.3, arch: true, fill: GLASS.arch });
      b.archivolt('stone', f, x, MAIN[1] - 0.8, 0.63, 0.22, 0.1, PALE);
      b.slab('stone', f, x + 1.1, x + 1.7, BASE, tier - 0.5, 0, 0.16, PALE);
    });
    low.push({ x: m, w: 1.5, y0: 7.4, y1: 10.4, depth: 0.5, fill: GLASS.wood });
    b.wall('stone', f, 0, f.len, DEEP, BASE, GRANITE, low); b.wall('yellow', f, 0, f.len, BASE, tier, BRICK, main);
    b.slab('stone', f, 0, f.len, BASE - 0.3, BASE, 0, 0.2, PALE); b.slab('stone', f, 0, f.len, tier - 0.5, tier, 0, 0.4, PALE);
    for (const e of [-1.15, 1.15]) b.slab('stone', f, m + e - 0.3, m + e + 0.3, DEEP, 10.7, 0, 0.5, PALE);
    b.slab('stone', f, m - 1.6, m + 1.6, 10.7, 11.2, 0, 0.65, PALE); pediment(b, f, m, 1.6, 11.2, 0.9, 0.3, 0.65);
    for (const k of [0, 1]) b.slab('stone', f, m - 1.8 - k * 0.3, m + 1.8 + k * 0.3, DEEP, 7.4 - k * 0.17, 0, 1.1 + k * 0.35, GRANITE);

    const up = faces([u0 + set, v0, u1 - set, v1])[i];
    b.wall('yellow', up, 0, up.len, tier - 0.2, eaves, BRICK, xs.map((x) => ({ x, w: 0.9, y0: 18, y1: 19, depth: 0.2, fill: GLASS.sash })));
    b.slab('stone', up, 0, up.len, eaves - 0.5, eaves, 0, 0.5, PALE);
  }
  b.flat(HALL, tier, METAL);
  // Standing-seam roof up to a raised middle part with its own cornice, right up to the attic.
  const a: Rect = [13.4, v0, 29.6, ATTICS[0][1]], y = 23, c = 0.5;
  b.quad('top', [u0 + set - c, eaves, v1], [u0 + set - c, eaves, v0], [a[0], y, v0], [a[0], y, v1], METAL, [0, 0, 6, 2.6]);
  b.quad('top', [u1 - set + c, eaves, v0], [u1 - set + c, eaves, v1], [a[2], y, v1], [a[2], y, v0], METAL, [0, 0, 6, 2.6]);
  for (const i of [1, 3]) { const g = faces(a)[i]; b.panel('stone', g, 0, g.len, y - 0.1, 23.9, 0, METAL, 0.8); b.slab('stone', g, 0, g.len, 23.9, 24.2, 0, 0.6, METAL); }
  b.saddle([a[0] - 0.6, a[1], a[2] + 0.6, a[3]], 24.2, 25.4, 'v', METAL);
  for (let i = 0; i < 24; i++) { // seams
    const v = v0 + 0.5 + i;
    for (const [p, q] of [[[u0 + set - c, eaves + 0.04], [a[0], y + 0.04]], [[u1 - set + c, eaves + 0.04], [a[2], y + 0.04]]]) b.tube([{ p: [p[0], p[1], v], r: 0.05 }, { p: [q[0], q[1], v], r: 0.05 }], '#7d868a', 3);
  }
}

/** The side wings of the main front, with a window in a stone frame and a frieze of small windows. */
function wings(b: Builder): void {
  const [south, east, north, west] = faces(WINGS);
  const open: Opening[] = [], porch: Opening[] = [];
  for (const u of [6.1, 37.4]) {
    const x = u - WINGS[0];
    framed(b, south, x);
    open.push({ x, w: 1.5, y0: 14, y1: 16.8, depth: 0.35, fill: GLASS.sash });
    for (const d of [-0.75, 0.75]) open.push({ x: x + d, w: 1, y0: 19.1, y1: 19.9, depth: 0.25, fill: GLASS.dark });
    for (const d of [-2.2, 2.2]) { b.slab('stone', south, x + d - 0.8, x + d + 0.8, 18.95, 20.05, 0, 0.06, GRANITE); b.panel('decal', south, x + d - 0.75, x + d + 0.75, 19, 20, 0.1, '#ffffff', 1, DECAL.crest); }
  }
  for (const u of [9.5, 34.5]) porch.push({ x: u - WINGS[0], w: 1.5, y0: GROUND + 0.5, y1: GROUND + 3.7, depth: 0.6, arch: true, fill: GLASS.wood });
  wingWall(b, south, open, porch);
  // Their ends, towards the two streets: a gable over a stone frame with a round head, and a door below.
  for (const f of [east, west]) {
    const m = f.len / 2;
    wingWall(b, f, [{ x: m, w: 2, y0: 13.4, y1: 17.4, depth: 0.4, arch: true, fill: GLASS.arch }], [{ x: m, w: 1.6, y0: GROUND + 0.5, y1: GROUND + 3.8, depth: 0.5, arch: true, fill: GLASS.wood }]);
    for (const e of [-1.45, 1.45]) b.slab('stone', f, m + e - 0.3, m + e + 0.3, 13, 16.4, 0, 0.35, PALE);
    b.archivolt('stone', f, m, 16.4, 1.05, 0.65, 0.3, PALE); b.slab('stone', f, m - 2, m + 2, 12.7, 13.1, 0, 0.5, PALE);
    b.archivolt('stone', f, m, GROUND + 3, 0.85, 0.5, 0.25, PALE);
    pediment(b, f, m, f.len / 2 + 0.6, CORNICE, 1.9, 0, 0.9);
    group(b, b.at(f, m, CORNICE + 2.1, 0.2), 1.5);
    for (const k of [0, 1, 2]) b.slab('stone', f, m - 1.5 - k * 0.3, m + 1.5 + k * 0.3, DEEP, GROUND + 0.5 - k * 0.17, 0, 1 + k * 0.35, GRANITE);
  }
  b.wall('yellow', north, 0, north.len, BASE, CORNICE, BRICK); moulding(b, north, -0.7, north.len + 0.7, CORNICE);
  b.saddle([WINGS[0] - 0.6, WINGS[1] - 0.6, WINGS[2] + 0.6, WINGS[3] + 0.5], CORNICE + 0.05, CORNICE + 1.95, 'u', METAL);
  for (const u of [WINGS[0] + 0.5, WINGS[2] - 0.5]) group(b, [u, CORNICE + 0.3, WINGS[1] + 0.4], 1.5);
}

function wingWall(b: Builder, f: Face, open: Opening[], low: Opening[]): void {
  b.wall('stone', f, 0, f.len, DEEP, BASE + 0.9, GRANITE, low);
  for (let y = GROUND + 1.2; y < BASE - 0.4; y += 0.6) for (const [x0, x1] of [[0, 1.3], [f.len - 1.3, f.len]]) b.slab('stone', f, x0, x1, y, y + 0.5, 0, 0.12, GRANITE, 0.95);
  b.slab('stone', f, -0.2, f.len + 0.2, BASE + 0.4, BASE + 0.9, 0, 0.22, PALE);
  b.wall('yellow', f, 0, f.len, BASE + 0.9, CORNICE, BRICK, open);
  for (const y of [18.6, 20.4]) b.slab('stone', f, 0, f.len, y, y + 0.28, 0, 0.12, PALE);
  moulding(b, f, -0.7, f.len + 0.7, CORNICE);
}

/** Stone surround with a small broken gable. */
function framed(b: Builder, f: Face, x: number): void {
  for (const e of [-0.95, 0.95]) b.slab('stone', f, x + e - 0.2, x + e + 0.2, 13.9, 17, 0, 0.18, PALE);
  b.shape('stone', f, [[x - 1.2, 16.8], [x + 1.2, 16.8], [x + 1.2, 17.3], [x + 0.5, 17.5], [x, 18.1], [x - 0.5, 17.5], [x - 1.2, 17.3]], 0.2, PALE);
  b.slab('stone', f, x - 1.3, x + 1.3, 13.6, 13.9, 0, 0.35, PALE);
}

/** The main front: portico with a terrace on it, four giant columns between piers, the name, and the pediment. */
function front(b: Builder): void {
  const [f, east, north, west] = faces(CENTRE), m = f.len / 2, { terrace, cornice, peak } = FRONT, wall = -1.1; // the wall behind the columns stands back
  const inner: Face = { ...f, v: f.v - wall }, open: Opening[] = [], top = 23;
  for (const d of [-4.35, 0, 4.35]) {
    open.push({ x: m + d, w: 2.4, y0: terrace + 0.5, y1: terrace + 5.6, depth: 0.4, arch: true, fill: GLASS.arch });
    b.archivolt('stone', inner, m + d, terrace + 4.4, 1.24, 0.5, 0.2, PALE); b.slab('stone', inner, m + d - 0.25, m + d + 0.25, terrace + 5.4, terrace + 6.4, 0, 0.35, PALE);
    b.panel('decal', inner, m + d - 1.35, m + d + 1.35, terrace + 6.5, terrace + 7.15, 0.2, '#ffffff', 1, d < 0 ? DECAL.ibsen : d ? DECAL.bjornson : DECAL.holberg);
    for (const e of [-0.65, 0.65]) open.push({ x: m + d + e, w: 0.95, y0: terrace + 7.6, y1: terrace + 8.8, depth: 0.3, fill: GLASS.dark });
  }
  b.wall('yellow', inner, m - 7, m + 7, terrace, top, BRICK, open);
  for (const d of [-6.35, -2.15, 2.15, 6.35]) column(b, b.at(f, m + d, 0, -0.2), terrace + 0.2, top, 0.66, [1, 0]);

  // Corners: brick with stone bands, and the broad stone piers beside the columns.
  for (const e of [-1, 1]) {
    const x0 = e < 0 ? 0 : f.len - 2.1, p0 = e < 0 ? 2.1 : f.len - 3.8;
    b.panel('yellow', f, x0, x0 + 2.1, BASE, top, 0, BRICK);
    for (let y = terrace + 0.5; y < top - 0.5; y += 1.9) b.slab('stone', f, x0, x0 + 2.1, y, y + 0.35, 0, 0.06, PALE);
    b.box('stone', [f.u + p0, f.v - 0.25, f.u + p0 + 1.7, f.v - wall], BASE, top, PALE);
  }
  for (const s of [east, west]) {
    b.wall('yellow', s, 0, s.len, BASE, top, BRICK);
    for (let y = terrace + 0.5; y < top - 0.5; y += 1.9) b.slab('stone', s, 0, s.len, y, y + 0.35, 0, 0.06, PALE);
  }
  b.wall('yellow', north, 0, north.len, BASE, cornice, BRICK);
  for (const s of [f, east, west]) { b.slab('stone', s, -0.3, s.len + 0.3, top, cornice - 0.8, -1.4, 0.3, PALE); moulding(b, { ...s, u: s.u + s.dv * 0.3, v: s.v - s.du * 0.3 }, -0.9, s.len + 0.9, cornice); }
  b.panel('decal', f, m - 5.4, m + 5.4, 23.15, 24.35, 0.36, '#ffffff', 1, DECAL.theatre);
  pediment(b, f, m, 9.6, cornice, peak - cornice, 0.3, 1.1);
  b.panel('decal', f, m - 3.5, m + 3.5, cornice + 0.15, cornice + 2.2, 0.4, '#ffffff', 1, DECAL.pediment);
  b.flat([CENTRE[0] - 0.5, CENTRE[1] - 0.5, CENTRE[2] + 0.5, CENTRE[3]], cornice + 0.05, METAL);
  b.saddle([f.u + m - 9.9, CENTRE[1] - 1, f.u + m + 9.9, CENTRE[3]], cornice + 0.2, peak + 0.3, 'v', METAL);
  b.shape('yellow', north, [[m - 9.6, cornice], [m + 9.6, cornice], [m, peak]], 0, BRICK);
  group(b, [f.u + m, peak + 0.5, CENTRE[1] - 0.4], 1.6);
  // Ventilation shafts clad in blue-grey metal, from the recent rebuilding.
  for (const u of [CENTRE[0] + 1.9, CENTRE[2] - 1.9]) b.box('stone', [u - 1.25, 11.8, u + 1.25, 14.4], cornice - 1, 32, STEEL);

  // Portico: banded pillars, three doors behind them, steps, and the terrace with its balustrade and planting.
  const [p0, p1] = [f.u + m - 8.9, f.u + m + 8.9], edge = 1.5, floor = GROUND + 0.75, beam = terrace - 1.1;
  b.wall('stone', f, 0, f.len, DEEP, BASE + 1.2, GRANITE, [-4.35, 0, 4.35].map((d) => ({ x: m + d, w: 2.3, y0: floor, y1: floor + 3.9, depth: 0.7, arch: true, fill: GLASS.foyer, shade: 0.6 })));
  for (const d of [-4.35, 0, 4.35]) b.archivolt('stone', f, m + d, floor + 2.75, 1.2, 0.35, 0.12, PALE);
  for (const s of [east, west]) b.wall('stone', s, 0, s.len, DEEP, BASE, GRANITE);
  b.box('stone', [p0, edge, p1, CENTRE[1]], DEEP, floor, GRANITE, 1, false);
  for (let i = 1; i <= 4; i++) b.box('stone', [p0 + 1.6 - i * 0.12, edge - i * 0.35, p1 - 1.6 + i * 0.12, edge], DEEP, floor - i * 0.16, GRANITE, i % 2 ? 0.93 : 1, false);
  for (const d of [-7.9, -2.35, 2.35, 7.9]) for (const v of Math.abs(d) > 5 ? [edge + 0.8, CENTRE[1] - 0.7] : [edge + 0.8]) pillar(b, f.u + m + d, v, floor, beam, Math.abs(d) > 5 ? 0.8 : 0.58);
  b.box('stone', [p0, edge, p1, CENTRE[1]], beam, beam + 0.75, PALE); b.box('stone', [p0 - 0.35, edge - 0.35, p1 + 0.35, CENTRE[1]], beam + 0.75, terrace, PALE);
  const out: Rect = [p0, edge, p1, CENTRE[1]], [ps, pe, , pw] = faces(out);
  for (const s of [ps, pe, pw]) b.balustrade(s, 0, s.len, terrace, terrace, 1, PALE);
  b.box('stone', [p0 + 0.4, edge + 0.4, p1 - 0.4, edge + 1], terrace, terrace + 1.2, '#4c6338');
  for (const d of [-7.9, -2.35, 2.35, 7.9]) {
    const [u, v] = [f.u + m + d, edge - 0.1];
    b.tube([{ p: [u, terrace + 0.9, v + 0.3], r: 0.07 }, { p: [u, terrace + 2.5, v + 0.3], r: 0.05 }, { p: [u, terrace + 2.7, v + 0.3], r: 0.4 }], '#33373a', 6);
    b.box('stone', [u - 0.2, edge - 0.5, u + 0.2, edge - 0.1], beam - 0.9, beam + 0.2, '#2b2f31');
  }
  b.block(out, DEEP, terrace);

  // Side porches with a balcony, in the corners beside the centre.
  for (const [u0, u1] of [[CENTRE[0] - 3.4, CENTRE[0]], [CENTRE[2], CENTRE[2] + 3.4]]) {
    const r: Rect = [u0, CENTRE[1] + 0.2, u1, WINGS[1]];
    b.box('stone', r, DEEP, GROUND + 0.5, GRANITE, 1, false); b.box('stone', r, BASE - 0.5, BASE + 0.4, PALE);
    for (const s of [faces(r)[0], faces(r)[u0 < 20 ? 3 : 1]]) b.balustrade(s, 0, s.len, BASE + 0.4, BASE + 0.4, 0.95, PALE);
    for (const u of [u0 + 0.5, u1 - 0.5]) pillar(b, u, r[1] + 0.5, GROUND + 0.5, BASE - 0.5, 0.42);
  }
}

/** Round pillar of rough granite drums. */
function pillar(b: Builder, u: number, v: number, y0: number, y1: number, r: number): void {
  const n = 5, h = (y1 - y0 - 0.5) / n, rings: { p: Point; r: number }[] = [{ p: [u, y0, v], r: r * 1.15 }, { p: [u, y0 + 0.25, v], r: r * 1.15 }];
  for (let i = 0; i < n; i++) { const y = y0 + 0.25 + i * h, q = i % 2 ? r * 0.9 : r; rings.push({ p: [u, y + 0.02, v], r: q }, { p: [u, y + h - 0.02, v], r: q }); }
  b.tube([...rings, { p: [u, y1 - 0.2, v], r: r * 1.15 }, { p: [u, y1, v], r: r * 1.15 }], ROUGH, 10);
}

const ATTICS: [Rect, Rect] = [[7.3, 44, 35.1, 64.2], [8.1, 45.6, 34.3, 62.6]]; // (P) wider across the building than along it

/** Over the stage: a brick attic in two steps, a slate dome on an oblong plan, and the lantern. */
function dome(b: Builder): void {
  const [low, high] = ATTICS, { ledge, top } = ATTIC;
  for (const [i, f] of faces(low).entries()) {
    const m = f.len / 2;
    b.wall('yellow', f, 0, f.len, PARAPET - 4, ledge - 0.4, BRICK, i === 2 ? [] : [{ x: m, w: 2.6, y0: 24.2, y1: 26.7, depth: 0.4, arch: true, fill: GLASS.arch }]);
    if (i !== 2) b.archivolt('stone', f, m, 25.4, 1.33, 0.35, 0.15, PALE);
    for (let k = 0, n = Math.round(f.len / 1.1); k < n; k++) { const x = ((k + 0.5) / n) * f.len; b.slab('stone', f, x - 0.17, x + 0.17, ledge - 1, ledge - 0.4, 0, 0.35, PALE, 0.9, false); }
    b.slab('stone', f, -0.7, f.len + 0.7, ledge - 0.4, ledge - 0.1, 0, 0.7, PALE);
  }
  // Sloping metal ledge between the two steps, and another up to the foot of the dome.
  const foot: Rect = [high[0] + 2.4, high[1] + 1.9, high[2] - 2.4, high[3] - 1.9];
  hipped(b, grown(low, 0.75), ledge - 0.1, high, ledge + 0.35, METAL);
  for (const [i, f] of faces(high).entries()) {
    const pairs = i % 2 ? [-4.6, 4.6] : [-9, -4, 4, 9], m = f.len / 2;
    b.wall('yellow', f, 0, f.len, ledge, top - 0.3, BRICK, pairs.flatMap((d) => [-0.55, 0.55].map((e) => ({ x: m + d + e, w: 0.8, y0: ledge + 0.55, y1: top - 0.5, depth: 0.2, fill: GLASS.dark }))));
    b.slab('stone', f, -0.4, f.len + 0.4, top - 0.3, top, 0, 0.4, PALE);
    if (i !== 2) { // a low gable in the middle of three sides
      pediment(b, f, m, 3, top - 0.3, 1.7, 0.1, 0.6);
      const p = b.at(f, m, 0), along = i % 2 ? 'u' : 'v', w = 3.2, d = 2.6;
      const r: Rect = i === 0 ? [p[0] - w, p[2] - 0.5, p[0] + w, p[2] + d] : i === 1 ? [p[0] - d, p[2] - w, p[0] + 0.5, p[2] + w] : [p[0] - 0.5, p[2] - w, p[0] + d, p[2] + w];
      b.saddle(r, top, top + 1.65, along, METAL);
      group(b, b.at(f, m, top + 1.8, 0.1), 1.4);
    }
  }
  hipped(b, grown(high, 0.45), top, foot, top + 0.8, METAL);
  for (const u of [high[0] + 0.9, high[2] - 0.9]) for (const v of [high[1] + 0.9, high[3] - 0.9]) { // urn-like chimneys on the corners
    b.box('stone', [u - 0.9, v - 0.9, u + 0.9, v + 0.9], top, top + 1.2, PALE); b.box('stone', [u - 0.5, v - 0.5, u + 0.5, v + 0.5], top + 1.2, top + 3.4, ROUGH);
    b.box('stone', [u - 0.75, v - 0.75, u + 0.75, v + 0.75], top + 3.4, top + 3.8, PALE);
  }

  // Four curved sides that meet in ribs. The long sides close faster than the short ones, so the ribs stay over the corners.
  const base = top + 0.8, n = 9, mu = (foot[0] + foot[2]) / 2, mv = (foot[1] + foot[3]) / 2, neck = 1.5;
  const level = (i: number) => { const a = (i / n) * (Math.PI / 2), c = Math.cos(a) ** 0.9; return { y: base + Math.sin(a) ** 0.95 * (DOME - base), hu: neck + ((foot[2] - foot[0]) / 2 - neck) * c, hv: neck + ((foot[3] - foot[1]) / 2 - neck) * c }; };
  for (let i = 0; i < n; i++) {
    const p = level(i), q = level(i + 1), at = (l: typeof p): Rect => [mu - l.hu, mv - l.hv, mu + l.hu, mv + l.hv];
    hipped(b, at(p), p.y, at(q), q.y, SLATE, i < 4 ? 'stone' : 'top');
  }
  for (const su of [-1, 1]) for (const sv of [-1, 1]) b.tube(Array.from({ length: n + 1 }, (_, i) => { const l = level(i); return { p: [mu + su * l.hu, l.y + 0.05, mv + sv * l.hv] as Point, r: 0.34 }; }), METAL, 6);
  for (const f of faces([mu - level(3).hu - 0.2, mv - level(3).hv - 0.2, mu + level(3).hu + 0.2, mv + level(3).hv + 0.2])) { // oculus in a carved frame on each side
    const y = level(3).y - 0.2, disc = (r: number) => Array.from({ length: 12 }, (_, k): Spot => [f.len / 2 + Math.cos((k / 12) * Math.PI * 2) * r, y + Math.sin((k / 12) * Math.PI * 2) * r]);
    b.slab('stone', f, f.len / 2 - 1.1, f.len / 2 + 1.1, y - 1.6, y - 0.9, -2, 0.7, METAL); b.slab('stone', f, f.len / 2 - 0.85, f.len / 2 + 0.85, y - 0.9, y + 0.9, -2, 0.45, METAL);
    b.shape('stone', f, disc(1.05), 0.5, PALE); b.shape('stone', f, disc(0.7), 0.54, DARK);
    group(b, b.at(f, f.len / 2, y + 1.1, 0.1), 0.9, METAL);
  }

  // Lantern: eight posts, a bell-shaped cap and a needle.
  const ring = (y: number, r: number): Spot => [r, y], at: Spot = [mu, mv];
  b.lathe('stone', at, [ring(DOME - 0.6, 2.1), ring(DOME + 0.3, 1.9), ring(DOME + 0.3, 1.6), ring(DOME + 0.9, 1.5), ring(DOME + 0.9, 0.2)], METAL, 12);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; b.post(mu + Math.cos(a) * 1.25, mv + Math.sin(a) * 1.25, DOME + 0.9, DOME + 3.2, 0.16, METAL, 5); }
  b.lathe('stone', at, [ring(DOME + 3.1, 1.35), ring(DOME + 3.2, 1.65), ring(DOME + 3.5, 1.65), ring(DOME + 3.7, 1.2), ring(DOME + 4.4, 0.95), ring(DOME + 4.9, 0.5), ring(DOME + 5.3, 0.42), ring(DOME + 5.4, 0.62), ring(DOME + 5.8, 0.6), ring(DOME + 6.1, 0.25), ring(SPIRE, 0.04)], METAL, 10);
  b.lathe('stone', at, [ring(DOME + 3.1, 0.1), ring(DOME + 3.1, 1.4)], METAL, 10, -Math.PI, Math.PI, false, 0.5);
  b.block(low, PARAPET, top); b.block([foot[0] + 1, foot[1] + 1, foot[2] - 1, foot[3] - 1], top, DOME - 2); b.block([mu - 1.2, mv - 1.2, mu + 1.2, mv + 1.2], DOME - 2, DOME + 5);
}

const grown = ([a, b, c, d]: Rect, by: number): Rect => [a - by, b - by, c + by, d + by];

/** Four sloping sides from one rectangle up to another. */
function hipped(b: Builder, lo: Rect, y0: number, hi: Rect, y1: number, css: string, layer: 'top' | 'stone' = 'top'): void {
  const p = faces(lo), q = faces(hi);
  p.forEach((f, i) => { const g = q[i], rise = Math.hypot(y1 - y0, Math.abs(g.u - f.u) + Math.abs(g.v - f.v)) / 4; b.quad(layer, b.at(f, 0, y0), b.at(f, f.len, y0), b.at(g, g.len, y1), b.at(g, 0, y1), css, [0, 0, f.len / 4, rise]); });
}

/** Ibsen and Bjørnson by Stephan Sinding, bronze on granite drums. From the square Ibsen stands to the left (P). */
function statues(b: Builder): void {
  for (const [u, pose] of [[7, 0], [36.8, 1]]) {
    const v = -5.2, y = GROUND + 2.9;
    b.lathe('stone', [u, v], [[1.6, DEEP], [1.6, GROUND + 0.35], [1.25, GROUND + 0.4], [1.25, GROUND + 1], [1.12, GROUND + 1.05], [1.12, GROUND + 1.7], [1.2, GROUND + 1.75], [1.2, GROUND + 2.35], [1.05, GROUND + 2.4], [1.05, y], [0, y]], ROUGH, 14);
    figure(b, [u, y, v], 3.5, BRONZE, 0);
    // Long coat, closed on Ibsen and open on Bjørnson.
    b.tube([{ p: [u, y + 0.5, v + 0.1], r: pose ? 0.62 : 0.5, r2: 0.4 }, { p: [u, y + 1.7, v + 0.08], r: 0.46, r2: 0.36 }, { p: [u, y + 2.75, v], r: 0.5, r2: 0.34 }, { p: [u, y + 2.95, v], r: 0.2 }], BRONZE, 9);
    b.egg([u, y + 3.24, v], [0.24, 0.3, 0.25], BRONZE);
    b.block([u - 1.1, v - 1.1, u + 1.1, v + 1.1], DEEP, y + 3.5);
  }
}
