import type { Face, Point } from '../../landmarks/builder';
import { Leaves, PLAIN, face, type Works } from '../karljohan/kit';
import type { Height } from '../karljohansgate/houses';
import { bench, sets, type Sets } from '../karljohansgate/street';
import { along, beside } from './line';
import { site } from './parts';
import { DECAL } from './textures';

const IRON = '#262a2b', GRANITE = '#a9a59d', GREEN = '#3f5f2f', LAWN = '#7d9850', BLOOM = ['#c8343c', '#e0a83a', '#d9578c', '#f0ead8', '#8d4fa6'], HEATHER = ['#8d5a72', '#6f7a4a', '#b9a79a', '#7a4560'];

/** Front gardens, by the number of the house: what stands along the pavement. Where the hedges and fences are is from photographs, their kind partly guessed. */
type Edge = 'picket' | 'spears' | 'hedge';
export const GARDENS: Record<number, Edge> = {
  108522799: 'spears', 108522794: 'spears', 108522801: 'hedge', 108522800: 'spears', 129367182: 'hedge', 129367167: 'spears', 129367177: 'picket', 129367176: 'picket', 129367162: 'hedge', 129376652: 'spears', 129376609: 'picket', 129376631: 'picket', 129376620: 'spears',
};
/** Distance of the fence from the middle of the track: behind the pavement. */
export const FENCE = 9.4;
const GATE = 1.1;

/** Things on the pavements and squares, shared with the test: places on the map. Tables stand in summer only. */
export const THINGS: readonly { kind: 'table' | 'bench' | 'planter' | 'bin' | 'rack'; x: number; z: number; css?: string }[] = [
  ...[[-422.6, -949.8], [-420.4, -947]].map(([x, z]) => ({ kind: 'table' as const, x, z, css: '#1d2a44' })),
  ...[[-498, -1014], [-501.5, -1010.8], [-505, -1007.6]].map(([x, z]) => ({ kind: 'table' as const, x, z, css: '#27352e' })),
  ...[[-548, -1080.4], [-544.6, -1078.2], [-541.4, -1076]].map(([x, z]) => ({ kind: 'table' as const, x, z, css: '#3f6f52' })),
  ...[[-513.5, -79.2], [-516, -77.2]].map(([x, z]) => ({ kind: 'table' as const, x, z, css: '#efe6d2' })),
  ...[[-556, -1078], [-566, -1084], [-575, -1099], [-489, -101], [-484, -92], [-476, -99]].map(([x, z]) => ({ kind: 'bench' as const, x, z })),
  ...[[-553, -1071.5], [-584, -1107], [-470.5, -86.5], [-492.5, -97.5]].map(([x, z]) => ({ kind: 'planter' as const, x, z })),
  ...[[-559.5, -1079.5], [-486.5, -96.5]].map(([x, z]) => ({ kind: 'bin' as const, x, z })),
  ...[[-536.5, -1061.5]].map(([x, z]) => ({ kind: 'rack' as const, x, z })),
];
/** The statue on Riddervolds plass. */
export const STATUE = { x: -481.5, z: -97.5 };

/** A green hump of leaves on the ground. */
const bush = (b: Works, x: number, v: number, g: number, r: number, css = GREEN): void => b.egg([x, g + r * 0.55, v], [r, r * 0.8, r], css, x, 6);
const SNOW = '#eef2f6';

/** Lawn, hedge or fence, gate and bushes in front of one villa. Tells where its birches stand. */
export function garden(o: Sets, leaves: Leaves, id: number, p: number[], doors: readonly (readonly [number, number])[], y: Height): void {
  const s = site(p), b = o.always, edge = GARDENS[id], [cx, cv] = s.at(s.width / 2, 0), out = Math.max(1, along(cx, -cv).d - FENCE), from = -2.4, to = s.width + 2.4, n = Math.ceil((to - from) / 2.2), G = (u: number, v: number, t = 0): Point => { const [x, w] = s.at(u, v); return [x, y(x, -w) + t, w]; };
  const gate = doors[0] ? (() => { let best = s.width / 2, d = Infinity; for (let u = 0; u <= s.width; u += 0.4) { const q = s.at(u, 0), e = Math.hypot(q[0] - doors[0][0], q[1] + doors[0][1]); if (e < d) { d = e; best = u; } } return best; })() : s.width / 2;
  for (let i = 0; i < n; i++) {
    const u0 = from + (i * (to - from)) / n, u1 = from + ((i + 1) * (to - from)) / n, rows = Math.max(1, Math.round((out + 4) / 2.2));
    for (let k = 0; k < rows; k++) { const v0 = -out + (k * (out + 4)) / rows, v1 = -out + ((k + 1) * (out + 4)) / rows; b.quad('top', G(u0, v0, 0.06), G(u1, v0, 0.06), G(u1, v1, 0.06), G(u0, v1, 0.06), LAWN, [0, 0, 1, 1], 0.95 + ((i * 7 + k * 3) % 5) * 0.02); }
    if (u1 > gate - GATE && u0 < gate + GATE) continue;
    const A = G(u0, -out), C = G(u1, -out), f = face([A[0], A[2]], [C[0], C[2]]), low = Math.min(A[1], C[1]) - 0.3, g = Math.max(A[1], C[1]);
    if (edge === 'hedge') { b.rake('top', f, [0, low], [f.len, low], g + 1.25 - low, -0.75, 0, GREEN, 0.95 + (i % 3) * 0.05); o.winter.bar(f, 0, f.len, g + 1.25, g + 1.37, -0.75, 0, SNOW); continue; } // `top` is white in snow, also on the sides
    if (edge === 'spears') { b.bar(f, 0, f.len, low, g + 0.4, -0.3, 0, GRANITE); b.strip(f, 0, f.len, g + 0.4, g + 1.35, -0.15, DECAL.spears, 2.4); b.bar(f, -0.06, 0.06, g + 0.4, g + 1.45, -0.21, -0.09, IRON); } else { b.strip(f, 0, f.len, g + 0.02, g + 1.1, 0, DECAL.picket, 2.2); b.bar(f, -0.07, 0.07, g - 0.2, g + 1.15, -0.14, 0, '#efede4'); }
    if (i % 2) { const q = G(u0 + 0.6, -out + 1); const r = 0.55 + (i % 3) * 0.12; bush(b, q[0], q[2], q[1], r); bush(o.winter, q[0], q[2], q[1] + r * 0.3, r * 0.94, SNOW); }
  }
  // The path to the door, and posts on both sides of it.
  for (let k = 0; k < 3; k++) { const v0 = -out - 0.2 + (k * (out + 0.2)) / 3, v1 = -out - 0.2 + ((k + 1) * (out + 0.2)) / 3; b.quad('top', G(gate - 0.8, v0, 0.1), G(gate + 0.8, v0, 0.1), G(gate + 0.8, v1, 0.1), G(gate - 0.8, v1, 0.1), '#b5b1a7', PLAIN); }
  for (const e of [-GATE, GATE]) { const q = G(gate + e, -out + 0.1); b.bar(face([q[0] - 0.2, q[2]], [q[0] + 0.2, q[2]]), 0, 0.4, q[1] - 0.3, q[1] + 1.5, -0.2, 0.2, edge === 'picket' ? '#efede4' : GRANITE); }
  // A birch at one end of the garden.
  const q = G(id % 2 ? -1.6 : s.width + 1.6, 1.5); b.tube([{ p: [q[0], q[1] - 0.2, q[2]], r: 0.15 }, { p: [q[0] + 0.1, q[1] + 4.5, q[2]], r: 0.09 }], '#e6e3da', 6);
  leaves.add(q[0], q[1] + 5.4, -q[2], 1.5, 1.5); leaves.add(q[0] + 0.6, q[1] + 4.4, -q[2] + 0.5, 1.1, 1.2); leaves.add(q[0] - 0.7, q[1] + 4.2, -q[2] - 0.3, 1, 1.3);
  b.block([q[0] - 0.15, q[2] - 0.15, q[0] + 0.15, q[2] + 0.15], q[1] - 0.5, q[1] + 4);
}

/** A table under a parasol with four chairs. */
function table(b: Works, x: number, v: number, g: number, css: string): void {
  b.lathe('stone', [x, v], [[0.03, g], [0.03, g + 2.3]], '#b9b6ae', 4); b.lathe('stone', [x, v], [[1.15, g + 2.1], [1.1, g + 2.2], [0.02, g + 2.65]], css, 8); b.lathe('stone', [x, v], [[0.4, g + 0.72], [0.4, g + 0.76], [0.01, g + 0.765]], '#8b6b48', 8);
  for (let c = 0; c < 4; c++) { const t = c * 1.571 + 0.5, u = x + Math.cos(t) * 0.75, w = v + Math.sin(t) * 0.75, f: Face = { u: u + Math.sin(t) * 0.2, v: w - Math.cos(t) * 0.2, du: -Math.sin(t), dv: Math.cos(t), len: 0.4 }; b.bar(f, 0, 0.4, g + 0.02, g + 0.46, -0.2, 0.2, '#3d4143', 0.9); b.bar(f, 0, 0.4, g + 0.46, g + 0.86, 0.15, 0.2, '#3d4143'); }
}

/** What stands on pavements and squares, between two places along the line. */
export function furnish(o: Sets, y: Height, from: number, to: number): void {
  const b = o.always, here = (x: number, z: number): boolean => { const { s } = along(x, z); return s >= from && s < to; };
  for (const { kind, x, z, css } of THINGS) {
    if (!here(x, z)) continue;
    const g = y(x, z), { s } = along(x, z), q = beside(s, 0), turn = Math.atan2(q.dz, q.dx);
    if (kind === 'table') table(o.summer, x, -z, g, css!);
    else if (kind === 'bench') { bench(b, x, z, g, turn, true); b.block([x - 0.9, -z - 0.5, x + 0.9, -z + 0.5], g - 0.4, g + 0.9); }
    else if (kind === 'bin') b.lathe('stone', [x, -z], [[0.26, g - 0.1], [0.28, g + 0.95], [0.2, g + 1.1], [0.01, g + 1.12]], '#2f4a3c', 8);
    else if (kind === 'rack') for (let i = 0; i < 7; i++) { const d = (i - 3) * 0.75, u = x + q.dx * d, v = -(z + q.dz * d); b.tube([{ p: [u - q.dz * 0.4, g - 0.1, v - q.dx * 0.4], r: 0.03 }, { p: [u - q.dz * 0.4, g + 0.75, v - q.dx * 0.4], r: 0.03 }, { p: [u + q.dz * 0.4, g + 0.75, v + q.dx * 0.4], r: 0.03 }, { p: [u + q.dz * 0.4, g - 0.1, v + q.dx * 0.4], r: 0.03 }], '#8b9092', 4); }
    else {
      b.lathe('stone', [x, -z], [[0.6, g - 0.2], [0.6, g + 0.55], [0.5, g + 0.55], [0.48, g + 0.48]], '#383c3d', 10); b.block([x - 0.5, -z - 0.5, x + 0.5, -z + 0.5], g - 0.5, g + 0.6);
      for (const [w, list] of [[o.warm, BLOOM], [o.winter, HEATHER]] as const) for (let i = 0; i < 7; i++) { const t = i * 2.4, r = i ? 0.34 : 0; w.egg([x + Math.cos(t) * r, g + 0.62, -z + Math.sin(t) * r], [0.22, 0.2, 0.22], i % 3 === 1 ? '#4f7a35' : list[i % list.length], i, 6); }
    }
  }
  if (here(STATUE.x, STATUE.z)) statue(b, STATUE.x, -STATUE.z, y(STATUE.x, STATUE.z));
}

/** A dark bronze figure on a block of granite. Whom it shows was not found out, so it is only a standing figure. */
function statue(b: Works, u: number, v: number, g: number): void {
  b.box('stone', [u - 1, v - 1, u + 1, v + 1], g - 0.4, g + 0.3, GRANITE); b.box('stone', [u - 0.62, v - 0.62, u + 0.62, v + 0.62], g + 0.3, g + 2.1, '#b7b1a6'); b.box('stone', [u - 0.74, v - 0.74, u + 0.74, v + 0.74], g + 2.1, g + 2.3, GRANITE); b.block([u - 1, v - 1, u + 1, v + 1], g - 0.5, g + 4);
  const css = '#4b5a50', t = g + 2.3;
  b.tube([{ p: [u, t, v], r: 0.3, r2: 0.24 }, { p: [u, t + 0.9, v], r: 0.22, r2: 0.18 }, { p: [u, t + 1.3, v], r: 0.26, r2: 0.17 }, { p: [u, t + 1.55, v], r: 0.08 }], css, 8); b.egg([u, t + 1.72, v], [0.12, 0.16, 0.13], css, 0, 8);
  for (const s of [-1, 1]) b.tube([{ p: [u + s * 0.25, t + 1.42, v], r: 0.08 }, { p: [u + s * 0.34, t + 1.1, v - 0.05], r: 0.07 }, { p: [u + s * 0.12, t + 0.98, v - 0.24], r: 0.05 }], css, 6);
}
export { sets, type Sets };
