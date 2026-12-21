/**
 * Geometry of the MX3000. Sizes are in plan.ts and the shape of the ends in nose.ts; colours, windows, lamps and what is on the
 * roof and under the floor are judged from photographs. The rear car is the front one turned round, as on the real train, and
 * each car is one mesh for each of the SL18's materials, so the whole unit costs about as much to draw as two trams.
 *
 * Painted as Ruter has them: light silver-grey with dark window frames, grey doors, and a black front. No pantograph: it takes
 * its power from a third rail, through the shoes on its bogies.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Built, Model } from '../kinds';
import type { Lamps } from '../lights';
import { Mesher, at } from '../mesh';
import { SIGN } from '../signs';
import { bellows, decal, dot, face, finish, leaf, model, parts, poles, stick, wall, widthAt, type Parts, type Skin } from '../old/body';
import { SEAT_DEPTH, type Seat } from '../plan';
import { shell } from '../old/shell';
import { DESK } from './desk';
import { BESIDE, BLACK, CAB_WALL, CENTRE, DISPLAY, HEAD, LAMP, MARKER, NOSE, PANE, PANEL, ROOF, ROWS, SCREEN, SIDE, SILL, SKIRT } from './nose';
import { AXLE, BOGIES, CAB, CEILING, DOORS, FLOOR, HALF, LENGTH, MX3000, SECTIONS } from './plan';

const C = {
  body: '#dfe2e1', roof: '#b9bebf', skirt: '#585d61', black: '#17191b', rubber: '#121415', door: '#8b9093', doorIn: '#d9d3c2', lamp: '#e9ecec', lens: '#fbf7e6', red: '#8a1c16',
  under: '#2a2d30', frame: '#34383b', wheel: '#55595c', shoe: '#6f6a5c', box: '#a7acae',
  wall: '#e9eae6', low: '#d6d8d4', ceiling: '#eef0ee', floor: '#6c7072', tread: '#5d6163', edge: '#e2b81c', cloth: '#3a404c', shell: '#b9bdc0', fold: '#2b2e31', groove: '#141618',
};
/** How far out the skirt may be, so far from the end of a car. */
export const narrow = (e: number): number => 1.31 - Math.max(0, 2.05 - e) * 0.29;
const inside = (v: number, [a, b]: readonly [number, number], by = 0) => v > a - by && v < b + by;
/** Below the skirt, the dark grey of the underframe; above the cant, the roof. */
const outside = (y: number): string => (y < SKIRT ? C.skirt : y > ROOF ? C.roof : C.body);

function end(p: Parts, on: THREE.Matrix4): void {
  const last = NOSE.reach.at(-1)!, corner = (y: number) => BLACK.s - Math.max(0, y - 3.24) * 1.6; // the black is rounded off at its top corners
  const colour = (s: number, y: number): Skin => {
    const a = Math.abs(s);
    if (a < CENTRE.s && inside(y, CENTRE.y)) return 'glass';
    if (inside(a, SCREEN.s) && inside(y, SCREEN.y)) return 'glass';
    if (a < corner(y) && inside(y, BLACK.y)) return C.black;
    if (inside(a, BESIDE.s) && inside(y, BESIDE.y)) return 'glass';
    if (inside(a, BESIDE.s, 0.04) && inside(y, BESIDE.y, 0.04)) return C.rubber;
    return y < SKIRT && a < 1.3 ? C.under : outside(y);
  };
  const half = [0, 0.2, CENTRE.s, (CENTRE.s + SCREEN.s[0]) / 2, ...SCREEN.s, ...LAMP.s, BLACK.s, ...NOSE.reach.slice(4), BLACK.s - 0.16, ...BESIDE.s.flatMap((v) => [v - 0.04, v, v + 0.04])].filter((s) => s <= last);
  face(p, NOSE, on, [...half, ...half.map((s) => -s)], colour);
  // The display over the glass, the number below it, and the outline of the lower half of the centre panel in the white.
  decal(p.signs, NOSE, on, [-DISPLAY.s, DISPLAY.s], DISPLAY.y, SIGN.front, 0.006);
  decal(p.signs, NOSE, on, [-0.42, -0.04], [1.3, 1.44], SIGN.fleet, 0.006);
  for (const s of [-PANEL.s, PANEL.s]) stick(p.paint, NOSE, on, s, (PANEL.y[0] + PANEL.y[1]) / 2, [0.012, PANEL.y[1] - PANEL.y[0], 0.006], C.black, 0.002);
  stick(p.paint, NOSE, on, 0, PANEL.y[0], [PANEL.s * 2, 0.012, 0.006], C.black, 0.002);
  // Headlamps swept in at the lower corners of the black, white in a pale rim, and the tail lamp at the outer end of each.
  for (const e of [-1, 1]) {
    const mid = (LAMP.s[0] + LAMP.s[1]) / 2, y = (LAMP.y[0] + LAMP.y[1]) / 2;
    stick(p.paint, NOSE, on, e * mid, y, [LAMP.s[1] - LAMP.s[0], LAMP.y[1] - LAMP.y[0], 0.012], C.lamp, 0.004);
    stick(p.lit, NOSE, on, e * (mid - 0.04), y, [0.26, 0.08, 0.004], C.lens, 0.012); stick(p.paint, NOSE, on, e * (LAMP.s[1] - 0.05), y, [0.06, 0.07, 0.004], C.red, 0.012);
    dot(p.paint, NOSE, on, e * MARKER.s, MARKER.y, 0.04, C.lamp, 0.01); dot(p.lit, NOSE, on, e * MARKER.s, MARKER.y, 0.03, C.lens, 0.014);
  }
  // The anticlimber across the foot, and the coupler sticking out under it.
  stick(p.paint, NOSE, on, 0, 0.9, [1.7, 0.12, 0.1], C.under, 0.02);
  p.paint.add(new THREE.BoxGeometry(0.34, 0.26, 0.5), C.under, on.clone().multiply(at(0, 0.7, 0.2))).add(new THREE.BoxGeometry(0.26, 0.2, 0.12), C.black, on.clone().multiply(at(0, 0.7, -0.08)));
  // Wipers at rest at the foot of the panes. The cab has its own that move.
  const v = (s: number, y: number, out: number) => NOSE.skin(s, y, out).applyMatrix4(on).toArray() as [number, number, number];
  for (const [a, b] of [[0.24, -0.3], [0.62, 1.0], [-0.62, -1.0]]) p.paint.rod(v(a, SCREEN.y[0] - 0.04, 0.03), v(b, SCREEN.y[0] + 0.5, 0.03), 0.011, C.black, 5);
}

/** The windows of a car: one between an end and the nearest door, and two between doors. Each as from and to, back from the nose. */
function panes(i: number): (readonly [number, number])[] {
  const { from, to } = SECTIONS[i], doors = DOORS.filter((d) => d.section === i), out: (readonly [number, number])[] = [];
  const stops = [...(i === 0 ? [] : [[from, from + 0.15]]), ...doors.map((d) => [d.d - d.leaf, d.d + d.leaf]), ...(i === 2 ? [] : [[to - 0.15, to]])];
  for (let k = 1; k < stops.length; k++) {
    const a = stops[k - 1][1] + 0.22, b = stops[k][0] - 0.22, two = b - a > 3;
    if (two) out.push([a, (a + b) / 2 - 0.05], [(a + b) / 2 + 0.05, b]); else out.push([a, b]);
  }
  return out;
}

function section(i: 0 | 1): Parts {
  const p = parts(), { from, to, centre } = SECTIONS[i], z = (d: number) => d - centre, doors = DOORS.filter((d) => d.section === i), glass = panes(i);
  const door = (d: number, by = 0) => doors.find((q) => Math.abs(q.d - d) < q.leaf + by);
  wall(p, {
    rows: SIDE, half: HALF, z, from: i ? from : CAB_WALL, to, caps: i ? [from, to] : [to],
    marks: () => [...glass.flatMap(([a, b]) => [a - 0.04, a, b, b + 0.04]), ...doors.flatMap(({ d, leaf }) => [d - leaf - 0.05, d - leaf, d + leaf, d + leaf + 0.05])],
    colour: (_, d, y) => {
      const q = door(d, 0.05);
      if (q && inside(y, [SILL, HEAD])) return Math.abs(q.d - d) < q.leaf ? 'hole' : C.rubber;
      if (q && inside(y, [HEAD, ROOF])) return C.door; // the door's grey goes on up to the roof
      if (glass.some((g) => inside(d, g)) && inside(y, PANE)) return 'glass';
      if (glass.some((g) => inside(d, g, 0.04)) && inside(y, PANE, 0.04)) return C.rubber;
      return outside(y);
    },
    lining: (_, y) => (y < FLOOR - 0.05 || y > CEILING ? undefined : y < PANE[0] ? C.low : C.wall),
  });
  // In a curve the ends of a car swing out over a platform at the height of the trams': there the skirt draws in. Not the shoes.
  const long = (to - from) / 2;
  if (!i) end(p, at(0, 0, z(0)));
  p.paint.bend((v) => { if (v.y > 0.19 && v.y < SKIRT - 0.02) v.x = Math.sign(v.x) * Math.min(Math.abs(v.x), narrow(long - Math.abs(v.z))); });

  // Inside: the floor, level through the doorways as at the metro's high platforms (steps down showed below the doors from
  // outside); the ceiling, with a line of light along each side.
  const start = i ? from : CAB, n = new THREE.Vector3(0, 1, 0), level = (x0: number, x1: number, a: number, b: number, y: number, hex: string) => { for (const q of [[x0, a], [x0, b], [x1, b], [x0, a], [x1, b], [x1, a]]) p.lit.vertex(new THREE.Vector3(q[0], y, z(q[1])), n, hex); };
  level(-(HALF - 0.06), HALF - 0.06, start, to, FLOOR, C.floor);
  p.lit.box(HALF * 2 - 0.14, 0.03, to - start, C.ceiling, 0, CEILING + 0.015, z((start + to) / 2));
  for (const s of [1, -1]) p.lit.box(0.16, 0.03, to - start - 0.6, '#ffffff', s * 0.7, CEILING - 0.015, z((start + to) / 2)).box(0.04, 0.2, to - start - 0.4, '#d2d5d3', s * 0.95, CEILING - 0.1, z((start + to) / 2));
  for (const s of MX3000.seats) if (s.section === i && Math.abs(s.x) > 0.9) pair(p.lit, s);
  poles(p.lit, MX3000, i, CEILING);
  for (const { d, leaf } of doors) for (const s of [1, -1]) {
    // A glass screen at the end of the seats by each door, and a yellow line along the threshold.
    for (const e of [-1, 1]) p.lit.box(0.95, 0.85, 0.025, '#aeb7bb', s * 0.98, FLOOR + 0.75, z(d + e * (leaf + 0.16)));
    p.lit.box(0.06, 0.012, leaf * 2, C.edge, s * (HALF - 0.05), FLOOR + 0.006, z(d)).box(0.14, 0.08, leaf * 2 + 0.1, C.low, s * (HALF - 0.1), HEAD + 0.03, z(d));
  }
  if (!i) p.lit.box(HALF * 2 - 0.1, CEILING - FLOOR, 0.05, C.wall, 0, (CEILING + FLOOR) / 2, z(CAB)).box(0.66, 1.95, 0.012, '#8d9295', 0, FLOOR + 0.98, z(CAB) + 0.03); // the back of the cab, and its door

  // Underneath: bogies with their shoes, and boxes of gear between them. On the roof, the covers of the air conditioning.
  for (const b of BOGIES) if (b > from && b < to) bogie(p.paint, z(b), Math.sign(centre - b));
  for (const [a, b, w] of [[from + 4.4, centre - 1.2, 1.9], [centre + 1.2, to - 4.4, 1.9], [centre - 0.9, centre + 0.9, 1.2]] as const) p.paint.box(w, 0.42, b - a, C.under, 0, 0.66, z((a + b) / 2));
  p.paint.box(2.3, 0.12, long * 2 - 4.2, C.under, 0, 0.92, z(centre));
  for (const d of i ? [from + 2.4, to - 2.4] : [CAB_WALL + 1.6, to - 2.4]) p.paint.add(new RoundedBoxGeometry(1.8, 0.2, 2.6, 1, 0.07), C.box, at(0, 3.64, z(d)));
  // The side displays, by the first door of an end car.
  if (!i) for (const s of [1, -1]) p.signs.face(0.95, 0.158, at(s * (HALF * widthAt(ROWS, 3.17) + 0.012), 3.17, z(s > 0 ? 6.1 : 5.9), 0, (s * Math.PI) / 2), SIGN.side);
  return p;
}

/** Two seats side by side as one, hung on the wall: a cushion, a back and the grey shell behind it. Cheaper than two of the old trams'. */
function pair(lit: Mesher, { x, z, facing }: Seat): void {
  const mid = Math.sign(x) * 0.86, lean = -facing * 0.12, back = z - facing * 0.22;
  lit.box(0.94, 0.08, SEAT_DEPTH, C.cloth, mid, FLOOR + 0.45, z).box(0.93, 0.6, 0.06, C.cloth, mid, FLOOR + 0.78, back + facing * 0.012, lean).box(0.94, 0.62, 0.03, C.shell, mid, FLOOR + 0.78, back - facing * 0.026, lean);
}

/** Wheels, frame and springs of a bogie, and a shoe on either side for the third rail, on the end of the bogie `inwards` of it. */
function bogie(to: Mesher, z: number, inwards: number): void {
  for (const a of [-AXLE, AXLE]) {
    to.add(new THREE.CylinderGeometry(0.08, 0.08, 1.7, 6), C.under, at(0, 0.42, z + a, 0, 0, Math.PI / 2));
    for (const s of [1, -1]) to.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14), C.wheel, at(s * 0.76, 0.42, z + a, 0, 0, Math.PI / 2)).add(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8), C.frame, at(s * 0.98, 0.42, z + a, 0, 0, Math.PI / 2));
  }
  for (const s of [1, -1]) {
    to.box(0.14, 0.24, 2.9, C.frame, s * 0.98, 0.62, z).box(0.12, 0.12, 0.7, C.frame, s * 0.98, 0.42, z);
    to.add(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8), '#24272a', at(s * 0.98, 0.84, z - 0.5)).add(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8), '#24272a', at(s * 0.98, 0.84, z + 0.5));
    // The shoe on its beam, reaching out from the frame and down to the rail beside the track.
    const e = z + inwards * 1.6;
    to.box(0.1, 0.08, 0.9, C.frame, s * 1.12, 0.36, e).rod([s * 1.12, 0.33, e], [s * 1.25, 0.21, e], 0.025, C.frame, 6).box(0.3, 0.04, 0.34, C.shoe, s * 1.3, 0.16, e);
  }
  to.box(1.5, 0.16, 0.6, C.frame, 0, 0.62, z);
}

const FRONT = new THREE.Matrix4(), REAR = at(0, 0, LENGTH, 0, Math.PI);
const lens = (on: THREE.Matrix4, hex: string, w: number) => (m: Mesher) => { for (const e of [-1, 1]) stick(m, NOSE, on, e * ((LAMP.s[0] + LAMP.s[1]) / 2 - 0.04), (LAMP.y[0] + LAMP.y[1]) / 2, [w, 0.085, 0.004], hex, 0.018); };
export const LAMPS: Lamps = {
  low: [[0, lens(FRONT, '#fff3cf', 0.26)]], high: [[0, (m) => { lens(FRONT, '#ffffff', 0.3)(m); for (const e of [-1, 1]) dot(m, NOSE, FRONT, e * MARKER.s, MARKER.y, 0.034, '#ffffff', 0.02); }]],
  brake: [[2, (m) => { for (const e of [-1, 1]) stick(m, NOSE, REAR, e * (LAMP.s[1] - 0.05), (LAMP.y[0] + LAMP.y[1]) / 2, [0.07, 0.08, 0.004], '#ff2a1c', 0.018); }]],
  // A metro train has no indicators.
  turn: [[], []],
};
export const flash = (): THREE.Matrix4[] => [-1, 1].map((e) => NOSE.frame(e * ((LAMP.s[0] + LAMP.s[1]) / 2), (LAMP.y[0] + LAMP.y[1]) / 2, 0.04));

let made: Model | undefined;
export function build(): Model {
  if (made) return made;
  const ends = finish(section(0), (z) => z < CAB_WALL - SECTIONS[0].centre), rear: Built = { ...ends, turned: true };
  const door = { sill: SILL + 0.01, head: HEAD - 0.01, pane: [1.5, 2.86] as const, rim: 0.2, hex: C.door, edge: C.rubber, inner: C.doorIn };
  return made = model([ends, finish(section(1)), rear], bellows(MX3000, ROWS.filter(([y]) => y > SKIRT - 0.05), CEILING, { fold: C.fold, groove: C.groove, floor: C.floor }), [leaf(-1, ROWS, HALF, door), leaf(1, ROWS, HALF, door)], shell(DESK));
}
