/**
 * Geometry of the SL95. Lengths, joints, bogies, doors and windows are measured off the maker's drawing (plan.ts); slopes,
 * corners, lamps and colours are judged from photographs. The rear end is the front one turned round, as on the real tram.
 */
import * as THREE from 'three';
import type { Built, Model } from '../kinds';
import type { Lamps } from '../lights';
import { Mesher, at } from '../mesh';
import { SIGN } from '../signs';
import { bellows, bogie, decal, dot, face, finish, saloonOf, floor, leaf, model, parts, poles, seat, stick, wall, weathered, widthAt, type Inside, type Parts, type Skin } from '../old/body';
import { emblem } from '../old/emblem';
import { partition, shell } from '../old/shell';
import { DESK, PARTITION } from './desk';
import { BESIDE, CAB, CORNER, HEAD, MIRROR, NAVY, NOSE, PANE, PANEL, ROWS, SCREEN, SILL } from './nose';
import { BOGIES, CEILING, DOORS, HALF, HIGH, LENGTH, PROFILE, SECTIONS, SL95, floorAt } from './plan';

const C = {
  blue: '#6ea3d6', navy: '#2b3d74', door: '#22346c', black: '#101315', rubber: '#15181a', roof: '#8e9aa3', bumper: '#a9aaa6', gap: '#6a6c69', cover: '#649ac9', fold: '#8d9296', groove: '#3c4043', amber: '#e98d25', red: '#b3261e', lamp: '#f2f1e6', chrome: '#8f9598',
  low: '#63696c', wall: '#d5d8d5', ceiling: '#e6e8e4', floor: '#7a746d', edge: '#f2c21c', cloth: '#465a80', shell: '#31425f', stripe: '#8094b6', cabinet: '#9fa5a8',
};
const inside = (v: number, [a, b]: readonly [number, number], by = 0) => v > a - by && v < b + by;
const outside = (y: number, navy = true): string => (y < 0.3 ? C.rubber : navy && inside(y, NAVY) ? C.navy : y > 3.32 ? C.roof : C.blue);

function end(p: Parts, on: THREE.Matrix4): void {
  const door = DOORS[0], hole = [NOSE.round(door.d - door.leaf), NOSE.round(door.d + door.leaf)] as const, last = NOSE.reach.at(-1)!, band = NOSE.round(1.22);
  const frame = SCREEN.s + 0.07, slant = (a: number, y: number) => a > CORNER.s[0] && a < CORNER.s[0] + (CORNER.s[1] - CORNER.s[0]) * Math.min(1, (y - 0.95) / 0.6); // the dark pane is cut off below
  const colour = (s: number, y: number): Skin => {
    const a = Math.abs(s);
    if (a < SCREEN.s && inside(y, SCREEN.y)) return y > 2.72 ? C.black : 'glass'; // the display is behind the top of the glass
    if (a < SCREEN.s && inside(y, [PANEL[0], SCREEN.y[0]])) return C.black;
    if (a < frame && y > 0.95) return C.blue;
    if (y < 0.9 && y > 0.3 && a < NOSE.round(0.5)) return C.bumper;
    if (inside(a, CORNER.s) && inside(y, CORNER.y)) return 'glass';
    if (a < CORNER.s[1] + 0.05 && a > frame && y < NAVY[1] + 0.12 && slant(a, y)) return C.black;
    if (s > 0 && inside(a, hole) && inside(y, [SILL, HEAD])) return 'hole';
    if (s > 0 && inside(a, hole, 0.05) && y > 0.3 && y < HEAD + 0.17) return C.rubber;
    if (s < 0 && inside(a, BESIDE.s) && inside(y, BESIDE.y)) return 'glass';
    if (s < 0 && inside(a, BESIDE.s, 0.05) && inside(y, BESIDE.y, 0.06)) return C.rubber;
    return outside(y, a > band && a > (s > 0 ? hole[1] : BESIDE.s[0]));
  };
  const half = [0, 0.25, 0.5, 0.68, SCREEN.s, frame, ...NOSE.reach.slice(3), CORNER.s[0], (CORNER.s[0] + CORNER.s[1]) / 2, CORNER.s[1], CORNER.s[1] + 0.05, band, hole[0] - 0.05, ...hole, hole[1] + 0.05, ...BESIDE.s.flatMap((v) => [v - 0.05, v, v + 0.05])].filter((s) => s <= last);
  face(p, NOSE, on, [...half, ...half.map((s) => -s)], colour, (s, y) => (s > 0 && y > HIGH && y < CEILING ? C.wall : undefined));
  // The bumper stands out from the body, in two pieces with the coupler's lid between, and an amber lamp at either corner.
  for (let k = -4; k < 4; k++) { const s = (k + 0.5) * 0.235; stick(p.paint, NOSE, on, s, 0.72, [0.25, 0.3, 0.14], C.bumper, 0.02); stick(p.paint, NOSE, on, s, 0.44, [0.25, 0.16, 0.12], C.gap, 0.0); }
  for (const s of [-0.7, 0.7]) { stick(p.paint, NOSE, on, s, 0.66, [0.16, 0.1, 0.02], C.black, 0.088); stick(p.lit, NOSE, on, s, 0.66, [0.12, 0.07, 0.01], C.amber, 0.098); }
  // Round lamps in the black panel: two white ones each side, and three red or amber outside them.
  for (const s of [-1, 1]) {
    for (const [a, hex] of [[0.36, C.lamp], [0.49, '#c5ccd0']] as const) { dot(p.paint, NOSE, on, s * a, 1.13, 0.058, C.chrome, 0.012); dot(p.lit, NOSE, on, s * a, 1.13, 0.048, hex, 0.016); }
    for (const [a, y, hex] of [[0.62, 1.22, C.red], [0.74, 1.22, C.amber], [0.68, 1.1, C.red]] as const) { dot(p.paint, NOSE, on, s * a, y, 0.055, C.chrome, 0.012); dot(p.paint, NOSE, on, s * a, y, 0.047, hex, 0.016); }
    for (const [a, hex] of [[0.62, C.amber], [0.74, C.red]] as const) { stick(p.paint, NOSE, on, s * a, 3.09, [0.11, 0.09, 0.05], C.black, 0.01); dot(p.paint, NOSE, on, s * a, 3.09, 0.04, hex, 0.04); }
  }
  decal(p.signs, NOSE, on, [-0.21, 0.21], [1.03, 1.26], SIGN.fleet);
  decal(p.signs, NOSE, on, [-0.72, 0.72], [2.74, 2.98], SIGN.front);
  const v = (s: number, y: number, out: number) => NOSE.skin(s, y, out).applyMatrix4(on).toArray() as [number, number, number];
  for (const [a, b] of [[0.06, -0.62], [0.74, 0.1]]) p.paint.rod(v(a, 1.36, 0.03), v((a + b) / 2, 1.44, 0.05), 0.011, C.black, 5).rod(v((a + b) / 2, 1.44, 0.05), v(b, 1.56, 0.035), 0.011, C.black, 5);
  // Big dark mirrors on arms from the top of the pillars.
  const w = (x: number, y: number, d: number) => new THREE.Vector3(x, y, d).applyMatrix4(on).toArray() as [number, number, number];
  for (const { x, y, d, w: wide, h } of MIRROR) {
    const s = Math.sign(x);
    p.paint.rod(w(s * 1.0, 2.86, 0.98), w(x, y + h / 2 + 0.1, d - 0.04), 0.035, C.black, 8).rod(w(x, y + h / 2 + 0.11, d - 0.04), w(x, y, d - 0.04), 0.035, C.black, 8).add(new THREE.BoxGeometry(wide + 0.05, h + 0.05, 0.11), C.black, on.clone().multiply(at(x, y, d - 0.06)));
  }
}

const WINDOWS = { right: [[2.7, 4.0], [4.2, 5.5], [5.9, 7.2], [9.3, 10.6], [12.5, 13.8], [14.1, 15.3]], left: [[2.75, 4.0], [4.3, 5.6], [7.8, 9.1], [9.3, 10.6], [12.5, 13.8], [14.1, 15.3]] } as const;
/** The middle of the tram mirrored, so that each side has the other's windows from the far end. */
const panes = (side: number): (readonly [number, number])[] => { const [near, far] = side > 0 ? [WINDOWS.right, WINDOWS.left] : [WINDOWS.left, WINDOWS.right]; return [...near, ...far.map(([a, b]) => [LENGTH - b, LENGTH - a] as const)]; };

/** The old emblem: low on the navy post between the second window and the third or the door, once a side at either end of the tram. By side and metres back. */
export const EMBLEM = { at: [[1, 5.7], [-1, 5.86]], y: 1.6, r: 0.135 } as const;

function section(i: 0 | 1): Parts {
  const p = parts(), { from, to, centre } = SECTIONS[i], z = (d: number) => d - centre, doors = DOORS.filter((d) => d.section === i && !d.single);
  const at0 = (side: number) => doors.filter((d) => !d.side || d.side === side);
  wall(p, {
    rows: ROWS, half: HALF, z, from: i ? from : CAB, to, caps: i ? [from, to] : [to],
    marks: (side) => [...panes(side).flatMap(([a, b]) => [a - 0.03, a, b, b + 0.03]), ...at0(side).flatMap(({ d, leaf }) => [d - leaf - 0.05, d - leaf, d + leaf, d + leaf + 0.05])],
    colour: (side, d, y) => {
      const door = at0(side).find((q) => Math.abs(q.d - d) < q.leaf + 0.05);
      if (door && inside(y, [0.3, HEAD + 0.1])) return Math.abs(door.d - d) < door.leaf && inside(y, [SILL, HEAD]) ? 'hole' : C.rubber;
      if (panes(side).some((q) => inside(d, q)) && inside(y, PANE)) return 'glass';
      if (panes(side).some((q) => inside(d, q, 0.03)) && inside(y, PANE, 0.03)) return C.rubber;
      return outside(y);
    },
    lining: (d, y) => (y < floorAt(d) - 0.1 || y > CEILING ? undefined : y < PANE[0] ? C.low : C.wall),
  });
  if (!i) end(p, at(0, 0, z(0)));

  // Inside: the floor with its slopes, the ceiling with a line of light on each side.
  const start = i ? from : 0.55;
  for (let k = 1; k < PROFILE.length; k++) {
    const a = Math.max(start, PROFILE[k - 1][0]), b = Math.min(to, PROFILE[k][0]);
    if (b > a) for (const [c, d] of a < 1.4 ? [[a, 1.4], [1.4, b]] : [[a, b]]) floor(p.lit, z, c < 1.4 ? 0.95 : HALF - 0.05, [c, floorAt(c)], [d, floorAt(d)], C.floor);
  }
  // Divided over the cab's wall, as the driver sees only what is behind that (old/behind.ts).
  const roof = i ? from : 1.3, parted = i ? [[roof, to]] : [[roof, DESK.back], [DESK.back, to]];
  for (const [a, b] of parted) p.lit.box(HALF * 2 - 0.14, 0.03, b - a, C.ceiling, 0, CEILING + 0.015, z((a + b) / 2));
  for (const s of [1, -1]) {
    for (const [a, b] of parted) { const c = a === roof ? a + 0.6 : a, e = b === to ? b - 0.2 : b; p.lit.box(0.14, 0.03, e - c, '#ffffff', s * 0.62, CEILING - 0.014, z((c + e) / 2)); }
    p.lit.rod([s * 0.3, CEILING - 0.24, z(i ? from + 0.3 : 2.9)], [s * 0.3, CEILING - 0.24, z(to - 0.3)], 0.016, C.edge, 6);
  }
  for (const s of SL95.seats) if (s.section === i) seat(p.lit, s, floorAt(s.z + centre), C.cloth, C.shell, C.stripe);
  poles(p.lit, SL95, i, CEILING);
  for (const { d, leaf } of doors) for (const s of at0(1).some((q) => q.d === d) ? (at0(-1).some((q) => q.d === d) ? [1, -1] : [1]) : [-1]) {
    p.lit.box(0.09, 0.02, leaf * 2, C.edge, s * 1.2, floorAt(d) + 0.002, z(d)).box(0.16, 0.1, leaf * 2 + 0.1, C.low, s * 1.16, HEAD + 0.02, z(d));
    for (const e of [-1, 1]) p.lit.box(0.4, 0.75, 0.025, C.shell, s * 1.03, floorAt(d) + 0.5, z(d + e * (leaf + 0.14))).rod([s * 0.84, floorAt(d) + 0.95, z(d + e * (leaf + 0.14))], [s * 1.22, floorAt(d) + 0.95, z(d + e * (leaf + 0.14))], 0.016, C.edge, 6);
  }
  if (!i) { // the cab's back wall, whose glass only those in the saloon see the shine of, and the step inside the first door
    partition(p.lit, PARTITION, [-1.26, 0.46], [HIGH, CEILING], z(2.476), 0.05);
    for (const [a, b] of PARTITION.panes) p.glass.face(b - a, PARTITION.top - PARTITION.sill, at((a + b) / 2, (PARTITION.top + PARTITION.sill) / 2, z(2.47)));
    p.lit.box(0.05, CEILING - HIGH, 0.05, C.low, 0.46, (CEILING + HIGH) / 2, z(2.45));
    p.lit.box(0.3, 0.02, 0.9, C.edge, 1.12, 0.46, z(1.75)).box(0.02, 0.2, 0.9, C.low, 0.97, 0.53, z(1.75));
  }

  // Underneath and on the roof.
  for (const b of BOGIES) if (b > from && b < to) bogie(p.paint, z(b), { half: HALF, hex: C.cover });
  p.paint.box(2.2, 0.12, to - from - 0.8, C.rubber, 0, 0.33, z((from + to) / 2));
  for (const [a, b, h] of i ? [[12.6, 15.4, 0.2], [16.0, 17.3, 0.14], [17.8, 20.6, 0.2]] : [[1.9, 3.3, 0.12], [5.6, 8.6, 0.2], [8.9, 10.5, 0.15]]) p.paint.box(1.6, h, b - a, C.roof, 0, 3.36 + h / 2, z((a + b) / 2)).box(1.4, 0.02, b - a - 0.1, '#7e8a93', 0, 3.37 + h, z((a + b) / 2));
  for (const s of [1, -1]) { // amber lamps along the sides, the emblem, and the number by the bogie
    for (const d of i ? [12.35, 20.77] : [2.58, 10.8]) p.paint.box(0.03, 0.07, 0.11, C.amber, s * (HALF + 0.01), 1.22, z(d));
    if (!i) for (const [e, d] of EMBLEM.at) if (e === s) emblem(p.paint, at(s * (HALF + 0.006), EMBLEM.y, z(d), 0, (s * Math.PI) / 2), EMBLEM.r, C.navy);
    if (!i) p.signs.face(0.95, 0.158, at(s * (HALF * widthAt(ROWS, 2.84) + 0.014), 2.84, z(s > 0 ? 4.1 : 3.4), 0, (s * Math.PI) / 2), SIGN.side);
  }
  return p;
}

const FRONT = new THREE.Matrix4(), REAR = at(0, 0, LENGTH, 0, Math.PI), amber = '#ffa21f';
const beam = (hex: string, r: number, ...at0: number[]) => (m: Mesher) => { for (const s of [-1, 1]) for (const a of at0) dot(m, NOSE, FRONT, s * a, 1.13, r, hex, 0.022); };
const turn = (on: THREE.Matrix4, s: number) => (m: Mesher) => { dot(m, NOSE, on, s * 0.74, 1.22, 0.05, amber, 0.022); dot(m, NOSE, on, s * 0.62, 3.09, 0.044, amber, 0.046); stick(m, NOSE, on, s * 0.7, 0.66, [0.12, 0.07, 0.01], amber, 0.102); };
const side = (s: number, ...ds: number[]) => (m: Mesher) => { for (const d of ds) m.box(0.02, 0.075, 0.115, amber, s * (HALF + 0.022), 1.22, d); };
export const LAMPS: Lamps = {
  low: [[0, beam('#fff3cf', 0.05, 0.36)]], high: [[0, beam('#ffffff', 0.054, 0.36, 0.49)]],
  brake: [[2, (m) => { for (const s of [-1, 1]) { dot(m, NOSE, REAR, s * 0.62, 1.22, 0.05, '#ff3a22', 0.022); dot(m, NOSE, REAR, s * 0.68, 1.1, 0.05, '#ff3a22', 0.022); dot(m, NOSE, REAR, s * 0.74, 3.09, 0.044, '#ff3a22', 0.046); } }]],
  turn: ([-1, 1] as const).map((s) => [
    [0, (m: Mesher) => { turn(FRONT, s)(m); side(s, 2.58, 10.8)(m); }], [1, side(s, 12.35, 20.77)], [2, (m: Mesher) => { turn(REAR, -s)(m); side(s, LENGTH - 2.58, LENGTH - 10.8)(m); }],
  ] as const) as unknown as Lamps['turn'],
};
export const flash = (): THREE.Matrix4[] => [-0.36, 0.36].map((s) => NOSE.frame(s, 1.13, 0.04));

/** For the light in its saloon. The room begins behind the nose, as one gets on beside the driver. */
const LEAF = { pane: [0.62, 2.42], rim: 0.1 } as const;
export const ROOM: Inside = { ceiling: CEILING, wall: HALF - 0.05, lamp: 0.62, door: LEAF, entry: 0.35 };
let made: Model | undefined;
export function build(): Model {
  if (made) return made;
  const ends = finish(section(0), (z) => z < CAB - SECTIONS[0].centre, weathered, saloonOf(SL95, 0, ROOM)), rear: Built = { ...ends, turned: true };
  const door = { sill: SILL + 0.01, head: HEAD - 0.01, ...LEAF, hex: C.door, edge: C.rubber, inner: C.door, knob: '#e8c22a' };
  return made = model([ends, finish(section(1), undefined, weathered, saloonOf(SL95, 1, ROOM)), rear], bellows(SL95, ROWS, CEILING, { fold: C.fold, groove: C.groove, floor: C.floor }), [leaf(-1, ROWS, HALF, door), leaf(1, ROWS, HALF, door)], shell(DESK), weathered, DESK);
}
