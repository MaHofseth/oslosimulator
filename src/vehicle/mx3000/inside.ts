/**
 * The finer inside of the MX3000, for whoever walks about in it: the glass screens by the doors with their pale squares, rails,
 * handles and signs, the card readers, the line maps and frames for posters along the ceiling, the ways to the next car, and
 * the wall to the cab. After photographs of the real one; what a sign or a poster shows is made up. The cab wall comes in two
 * kinds, one at each end of a unit, as the car numbers in the photographs tell: 31xx has its bin and its grille left of the
 * door, 33xx the bin on the hatch to the right and the grille far out to the right.
 */
import * as THREE from 'three';
import { steady } from '../../shade/cabin';
import type { Trip } from '../cab/screens';
import type { Built, Inside } from '../kinds';
import { Mesher, at, woven } from '../mesh';
import { saloonOf } from '../old/body';
import { lightRoom } from '../roomlight';
import { LIME, SIGN, Signs } from '../signs';
import { ROOM } from './model';
import { PANE } from './nose';
import { AFTER, BIN, BINS, CAB, CEILING, DOORS, FLOOR, LEAF, LEANING, MX3000, SCREENS, SECTIONS, WAY } from './plan';
import { backAt, C, COVE, DISPLAYS, flat, holds, leaning, LAMPS, PILLAR, polesOf, round, rows, rubber, spans, TOP, WALL, windows, type Row } from './room';

const N = {
  square: '#cfd4d2', edge: '#dfe9e6', seam: '#8d8c87', dark: '#24272a', slot: '#2f3335', bin: '#9a9fa1', bag: '#d8dcdc', red: '#c22a22', green: '#1c7a4c', paper: '#eceae2', ink: '#5a5e60', blue: '#2c5fa8', yellow: '#e8c51e',
  screen: '#4a8fe0', hole: '#3a3d3e',
};
/** The metro's five lines by colour, for the maps: how far along each runs is made up. */
const LINES = [['#3a9fd6', -0.46, 0.2], ['#e2782a', -0.3, 0.46], ['#8d4f9e', -0.42, 0.4], ['#23559c', -0.18, 0.46], ['#3f8f4c', -0.46, 0.34]] as const;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** The kinds of car: the end car with the lower number, the middle one, and the other end car, which is drawn as the first one, looking the other way. */
type Car = 0 | 1 | 2;
interface Made { fine: THREE.BufferGeometry; signs: THREE.BufferGeometry }

/** On the sloping side of the ceiling: the middle of it on side `s` at z, with x along the car, y up the slope and z into the room. */
function onCove(s: number, z: number): THREE.Matrix4 {
  const [[x1, y1], [x0, y0]] = COVE, up = V(s * (x1 - x0), y1 - y0, 0).normalize(), n = V(-s * (y1 - y0), -(x0 - x1), 0).normalize();
  return new THREE.Matrix4().makeBasis(up.clone().cross(n), up, n).setPosition(s * (x0 + x1) / 2, (y0 + y1) / 2, z);
}
/** A plate in a frame: so big, there, so far out from it. */
const plate = (m: Mesher, f: THREE.Matrix4, x: number, y: number, w: number, h: number, hex: string, out = 0.004): void => void m.face(w, h, f.clone().multiply(at(x, y, out)), undefined, hex);

function screens(m: Mesher, i: number, z: (d: number) => number): void {
  const across = 11, up = 12, step = 0.079, size = 0.052, from = WALL - 0.03;
  for (const { section, d, e } of SCREENS) if (section === i) for (const s of [1, -1]) {
    const q = z(d);
    for (let a = 0; a < across; a++) for (let b = 0; b < up; b++) for (const g of [1, -1]) m.face(size, size, at(s * (from - 0.045 - a * step), FLOOR + 0.16 + b * step, q + g * 0.002, 0, g > 0 ? 0 : Math.PI), undefined, N.square);
    // The edge of the glass, which follows the pole up to the ceiling and is held to it by round clamps.
    m.box(from - LEANING - 0.05, 0.004, 0.01, N.edge, s * (from + LEANING + 0.05) / 2, FLOOR + 0.115, q);
    m.tube(leaning(s, q).slice(0, -1).map((p, k) => V(p.x + s * (0.05 + 0.02 * Math.min(1, k)), Math.max(p.y, FLOOR + 0.12), q)), 0.0035, N.edge, 4);
    for (const y of [0.2, 0.86, 1.72]) { const p = leaning(s, q).map((v) => [v.y - FLOOR, v.x] as const), k = p.findIndex(([h]) => h >= y), [y0, x0] = p[k - 1], [y1, x1] = p[k], x = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0); m.add(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 14), C.cast, at(x + s * 0.045, FLOOR + y, q, Math.PI / 2)); }
    // A litter bin on the last ones before the ways to the next car, towards the door.
    if (BINS.some((b) => b.section === i && b.e === e && Math.abs(b.d - d) < 1)) bin(m, s * BIN, FLOOR + 0.72, q - e * 0.01, e > 0 ? Math.PI : 0);
  }
}
/** A litter bin of grey steel with a bag in it, hung on something behind it; its lid is at the top. */
function bin(m: Mesher, x: number, y: number, z: number, yaw: number): void {
  const f = at(x, y, z, 0, yaw), put = (w: number, h: number, d: number, hex: string, p: number, q: number, tilt = 0) => m.add(new THREE.BoxGeometry(w, h, d), hex, f.clone().multiply(at(0, p, q, tilt)));
  put(0.25, 0.32, 0.1, N.bin, -0.06, 0.055); put(0.262, 0.045, 0.112, N.bag, 0.09, 0.057); put(0.25, 0.1, 0.012, N.bin, 0.165, 0.03, -0.35);
}

function doorways(m: Mesher, i: number, z: (d: number) => number): void {
  for (const { section, d } of DOORS) if (section === i) {
    for (const s of [1, -1]) {
      for (const e of [-1, 1]) {
        const q = z(d) + e * (PILLAR.z[0] + PILLAR.z[1]) / 2, x = PILLAR.x, near = q - e * 0.03, sign = (y: number, w: number, h: number, hex: string, out = 0.001) => plate(m, at(s * x, FLOOR + y, q, 0, -s * Math.PI / 2), 0, 0, w, h, hex, out);
        // An upright rail, held at both ends; above it the emergency handle in its frame, with a sign below, on one pillar and only signs on the other.
        m.tube([V(s * (x + 0.01), FLOOR + 0.82, near), V(s * (x - 0.035), FLOOR + 0.84, near), V(s * (x - 0.035), FLOOR + 1.38, near), V(s * (x + 0.01), FLOOR + 1.4, near)], 0.0155, C.pole);
        if (e * s < 0) { sign(1.6, 0.075, 0.2, N.bin); sign(1.6, 0.058, 0.18, N.red, 0.004); m.box(0.014, 0.022, 0.05, '#e2574c', s * (x - 0.012), FLOOR + 1.6, q); sign(1.46, 0.07, 0.06, N.green); } else { sign(1.66, 0.08, 0.08, N.red); sign(1.6, 0.05, 0.014, N.paper, 0.003); sign(1.52, 0.08, 0.07, N.red); }
        // Notices on the strip of wall beside it.
        const w = at(s * WALL, FLOOR, z(d) + e * (AFTER + 0.055), 0, -s * Math.PI / 2); // before the window begins
        plate(m, w, 0, 1.62, 0.06, 0.11, e > 0 ? N.red : N.blue, 0.003); plate(m, w, 0, 1.46, 0.06, 0.16, N.paper, 0.003); plate(m, w, 0, 1.31, 0.06, 0.1, e > 0 ? N.green : N.paper, 0.003);
      }
      // The map of the lines over the door, and a loudspeaker beside it.
      const f = onCove(s, z(d)), lie = s > 0 ? 1 : -1; plate(m, f, 0, 0.02, 1.18, 0.36, '#e6e5e0', 0.003);
      LINES.forEach(([hex, a, b], k) => { const y = 0.13 - k * 0.05; plate(m, f, ((a + b) / 2) * lie, y, b - a, 0.009, hex, 0.005); for (let t = 0; t <= 8; t++) plate(m, f, (a + ((b - a) * t) / 8) * lie, y + 0.014, 0.004, 0.016, N.ink, 0.006); plate(m, f, a * lie, y, 0.02, 0.02, hex, 0.007); });
      m.add(new THREE.CircleGeometry(0.055, 16), C.grille, f.clone().multiply(at(0.72, -0.02, 0.004))); m.add(new THREE.RingGeometry(0.055, 0.066, 16), C.trim, f.clone().multiply(at(0.72, -0.02, 0.005)));
    }
    // The card reader on the pole in the middle.
    const y = FLOOR + 1.22, turn = d > SECTIONS[i].centre ? Math.PI : 0, f = at(0, y, z(d), 0, turn), side = round(-0.07, 0.07, -0.11, 0.11, 0.035, 3).map(([a, b]) => new THREE.Vector2(a, b));
    m.add(new THREE.ExtrudeGeometry(new THREE.Shape(side), { depth: 0.05, bevelEnabled: false }), N.dark, f.clone().multiply(at(0, 0, 0.018)));
    plate(m, f, 0, 0.025, 0.1, 0.12, N.screen, 0.07); plate(m, f, 0, 0.055, 0.06, 0.008, N.paper, 0.071); plate(m, f, 0, 0.038, 0.045, 0.006, N.paper, 0.071); plate(m, f, 0, -0.01, 0.03, 0.03, N.paper, 0.071); plate(m, f, 0, -0.065, 0.055, 0.02, C.cast, 0.07);
  }
}

/** Posters in frames along the ceiling between the doors: plain fields of colour, nobody's. */
const POSTERS = [['#dfe7ea', '#4f8fa8', '#1f4558'], ['#f0d9a8', '#c8552f', '#5a2a1c'], ['#d6e2c4', '#5c8a4a', '#2c4a2a'], ['#ece6da', '#c9a227', '#33302a'], ['#e3dcea', '#7a5b9a', '#33264a'], ['#f2e4de', '#d98a78', '#3a4a66']] as const;
function overhead(m: Mesher, i: number, z: (d: number) => number, z0: number, z1: number): void {
  const long = z1 - z0, mid = (z0 + z1) / 2, down = V(0, -1, 0);
  for (const s of [1, -1]) {
    for (const x of [0.795, 0.835, 0.875]) { const y = CEILING - 0.0225; flat(m, [V(s * (x - 0.01), y, z0), V(s * (x + 0.01), y, z0), V(s * (x + 0.01), y, z1), V(s * (x - 0.01), y, z1)], N.slot, down); }
    m.box(0.006, 0.006, long, N.seam, s * COVE[1][0], TOP - 0.002, mid);
    let n = i * 5 + (s > 0 ? 0 : 3);
    for (const { a, b, gate } of spans(i)) {
      const from = a - AFTER + LEAF + (gate < 0 ? 0.65 : 0.4), to = b + AFTER - LEAF - (gate > 0 ? 0.65 : 0.4), k = Math.max(1, Math.round((to - from) / 0.95)), w = (to - from) / k;
      for (let j = 0; j < k; j++) {
        const f = onCove(s, z(from + (j + 0.5) * w)), [back, shape, dark] = POSTERS[n++ % POSTERS.length], g = n % 3;
        for (const x of [-w / 2, w / 2]) plate(m, f, x, 0, 0.005, 0.5, N.seam, 0.002); // where two panels meet
        if ((n * 7) % 5 === 0) continue; // an empty frame
        plate(m, f, 0, 0.02, w - 0.09, 0.34, back, 0.003);
        if (g === 0) m.add(new THREE.CircleGeometry(0.11, 20), shape, f.clone().multiply(at(-w * 0.24, 0.02, 0.005))); else if (g === 1) plate(m, f, -w * 0.25, 0.02, w * 0.36, 0.34, shape, 0.005); else flat(m, [[-w / 2 + 0.045, -0.15], [w * 0.1, -0.15], [-w * 0.12, 0.15]].map(([x, y]) => V(x, y, 0.005).applyMatrix4(f)), shape, V(0, 0, 1).transformDirection(f));
        plate(m, f, w * 0.2, 0.08, w * 0.34, 0.045, dark, 0.006); plate(m, f, w * 0.17, 0.01, w * 0.28, 0.016, dark, 0.006); plate(m, f, w * 0.15, -0.03, w * 0.24, 0.016, dark, 0.006);
      }
    }
  }
  // Where the panels of the flat ceiling meet, and the hatches in it.
  for (let q = z0 + 1.1; q < z1 - 0.4; q += 2.2) { m.box((LAMPS[0] - 0.02) * 2, 0.003, 0.006, N.seam, 0, CEILING - 0.004, q); for (const s of [1, -1]) m.box(0.004, 0.003, 0.7, N.seam, s * 0.33, CEILING - 0.001, q + 1.1); }
  // The lamps' joints.
  for (let q = z0 + 0.7; q < z1; q += 1.24) for (const s of [1, -1]) m.box(LAMPS[1] - LAMPS[0], 0.004, 0.05, '#d9d6cd', s * (LAMPS[0] + LAMPS[1]) / 2, CEILING - 0.031, q);
}

function walls(m: Mesher, i: number, z: (d: number) => number): void {
  const cut = windows(i);
  cut.forEach(([a, b], k) => { for (const s of [1, -1]) {
    rubber(m, s, z(a), z(b));
    // Every other window has a narrow pane at the top that opens.
    if (k % 2 === (s > 0 ? 0 : 1)) { const l = b - a, q = z((a + b) / 2), y = PANE[1] - 0.32; m.box(0.03, 0.045, l, C.rubber, s * 1.55, y, q).box(0.02, 0.012, l - 0.1, N.bin, s * 1.538, y - 0.012, q).box(0.03, 0.03, 0.12, C.rubber, s * 1.545, PANE[1] - 0.06, q); }
  } });
  // Hooks for coats between the windows.
  for (const { a, b } of spans(i)) { const m0 = (a + b) / 2; if (b - a > 3) for (const s of [1, -1]) m.box(0.03, 0.022, 0.09, N.bin, s * (WALL - 0.015), FLOOR + 1.63, z(m0)); }
}

/** What makes the seats cloth over foam: the fold low on each back; and a fire extinguisher under one row. */
function seats(m: Mesher, all: readonly Row[]): void {
  for (const r of all) { holds(m, r); const B = backAt(r), ahead = V(0, 0, 1).transformDirection(B); for (const x of r.xs) { const u = x * r.facing, p = (a: number, b: number) => V(u + a, b, 0.0365).applyMatrix4(B); flat(m, [p(-0.1, 0.176), p(0.1, 0.176), p(0.1, 0.18), p(-0.1, 0.18)], N.dark, ahead); } }
  const r = all.find((q) => q.facing > 0 && q.xs.length === 2 && q.xs[0] > 0); if (!r) return;
  const x = r.xs[0] + 0.02; m.tube([V(x - 0.2, FLOOR + 0.24, r.z), V(x + 0.18, FLOOR + 0.24, r.z)], 0.055, N.red, 12); m.tube([V(x - 0.27, FLOOR + 0.24, r.z), V(x - 0.2, FLOOR + 0.24, r.z)], 0.02, N.dark, 8); m.box(0.03, 0.12, 0.02, N.red, x - 0.26, FLOOR + 0.2, r.z);
}

/** The way to the next car, facing it: seams and a lock on the cupboard to the left, a ladder in its niche to the right, rails and a hoop with loops to hold on to before it. */
function gate(m: Mesher, signs: Mesher, d: number, e: 1 | -1, z: (d: number) => number): void {
  const front = z(d) - e * WAY.deep, turn = e > 0 ? Math.PI : 0, left = e, right = -e, wide = WALL - WAY.half, mid = (WALL + WAY.half) / 2;
  const cupboard = at(left * mid, FLOOR, front, 0, turn), line = (x: number, y: number, w: number, h: number) => plate(m, cupboard, x, y, w, h, N.hole, 0.002);
  for (const y of [0.16, 0.92, 1.9]) line(0, y, wide - 0.08, 0.005);
  for (const x of [-1, 1]) line(x * (wide / 2 - 0.04), 1.03, 0.005, 1.74);
  for (const y of [0.55, 1.15, 1.65]) plate(m, cupboard, -wide / 2 + 0.08, y, 0.022, 0.022, N.dark, 0.003);
  plate(m, cupboard, 0, 1.45, 0.3, 0.42, C.trim, 0.003); plate(m, cupboard, 0, 1.45, 0.28, 0.4, POSTERS[e > 0 ? 0 : 2][0], 0.005); plate(m, cupboard, 0, 1.5, 0.28, 0.16, POSTERS[e > 0 ? 0 : 2][1], 0.006); plate(m, cupboard, -0.03, 1.32, 0.18, 0.02, POSTERS[e > 0 ? 0 : 2][2], 0.006);
  // The ladder.
  const niche = front + e * 0.1, x0 = right * (WAY.half + 0.1), x1 = right * (WALL - 0.1);
  for (const x of [x0, x1]) m.box(0.03, 1.72, 0.03, N.bin, x, FLOOR + 1.05, niche - e * 0.03);
  for (let k = 0; k < 7; k++) m.box(Math.abs(x1 - x0), 0.028, 0.03, N.bin, (x0 + x1) / 2, FLOOR + 0.32 + k * 0.25, niche - e * 0.035);
  // Bent rails on the edges of the way through.
  for (const s of [1, -1]) { const x = s * (WAY.half - 0.035); m.tube([V(s * WAY.half, FLOOR + 0.72, front + e * 0.06), V(x - s * 0.01, FLOOR + 0.75, front + e * 0.06), V(x - s * 0.01, FLOOR + 1.15, front + e * 0.06), V(x, FLOOR + 1.28, front - e * 0.0), V(x, FLOOR + 1.5, front - e * 0.02), V(s * WAY.half, FLOOR + 1.53, front + e * 0.01)], 0.0155, C.pole); }
  // Under the ceiling: a rail along each side of the aisle, joined by a hoop at the far end, with loops.
  const y = FLOOR + 1.95, x = 0.43, near = front - e * 0.12, far = front - e * 1.25;
  for (const s of [1, -1]) {
    m.tube([V(s * x, CEILING, near), V(s * x, y + 0.08, near), V(s * x, y + 0.02, near - e * 0.03), V(s * x, y, near - e * 0.09), V(s * x, y, far)], 0.017, C.pole);
    m.tube([V(s * x, CEILING - 0.06, near), V(s * x, CEILING, near)], 0.028, C.cast);
    for (let k = 0; k < 3; k++) loop(m, s * x, y, near - e * (0.3 + k * 0.32));
  }
  m.tube([V(-x, y, far), V(-x, y + 0.06, far), V(-x + 0.03, y + 0.1, far), V(-x + 0.09, y + 0.12, far), V(x - 0.09, y + 0.12, far), V(x - 0.03, y + 0.1, far), V(x, y + 0.06, far), V(x, y, far)], 0.017, C.pole);
  for (const s of [1, -1]) m.tube([V(s * 0.25, y + 0.12, far), V(s * 0.25, CEILING, far)], 0.013, C.cast);
  // Ribs on the plate in the floor.
  for (let k = 0; k < 7; k++) m.box(WAY.half * 2 - 0.06, 0.004, 0.012, N.slot, 0, FLOOR + 0.014, z(d) - e * (0.05 + k * 0.042));
  signs.face(DISPLAYS.gate.w, DISPLAYS.gate.h, at(0, DISPLAYS.gate.y, front - e * 0.012, 0, turn), SIGN.side);
}
/** A loop of grey strap on a rail along the car. */
function loop(m: Mesher, x: number, y: number, z: number): void {
  m.tube([V(x, y - 0.03, z), V(x, y + 0.026, z)], 0.026, C.cast, 10);
  m.tube([V(x, y - 0.03, z), V(x, y - 0.07, z + 0.024), V(x, y - 0.125, z + 0.04), V(x, y - 0.16, z + 0.028), V(x, y - 0.175, z), V(x, y - 0.16, z - 0.028), V(x, y - 0.125, z - 0.04), V(x, y - 0.07, z - 0.024), V(x, y - 0.03, z)], 0.006, N.bin, 5);
}

/** The wall to the cab, facing it, so that x to the right is the car's own: the door in the middle, a hatch to its right, and what hangs there. */
function cabWall(m: Mesher, signs: Mesher, kind: 0 | 2, z: number): void {
  const f = at(0, FLOOR, z + 0.026), put = (x: number, y: number, w: number, h: number, hex: string, out = 0.002) => plate(m, f, x, y, w, h, hex, out);
  // The seam round the door.
  for (const s of [-1, 1]) put(s * 0.37, 0.95, 0.008, 1.88, N.hole); put(0, 1.89, 0.748, 0.008, N.hole);
  put(0, 1.965, WALL * 2, 0.004, N.seam);
  // The hatch: a dark seam with round corners, and screws.
  const [x0, x1, y0, y1] = [0.66, 1.2, 0.26, 1.74], ring = (by: number) => round(x0 + by, x1 - by, y0 + by, y1 - by, 0.07 - by), a = ring(0), b = ring(0.009);
  for (let k = 0; k < a.length; k++) { const n = (k + 1) % a.length; flat(m, [a[k], a[n], b[n], b[k]].map(([x, y]) => V(x, y, 0.002).applyMatrix4(f)), N.hole, V(0, 0, 1)); }
  for (const x of [x0 + 0.06, x1 - 0.06]) for (const y of [y0 + 0.12, (y0 + y1) / 2, y1 - 0.12]) m.add(new THREE.CircleGeometry(0.011, 8), N.ink, f.clone().multiply(at(x, y, 0.003)));
  const grille = (x: number) => { put(x, 0.4, 0.085, 0.34, C.trim); for (let k = 0; k < 8; k++) put(x, 0.27 + k * 0.038, 0.066, 0.022, N.hole, 0.004); };
  if (kind) { bin(m, 0.93, FLOOR + 0.62, z + 0.028, 0); grille(1.36); put(0.52, 0.93, 0.022, 0.022, N.ink); put(0.52, 0.88, 0.022, 0.022, N.ink); }
  else {
    bin(m, -0.62, FLOOR + 0.82, z + 0.028, 0); grille(-1.3);
    for (const [y, w] of [[1.52, 0.3], [0.98, 0.24]]) put(0.93, y, w, 0.014, N.bin, 0.004);
    put(-0.92, 1.36, 0.27, 0.38, C.trim, 0.003); put(-0.92, 1.36, 0.25, 0.36, POSTERS[3][0], 0.005); put(-0.92, 1.44, 0.25, 0.12, POSTERS[3][1], 0.006); put(-0.94, 1.28, 0.17, 0.018, POSTERS[3][2], 0.006); put(-0.96, 1.24, 0.13, 0.012, POSTERS[3][2], 0.006);
  }
  // The box to call the driver on, by the edge of the door, and small signs on it.
  m.box(0.17, 0.16, 0.035, N.paper, 0.26, FLOOR + 0.95, z + 0.045); put(0.23, 0.96, 0.07, 0.06, N.red, 0.038); m.add(new THREE.CircleGeometry(0.012, 10), N.dark, f.clone().multiply(at(0.31, 0.95, 0.038)));
  put(0.2, 1.1, 0.085, 0.085, N.green); put(-0.28, 1.78, 0.08, 0.075, N.green);
  signs.face(DISPLAYS.cab.w, DISPLAYS.cab.h, at(0.05, DISPLAYS.cab.y, z + 0.038), SIGN.side);
}

function car(k: Car): Made {
  const i = k === 1 ? 1 : 0, m = new Mesher(true), signs = new Mesher(), { from, to, centre } = SECTIONS[i], z = (d: number) => d - centre, all = rows(MX3000.seats, i);
  woven.add(C.cloth);
  screens(m, i, z); doorways(m, i, z); overhead(m, i, z, z(i ? from + WAY.deep : CAB + 0.03), z(to - WAY.deep)); walls(m, i, z); seats(m, all); polesOf(m, i, z, all, true);
  gate(m, signs, to, 1, z); if (i) gate(m, signs, from, -1, z); else cabWall(m, signs, k === 2 ? 2 : 0, z(CAB));
  lightRoom(m, saloonOf(MX3000, i, ROOM));
  return { fine: m.build(), signs: signs.build() };
}
const made: (Made | undefined)[] = [];

/** What the displays on board say: the line and where the train is going, and in turn with that the next station. How they take turns is a guess. */
const TURNS = 5000;
export const says = (to: string, next: string | undefined, now: number): string => (next && Math.floor(now / TURNS) % 2 ? `Neste: ${next}` : to);

export class Mx3000Inside implements Inside {
  private readonly made: THREE.Mesh[] = [];
  private readonly signs = new Signs(0, LIME);
  /** `built` are the cars of the model it goes into, whose light it shares: three, or twice three. */
  constructor(sections: readonly THREE.Object3D[], built: readonly Built[]) {
    const display = new THREE.MeshBasicMaterial({ map: this.signs.texture, toneMapped: false });
    sections.forEach((to, i) => {
      const k = (i % 3) as Car, { fine, signs } = (made[k] ??= car(k)), room = built[i].room!;
      for (const o of [new THREE.Mesh(steady(fine, room), room), new THREE.Mesh(signs, display)]) { if (built[i].turned) o.rotation.y = Math.PI; to.add(o); this.made.push(o); }
    });
  }
  set visible(on: boolean) { for (const o of this.made) o.visible = on; }
  get visible(): boolean { return this.made[0].visible; }
  show(line: string, to: string, trip?: Trip): void { this.signs.set(line, says(to, trip?.stops[0]?.name, performance.now())); }
}
