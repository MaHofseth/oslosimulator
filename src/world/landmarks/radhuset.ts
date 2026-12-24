import { Builder, faces, figure, noise, turned, type Face, type Opening, type Point, type Rect } from './builder';
import { DECAL, GLASS } from './textures';
import type { Flight, Landing, Spot2 } from '../steps';

/**
 * Oslo rådhus (Arneberg and Poulsson, 1931-50). The plan comes from the OSM footprint in NetworkData;
 * everything the footprint does not hold is below, in metres. Heights are metres above sea level, like the terrain.
 * (S) has a source, (P) was measured off photographs to about half a metre, (E) is an estimate.
 */
const TERRACE = 4.4;                    // (S) Kartverket: paving along the fjord front; the square is at 3.2
const COURT = 9.6;                      // (S) Kartverket: borggården
const FRONT = {                         // the banquet block
  balcony: [TERRACE + 6.1, TERRACE + 8], second: [TERRACE + 7.9, TERRACE + 10.1], cornice: TERRACE + 12.1, hall: [TERRACE + 12.7, TERRACE + 17.4], // (P)
  top: TERRACE + 27.4,                  // (S) OSM building part, agrees with photographs
  bays: 17, sideBays: 14,               // (P) counted
};
const TOWER = {
  top: 70,                              // (S) both at one level: 66 m above ground at the east tower, 63-64 at the west
  line: 66.9, loggia: [48.6, 54.6], offices: 9, floor: 3.3, // (S) nine office floors under two set-back ones; (P) sizes
  bays: 9,                              // (P) counted on the long sides
};
const LINK_TOP = 40;                    // (P)
const ARCADE = { top: 17, beam: 13.9, pitch: 4.08 }; // (P)
const CLOCK = { x: 6.4, y: 59.9, d: 8.6 };  // (S) south side of the east tower, 8.6 m across; (P) position on it
const ASTRO = { u: 19.7, y: 27.8, d: 5 };   // (S) 5 m, north front of the middle building; (P) position
const DEEP = -3;                        // foundations, well under any ground around it

const BRICK = '#ffffff', GRANITE = '#b0ada5', PALE = '#cbc7bc', BRONZE = '#80988a', COPPER = '#5fa08c', GOLD = '#b8924a', MARBLE = '#c9c4b6', ROOF = '#68625c', HALL_ROOF = '#614545'; // the last one (S) OSM, agrees with an aerial photograph

/** Where the parts stand, read from the footprint. */
interface Plan { front: Rect; west: Rect; east: Rect; link: Rect }

/** The frame is set by the footprint's longest wall, which is the fjord front. */
export function locate(p: number[]): { x: number; z: number; turn: number; plan: Plan } {
  const pts = Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]] as const);
  let best = { len: 0, a: pts[0], b: pts[0] };
  pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len > best.len) best = { len, a, b }; });
  const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  let { a, b } = best;
  // The building must lie on the v side of the front, v being (du, dz) turned a quarter to the left.
  if ((cx - a[0]) * (b[1] - a[1]) - (cz - a[1]) * (b[0] - a[0]) < 0) [a, b] = [b, a];
  const ux = (b[0] - a[0]) / best.len, uz = (b[1] - a[1]) / best.len;
  const local = pts.map(([x, z]) => ({ u: (x - a[0]) * ux + (z - a[1]) * uz, v: (x - a[0]) * uz - (z - a[1]) * ux }));
  const depth = Math.max(...local.map((q) => q.v)), mid = best.len / 2;
  const back = local.filter((q) => q.v > depth - 3), left = back.filter((q) => q.u < mid).map((q) => q.u), right = back.filter((q) => q.u > mid).map((q) => q.u);
  const front = Math.min(...local.filter((q) => q.v > depth * 0.4).map((q) => q.v));
  const west: Rect = [Math.min(...left), front, Math.max(...left), depth], east: Rect = [Math.min(...right), front, Math.max(...right), depth];
  const notch = local.filter((q) => q.u > west[2] + 0.5 && q.u < east[0] - 0.5 && q.v > front + 3).map((q) => q.v);
  const back1 = notch.length ? Math.min(...notch) : front + 12;
  return { x: a[0], z: a[1], turn: -Math.atan2(uz, ux), plan: { front: [0, 0, best.len, front], west, east, link: [west[2], front, east[0], back1] } };
}

/** CLEAN2: the steps and floors to stand on, in the frame of the plan: the terrace and its steps to the square, the court and its stairs and
 * ramp down to Fridtjof Nansens plass, and the three steps up from the court to the middle block. The numbers are those drawn below. */
export function standing({ front, link }: Plan): { flights: Flight[]; landings: Landing[] } {
  const box = ([u0, v0, u1, v1]: Rect): number[] => [u0, v0, u1, v0, u1, v1, u0, v1];
  const across = (u0: number, u1: number, v: number): [Spot2, Spot2] => [[u0, v], [u1, v]];
  const u0 = -5, u1 = front[2] + 1.2, edge = -8.8, end = 106.1, foot = 7.5, far = end + 24.5, rise = (COURT - foot) / 24, m = link[3];
  const flights: Flight[] = [
    { foot: across(u0 - 0.2, u1 + 0.2, edge - 2.8), head: across(u0 - 0.2, u1 + 0.2, edge), y0: TERRACE - 1.36, y1: TERRACE - 0.17, n: 7 },
    ...[[13.1, 20], [40.5, 47.6]].map(([a, b]): Flight => ({ foot: across(a, b, far), head: across(a, b, end), y0: foot, y1: COURT - rise, n: 23 })),
    { foot: across(20, 40.5, far), head: across(20, 40.5, end), y0: foot, y1: COURT, n: 48 }, // the ramp, in small steps
    { foot: across(link[0] + 4.9, link[2] - 4.9, m + 5.6), head: across(link[0] + 4.9, link[2] - 4.9, m + 4.25), y0: COURT, y1: COURT + 0.6, n: 3 },
  ];
  return { flights, landings: [{ p: box([u0, edge, u1, 0]), y: TERRACE }, { p: box([11.7, m, 48.7, end]), y: COURT }, { p: box([link[0] + 4.9, m - 0.2, link[2] - 4.9, m + 4.25]), y: COURT + 0.6 }] };
}

export function radhuset(plan: Plan): Builder {
  const b = new Builder();
  banquetBlock(b, plan);
  tower(b, plan.west, 'west');
  tower(b, plan.east, 'east');
  middle(b, plan.link);
  court(b, plan);
  terrace(b, plan.front);
  return b;
}

/** The low block towards the fjord, with the great hall inside and the pillared banquet floor around it. */
function banquetBlock(b: Builder, { front }: Plan): void {
  const [south, east, , west] = faces(front), { balcony, second, cornice, hall, top } = FRONT;
  const pitch = front[2] / FRONT.bays, sidePitch = front[3] / FRONT.sideBays;

  for (const f of [south, east, west]) {
    const main = f === south, n = main ? FRONT.bays : FRONT.sideBays, step = main ? pitch : sidePitch;
    // Bays counted from the corner towards the fjord, so both sides can be described alike.
    const x = (i: number) => (f === west ? f.len - (i + 0.5) * step : (i + 0.5) * step);
    const bays = Array.from({ length: n }, (_, i) => i);

    const ground: Opening[] = [];
    for (const i of bays) {
      if (main) ground.push(i > 6 && i < 10
        ? { x: x(i), w: 2.2, y0: TERRACE, y1: TERRACE + 5.2, depth: 0.7, fill: GLASS.door }
        : { x: x(i), w: 2.25, y0: TERRACE + 1.25, y1: TERRACE + 5.2, depth: 0.55, fill: GLASS.ground });
      else if (i === 0) ground.push({ x: x(i), w: 2.25, y0: TERRACE + 1.25, y1: TERRACE + 5.2, depth: 0.55, fill: GLASS.ground });
      else if (i > 3) for (const y of [0.9, 3.7]) ground.push({ x: x(i), w: 2.7, y0: TERRACE + y, y1: TERRACE + y + 1.3, depth: 0.35, fill: GLASS.row });
    }
    b.wall('stone', f, 0, f.len, DEEP, balcony[0], GRANITE, ground);

    const upper: Opening[] = [];
    for (const i of bays) {
      upper.push({ x: x(i), w: 1.9, y0: second[0], y1: second[1], depth: 0.35, fill: GLASS.second });
      // The niches next to the south-west corner are bricked up.
      const blind = main ? i === 0 : f === west && i < 3;
      upper.push({ x: x(i), w: 2.1, y0: hall[0], y1: hall[1], depth: blind ? 0.9 : 1.3, fill: blind ? 'brick' : GLASS.hall, shade: 0.6 });
    }
    b.wall('brick', f, 0, f.len, balcony[0], top - 0.2, BRICK, upper);

    b.ledge('stone', f, 0, f.len, hall[1] + 0.1, hall[1] + 0.24, 0, 0.07, PALE);
    for (let k = 0; k < n; k++) b.panel('decal', f, k * step, (k + 1) * step, cornice + 0.55, cornice + 1.45, 0.49, '#ffffff', 1, DECAL.frieze);

    // Two rows of bricked-up embrasures.
    for (const i of bays) for (const [dx, y, h] of [[0.5, 20.6, 0.9], [0, 18.8, 0.7]] as const) {
      const at = x(i) + dx * step;
      if (at > 0.5 && at < f.len - 0.5) b.panel('decal', f, at - 0.11, at + 0.11, TERRACE + y, TERRACE + y + h, 0.04, '#ffffff', 0.8, DECAL.slit);
    }
    for (const i of main ? [2, 8, 14] : [2]) b.panel('decal', f, x(i) - 1.5, x(i) + 1.5, balcony[0] + 0.35, balcony[1] - 0.1, 1.78, '#ffffff', 1, DECAL.emblem);
    if (!main) b.panel('decal', f, x(2) - 2.9, x(2) + 2.9, TERRACE + 1.4, TERRACE + 4.4, 0.06, '#ffffff', 1, DECAL.figures);
  }
  // Balcony slab with its solid stone front, cornice, balustrade, coping.
  b.band('stone', front, balcony[0], balcony[0] + 0.35, 1.7, 0, GRANITE, 'SEW');
  ring(b, front, balcony[0] + 0.35, balcony[1], 1.7, 0.25, PALE);
  b.band('stone', front, cornice, cornice + 0.5, 0.6, 0, PALE, 'SEW');
  ring(b, front, cornice + 0.5, cornice + 1.5, 0.45, 0.3, PALE);
  b.band('stone', front, top - 0.2, top, 0.06, 0.6, PALE);

  // Roof behind the parapet, green copper, with the low dark roof over the hall.
  const roof = top - 1.1, [u0, v0, , v1] = front;
  inside(b, front, roof, top - 0.2, 0.6);
  b.flat(front, roof, COPPER);
  const [a0, c0, a1, c1] = [u0 + 13.1, v0 + 8, u0 + 47.5, v1 - 2.2], eave = roof + 0.5, ridge = top - 0.05, am = (a0 + a1) / 2; // (S) outline, OSM
  b.quad('top', [a0, eave, c0], [am, ridge, c0], [am, ridge, c1], [a0, eave, c1], HALL_ROOF, [0, 0, 4, 9]);
  b.quad('top', [am, ridge, c0], [a1, eave, c0], [a1, eave, c1], [am, ridge, c1], HALL_ROOF, [0, 0, 4, 9]);
  for (const f of faces([a0, c0, a1, c1])) b.panel('stone', f, 0, f.len, roof, eave, 0, HALL_ROOF);
  b.quad('stone', [a0, eave, c0], [a1, eave, c0], [am, ridge, c0], [am, ridge, c0], HALL_ROOF, [0, 0, 1, 1]);
  b.post(4.5, 7, roof, top + 11.5, 0.11, '#c8ccca');

  hallvard(b, [13.5 * pitch, hall[1] + 0.9, 0]);
  harald(b, 10, hall[1] + 0.2); // (S) OSM places it 10 m from the corner

  b.block(front, DEEP, top);
}

/** St. Hallvard by Nic Schiøll: arms raised with the millstone and the arrows, a figure at his feet, reliefs at his sides. */
function hallvard(b: Builder, [u, y, v]: Point): void {
  const o = v - 0.75, c = BRONZE;
  b.ledge('stone', faces([0, 0, 1, 1])[0], u - 0.5, u + 0.5, y, y + 0.35, 0, 1.3, c);
  b.egg([u, y + 0.7, o], [0.8, 0.45, 0.45], c);
  b.egg([u + 0.65, y + 0.95, o], [0.3, 0.3, 0.3], c);
  b.tube([{ p: [u, y + 1.1, o], r: 0.85, r2: 0.45 }, { p: [u, y + 2.4, o], r: 0.68, r2: 0.42 }, { p: [u, y + 4.1, o], r: 0.6, r2: 0.4 }, { p: [u, y + 5.2, o], r: 0.8, r2: 0.42 }, { p: [u, y + 5.7, o], r: 0.3, r2: 0.28 }], c, 10);
  b.egg([u, y + 6.15, o - 0.08], [0.33, 0.45, 0.36], c);
  for (const s of [-1, 1]) b.tube([{ p: [u + s * 0.65, y + 5.2, o], r: 0.3 }, { p: [u + s * 1.15, y + 5.9, o], r: 0.24 }, { p: [u + s * 0.95, y + 7.3, o], r: 0.15 }], c, 6);
  hoop(b, [u + 0.3, y + 7.35, o], 0.72, 0.16, c);
  for (const s of [-0.12, 0, 0.12]) b.tube([{ p: [u - 0.95 + s, y + 6.9, o], r: 0.05 }, { p: [u - 0.95 + s * 2, y + 8.3, o], r: 0.05 }], c, 4);
  for (const s of [-1, 1]) {
    const x = u + s * 3.6;
    b.egg([x, y + 2, v - 0.3], [1.1, 0.5, 0.5], c);
    b.egg([x - 0.55, y + 2.6, v - 0.4], [0.35, 0.5, 0.35], c); b.egg([x + 0.45, y + 2.6, v - 0.4], [0.35, 0.5, 0.35], c);
    b.tube([{ p: [x - 1.1, y + 2.1, v - 0.4], r: 0.1 }, { p: [x + 1.1, y + 2.3, v - 0.4], r: 0.1 }], c, 4);
  }
}

/** Harald Hardråde on horseback by Anne Grimdalen: pale stone, on a bracket high on the west wall, riding south. */
function harald(b: Builder, v: number, y: number): void {
  const face = faces([0, 0, 1, 50])[3], x = 50 - v, c = MARBLE, o = -1.15;
  b.ledge('stone', face, x - 2.8, x + 2.8, y + 1, y + 1.5, 0, 2, c);
  for (const d of [-2.1, -0.7, 0.7, 2.1]) b.ledge('stone', face, x + d - 0.3, x + d + 0.3, y, y + 1, 0, 1.5, c);
  const g = y + 1.5, at = (d: number, h: number, out = 0): Point => [o - out, g + h, v - d]; // d counts forwards, to the south
  b.tube([{ p: at(-2, 2.15), r: 0.75, r2: 0.85 }, { p: at(-0.9, 2.2), r: 0.85, r2: 0.95 }, { p: at(0.6, 2.25), r: 0.85, r2: 0.95 }, { p: at(1.5, 2.5), r: 0.7, r2: 0.8 }], c, 10);
  b.tube([{ p: at(1.1, 2.6), r: 0.6, r2: 0.75 }, { p: at(1.75, 3.7), r: 0.42, r2: 0.55 }, { p: at(2, 4.35), r: 0.34, r2: 0.45 }], c, 8);
  b.tube([{ p: at(1.7, 4.5), r: 0.36, r2: 0.4 }, { p: at(2.9, 4.05), r: 0.22, r2: 0.24 }], c, 8);
  for (const d of [-1.9, -1.4, 1.1, 1.5]) b.tube([{ p: at(d, 0, d % 1 > 0.45 || d === -1.4 ? 0.35 : -0.35), r: 0.22 }, { p: at(d, 1.9, d % 1 > 0.45 || d === -1.4 ? 0.35 : -0.35), r: 0.34 }], c, 6);
  b.tube([{ p: at(-2.35, 2.6), r: 0.3 }, { p: at(-2.6, 0.6), r: 0.2 }], c, 6);
  // The cloak falls over the horse's flank.
  b.tube([{ p: at(-0.5, 0.9), r: 1.05, r2: 0.95 }, { p: at(-0.3, 2.6), r: 0.95, r2: 0.8 }, { p: at(-0.1, 4.4), r: 0.62, r2: 0.6 }, { p: at(-0.1, 4.8), r: 0.25 }], c, 8);
  b.egg(at(-0.05, 5.2), [0.36, 0.5, 0.36], c);
  b.egg(at(-0.05, 5.55), [0.4, 0.22, 0.4], c);
}

function tower(b: Builder, rect: Rect, side: 'west' | 'east'): void {
  const [south, east, north, west] = faces(rect), outer = side === 'west' ? west : east;
  const { top, line, loggia, offices, floor } = TOWER, lowest = loggia[0] - offices * floor;

  for (const f of [south, east, north, west]) {
    const openings: Opening[] = [], long = f === east || f === west;
    const bays = long ? TOWER.bays : 4, pitch = f.len / bays;
    const xs = Array.from({ length: bays }, (_, i) => (i + 0.5) * pitch);
    // Below this height another part of the building is in the way.
    const clear = (x: number) => (f === south ? FRONT.top + 0.6 : f === outer ? 0 : x < 13 && f === east || x > f.len - 13 && f === west ? LINK_TOP + 0.5 : ARCADE.top + 0.6);

    if (f === north) {
      const mid = f.len / 2;
      openings.push({ x: mid, w: 1.9, y0: COURT + 5.5, y1: top - 0.4, depth: 1.1 });
      for (const d of [-4.9, 4.9]) openings.push({ x: mid + d, w: 1.1, y0: loggia[0] + 0.4, y1: loggia[1], depth: 1.2, fill: GLASS.hall, shade: 0.6 });
      const back = -1.1;
      b.panel('glass', f, mid - 0.95, mid + 0.95, COURT + 5.5, COURT + 6, back, '#ffffff', 0.5, GLASS.dark);
      for (let y = COURT + 6; y < 46; y += 5) b.panel('glass', f, mid - 0.95, mid + 0.95, y, Math.min(46, y + 5), back, '#ffffff', 0.8, GLASS.strip);
      b.panel('stone', f, mid - 0.95, mid + 0.95, 46, top - 0.4, back, PALE);
      for (let y = 49; y < 66; y += 3.4) b.panel('glass', f, mid - 0.4, mid + 0.4, y, y + 2.4, back + 0.04, '#ffffff', 0.8, GLASS.strip);
      b.ledge('stone', f, mid - 0.95, mid + 0.95, 46, 46.5, -1.05, 0.15, PALE);
    } else {
      xs.forEach((x, i) => {
        openings.push({ x, w: 1.7, y0: loggia[0] + 0.1, y1: loggia[1], depth: 1.7, fill: GLASS.hall, shade: 0.55 });
        const slit = f === south && side === 'east' && i === 3;
        for (let k = 0; k < offices; k++) {
          const y = lowest + k * floor + 0.95;
          if (y < clear(x) || (slit && k < offices - 1)) continue;
          openings.push({ x, w: slit ? 0.7 : 1.65, y0: y, y1: y + 1.7, depth: 0.28, fill: slit ? GLASS.strip : GLASS.office });
        }
        // Base: a recessed technical floor, then windows in pairs.
        if (f === outer) {
          openings.push({ x, w: 2.3, y0: lowest - 2.2, y1: lowest - 1.2, depth: 0.5, fill: GLASS.dark });
          for (const y of [lowest - 5.4, lowest - 8.9]) openings.push({ x, w: 2.4, y0: y, y1: y + 1.9, depth: 0.3, fill: GLASS.row });
        }
      });
    }
    b.wall('brick', f, 0, f.len, DEEP, top - 0.25, BRICK, openings);

    // Zigzag courses, bricked-up embrasures, and the stone spouts in the crown.
    if (f !== north) xs.forEach((x, i) => {
      b.panel('decal', f, x - pitch / 2, x + pitch / 2, loggia[1] + 0.2, loggia[1] + 5, 0.04, '#ffffff', 0.9, DECAL.zigzag);
      if (f !== south || side === 'west') for (const y of [60.4, 63.6]) if ((i + (y > 62 ? 1 : 0)) % 2) b.panel('decal', f, x - 0.16, x + 0.16, y, y + 1.5, 0.05, '#ffffff', 1, DECAL.slit);
    });
    const spouts = long ? 6 : 3;
    for (let i = 0; i < spouts; i++) { const x = ((i + 0.5) / spouts) * f.len; if (f !== north || Math.abs(x - f.len / 2) > 2) b.ledge('stone', f, x - 0.22, x + 0.22, line + 0.5, top, 0, 0.12, PALE); }
    if (f === outer) { // low stone base towards the street
      b.ledge('stone', f, 0, f.len, DEEP, side === 'west' ? 7.4 : 6.2, 0, 0.12, GRANITE);
    }
    if (f === north) for (const s of [-1, 1]) { // the string courses stop at the slot
      const x0 = s < 0 ? 0 : f.len / 2 + 0.95, x1 = s < 0 ? f.len / 2 - 0.95 : f.len;
      b.ledge('stone', f, x0, x1, line, line + 0.22, 0, 0.1, PALE); b.ledge('stone', f, x0, x1, loggia[0] - 0.2, loggia[0] + 0.1, 0, 0.14, PALE);
    } else { b.ledge('stone', f, 0, f.len, line, line + 0.22, 0, 0.1, PALE); b.ledge('stone', f, 0, f.len, loggia[0] - 0.2, loggia[0] + 0.1, 0, 0.14, PALE); }
  }
  b.band('stone', rect, top - 0.25, top, 0.06, 0.5, PALE);
  inside(b, rect, top - 1.2, top - 0.25, 0.5);
  b.flat(rect, top - 1.2, ROOF);

  if (side === 'east') {
    b.panel('decal', south, CLOCK.x - CLOCK.d / 2, CLOCK.x + CLOCK.d / 2, CLOCK.y - CLOCK.d / 2, CLOCK.y + CLOCK.d / 2, 0.1, '#ffffff', 1.1, DECAL.clock);
    // Window strip in pale stone beside the clock, up through the crown.
    const x = south.len * 0.885;
    b.ledge('stone', south, x - 0.45, x + 0.45, loggia[1] + 1.2, top + 0.5, 0, 0.16, PALE);
    for (const y of [56.6, 60, 63.4]) b.panel('glass', south, x - 0.25, x + 0.25, y, y + 2.5, 0.2, '#ffffff', 0.9, GLASS.strip);
    // Balcony round the south-east corner.
    const [, v0, u1] = rect;
    b.box('stone', [u1 - 4.2, v0 - 1.3, u1 + 1.3, v0], loggia[0] - 0.25, loggia[0], GRANITE); b.box('stone', [u1, v0, u1 + 1.3, v0 + 3.4], loggia[0] - 0.25, loggia[0], GRANITE);
    const rail = '#2f3231';
    for (const y of [0.1, 0.55, 1.05]) {
      for (const r of [[u1 - 4.2, v0 - 1.3, u1 + 1.3, v0 - 1.24], [u1 + 1.24, v0 - 1.24, u1 + 1.3, v0 + 3.4]] as Rect[]) b.box('stone', r, loggia[0] + y, loggia[0] + y + 0.06, rail);
    }
    for (let i = 0; i <= 12; i++) b.box('stone', [u1 - 4.2 + i * 0.45, v0 - 1.3, u1 - 4.15 + i * 0.45, v0 - 1.25], loggia[0], loggia[0] + 1.1, rail);
    carillon(b);
  } else {
    // Mast on the middle of the south front, ending in a spire above the roof.
    const x = south.len / 2;
    b.ledge('stone', south, x - 0.42, x + 0.42, loggia[1] + 0.2, loggia[1] + 1.5, 0, 0.7, PALE);
    b.ledge('stone', south, x - 0.36, x + 0.36, loggia[1] + 1.5, 63.4, 0, 0.32, PALE);
    for (const y of [56.6, 60]) b.panel('glass', south, x - 0.2, x + 0.2, y, y + 2.6, 0.36, '#ffffff', 0.8, GLASS.strip);
    b.ledge('stone', south, x - 0.3, x + 0.3, 63.4, top + 2, 0, 0.5, '#8a867c');
    const p = b.at(south, x, 0, 0.25);
    b.tube([{ p: [p[0], top + 2, p[2]], r: 0.3 }, { p: [p[0], top + 5.2, p[2]], r: 0.1 }], '#8a867c', 6);
  }

  // Carved stone piers where the towers meet the banquet block.
  const s = side === 'west' ? -1 : 1, u = side === 'west' ? rect[0] : rect[2], v = rect[1] + 1.4;
  b.box('stone', s < 0 ? [u - 1, v - 1.4, u, v + 1.4] : [u, v - 1.4, u + 1, v + 1.4], DEEP, 22.5, MARBLE);
  figure(b, [u + s * 1.2, 14.2, v], 5, MARBLE, 0, 0.8);
  b.box('stone', s < 0 ? [u - 2, v - 1, u - 1, v + 1] : [u + 1, v - 1, u + 2, v + 1], 13.6, 14.2, MARBLE);

  b.block(rect, DEEP, top);
}

/** Copper and glass lattice with the 49 bells on the roof of the east tower. Outline (S) from OSM, height (P). */
function carillon(b: Builder): void {
  const base = TOWER.top - 1.2;
  for (const [u0, v0, u1, v1, h] of [[52.7, 71.2, 55.3, 79.6, 5.4], [52.7, 79.6, 55.3, 82.2, 3.7]] as const) {
    const top = TOWER.top + h;
    for (const f of faces([u0, v0, u1, v1])) {
      const n = Math.max(2, Math.round(f.len / 1.2)), rows = Math.round((top - base) / 1.1);
      for (let i = 0; i <= n; i++) b.ledge('stone', f, (i / n) * f.len - 0.09, (i / n) * f.len + 0.09, base, top, -0.18, 0, COPPER);
      for (let j = 1; j <= rows; j++) { const y = base + (j / rows) * (top - base); b.ledge('stone', f, 0, f.len, y - 0.16, y, -0.16, 0.03, COPPER, 0.95); }
    }
    b.flat([u0, v0, u1, v1], top, '#4f8676');
    // The bells hang in tiers inside.
    for (let v = v0 + 0.9; v < v1 - 0.6; v += 1.25) for (const [y, r] of [[1.6, 0.6], [3, 0.42], [4.3, 0.3]]) {
      if (base + y + 0.9 < top) b.tube([{ p: [54, base + y, v], r }, { p: [54, base + y + r, v], r: r * 0.7 }, { p: [54, base + y + r * 1.6, v], r: r * 0.4 }], '#7d6a45', 6);
    }
  }
  b.post(54, 73, TOWER.top + 5.4, TOWER.top + 10, 0.06, '#9aa39f', 4);
}

/** Between the towers: council chamber, main entrance and the astronomical clock, all facing the courtyard. */
function middle(b: Builder, rect: Rect): void {
  const [south, , north] = faces(rect), mid = north.len / 2, top = LINK_TOP;
  const row = (f: Face, y: number): Opening[] => Array.from({ length: 8 }, (_, i) => ({ x: (i + 0.5) * (f.len / 8), w: 1.65, y0: y, y1: y + 1.7, depth: 0.3, fill: GLASS.office }));
  b.wall('brick', south, 0, south.len, FRONT.top - 2, top - 0.2, BRICK, [...row(south, 33.6), ...row(south, 36.9)]);
  // The middle third is faced in stone and set between two narrow slots.
  const a = mid - 4.4, z = mid + 4.4;
  b.wall('brick', north, 0, a, DEEP, top - 0.2, BRICK);
  b.wall('brick', north, z, north.len, DEEP, top - 0.2, BRICK);
  b.wall('brick', north, a, z, DEEP, top - 0.2, BRICK, [{ x: mid, w: 8.8, y0: COURT, y1: top - 0.2, depth: 1.45, fill: 'brick', shade: 0.45 }]);
  b.wall('stone', { ...north, v: north.v - 0.35 }, a + 0.35, z - 0.35, COURT, top - 1.2, GRANITE, [
    { x: mid, w: 6, y0: COURT + 7.6, y1: COURT + 20, depth: 0.5, fill: GLASS.council },
    { x: mid, w: 4.4, y0: COURT + 0.6, y1: COURT + 5.4, depth: 1, fill: GLASS.portal },
  ]);
  b.box('stone', [north.u - z, rect[3] - 0.6, north.u - a, rect[3] - 0.35], top - 1.2, top - 0.2, GRANITE);
  for (const x of [-3.55, -3.05, 3.05, 3.55]) b.ledge('stone', north, mid + x - 0.14, mid + x + 0.14, COURT + 5.8, top - 1.2, -0.35, 0, PALE);
  b.ledge('stone', north, mid - 3, mid + 3, COURT + 5.6, COURT + 7.2, -0.35, 0.1, GOLD, 0.9); // gilt relief over the doors
  // Oslopiken by Joseph Grimeland, above the window.
  b.ledge('stone', north, mid - 0.8, mid + 0.8, COURT + 20.9, COURT + 21.6, -0.35, 0.5, PALE);
  figure(b, [north.u - mid, COURT + 21.6, rect[3] + 0.15], 4.6, BRONZE, 1);

  const x = north.u - ASTRO.u, r = ASTRO.d / 2;
  hoop(b, [ASTRO.u, ASTRO.y, rect[3] + 0.06], r + 0.12, 0.17, PALE, 28);
  b.panel('decal', north, x - r, x + r, ASTRO.y - r, ASTRO.y + r, 0.12, '#ffffff', 1, DECAL.astro);

  b.band('stone', rect, top - 0.2, top, 0.05, 0.5, PALE, 'SN');
  for (const f of [south, north]) b.panel('brick', turned(f, 0.5), 0, f.len, top - 1, top - 0.2, 0, BRICK, 0.8);
  b.flat(rect, top - 1, ROOF);
  for (let i = 0; i < 3; i++) b.box('stone', [rect[0] + 3.9 + i * 0.5, rect[3] - 0.2, rect[2] - 3.9 - i * 0.5, rect[3] + 5.6 - i * 0.45], COURT - 0.3, COURT + 0.2 * (i + 1), GRANITE, 1, false);
  b.block(rect, DEEP, top);
}

/** Borggården: paved court on a podium, arcades on three sides, the swan fountain, and stairs and ramp down to Fridtjof Nansens plass. */
function court(b: Builder, { link }: Plan): void {
  const [w, , e, n0] = link, end = 106.1, { top, beam, pitch } = ARCADE; // (S) outline of the arcades from OSM
  b.box('stone', [11.7, n0, 48.7, end], DEEP, COURT, GRANITE, 0.9, false);

  for (const s of [-1, 1]) {
    const R = (x0: number, v0: number, x1: number, v1: number): Rect => (s < 0 ? [w + x0, v0, w + x1, v1] : [e - x1, v0, e - x0, v1]);
    const inner = s < 0 ? 1 : 3; // index of the face that looks into the court
    const wing = R(0, n0, 3.8, end), room = R(-3.1, 98.5, 0, end), turn = R(3.8, n0, 9, n0 + 3.4);
    // Brick band over the columns, with a roof behind it.
    for (const rect of [wing, room, turn]) {
      for (const f of faces(rect)) b.panel('brick', f, 0, f.len, beam, top - 0.15, 0, BRICK);
      b.quad('stone', [rect[0], beam, rect[3]], [rect[2], beam, rect[3]], [rect[2], beam, rect[1]], [rect[0], beam, rect[1]], PALE, [0, 0, 1, 4], 0.45);
      b.band('stone', rect, top - 0.15, top, 0, 0.35, PALE);
      b.flat(rect, top - 0.1, ROOF);
      b.block(rect, beam, top);
    }
    b.ledge('stone', faces(wing)[inner], 0, wing[3] - wing[1], beam - 0.02, beam + 0.28, 0, 0.08, GRANITE);
    // Granite columns, oblong in section.
    for (let v = n0 + 3.4; v < end - 4; v += pitch) { const c = R(3.0, v, 3.75, v + 0.95); b.box('stone', c, COURT, beam, GRANITE, 1, false); }
    for (const x of [4.6, 8.2]) b.box('stone', R(x, n0 + 2.6, x + 0.8, n0 + 3.35), COURT, beam, GRANITE, 1, false);
    // Back wall north of the tower, and the end room with its portal.
    const back = R(-0.3, 82.3, 0, 98.5);
    b.box('brick', back, DEEP, top - 0.15, BRICK, 1, false);
    const portal: Opening = { x: 3.45, w: 3.4, y0: COURT, y1: COURT + 4.2, depth: 0.5 };
    const [a, c] = [Math.min(room[0], wing[0]), Math.max(room[2], wing[2])];
    b.wall('brick', { u: c, v: end, du: -1, dv: 0, len: c - a }, 0, c - a, DEEP, beam, BRICK, [portal]);
    b.wall('brick', faces(room)[s < 0 ? 3 : 1], 0, end - 98.5, DEEP, beam, BRICK);
    b.wall('brick', faces(room)[0], 0, 3.1, DEEP, beam, BRICK);
    for (const d of [-1.95, 1.95]) b.box('stone', [(a + c) / 2 + d - 0.25, end - 0.02, (a + c) / 2 + d + 0.25, end + 0.15], COURT - 0.2, COURT + 4.4, GRANITE);
    b.box('stone', [(a + c) / 2 - 2.2, end - 0.02, (a + c) / 2 + 2.2, end + 0.15], COURT + 4.4, COURT + 4.8, GRANITE);
    figure(b, [(a + c) / 2, COURT + 5, end + 0.3], 2.1, MARBLE, 2);
    b.block(R(-0.3, 82.3, 0, end), DEEP, top); b.block(R(3, n0 + 3.4, 3.8, end), DEEP, top);

    // Yggdrasilfrisen by Dagfin Werenskiold: eight painted wooden reliefs on each side, 2.3 x 2.2 m.
    const wall = faces(s < 0 ? [w - 1, n0, w, 98.5] : [e, n0, e + 1, 98.5])[inner];
    for (let i = 0; i < 8; i++) { const x = 5.3 + i * pitch; b.panel('decal', wall, x - 1.15, x + 1.15, COURT + 1.2, COURT + 3.4, 0.06, '#ffffff', 0.9, DECAL.relief); }

    for (let i = 0; i < 5; i++) { const m = R(4.6, 0, 4.6, 0)[0]; b.post(m, n0 + 9 + i * 8, COURT, COURT + 13, 0.08, '#7f938c', 5); }
  }

  // Swan fountain by Dyre Vaa. Basin outline (S) from OSM.
  const [u, v] = [30.45, 92.55], water = '#3f5658';
  for (const [r, y, h] of [[3.35, 0, 0.75], [1.9, 0, 1.25]]) { b.tube([{ p: [u, COURT, v], r }, { p: [u, COURT + y + h, v], r }], GRANITE, 8, Math.PI / 8); b.tube([{ p: [u, COURT + h, v], r: r - 0.3 }, { p: [u, COURT + h + 0.03, v], r: r - 0.3 }], water, 8, Math.PI / 8); }
  b.tube([{ p: [u, COURT, v], r: 0.75 }, { p: [u, COURT + 3.3, v], r: 0.6 }, { p: [u, COURT + 3.5, v], r: 0.85 }], GRANITE, 8);
  const s0 = COURT + 4.1;
  b.egg([u, s0, v], [0.55, 0.5, 1.1], BRONZE, 0, 10);
  b.tube([{ p: [u, s0 + 0.2, v + 0.9], r: 0.26 }, { p: [u, s0 + 0.9, v + 1.15], r: 0.16 }, { p: [u, s0 + 1.6, v + 0.8], r: 0.12 }, { p: [u, s0 + 1.95, v + 1.05], r: 0.14 }, { p: [u, s0 + 1.85, v + 1.5], r: 0.05 }], BRONZE, 6);
  for (const s of [-1, 1]) b.tube([{ p: [u + s * 0.35, s0 + 0.2, v + 0.2], r: 0.12, r2: 0.5 }, { p: [u + s * 1.2, s0 + 1.1, v - 0.3], r: 0.1, r2: 0.6 }, { p: [u + s * 1.7, s0 + 0.9, v - 1], r: 0.04, r2: 0.3 }], BRONZE, 6, Math.PI / 2);

  // Stairs on both sides of a ramp, 24 m long (S, OSM). The real foot is at 6.4, but the game's ground comes
  // from a 50 m grid and lies higher here, so this is where the two meet.
  const foot = 7.5, far = end + 24.5, steps = 23;
  for (const [x0, x1] of [[13.1, 20], [40.5, 47.6]]) for (let i = 0; i < steps; i++) {
    const v0 = end + (i / steps) * 24.5;
    b.box('stone', [x0, v0, x1, v0 + 24.5 / steps], i ? DEEP + 4 : DEEP, COURT - ((i + 1) / (steps + 1)) * (COURT - foot), GRANITE, 0.95 + 0.05 * (i % 2), false);
  }
  b.quad('top', [20, COURT, end], [40.5, COURT, end], [40.5, foot, far], [20, foot, far], '#8f8b84', [0, 0, 5, 6]);
  for (const [x0, x1] of [[12.3, 13.1], [47.6, 48.4], [19.8, 20.2], [40.3, 40.7]]) for (let i = 0; i < 6; i++) {
    const v0 = end + i * 4.1, y = COURT - (i / 6) * (COURT - foot);
    b.box('stone', [x0, v0, x1, v0 + 4.1], DEEP + 4, y + (x1 - x0 > 0.5 ? 0.9 : 0.15), PALE, 1, false);
  }
  // Cascade down the middle of the ramp.
  for (let i = 0; i < 4; i++) { const y = COURT + 0.5 - i * 0.75, v0 = end - 2 + i * 4; b.box('stone', [27.4, v0, 33.5, v0 + 4], y - 3, y, GRANITE, 1, false); b.flat([27.8, v0 + 0.3, 33.1, v0 + 3.7], y + 0.02, water); }
  b.block([11.7, n0, 48.7, end], DEEP, COURT);
}

/** Terrace along the fjord front with wide steps down to the square, and Per Palle Storm's six craftsmen. */
function terrace(b: Builder, front: Rect): void {
  const u0 = -5, u1 = front[2] + 1.2, edge = -8.8, steps = 7;
  b.box('stone', [u0, edge, u1, 0], DEEP, TERRACE, '#b3aea3', 1, false);
  for (let i = 1; i <= steps; i++) b.box('stone', [u0 - i * 0.2, edge - i * 0.4, u1 + i * 0.2, 0], DEEP, TERRACE - i * 0.17, '#aca79c', i % 2 ? 0.93 : 1, false);
  [4, 13, 22, 39, 48, 57].forEach((u, i) => { // (S) OSM
    b.box('stone', [u - 0.6, -8.5, u + 0.6, -7.3], TERRACE, TERRACE + 1.1, GRANITE);
    figure(b, [u, TERRACE + 1.1, -7.9], 2.1, '#6b7d73', i % 3);
    b.tube([{ p: [u + 0.5, TERRACE + 1.1, -8.1], r: 0.06 }, { p: [u + 0.62, TERRACE + 2.7 + noise(i) * 0.5, -8.1], r: 0.06 }], '#6b7d73', 4); // a tool in the hand
  });
  // Doorsteps, and the sculpture on its block by the east wall.
  b.box('stone', [6.8 * front[2] / 17, -1.4, 10.2 * front[2] / 17, 0], TERRACE, TERRACE + 0.16, GRANITE);
  b.box('stone', [front[2] + 0.1, 6.6, front[2] + 2.2, 9.4], DEEP, 5.2, GRANITE);
  for (const d of [-0.8, 0, 0.8]) figure(b, [front[2] + 1.2, 5.2, 8 + d], d ? 2.6 : 2.9, MARBLE, 2);
}

/** A ring standing upright, facing north or south. */
function hoop(b: Builder, [u, y, v]: Point, r: number, thick: number, css: string, n = 12): void {
  b.tube(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return { p: [u + Math.cos(a) * r, y + Math.sin(a) * r, v] as Point, r: thick }; }), css, 5, Math.PI / 2);
}

/** A thin upright screen that runs `out` metres outside a rectangle, on its south, east and west sides. */
function ring(b: Builder, [u0, v0, u1, v1]: Rect, y0: number, y1: number, out: number, thick: number, css: string): void {
  b.box('stone', [u0 - out, v0 - out, u1 + out, v0 - out + thick], y0, y1, css, 1, false);
  b.box('stone', [u0 - out, v0 - out + thick, u0 - out + thick, v1], y0, y1, css, 1, false);
  b.box('stone', [u1 + out - thick, v0 - out + thick, u1 + out, v1], y0, y1, css, 1, false);
}

/** The inner sides of a roof parapet. */
function inside(b: Builder, rect: Rect, y0: number, y1: number, thick: number): void {
  for (const f of faces(rect)) b.panel('brick', turned(f, thick), 0, f.len, y0, y1, 0, BRICK, 0.8);
}
