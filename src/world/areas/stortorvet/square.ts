import { lamps } from '../../../shade/lamps';
import type { Point } from '../../landmarks/builder';
import { PLAIN, face, type Plan } from '../../jernbanetorget/kit';
import { Model, type P2 } from './kit';
import { DECAL } from './textures';

/**
 * The square itself, in map directions around ORIGIN (u = east, v = north). The statue stands where the published position puts it,
 * good to some metres; stalls and lamps are placed by eye from photographs, clear of platforms, paths and trees on the map.
 */
export const ORIGIN = { x: 970, z: 640 };
const at = (x: number, z: number): P2 => [x - ORIGIN.x, ORIGIN.z - z];
const G = 10.85, BRONZE = '#84b5a0', LIGHT = '#9ac7b3', DARK = '#5f8877', GRANITE = '#a5776a', IRON = '#26322d', CANVAS = '#efece4', WOOD = '#6b5744';
/** Along the tracks in front of Glasmagasinet, as a map direction. */
const ALONG = [0.82, 0.572];

export function square(): Model {
  const m = new Model();
  king(m, ...at(976.5, 641.5));
  // Two rows of flower stalls along the tracks.
  const row = (x: number, z: number, n: number) => { for (let i = 0; i < n; i++) stall(m, x + ALONG[0] * 8.2 * i, z + ALONG[1] * 8.2 * i, i); };
  row(956.5, 624.5, 3); row(950.5, 633, 3);
  for (const [x, z, w] of [[953.5, 644.5, 4], [960.5, 649.5, 5], [969, 653.5, 3.5]]) bed(m, x, z, w);
  for (const [x, z] of [[962, 617.8], [984, 633.6], [991, 655], [964, 655.8], [947.5, 639]]) lamp(m, ...at(x, z));
  for (const [x, z] of [[981, 652], [986, 645.5], [971.5, 648.8]]) bench(m, x, z);
  // Rim of the little fountain.
  const c: Plan = [at(987.5, 670), at(990.2, 668.8), at(989.2, 666.5), at(986.6, 667.6)];
  for (let i = 0; i < 4; i++) { const f = face(c[i], c[(i + 1) % 4]); m.bar(f, -0.3, f.len + 0.3, G - 1, G + 0.25, 0, 0.45, '#a9a39b'); }
  return m;
}

/** Christian IV (Carl Ludvig Jacobsen, 1880) in hat, cape and high boots, pointing down at the ground: the town shall lie here. */
function king(m: Model, u: number, v: number): void {
  const heading = [0.906, -0.42]; // towards the cathedral, as u, v
  const p = (fwd: number, right: number, y: number): Point => [u + heading[0] * fwd + heading[1] * right, y, v + heading[1] * fwd - heading[0] * right];
  const box = (half: number, y0: number, y1: number, css: string, k = 1) => { const a = p(half, -half, 0), b = p(half, half, 0), f = face([b[0], b[2]], [a[0], a[2]]); m.crate('stone', f, 0, half * 2, y0, y1, -half * 2, 0, css, k); return f; };
  for (let i = 0; i < 3; i++) box(2.5 - i * 0.42, G - 1, G + 0.2 + i * 0.2, '#b3a69c', 1 - i * 0.03);
  box(1.3, G + 0.6, G + 1, GRANITE); box(1.12, G + 1, G + 1.2, GRANITE, 1.06);
  const die = box(0.98, G + 1.2, G + 3.1, GRANITE, 1.08); m.panel('decal', die, 0.38, 1.58, G + 1.45, G + 2.85, 0.03, '#ffffff', 1, DECAL.plaque);
  box(1.14, G + 3.1, G + 3.35, GRANITE); box(0.95, G + 3.35, G + 3.5, GRANITE, 0.95);
  const y = G + 3.5, turn = Math.atan2(-heading[0], -heading[1]);
  const limb = (css: string, n: number, ...r: [number, number, number, number, number?][]) => m.tube(r.map(([f, s, h, a, b]) => ({ p: p(f, s, y + h), r: a, r2: b ?? a })), css, n, turn);
  box(0.72, y, y + 0.12, BRONZE, 0.85);
  // Boots with wide turned-down tops, breeches, and a doublet that flares over the hips.
  for (const [s, f] of [[-0.25, -0.04], [0.27, 0.16]]) {
    limb(BRONZE, 10, [f, s, 0.1, 0.13, 0.15], [f, s, 0.35, 0.11, 0.12], [f, s, 0.75, 0.15], [f, s, 0.98, 0.17], [f, s, 1, 0.23], [f, s, 1.2, 0.25], [f, s, 1.21, 0.17], [f * 0.6, s * 0.95, 1.35, 0.2], [f * 0.3, s * 0.8, 1.6, 0.23]);
    m.egg(p(f + 0.13, s, y + 0.17), [0.1, 0.09, 0.22], BRONZE, -Math.atan2(heading[0], -heading[1]), 8);
  }
  limb(BRONZE, 12, [0, 0, 1.45, 0.5, 0.36], [0, 0, 1.7, 0.42, 0.33], [0.02, 0, 1.9, 0.36, 0.29], [0.05, 0, 2.15, 0.39, 0.33], [0.02, 0, 2.4, 0.44, 0.28], [0, 0, 2.53, 0.34, 0.22], [0, 0, 2.6, 0.16]);
  limb(LIGHT, 12, [0.02, 0, 2.47, 0.36, 0.29], [0.01, 0, 2.6, 0.17, 0.17]); limb(LIGHT, 12, [0.02, 0, 1.86, 0.375, 0.305], [0.02, 0, 1.93, 0.375, 0.305]);
  // Cape hanging from the shoulders.
  limb(DARK, 10, [-0.16, 0, 2.5, 0.42, 0.14], [-0.3, 0, 2.1, 0.52, 0.16], [-0.36, 0.02, 1.5, 0.6, 0.18], [-0.38, 0.04, 1.12, 0.6, 0.14]);
  // Right arm out and down with a pointing finger; left hand on the hip.
  limb(BRONZE, 8, [0, 0.4, 2.4, 0.15], [0.14, 0.66, 2.1, 0.135], [0.36, 0.86, 1.86, 0.1]); limb(LIGHT, 8, [0.32, 0.83, 1.9, 0.125], [0.39, 0.89, 1.83, 0.12]); limb(BRONZE, 6, [0.38, 0.88, 1.84, 0.08], [0.47, 0.97, 1.75, 0.075], [0.6, 1.06, 1.64, 0.025]);
  limb(BRONZE, 8, [0, -0.4, 2.4, 0.15], [-0.1, -0.72, 2.06, 0.135], [0.14, -0.46, 1.84, 0.09]);
  // Head with a pointed beard, and a wide hat turned up on one side, with a plume.
  m.egg(p(0.04, 0, y + 2.8), [0.14, 0.19, 0.16], BRONZE, 0, 12); m.egg(p(0.15, 0, y + 2.67), [0.07, 0.11, 0.07], BRONZE, 0, 8); m.egg(p(0.18, 0, y + 2.8), [0.035, 0.05, 0.035], BRONZE, 0, 6); m.egg(p(-0.08, 0, y + 2.74), [0.17, 0.2, 0.16], DARK, 0, 10);
  limb(BRONZE, 14, [0.02, 0.02, 2.86, 0.2], [0.02, 0.02, 2.9, 0.33, 0.35], [0.02, 0.02, 2.95, 0.36, 0.38], [0.02, 0.02, 2.94, 0.2], [0, 0.01, 3.1, 0.18], [-0.01, 0, 3.14, 0.1]); m.egg(p(-0.12, -0.22, y + 3.04), [0.1, 0.09, 0.2], LIGHT, 0.6, 8);
}

/** White market tent over tables of flowers. */
function stall(m: Model, x: number, z: number, seed: number): void {
  const [u, v] = at(x, z), f0 = face([u, v], [u + ALONG[0], v - ALONG[1]]), f = { ...f0, u: f0.u - f0.du * 3, v: f0.v - f0.dv * 3, len: 6 }, q = (s: number, y: number, o: number): Point => m.at(f, s, G + y, o);
  for (const s of [0.05, 3, 5.95]) for (const o of [-1.45, 1.45]) { const a = q(s, 0, o); m.post(a[0], a[2], G - 0.5, G + 2.25, 0.035, '#c9cccd', 4); }
  for (const s of [0, 3]) { // two square tops side by side
    const c = q(s + 1.5, 3.25, 0), e = [q(s, 2.3, 1.5), q(s + 3, 2.3, 1.5), q(s + 3, 2.3, -1.5), q(s, 2.3, -1.5)];
    e.forEach((a, i) => { const b = e[(i + 1) % 4]; m.quad('top', a, b, c, c, CANVAS, PLAIN, [1, 0.96, 0.92, 0.96][i]); m.quad('stone', [a[0], a[1] - 0.25, a[2]], [b[0], b[1] - 0.25, b[2]], b, a, CANVAS, PLAIN, 0.95); });
  }
  for (const [o, h] of [[1.15, 0.55], [0.35, 0.75], [-1, 0.75]]) {
    m.crate('stone', f, 0.2, 5.8, G + h - 0.08, G + h, o - 0.35, o + 0.35, WOOD); for (const s of [0.5, 3, 5.5]) m.crate('stone', f, s - 0.04, s + 0.04, G - 0.3, G + h - 0.08, o - 0.3, o + 0.3, '#4c443a');
    const a: [number, number, number, number] = [DECAL.flowers[0], DECAL.flowers[1], DECAL.flowers[2], DECAL.flowers[1] + 0.07 + 0.03 * ((seed + h * 10) % 3)];
    m.quad('decal', q(0.2, h + 0.2, o + 0.36), q(5.8, h + 0.2, o + 0.36), q(5.8, h + 0.32, o - 0.36), q(0.2, h + 0.32, o - 0.36), '#ffffff', a); m.quad('decal', q(0.2, h, o + 0.36), q(5.8, h, o + 0.36), q(5.8, h + 0.21, o + 0.36), q(0.2, h + 0.21, o + 0.36), '#ffffff', [a[0], a[1] + 0.1, a[2], a[1] + 0.14], 0.85);
    m.quad('decal', q(5.8, h, o - 0.36), q(0.2, h, o - 0.36), q(0.2, h + 0.32, o - 0.36), q(5.8, h + 0.32, o - 0.36), '#ffffff', [a[0], a[1] + 0.16, a[2], a[1] + 0.21], 0.8);
  }
}

/** Pots of plants set out on the ground in front of the stalls. */
function bed(m: Model, x: number, z: number, w: number): void {
  const [u, v] = at(x, z), f = face([u, v], [u + ALONG[0] * w, v - ALONG[1] * w]), [a, b, c, d] = DECAL.flowers, q = (s: number, y: number, o: number): Point => m.at(f, s, G + y, o);
  m.quad('decal', q(0, 0.38, 0), q(w, 0.38, 0), q(w, 0.5, -1.6), q(0, 0.5, -1.6), '#ffffff', [a, b, c, b + (d - b) * 0.5]);
  for (const [s0, s1, o0, o1] of [[0, w, 0, 0], [w, w, 0, -1.6], [w, 0, -1.6, -1.6], [0, 0, -1.6, 0]]) m.quad('decal', q(s0, 0, o0), q(s1, 0, o1), q(s1, o1 < 0 ? 0.5 : 0.38, o1), q(s0, o0 < 0 ? 0.5 : 0.38, o0), '#ffffff', [a, b + 0.02, c, b + 0.07], 0.8);
}

/** Cast-iron standard with five globes. */
function lamp(m: Model, u: number, v: number): void {
  m.tube([{ p: [u, G - 0.5, v], r: 0.2 }, { p: [u, G + 0.7, v], r: 0.17 }, { p: [u, G + 0.8, v], r: 0.09 }, { p: [u, G + 3.7, v], r: 0.06 }, { p: [u, G + 4.5, v], r: 0.05 }], IRON, 8);
  m.egg([u, G + 4.75, v], [0.24, 0.24, 0.24], '#f4f1e6', 0, 10); lamps.add(u + ORIGIN.x, G + 4.4, ORIGIN.z - v, { power: 1.1, reach: 1.25 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4, e: P2 = [u + Math.cos(a) * 0.62, v + Math.sin(a) * 0.62]; m.tube([{ p: [u, G + 3.45, v], r: 0.035 }, { p: [e[0], G + 3.55, e[1]], r: 0.035 }, { p: [e[0], G + 3.85, e[1]], r: 0.05 }], IRON, 4); m.egg([e[0], G + 4.1, e[1]], [0.22, 0.22, 0.22], '#f4f1e6', 0, 8); }
}

function bench(m: Model, x: number, z: number): void {
  const [u, v] = at(x, z), f = face([u, v], [u + ALONG[0] * 2, v - ALONG[1] * 2]);
  m.crate('stone', f, 0, f.len, G + 0.4, G + 0.48, 0, 0.5, WOOD); m.crate('stone', f, 0, f.len, G + 0.6, G + 0.95, -0.04, 0, WOOD); for (const s of [0.15, f.len - 0.2]) m.crate('stone', f, s, s + 0.06, G - 0.2, G + 0.9, -0.04, 0.45, IRON);
}
