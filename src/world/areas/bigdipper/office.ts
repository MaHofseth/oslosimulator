/** The cramped back office behind the staff door of Big Dipper. Only what can be seen through that door is made: the wall with the door has no inside. */
import * as THREE from 'three';
import { BOSS, OFFICE, ROOM, STAFF_DOOR } from './place';
import { seeded } from './records';
import { Bake, poster, spineRow, type Light, type P } from './shopBake';
import { cell } from './shopTextures';

const Q = Math.PI / 2, WOOD = '#8a5a32', DARK = '#2b2623', STEEL = '#8d8b86', GREEN = '#3d6a5d', CARTON = '#caa06a';
const DESK = { u0: 4.5, u1: 6.2, v0: 18.2, v1: 18.85, y: 0.75 }, LAMP = { x: 5.98, y: 1.13, z: -18.6 }, JUG = { x: 5.57, z: -18.36 };

/** The lamp on the desk, what the desk throws back, and a little from the shop. Under the desk it is dark. */
const lamplight: Light = (x, y, z, nx, ny, nz, _, out) => {
  const a = (0.6 + 0.4 * Math.min(1, y / 1.4)) * (0.85 + 0.15 * ny);
  out[0] = 0.33 * a; out[1] = 0.225 * a; out[2] = 0.145 * a;
  const add = (X: number, Y: number, Z: number, r: number, g: number, b: number, soft: number, lamp: boolean) => {
    const dx = X - x, dy = Y - y, dz = Z - z, q = dx * dx + dy * dy + dz * dz, d = Math.sqrt(q);
    let k = Math.max(0, ((nx * dx + ny * dy + nz * dz) / d + 0.2) / 1.2) / (q + soft);
    if (lamp) k *= dy > 0 ? 0.3 + (0.9 * dy) / d : Math.max(0.1, 0.3 + (0.5 * dy) / d); // the shade keeps it off the ceiling
    if (y < DESK.y - 0.01 && Y > DESK.y) { const t = (DESK.y - y) / dy, u = x + dx * t, v = -z - dz * t; if (u > DESK.u0 && u < DESK.u1 && v > DESK.v0 && v < DESK.v1) k *= 0.12; }
    out[0] += r * k; out[1] += g * k; out[2] += b * k;
  };
  add(LAMP.x, LAMP.y, LAMP.z, 1.5, 0.98, 0.5, 0.16, true);
  add(5.5, 0.95, -18.5, 0.6, 0.4, 0.2, 0.4, false);
  add((STAFF_DOOR[0] + STAFF_DOOR[1]) / 2, 1.7, -ROOM.v1, 0.7, 0.6, 0.46, 0.8, false);
};

/** The leaf of the door, hinged at 0, 0 and shut along +x: green, with a plate, on the shop's side. */
export function staffLeaf(): THREE.BufferGeometry {
  const w = STAFF_DOOR[1] - STAFF_DOOR[0] - 0.008, h = STAFF_DOOR[3] - 0.016, t = 0.044, b = new Bake(), ox = STAFF_DOOR[0] + 0.004, oz = -OFFICE.v0;
  b.at(ox, 0.01, oz); b.quad([0, 0, t], [w, 0, t], [w, h, t], [0, h, t], GREEN, { step: 0.4 });
  // Two sunk panels, as lines of light and shadow, a kick plate, the sign, the bag on its nail and the handle.
  for (const [y0, y1] of [[0.3, 0.86], [1.1, 1.92]]) for (const [x0, x1, a, c, k] of [[0.12, w - 0.12, y0, y0 + 0.008, 1.5], [0.12, w - 0.12, y1 - 0.008, y1, 0.45], [0.12, 0.128, y0, y1, 0.5], [w - 0.128, w - 0.12, y0, y1, 1.4]]) b.quad([x0, a, t + 0.001], [x1, a, t + 0.001], [x1, c, t + 0.001], [x0, c, t + 0.001], GREEN, { k });
  b.box(w / 2, 0.02, t + 0.002, w - 0.06, 0.16, 0.004, STEEL, { faces: 'uf' }); poster(b, 'staff', w / 2, 1.52, 0.4, 0.116, t + 0.003); poster(b, 'tote', w / 2 - 0.16, 1.2, 0.2, 0.208, t + 0.003);
  const handle = (z: number, s: 1 | -1) => b.box(w - 0.075, 0.95, z + s * 0.004, 0.034, 0.17, 0.008, STEEL).bar([w - 0.075, 1.04, z], [w - 0.075, 1.04, z + s * 0.05], 0.008, STEEL).bar([w - 0.07, 1.04, z + s * 0.05], [w - 0.185, 1.04, z + s * 0.05], 0.009, STEEL, 8);
  handle(t, 1);
  b.light = lamplight;
  b.quad([w, 0, 0], [0, 0, 0], [0, h, 0], [w, h, 0], GREEN, { step: 0.4 }).quad([w, 0, t], [w, 0, 0], [w, h, 0], [w, h, t], GREEN, { k: 1.3, step: 0.5 }).quad([0, 0, 0], [0, 0, t], [0, h, t], [0, h, 0], GREEN).quad([0, h, t], [w, h, t], [w, h, 0], [0, h, 0], GREEN); handle(0, -1);
  return b.geometry().translate(-STAFF_DOOR[0], 0, OFFICE.v0);
}

export function office(b: Bake): void {
  b.light = lamplight;
  const { u0, u1, v0, v1, height: h } = OFFICE, r = seeded(77), paper = cell('paper'), tile = 0.5;
  // Walls papered roll by roll, planks, a brown ceiling.
  const papered = (u: number, v: number, yaw: number, len: number) => {
    b.at(u, 0, -v, yaw); const [p0, q0, p1, q1] = paper;
    for (let x = 0; x < len - 1e-3; x += tile) for (let y = 0; y < h - 1e-3; y += tile) { const X = Math.min(len, x + tile), Y = Math.min(h, y + tile); b.quad([x, y, 0], [X, y, 0], [X, Y, 0], [x, Y, 0], '#d8ccb8', { cell: [p0, q0, p0 + ((p1 - p0) * (X - x)) / tile, q0 + ((q1 - q0) * (Y - y)) / tile] }); }
    b.box(len / 2, 0, 0.008, len, 0.11, 0.016, DARK, { faces: 'uf' });
  };
  papered(u0, v1, 0, u1 - u0); papered(u0, v0, Q, v1 - v0); papered(u1, v1, -Q, v1 - v0);
  b.at(0, 0, 0); const n = 20, w = (u1 - u0) / n;
  for (let i = 0; i < n; i++) b.quad([u0 + i * w, 0, -v0], [u0 + (i + 1) * w, 0, -v0], [u0 + (i + 1) * w, 0, -v1], [u0 + i * w, 0, -v1], i % 3 ? '#8d6038' : '#7a5230', { wood: true, step: 0.5 });
  b.quad([u0, h, -v1], [u1, h, -v1], [u1, h, -v0], [u0, h, -v0], '#b09a7c', { step: 0.6 });

  // The desk: closed towards the door, with drawers on one side and room for knees on the other.
  const mid = (DESK.u0 + DESK.u1) / 2, wide = DESK.u1 - DESK.u0, deep = DESK.v1 - DESK.v0, z = -(DESK.v0 + DESK.v1) / 2, y = DESK.y;
  b.at(mid, 0, z); b.box(0, y - 0.035, 0, wide, 0.035, deep, '#a97444', { wood: true, step: 0.3, faces: 'ulrfbd' }).box(0, 0.1, deep / 2 - 0.06, wide - 0.08, y - 0.135, 0.02, WOOD, { wood: true, faces: 'fb', step: 0.4 });
  for (const s of [-1, 1]) b.box(s * (wide / 2 - 0.04), 0, 0, 0.035, y - 0.035, deep - 0.06, WOOD, { wood: true, faces: 'lrfb' });
  b.box(wide / 2 - 0.27, 0.08, -0.02, 0.42, y - 0.12, deep - 0.12, WOOD, { wood: true, faces: 'lb' });
  poster(b, 'sheet3', -0.5, 0.28, 0.2, 0.28, deep / 2 - 0.047); poster(b, 'note3', 0.42, 0.45, 0.15, 0.08, deep / 2 - 0.047); poster(b, 'stickers', 0.05, 0.24, 0.3, 0.224, deep / 2 - 0.047);

  // Paper everywhere, a little thicker where it is piled up. The middle in front of the chair stays low.
  const sheet = (x: number, zz: number, yaw: number, name: string, up: number) => { b.at(x, y + up, zz, yaw); b.quad([-0.105, 0, 0.145], [0.105, 0, 0.145], [0.105, 0, -0.145], [-0.105, 0, -0.145], '#ffffff', { cell: cell(name), k: 0.95 }); };
  const loose: [number, number, number][] = [[5.02, -18.36, 0.4], [5.3, -18.33, -0.25], [5.2, -18.52, 0.12], [5.43, -18.6, -0.6], [4.97, -18.62, 0.9], [5.12, -18.34, -0.9], [5.4, -18.36, 0.3]];
  loose.forEach(([x, q, yaw], i) => sheet(x, q, yaw, `bill${i % 2}`, 0.0015 + i * 0.0012));
  const stack = (x: number, zz: number, yaw: number, high: number, top: string) => { for (let i = 0, up = 0; up < high; i++) { const t = 0.018 + r() * 0.02; b.at(x + (r() - 0.5) * 0.02, y + up, zz + (r() - 0.5) * 0.02, yaw + (r() - 0.5) * 0.2); b.box(0, 0, 0, 0.21, t, 0.29, ['#f4f0e2', '#e6dcc0', '#f7f4ea', '#d9c9a8'][i % 4], { faces: 'ulrfb' }); up += t; if (up >= high) { b.quad([-0.105, t + 0.001, 0.145], [0.105, t + 0.001, 0.145], [0.105, t + 0.001, -0.145], [-0.105, t + 0.001, -0.145], '#ffffff', { cell: cell(top) }); } } };
  stack(4.66, -18.4, 0.1, 0.17, 'bill1'); stack(4.68, -18.7, -0.08, 0.1, 'bill0'); stack(6.06, -18.35, 0.06, 0.06, 'bill0');
  // Paid ones, few, on a spike.
  b.at(4.88, y, -18.3); b.rod(0, 0, 0, 0.035, 0.035, 0.012, '#1c1c1c', 12).bar([0, 0.01, 0], [0, 0.14, 0], 0.002, STEEL, 4); for (let i = 0; i < 3; i++) { b.at(4.88, y + 0.025 + i * 0.012, -18.3, i * 0.7, 0.06); b.box(0, 0, 0, 0.07, 0.001, 0.1, '#f4f0e2', { faces: 'ud' }); }

  // The jug (its glass is in officeGlass): label, cork, and the thermos beside it.
  const [l0, m0, l1, m1] = cell('dram'); b.at(JUG.x, y, JUG.z, -0.2);
  for (let i = 0; i < 8; i++) { const at = (j: number, yy: number): P => { const a = -0.98 + (j / 8) * 1.96; return [Math.sin(a) * 0.0605, yy, Math.cos(a) * 0.0605]; }; b.quad(at(i, 0.055), at(i + 1, 0.055), at(i + 1, 0.14), at(i, 0.14), '#ffffff', { cell: [l0 + ((l1 - l0) * i) / 8, m0, l0 + ((l1 - l0) * (i + 1)) / 8, m1], k: 1.35 }); }
  b.rod(0, 0.315, 0, 0.0145, 0.0165, 0.032, '#b98a58', 10);
  b.at(5.72, y, -18.43, 0.3); b.rod(0, 0, 0, 0.042, 0.042, 0.2, '#b5402c', 16).rod(0, 0.2, 0, 0.043, 0.04, 0.012, STEEL, 16).rod(0, 0.212, 0, 0.037, 0.033, 0.065, '#e4dcc8', 16); for (const q of [0.05, 0.075, 0.16]) b.rod(0, q, 0, 0.0428, 0.0428, 0.008, '#f2dfb4', 16, { open: true });
  b.tube([[0.04, 0.17, 0], [0.078, 0.16, 0], [0.078, 0.07, 0], [0.04, 0.06, 0]], 0.006, '#e4dcc8', 10, 5);
  // Coffee to go with it, an ashtray with paper clips, a pen.
  b.at(4.92, y, -18.72, 0.8); b.rod(0, 0, 0, 0.036, 0.04, 0.085, '#e9e2d0', 14, { open: true }).rod(0, 0.07, 0, 0.036, 0.036, 0.002, '#2c1608', 12).add(new THREE.TorusGeometry(0.025, 0.006, 5, 10).translate(0.054, 0.042, 0), '#e9e2d0');
  b.at(0, 0, 0); b.bar([5.34, y + 0.012, -18.42], [5.45, y + 0.012, -18.47], 0.004, '#1f5fa8', 5);

  // The lamp: foot, two arms, a shade that looks down at the paper.
  b.at(LAMP.x + 0.1, y, LAMP.z - 0.1); b.rod(0, 0, 0, 0.075, 0.07, 0.02, '#8f2d20', 18).bar([0, 0.02, 0], [0.04, 0.25, -0.03], 0.007, STEEL).ball(0.04, 0.25, -0.03, 0.013, '#8f2d20', {}, 8).bar([0.04, 0.25, -0.03], [-0.07, 0.44, 0.07], 0.007, STEEL);
  b.at(LAMP.x, LAMP.y, LAMP.z, -0.7, 0, -0.16); b.add(new THREE.CylinderGeometry(0.026, 0.092, 0.11, 18, 1, true).translate(0, 0.03, 0), '#a8382a', { k: 2.1 }).rod(0, 0.085, 0, 0.027, 0.02, 0.035, '#a8382a', 12, { k: 1.8 });
  b.add(new THREE.CircleGeometry(0.088, 18).rotateX(Q).translate(0, -0.02, 0), '#ffd48a', { glow: true, k: 2.2 }).add(new THREE.TorusGeometry(0.091, 0.004, 5, 18).rotateX(Q).translate(0, -0.024, 0), '#ffc26a', { glow: true, k: 1.4 });

  // The chair, with its back to the wall: five feet on castors, seat at 0.46.
  b.at(BOSS.u, 0, -BOSS.v); for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5 + 0.3, c = Math.cos(a), s = Math.sin(a); b.bar([0, 0.1, 0], [c * 0.27, 0.07, s * 0.27], 0.016, DARK, 5).ball(c * 0.27, 0.03, s * 0.27, 0.03, '#111', {}, 7); }
  b.rod(0, 0.09, 0, 0.026, 0.022, 0.3, STEEL, 8).box(0, 0.385, 0, 0.44, 0.02, 0.4, DARK); b.add(new THREE.CylinderGeometry(0.245, 0.235, 0.055, 22).translate(0, 0.4325, 0), '#5b3222');
  b.at(BOSS.u, 0, -BOSS.v, 0, -0.1); b.bar([0, 0.4, -0.2], [0, 0.8, -0.3], 0.016, DARK, 6); b.add(new THREE.SphereGeometry(1, 16, 10).scale(0.235, 0.23, 0.04).translate(0, 0.84, -0.27), '#5b3222');

  // The wall behind: a coat and a scarf on hooks, a gold record, the calendar, a shelf with binders and the radio.
  b.at(0, 0, -v1); b.box(4.36, 1.86, 0.012, 0.46, 0.07, 0.024, WOOD, { wood: true }); for (const x of [4.24, 4.48]) b.tube([[x, 1.9, 0.02], [x, 1.875, 0.075], [x, 1.91, 0.085]], 0.006, STEEL, 6, 5);
  b.at(4.24, 0, -v1 + 0.11); const coat = '#5d6a45'; b.add(new THREE.CylinderGeometry(0.1, 0.2, 0.86, 14, 4, true).scale(1, 1, 0.42).translate(0, 1.4, 0), coat).add(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Q).scale(1, 0.6, 0.42).translate(0, 1.83, 0), coat);
  for (const s of [-1, 1]) b.tube([[s * 0.08, 1.82, 0], [s * 0.17, 1.66, 0.02], [s * 0.21, 1.4, 0.03], [s * 0.2, 1.18, 0.05]], 0.046, coat, 8, 8, { k: 0.85 }).box(s * 0.075, 1.2, 0.083, 0.1, 0.11, 0.008, '#4d583a', { faces: 'ulrf' }); b.box(0, 0.98, 0.084, 0.006, 0.84, 0.004, '#333b26', { faces: 'f' }); for (let i = 0; i < 4; i++) b.ball(0.02, 1.2 + i * 0.16, 0.07, 0.011, '#d9b26a', {}, 6);
  b.tube([[4.46 - 4.24, 1.3, 0.0], [4.47 - 4.24, 1.7, -0.02], [4.48 - 4.24, 1.89, -0.02], [4.5 - 4.24, 1.7, 0.01], [4.52 - 4.24, 1.42, 0.0]], 0.026, '#b5302c', 12, 6);
  b.at(0, 0, -v1); b.box(4.95, 1.56, 0.014, 0.46, 0.51, 0.028, '#c79a45', { faces: 'ulrfb' }); poster(b, 'gold', 4.95, 1.583, 0.416, 0.464, 0.0295, 1.5);
  b.box(5.4, 1.5, 0.005, 0.3, 0.43, 0.01, '#d8d2c0', { faces: 'ulrf' }); poster(b, 'calendar', 5.4, 1.502, 0.296, 0.425, 0.0115, 1.15); b.rod(5.4, 1.935, 0.01, 0.006, 0.006, 0.012, STEEL, 6);
  for (const sy of [1.36, 1.76]) { b.box(6.23, sy, 0.13, 1.2, 0.022, 0.26, WOOD, { wood: true, step: 0.4, faces: 'ulrfd' }); for (const x of [5.72, 6.74]) b.bar([x, sy - 0.16, 0.01], [x, sy - 0.005, 0.2], 0.008, DARK, 4); }
  const binders = ['#b5302c', '#23406b', '#1d1d1f', '#2f6b54', '#d8a13a', '#1d1d1f', '#23406b']; for (let i = 0; i < 7; i++) { const x = 5.7 + i * 0.078; b.at(x, 1.782, -v1 + 0.15, 0, 0, i === 6 ? -0.2 : 0); b.box(0, 0, 0, 0.07, 0.3, 0.2, binders[i], { faces: 'ulrf' }).quad([-0.024, 0.16, 0.1015], [0.024, 0.16, 0.1015], [0.024, 0.26, 0.1015], [-0.024, 0.26, 0.1015], '#f4f0e2').quad([-0.008, 0.05, 0.1015], [0.008, 0.05, 0.1015], [0.008, 0.07, 0.1015], [-0.008, 0.07, 0.1015], '#777'); }
  b.at(0, 0, -v1); spineRow(b, 6.56, 1.782, 0.14, 0.42, 0.24, 1, 0.9);
  b.at(5.95, 1.382, -v1 + 0.14, -0.12); b.box(0, 0, 0, 0.38, 0.2, 0.15, '#6d4021', { wood: true, front: cell('radio'), k: 1.5 }); b.quad([0.047, 0.108, 0.0762], [0.174, 0.108, 0.0762], [0.174, 0.176, 0.0762], [0.047, 0.176, 0.0762], '#ffffff', { cell: dial, glow: true, k: 1.1 }).bar([-0.15, 0.2, -0.03], [-0.3, 0.5, -0.05], 0.003, STEEL, 4);
  b.at(0, 0, -v1); b.box(6.5, 1.382, 0.14, 0.4, 0.25, 0.22, CARTON, { front: cell('carton') });

  // Boxes of records against both walls, a paper basket that is full, posters nobody hung up.
  const box = (x: number, q: number, up: number, yaw: number, high = 0.34, w0 = 0.38) => { b.at(x, up, -q, yaw); b.box(0, 0, 0, w0, high, 0.36, CARTON, { front: cell('carton'), top: cell('carton') }); };
  box(3.64, 19.1, 0, 0.1); box(3.66, 19.1, 0.341, -0.12); box(3.64, 19.12, 0.682, 0.06, 0.28); box(3.66, 19.62, 0, 0.05); box(3.67, 19.6, 0.341, 0.15, 0.3); box(3.64, 18.55, 0, -0.1); box(4.16, 20.02, 0, 0.06, 0.32, 0.4);
  box(6.64, 18.1, 0, -0.06); box(6.65, 18.08, 0.341, 0.1, 0.3); box(6.66, 18.62, 0, 0.05); box(6.64, 18.62, 0.341, -0.14); box(6.66, 18.6, 0.682, 0.02, 0.26); box(6.6, 19.9, 0, 0.1); box(6.06, 20.05, 0, -0.05); box(6.1, 20.05, 0.341, 0.08, 0.3);
  // An open one, with the records showing.
  b.at(3.68, 0, -18.0, 0.25); b.box(0, 0, 0.18, 0.36, 0.26, 0.012, CARTON, { front: cell('carton'), faces: 'ufb' }).box(0, 0, -0.18, 0.36, 0.26, 0.012, CARTON, { faces: 'ufb' }); for (const s of [-1, 1]) b.box(s * 0.175, 0, 0, 0.012, 0.26, 0.36, CARTON, { faces: 'ulr' }); for (let i = 0; i < 12; i++) b.box(0, 0.02, 0.15 - i * 0.026, 0.315, 0.315, 0.004, ['#e9e2d0', '#b5402c', '#1f5fa8', '#e0b23c', '#1a1a1a', '#2f7d66', '#7c3fa0'][(i * 3) % 7], { faces: 'ufb', k0: 0.4 });
  b.at(4.2, 0, -18.62); b.add(new THREE.CylinderGeometry(0.14, 0.11, 0.3, 16, 1, true).translate(0, 0.15, 0), '#4a4d50'); for (let i = 0; i < 8; i++) { const a = i * 2.4, q = 0.085 * Math.sqrt(i / 8); b.add(new THREE.IcosahedronGeometry(0.045, 0).translate(Math.cos(a) * q, 0.28 + (i % 3) * 0.022, Math.sin(a) * q), '#f1ecdc'); } b.add(new THREE.IcosahedronGeometry(0.04, 0).translate(0.22, 0.035, 0.08), '#f1ecdc');
  b.at(u1 - 0.1, 0, -19.3, -Q, -0.07); poster(b, 'poster2', 0, 0.02, 0.5, 0.717, 0, 1); b.at(u0, 0, -17.95, Q); poster(b, 'poster3', 0, 1.15, 0.5, 0.717); b.at(u0, 0, -18.9, Q); poster(b, 'poster6', 0, 1.35, 0.46, 0.66); b.at(u1, 0, -18.7, -Q); poster(b, 'poster0', 0, 1.3, 0.5, 0.717);
}
/** The lit scale of the radio, out of its front. */
const dial = (() => { const [a, b, c, d] = cell('radio'), W = (c - a) / 120, H = (d - b) / 62; return [a + 74 * W, b + 33 * H, a + 115 * W, b + 55 * H] as const; })();

/** Glass and lamplight, drawn additively: clear glass is what it reflects, most along its edges as seen from the door. */
export function officeGlass(b: Bake): void {
  const line = (pts: [r: number, y: number][], sides: number, css: string, k: number, edge: number) => {
    for (let i = 0; i < sides; i++) {
      const a0 = -Q + (i / sides) * Math.PI, a1 = -Q + ((i + 1) / sides) * Math.PI, rim = Math.abs(Math.sin((a0 + a1) / 2)) ** 4, streak = i === Math.floor(sides * 0.28) ? 0.5 : i === Math.floor(sides * 0.8) ? 0.22 : 0;
      for (let j = 1; j < pts.length; j++) { const [r0, y0] = pts[j - 1], [r1, y1] = pts[j], at = (a: number, q: number, y: number): P => [Math.sin(a) * q, y, Math.cos(a) * q]; b.quad(at(a0, r0, y0), at(a1, r0, y0), at(a1, r1, y1), at(a0, r1, y1), css, { glow: true, k: k + rim * edge + streak * edge }); }
    }
  };
  b.at(JUG.x, DESK.y, JUG.z);
  line([[0.052, 0], [0.059, 0.012], [0.059, 0.2], [0.05, 0.228], [0.026, 0.252], [0.018, 0.27], [0.017, 0.315], [0.021, 0.318], [0.021, 0.328]], 14, '#fff6e4', 0.006, 0.2);
  line([[0.05, 0.006], [0.055, 0.014], [0.055, 0.172]], 10, '#fff3da', 0.005, 0.03);
  b.quad([-0.055, 0.171, 0.012], [0.055, 0.171, 0.012], [0.055, 0.174, 0.012], [-0.055, 0.174, 0.012], '#fff3da', { glow: true, k: 0.16 }); // how much is left
  const halo = (x: number, y: number, z: number, r: number, css: string, k: number) => { b.at(0, 0, 0); b.quad([x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], css, { cell: cell('glow'), glow: true, k }); };
  halo(LAMP.x, LAMP.y - 0.02, LAMP.z + 0.11, 0.3, '#ff9d45', 0.5); halo(5.98, 1.52, -OFFICE.v1 + 0.25, 0.16, '#ffb35a', 0.3);
}
