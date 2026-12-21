/**
 * Geometry of the MX3000. Sizes are in plan.ts and the shape of the ends in nose.ts; colours, windows, lamps and what is on the
 * roof and under the floor are judged from photographs. The rear car is the front one turned round, as on the real train, and
 * each car is one mesh for each of the SL18's materials, so the whole unit costs about as much to draw as two trams.
 *
 * Two coats of paint: Ruter's, silver grey with a darker band for the windows and doors, a dark lower stripe and a white cap
 * round a charcoal front; and the first one, white with a dark grey band, grey doors, a black front and a yellow coupler.
 * No pantograph: it takes its power from a third rail, through the shoes on its bogies.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Built, Model } from '../kinds';
import type { Lamps } from '../lights';
import { Mesher, at } from '../mesh';
import { SIGN } from '../signs';
import { bellows, decal, dot, face, finish, leaf, model, parts, poles, wall, widthAt, type Parts, type Skin } from '../old/body';
import { SEAT_DEPTH, type Seat } from '../plan';
import { indoors } from '../../shade/dark';
import { sl18 } from '../sl18';
import { cabShell } from './cab';
import { DESK } from './desk';
import { BAND, BESIDE, CAB_WALL, CAP, CENTRE, CHIN, DISPLAY, DOOR, HEAD, LAMP, MARKER, MASK, NOSE, PANE, ROOF, ROWS, SCREEN, SIDE, SILL, SKIRT, STRIP, WEDGE, slant } from './nose';
import { SUN } from './layout';
import { AXLE, BOGIES, CAB, CEILING, DOORS, FLOOR, HALF, LENGTH, MX3000, SECTIONS } from './plan';

const C = {
  glass: '#0f1316', rubber: '#121415', doorIn: '#d9d3c2', lamp: '#e9ecec', lens: '#fbf7e6', under: '#2a2d30', wheel: '#55595c', shoe: '#6f6a5c',
  wall: '#e9eae6', low: '#d6d8d4', ceiling: '#eef0ee', floor: '#6c7072', edge: '#e2b81c', cloth: '#3a404c', shell: '#b9bdc0',
};
const RUTER = {
  body: '#aaafb2', roof: '#909598', band: '#5d6368', door: '#686e73', skirt: '#4b5054', cap: '#e4e6e5', mask: '#474d53', outline: '#1d2023', housing: '#d2d6d8',
  strip: '#e6eaec', coupler: '#2b2e31', frame: '#6b7074', box: '#8b9194', fold: '#999ea1', groove: '#7a7f83',
};
type Coat = typeof RUTER;
/** How far out the skirt may be, so far from the end of a car. */
export const narrow = (e: number): number => 1.31 - Math.max(0, 2.05 - e) * 0.29;
const inside = (v: number, [a, b]: readonly [number, number], by = 0) => v > a - by && v < b + by;
/** The sides by height: the skirt, the body, the band of windows and the roof. */
const outside = (K: Coat, y: number): string => (y < SKIRT ? K.skirt : y > ROOF ? K.roof : inside(y, BAND) ? K.band : K.body);

/** A patch lying on an end, from `s0` to `s1` round it and between two heights that change with s. */
function patch(to: Mesher, on: THREE.Matrix4, [s0, s1]: readonly [number, number], low: (a: number) => number, high: (a: number) => number, hex: string, out: number): void {
  const ss = Array.from({ length: 5 }, (_, i) => s0 + ((s1 - s0) * i) / 4);
  to.sheet([low, high].map((f) => ss.map((s) => NOSE.skin(s, f(Math.abs(s)), out).applyMatrix4(on))), hex);
}
/** The wedges either side, or their slanted top edge only. */
const wedges = (to: Mesher, on: THREE.Matrix4, hex: string, out: number, edge = false): void => {
  for (const e of [-1, 1]) patch(to, on, e < 0 ? [-MASK.s, -WEDGE.s] : [WEDGE.s, MASK.s], edge ? (a) => slant(a) - 0.045 : () => MASK.y[0], edge ? (a) => slant(a) + 0.004 : slant, hex, out);
};

function end(p: Parts, on: THREE.Matrix4, K: Coat): void {
  const last = NOSE.reach.at(-1)!, corner = (y: number) => MASK.s - Math.max(0, y - 3.3) * 1.6; // the mask is rounded off at its top corners
  const seams = [NOSE.round(0.82), NOSE.round(1.74)]; // the cab door
  const colour = (s: number, y: number): Skin => {
    const a = Math.abs(s);
    if (a < CENTRE.s && inside(y, CENTRE.y)) return 'glass';
    if (inside(a, SCREEN.s) && inside(y, SCREEN.y)) return 'glass';
    if (inside(a, DOOR.s) && inside(y, DOOR.y)) return K.outline;
    if (a < STRIP.s && inside(y, STRIP.y)) return C.glass;
    if (a < corner(y) && inside(y, MASK.y)) return K.mask;
    if (a > CAP) {
      if (inside(a, BESIDE.s) && inside(y, BESIDE.y)) return 'glass';
      if (seams.some((v) => Math.abs(a - v) < 0.012) && inside(y, [SILL - 0.06, HEAD])) return C.rubber;
      return outside(K, y);
    }
    return y < CHIN ? C.under : K.cap;
  };
  const half = [0, 0.25, CENTRE.s, ...DOOR.s, ...SCREEN.s, MASK.s, ...NOSE.reach.slice(3), CAP, ...BESIDE.s, ...seams.flatMap((v) => [v - 0.012, v + 0.012])].filter((s) => s <= last);
  face(p, NOSE, on, [...half, ...half.map((s) => -s)], colour);
  // The display across the top, the number low on the door, and the wedges with the headlamps.
  decal(p.signs, NOSE, on, [-DISPLAY.s, DISPLAY.s], DISPLAY.y, SIGN.front, 0.006);
  decal(p.signs, NOSE, on, [0.15, 0.48], [1.22, 1.342], SIGN.fleet, 0.006);
  wedges(p.paint, on, K.housing, 0.004); wedges(p.paint, on, K.strip, 0.007, true);
  for (const e of [-1, 1]) {
    dot(p.paint, NOSE, on, e * LAMP.s, LAMP.y, LAMP.r, C.lamp, 0.008); dot(p.lit, NOSE, on, e * LAMP.s, LAMP.y, LAMP.r - 0.014, C.lens, 0.012);
    dot(p.paint, NOSE, on, e * MARKER.s, MARKER.y, 0.045, C.lamp, 0.008); dot(p.lit, NOSE, on, e * MARKER.s, MARKER.y, 0.033, C.lens, 0.012);
  }
  // The coupler under the chin: its head on a shaft, and the dark face with the hole for the pin.
  p.paint.add(new THREE.BoxGeometry(0.2, 0.16, 0.8), C.under, on.clone().multiply(at(0, 0.62, 0.32))).add(new THREE.BoxGeometry(0.3, 0.24, 0.14), K.coupler, on.clone().multiply(at(0, 0.62, -0.08)));
  p.paint.add(new THREE.BoxGeometry(0.2, 0.14, 0.02), C.under, on.clone().multiply(at(0, 0.62, -0.155)));
  // Wipers at rest at the foot of the panes. The cab has its own that move.
  const v = (s: number, y: number, out: number) => NOSE.skin(s, y, out).applyMatrix4(on).toArray() as [number, number, number];
  for (const [a, b, y] of [[-0.2, 0.18, CENTRE.y[0]], [0.7, 1.02, SCREEN.y[0]], [-0.7, -1.02, SCREEN.y[0]]]) p.paint.rod(v(a, y - 0.12, 0.03), v(b, y + 0.42, 0.03), 0.011, C.rubber, 5);
}

/** The windows of a car between its doors: two in each long stretch, one in a short one. Each as from and to, back from the nose. */
function panes(i: number): (readonly [number, number])[] {
  const { from, to } = SECTIONS[i], doors = DOORS.filter((d) => d.section === i), out: (readonly [number, number])[] = [];
  const stops = [...(i === 0 ? [] : [[from, from + 0.15]]), ...doors.map((d) => [d.d - d.leaf, d.d + d.leaf]), ...(i === 2 ? [] : [[to - 0.15, to]])];
  for (let k = 1; k < stops.length; k++) {
    const a = stops[k - 1][1] + 0.2, b = stops[k][0] - 0.2, two = b - a > 3;
    if (two) out.push([a, (a + b) / 2 - 0.05], [(a + b) / 2 + 0.05, b]); else out.push([a, b]);
  }
  return out;
}

function section(i: 0 | 1, K: Coat): Parts {
  const p = parts(), { from, to, centre } = SECTIONS[i], z = (d: number) => d - centre, doors = DOORS.filter((d) => d.section === i), glass = panes(i);
  const door = (d: number, by = 0) => doors.find((q) => Math.abs(q.d - d) < q.leaf + by);
  wall(p, {
    rows: SIDE, half: HALF, z, from: i ? from : CAB_WALL, to, caps: i ? [from, to] : [to], collar: K.groove,
    marks: () => [...glass.flat(), ...doors.flatMap(({ d, leaf }) => [d - leaf - 0.05, d - leaf, d + leaf, d + leaf + 0.05])],
    colour: (_, d, y) => {
      const q = door(d, 0.05);
      if (q && inside(y, [SILL, HEAD])) return Math.abs(q.d - d) < q.leaf ? 'hole' : C.rubber;
      if (q && inside(y, [HEAD, ROOF])) return K.door; // the door's grey goes on up to the roof
      if (glass.some((g) => inside(d, g)) && inside(y, PANE)) return 'glass';
      return outside(K, y);
    },
    lining: (_, y) => (y < FLOOR - 0.05 || y > CEILING ? undefined : y < PANE[0] ? C.low : C.wall),
  });
  // In a curve the ends of a car swing out over a platform at the height of the trams': there the skirt draws in. Not the shoes.
  const long = (to - from) / 2;
  if (!i) end(p, at(0, 0, z(0)), K);
  p.paint.bend((v) => { if (v.y > 0.19 && v.y < CHIN) v.x = Math.sign(v.x) * Math.min(Math.abs(v.x), narrow(long - Math.abs(v.z))); });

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
  for (const b of BOGIES) if (b > from && b < to) bogie(p.paint, z(b), Math.sign(centre - b), K.frame);
  for (const [a, b, w] of [[from + 4.4, centre - 1.2, 1.9], [centre + 1.2, to - 4.4, 1.9], [centre - 0.9, centre + 0.9, 1.2]] as const) p.paint.box(w, 0.42, b - a, C.under, 0, 0.66, z((a + b) / 2));
  p.paint.box(2.3, 0.12, long * 2 - 4.2, C.under, 0, 0.92, z(centre));
  for (const d of i ? [from + 2.4, to - 2.4] : [CAB_WALL + 1.6, to - 2.4]) p.paint.add(new RoundedBoxGeometry(2.1, 0.12, 2.6, 1, 0.05), K.box, at(0, 3.66, z(d)));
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
function bogie(to: Mesher, z: number, inwards: number, frame: string): void {
  for (const a of [-AXLE, AXLE]) {
    to.add(new THREE.CylinderGeometry(0.08, 0.08, 1.7, 6), C.under, at(0, 0.42, z + a, 0, 0, Math.PI / 2));
    for (const s of [1, -1]) to.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14), C.wheel, at(s * 0.76, 0.42, z + a, 0, 0, Math.PI / 2)).add(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 8), frame, at(s * 0.98, 0.42, z + a, 0, 0, Math.PI / 2));
  }
  for (const s of [1, -1]) {
    to.box(0.14, 0.24, 2.9, frame, s * 0.98, 0.62, z).box(0.12, 0.12, 0.7, frame, s * 0.98, 0.42, z);
    to.add(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8), '#24272a', at(s * 0.98, 0.84, z - 0.5)).add(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8), '#24272a', at(s * 0.98, 0.84, z + 0.5));
    // The shoe on its beam, reaching out from the frame and down to the rail beside the track.
    const e = z + inwards * 1.6;
    to.box(0.1, 0.08, 0.9, frame, s * 1.12, 0.36, e).rod([s * 1.12, 0.33, e], [s * 1.25, 0.21, e], 0.025, frame, 6).box(0.3, 0.04, 0.34, C.shoe, s * 1.3, 0.16, e);
  }
  to.box(1.5, 0.16, 0.6, frame, 0, 0.62, z);
}

const FRONT = new THREE.Matrix4(), REAR = at(0, 0, LENGTH, 0, Math.PI);
const lens = (r: number, hex: string) => (m: Mesher) => { for (const e of [-1, 1]) dot(m, NOSE, FRONT, e * LAMP.s, LAMP.y, r, hex, 0.02); };
export const LAMPS: Lamps = {
  low: [[0, lens(0.046, '#fff3cf')]], high: [[0, (m) => { lens(0.056, '#ffffff')(m); for (const e of [-1, 1]) dot(m, NOSE, FRONT, e * MARKER.s, MARKER.y, 0.036, '#ffffff', 0.02); }]],
  // At the back the slanted edges of the wedges light up red.
  brake: [[2, (m) => wedges(m, REAR, '#ff2a1c', 0.016, true)]],
  // A metro train has no indicators.
  turn: [[], []],
};
export const flash = (): THREE.Matrix4[] => [-1, 1].map((e) => NOSE.frame(e * LAMP.s, LAMP.y, 0.04));

/** The cab's shell, with less of the sun than the rest. Its colour is the SL18's trim's, which the cab light turns up. */
let shellMaterial: THREE.MeshStandardMaterial | undefined;
const inCab = () => (shellMaterial ??= indoors(Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), { color: sl18().material.trim.color }), SUN));
const made = new Map<Coat, Model>();
function paint(K: Coat): Model {
  let m = made.get(K);
  if (m) return m;
  const ends = finish(section(0, K), (z) => z < CAB_WALL - SECTIONS[0].centre), rear: Built = { ...ends, turned: true };
  // Doors with a tall narrow window in each leaf, in the grey of the band.
  const door = { sill: SILL + 0.01, head: HEAD - 0.01, pane: [1.72, 2.9] as const, rim: 0.25, hex: K.door, edge: C.rubber, inner: C.doorIn };
  // Wide gangways between the cars, in the body's own grey.
  const folds = bellows(MX3000, SIDE.filter(([y]) => y > SKIRT - 0.05), CEILING, { fold: K.fold, groove: K.groove, floor: C.floor }, 7);
  m = model([ends, finish(section(1, K)), rear], folds, [leaf(-1, ROWS, HALF, door), leaf(1, ROWS, HALF, door)], cabShell(DESK));
  made.set(K, m = { ...m, material: { ...m.material, trim: inCab() } });
  return m;
}
export const build = (): Model => paint(RUTER);
