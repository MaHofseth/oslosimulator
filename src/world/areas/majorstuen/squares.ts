import { lamps } from '../../../shade/lamps';
import { face } from '../../jernbanetorget/kit';
import type { Point } from '../../landmarks/builder';
import * as THREE from 'three';
import type { Works } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { bench } from '../karljohansgate/street';
import type { Table } from '../lokka/street';
import type { Height } from './ground';
import { at, square, type Spot } from './plan';

/*
 * What stands on the squares. The trees are those of the map; the rest is placed after photographs, but not measured. A list for each kind,
 * so that the tests can see that nothing stands in a street, at a kerb or near the rails.
 */
const GRANITE = '#cfcac0', IRON = '#303437', STEEL = '#9aa0a3', WOOD = '#9b7450', BRONZE = '#6f6048';
/** The square before Majorstuhuset in a frame of its own: along its front, and out from it. */
const A = [0.7916, -0.611] as const, B = [0.611, 0.7916] as const;
const front = (a: number, b: number): Spot => [-687.3 + A[0] * a + B[0] * b, -1204.9 + A[1] * a + B[1] * b];
/** Ways to turn things: along Kirkeveien, across it, along Bogstadveien, along the platforms of the underground. */
export const TURN = { kirke: Math.atan2(A[1], A[0]), over: Math.atan2(B[1], B[0]), bogstad: Math.atan2(0.78, 0.625), rail: Math.atan2(-0.7741, -0.633) };

export interface Tree { x: number; z: number; /** Height of the crown's middle, and its radius. */ high: number; r: number; css: string; clipped?: boolean; seat?: boolean }
const tree = (high: number, r: number, css: string, seat = false) => ([x, z]: Spot): Tree => ({ x, z, high, r, css, seat });
const spots = (s: string): Spot[] => s.split(' ').map((q) => { const [x, z] = q.split(',').map(Number); return [x, z] as const; });
const LINDENS = spots('-556.4,-1091.6 -559.1,-1094.9 -561.1,-1097.6 -563.1,-1100 -565.1,-1102.5 -567.1,-1105 -569,-1107.4 -570.9,-1109.7 -572.8,-1112.1 -575,-1114.8 -576.9,-1117.2 -565.5,-1082.3 -568.5,-1084 -571.6,-1085.8 -574.3,-1087.4 -577,-1088.9 -579.8,-1090.6 -582.6,-1092.2 -585.5,-1093.9 -588.2,-1095.5 -590.5,-1096.8 -593.4,-1098.5');
export const TREES: readonly Tree[] = [
  ...spots('-694.1,-1187.7 -684.1,-1195 -688.9,-1192 -696.7,-1184.5 -701,-1182.3').map(tree(4.9, 2.1, '#6d9a43', true)),
  ...spots('-637.5,-1172 -645.2,-1176.8 -653.4,-1171.7').map(tree(4.6, 1.8, '#74a048')), tree(5, 2.3, '#8f3f3a', true)([-632.2, -1167.7]), tree(5.4, 2.3, '#648f3e', true)([-634.7, -1183.2]),
  ...LINDENS.map((p): Tree => ({ ...tree(3.9, 1.45, '#5f8f3c')(p), clipped: true })), ...spots('-583.2,-1120.6 -594.9,-1108 -593.5,-1110.5 -595.4,-1104.5 -597.6,-1111.3 -592.6,-1113.2').map(tree(5.8, 2.5, '#5d8a39')), ...spots('-561.7,-1085.6 -559.4,-1088.5').map(tree(5, 2, '#6d9a43')),
  // At the station: before the red block and in the paving by the bicycles.
  tree(7.2, 3.6, '#55823a')(at(6, -21)), ...[[26, -18.5], [38, -18.5], [50, -18.5], [33, -33], [55, -32]].map(([s, d]) => tree(4.6, 1.9, '#74a048')(at(s, d))), ...[[137.3, 20.4], [146, 20.6], [155.4, 20.8]].map(([s, d]) => tree(4.4, 1.5, '#6d9a43')(at(s, d))),
];
/** Seats: where, which way along, and with a back or not. */
export const BENCHES: readonly (readonly [x: number, z: number, turn: number, back: boolean])[] = [
  ...[-22.2, -12.6, -6.2].map((a) => [...front(a, 9.9), TURN.kirke, true] as const), ...[0.5, 14.5].map((a) => [...front(a, 10.4), TURN.kirke, true] as const),
  [-641.4, -1174.8, TURN.kirke, true], [-648.8, -1174.6, TURN.kirke, true], [-628.6, -1172.2, TURN.bogstad, true], [-622.4, -1168.8, TURN.bogstad, false],
  ...([[-579, -1112], [-571.5, -1088.4], [-562, -1091.6], [-584.6, -1109.4], [-588.4, -1104.8]] as const).map(([x, z], i) => [x, z, i % 2 ? TURN.bogstad : -0.79, true] as const), [-552.3, -1078.6, 0.53, true], [-548.5, -1083.5, 0.9, true],
  ...[[16, -19], [44, -19], [44, -33]].map(([s, d]) => [...at(s, d), TURN.rail, true] as const),
];
/** Beds of flowers and low bushes in granite edges: middle, half length and half width, and the way they point. */
export const BEDS: readonly (readonly [x: number, z: number, l: number, w: number, turn: number])[] = [
  [...front(7.5, 9.8), 3.2, 1, TURN.kirke], [...front(-31, 7.6), 2.6, 0.9, TURN.kirke], [-640.5, -1180.4, 2.4, 0.9, TURN.kirke], [-627.4, -1178.9, 2.2, 0.8, TURN.bogstad], [-554.5, -1080.2, 1.6, 0.7, 0.53],
  ...[[32, -18.5], [44.5, -23.5], [21, -33], [61, -18]].map(([s, d]) => [...at(s, d), 2.6, 0.9, TURN.rail] as const),
];
/** Bicycle stands: the first, the step to the next, how many, and which way the bicycles point. */
export const RACKS: readonly (readonly [x: number, z: number, turn: number, n: number, over: number])[] = [
  [...front(-42.5, 3.2), TURN.kirke, 9, TURN.over], [...front(17.5, 11.5), TURN.kirke, 7, TURN.over], [-652.2, -1174.4, TURN.kirke, 5, TURN.over], [-549.5, -1085.6, TURN.bogstad, 5, TURN.kirke],
  ...[[22, -23], [22, -27.5], [49, -23], [49, -27.5], [64, -24]].map(([s, d], i) => [...at(s, d), TURN.rail, i === 4 ? 7 : 22, TURN.rail + Math.PI / 2] as const),
];
/** Modern lamp posts with a flat head. */
export const LAMPS: readonly Spot[] = [front(-38, 5.5), front(-27, 11.8), front(-1.5, 12.8), front(21, 12.8), [-658.6, -1171.6], [-641.6, -1182.2], [-628.8, -1183.6], [-617.5, -1168.7], at(-4, -12), at(14, -24.5), at(30, -25.5), at(58, -25.5), at(90, -20), at(10, 11), at(33, 10.5), at(64, 17.4), at(90, 17.8), at(146, 22.4)];
export const BINS: readonly Spot[] = [front(-9.1, 11.6), front(25, 10.8), front(-35, 4.6), [-643.4, -1178.9], [-626.4, -1170.5], [-565.4, -1088.6], [-546.6, -1080.6], at(18, -18), at(60, -22)];
/** Low posts of pale granite along the corners, where cars might be tempted. */
export const BOLLARDS: readonly Spot[] = [...[22.5, 24.3, 26.1].map((a) => front(a, 14.5)), [-654.6, -1212.4], [-653.6, -1214.4], [-639.8, -1185.8], [-638.2, -1187.2], [-636.4, -1188.6], [-634, -1189.5], [-632, -1188.8], [-630.4, -1186.9], ...[-8, -5, -2, 1].map((d) => at(-9.8, d + 9))];
/** Tables outside the cafés: before Majorstuhuset, at Vinkelgården, and by the kiosk of Valkyrie plass. */
export const TABLES: readonly Table[] = [
  ...[-21, -17.6, -14.2, -10.8, -7.4].map((a, i): Table => { const [x, z] = front(a, 3.4); return { x, z, dx: A[0], dz: A[1], css: i % 2 ? '#efe6d2' : '#8e2f2b' }; }),
  ...[2, 5.2, 8.4, 11.6].map((t): Table => ({ x: -626.1 + 0.784 * t - 1.75, z: -1153.3 - 0.621 * t - 2.25, dx: 0.784, dz: -0.621, css: '#2f4a3c' })), ...[0, 3].map((t): Table => ({ x: -537.4 - 0.1 * t, z: -1066.8, dx: 0.85, dz: 0.52, css: '#efe6d2' })).slice(0, 1),
];
/** The shelters of the buses, with the way they face, and their signs. */
export const SHELTERS: readonly (readonly [x: number, z: number, turn: number])[] = [[...front(-16.5, 13), TURN.kirke], [...front(8, 13), TURN.kirke]];
export const MAST: Spot = [-629.8, -1179.6], BEAR: Spot = [-729, -1155], COLUMN = front(3, 12.4);

/** Crowns of trees and bushes, each in a colour of its own, lighter on top. */
export class Leaves {
  css = '#6d9a43'; private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly c = new THREE.Color();
  add(x: number, y: number, z: number, r: number, high = 1.2): void {
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, n = p.count, seen = (i: number, k: 0 | 1 | 2): number => Math.sin(p.getX(i) * 9.1 + p.getY(i) * 7.3 + p.getZ(i) * 5.7 + k) * r * 0.09; this.c.set(this.css);
    for (let i = 0; i < n; i++) p.setXYZ(i, p.getX(i) + seen(i, 0), (p.getY(i) + seen(i, 1)) * high, p.getZ(i) + seen(i, 2));
    g.rotateY(x * 3).translate(x, y, z).computeVertexNormals(); this.pos.push(...(p.array as Float32Array)); this.nor.push(...(g.attributes.normal.array as Float32Array));
    for (let i = 0; i < n; i++) { const k = 0.78 + 0.3 * Math.max(0, Math.min(1, (p.getY(i) - y) / (r * high) / 2 + 0.5)) + 0.08 * Math.sin(Math.floor(i / 3) * 12.9); this.col.push(this.c.r * k, this.c.g * k, this.c.b * k); }
    g.dispose();
  }
  geometry(): THREE.BufferGeometry { const a = (l: number[]): THREE.BufferAttribute => new THREE.Float32BufferAttribute(l, 3); return new THREE.BufferGeometry().setAttribute('position', a(this.pos)).setAttribute('normal', a(this.nor)).setAttribute('color', a(this.col)); }
  get empty(): boolean { return !this.pos.length; }
}

/** What carries a crown, and the leaves themselves. Clipped ones are like drums. */
export function trees(b: Works, leaves: Leaves, list: readonly Tree[], y: Height): void {
  for (const { x, z, high, r, clipped, seat, css } of list) {
    leaves.css = css; const g = y(x, z), lean = Math.sin(x * 3.1) * 0.12; b.tube([{ p: [x, g - 0.2, -z], r: 0.08 + r * 0.055 }, { p: [x + lean, g + high - r * 0.5, -z], r: 0.05 + r * 0.03 }], '#5f5347', 6); b.block([x - 0.16, -z - 0.16, x + 0.16, -z + 0.16], g - 1, g + 3);
    if (clipped) leaves.add(x + lean, g + high, z, r, 1.05);
    else { for (let i = 0; i < 4; i++) { const a = i * 1.571 + x, s = r * 0.48; b.tube([{ p: [x + lean, g + high - r * 0.9, -z], r: 0.05 }, { p: [x + Math.cos(a) * s, g + high - r * 0.1, -z + Math.sin(a) * s], r: 0.02 }], '#5f5347', 4); leaves.add(x + Math.cos(a) * s, g + high + (i % 2) * r * 0.35, z - Math.sin(a) * s, r * 0.72, 1.1); } leaves.add(x + lean, g + high + r * 0.75, z, r * 0.74, 1.05); }
    if (seat) { for (const [w, h0, h1, css] of [[1.15, -0.2, 0.38, GRANITE], [1.2, 0.38, 0.45, WOOD]] as const) b.lathe('stone', [x, -z], [[w, g + h0], [w, g + h1], [0.75, g + h1], [0.75, g + h0]], css, 12); b.block([x - 0.95, -z - 0.95, x + 0.95, -z + 0.95], g - 1, g + 0.45); }
    else if (!clipped && square(x, z)?.name !== 'valkyrie') b.lathe('stone', [x, -z], [[0.75, g + 0.005], [0.75, g + 0.025], [0.2, g + 0.026]], '#57534c', 8);
  }
}
/** A wall plane through the middle of something, `len` long. */
const plane = (x: number, z: number, turn: number, len: number): ReturnType<typeof face> => { const c = Math.cos(turn), s = Math.sin(turn); return face([x - (c * len) / 2, -(z - (s * len) / 2)], [x + (c * len) / 2, -(z + (s * len) / 2)]); };
const prism = (b: Works, x: number, z: number, turn: number, l: number, w: number, y0: number, y1: number): void => { const c = Math.cos(turn), s = Math.sin(turn), q = (f: number, g: number): [number, number] => [x + c * f - s * g, -(z + s * f + c * g)]; b.prism([q(-l, w), q(l, w), q(l, -w), q(-l, -w)], y0, y1); };

export function beds(b: Works, leaves: Leaves, blooms: Works, y: Height, here: (x: number, z: number) => boolean): void {
  for (const [x, z, l, w, turn] of BEDS) if (here(x, z)) {
    const g = y(x, z), f = plane(x, z, turn, l * 2), seed = x * 7 + z;
    b.bar(f, 0, l * 2, g - 0.4, g + 0.42, w - 0.16, w, GRANITE); b.bar(f, 0, l * 2, g - 0.4, g + 0.42, -w, 0.16 - w, GRANITE); for (const e of [0, l * 2 - 0.16]) b.bar(f, e, e + 0.16, g - 0.4, g + 0.42, 0.16 - w, w - 0.16, GRANITE);
    b.bar(f, 0.16, l * 2 - 0.16, g - 0.1, g + 0.34, 0.16 - w, w - 0.16, '#5b4a3a'); prism(b, x, z, turn, l, w, g - 1, g + 0.5);
    leaves.css = '#55823a'; const c = Math.cos(turn), s = Math.sin(turn), n = Math.round(l * 11);
    for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2 * (l - 0.45), o = (((i * 2) % 5) / 2 - 1) * (w - 0.35), u = x + c * a - s * o, v = z + s * a + c * o; if ((i + Math.floor(seed)) % 6 === 0) leaves.add(u, g + 0.46, v, 0.27, 0.8); else blooms.egg([u, g + 0.42, -v], [0.13, 0.14, 0.13], ['#d8573f', '#f0c53c', '#e9e2ef', '#b0508f', '#5f8f3c'][(i + Math.floor(seed)) % 5], i, 5); }
  }
}

function bicycle(b: Works, x: number, z: number, g: number, turn: number, css: string): void {
  const c = Math.cos(turn), s = Math.sin(turn), p = (a: number, h: number): Point => [x + c * a, g + h, -(z + s * a)], bar = (a: Point, q: Point, r = 0.018, k = css): void => b.rod(a, q, r, k);
  for (const a of [-0.52, 0.52]) b.tube(Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI * 2; return { p: p(a + Math.cos(t) * 0.32, 0.34 + Math.sin(t) * 0.32), r: 0.018 }; }), '#1f2123', 3);
  bar(p(-0.52, 0.34), p(-0.14, 0.3)); bar(p(-0.14, 0.3), p(-0.28, 0.85)); bar(p(-0.28, 0.76), p(0.36, 0.8)); bar(p(-0.14, 0.3), p(0.36, 0.74)); bar(p(0.52, 0.34), p(0.35, 1)); bar(p(-0.52, 0.34), p(-0.27, 0.76));
  b.egg([x - c * 0.28, g + 0.89, -(z - s * 0.28)], [0.12, 0.04, 0.09], '#1c1d1f', 0, 5); bar([x + c * 0.35 + s * 0.25, g + 1.01, -(z + s * 0.35 - c * 0.25)], [x + c * 0.35 - s * 0.25, g + 1.01, -(z + s * 0.35 + c * 0.25)], 0.017, '#2a2c2e');
}
/** Hoops of steel with bicycles at most of them. */
export function racks(b: Works, y: Height, here: (x: number, z: number) => boolean, fine: boolean): void {
  for (const [x0, z0, turn, n, over] of RACKS) if (here(x0, z0)) for (let i = 0; i < n; i++) {
    const x = x0 + Math.cos(turn) * i * 0.85, z = z0 + Math.sin(turn) * i * 0.85, g = y(x, z), c = Math.cos(over) * 0.32, s = Math.sin(over) * 0.32;
    b.tube([{ p: [x - c, g - 0.1, -(z - s)], r: 0.025 }, { p: [x - c, g + 0.72, -(z - s)], r: 0.025 }, { p: [x - c * 0.7, g + 0.8, -(z - s * 0.7)], r: 0.025 }, { p: [x + c * 0.7, g + 0.8, -(z + s * 0.7)], r: 0.025 }, { p: [x + c, g + 0.72, -(z + s)], r: 0.025 }, { p: [x + c, g - 0.1, -(z + s)], r: 0.025 }], STEEL, 4);
    if (fine && (i * 7 + Math.floor(Math.abs(x0))) % 5 < 3) { const q = i % 2 ? 0.13 : -0.13; bicycle(b, x + Math.cos(turn) * q, z + Math.sin(turn) * q, g, over + (i % 3 === 0 ? Math.PI : 0), ['#2d5f8f', '#b23a30', '#26292c', '#d8d4c8', '#3f7a5a', '#c98a24'][(i * 5 + n) % 6]); }
    if (i === n - 1) prism(b, (x0 + x) / 2, (z0 + z) / 2, turn, (n * 0.85) / 2, 0.7, g - 1, g + 0.9);
  }
}

/** Benches, lamps, bins, posts and signs. */
export function furniture(b: Works, y: Height, here: (x: number, z: number) => boolean): void {
  for (const [x, z, turn, back] of BENCHES) if (here(x, z)) { const g = y(x, z); bench(b, x, z, g, turn, back); prism(b, x, z, turn, 1.1, 0.3, g - 1, g + 0.5); }
  for (const [x, z] of LAMPS) if (here(x, z)) {
    const g = y(x, z); b.lathe('stone', [x, -z], [[0.12, g - 0.2], [0.1, g + 1], [0.055, g + 5.1]], IRON, 8); b.lathe('stone', [x, -z], [[0.05, g + 5.1], [0.34, g + 5.28], [0.34, g + 5.34], [0.02, g + 5.42]], IRON, 10); b.lathe('stone', [x, -z], [[0.3, g + 5.265], [0.02, g + 5.15]], '#fff3d2', 10);
    b.block([x - 0.14, -z - 0.14, x + 0.14, -z + 0.14], g - 1, g + 5); lamps.add(x, g + 5.1, z, { power: 1, reach: 1.5 });
  }
  for (const [x, z] of BINS) if (here(x, z)) { const g = y(x, z); b.lathe('stone', [x, -z], [[0.25, g - 0.1], [0.27, g + 0.95], [0.2, g + 1.08], [0.01, g + 1.1]], '#39443f', 8); b.block([x - 0.22, -z - 0.22, x + 0.22, -z + 0.22], g - 1, g + 1); }
  for (const [x, z] of BOLLARDS) if (here(x, z)) { const g = y(x, z); b.lathe('stone', [x, -z], [[0.17, g - 0.2], [0.17, g + 0.6], [0.1, g + 0.72], [0, g + 0.75]], '#dedad0', 8); b.block([x - 0.15, -z - 0.15, x + 0.15, -z + 0.15], g - 1, g + 0.72); }
  for (const [x, z, turn] of SHELTERS) if (here(x, z)) {
    const g = y(x, z), f = plane(x, z, turn, 4.2); b.bar(f, -0.1, 4.3, g + 2.45, g + 2.58, -0.75, 0.75, '#4a4f52'); for (const e of [0.04, 4.1]) for (const o of [-0.62, 0.5]) b.bar(f, e, e + 0.06, g - 0.1, g + 2.45, o, o + 0.06, IRON);
    const back = { ...f, u: f.u - f.dv * 0.6, v: f.v + f.du * 0.6 }, r = { ...back, u: back.u + f.du * 4.2, v: back.v + f.dv * 4.2, du: -f.du, dv: -f.dv };
    for (const w of [back, r]) b.panel('glass', w, 0.1, 4.1, g + 0.25, g + 2.35, 0.01, '#ffffff', 1, GLASS.slab); b.bar(f, 0.7, 3.4, g + 0.44, g + 0.5, -0.52, -0.16, WOOD); for (const e of [0.9, 3.1]) b.bar(f, e, e + 0.06, g - 0.1, g + 0.44, -0.4, -0.3, IRON); b.prism([[back.u, back.v], [r.u, r.v], [r.u + f.dv * 0.1, r.v - f.du * 0.1], [back.u + f.dv * 0.1, back.v - f.du * 0.1]], g - 1, g + 2.5);
    b.bar(f, 5.2, 5.27, g - 0.1, g + 2.9, -0.04, 0.03, STEEL); b.bar(f, 5, 5.47, g + 2.35, g + 2.9, -0.05, 0.04, '#d6342b');
  }
  if (here(...COLUMN)) { const [x, z] = COLUMN, g = y(x, z); b.lathe('stone', [x, -z], [[0.72, g - 0.2], [0.72, g + 0.35], [0.62, g + 0.4], [0.62, g + 2.9], [0.8, g + 2.95], [0.8, g + 3.1], [0.4, g + 3.5], [0, g + 3.7]], '#2c4a3d', 14); for (const [h, css] of [[0.55, '#e0d3b2'], [1.75, '#c9563e']] as const) b.lathe('stone', [x, -z], [[0.64, g + h], [0.64, g + h + 1]], css, 14); b.block([x - 0.6, -z - 0.6, x + 0.6, -z + 0.6], g - 1, g + 3); }
  if (here(...MAST)) { const [x, z] = MAST, g = y(x, z); b.lathe('stone', [x, -z], [[0.3, g - 0.2], [0.24, g + 0.3], [0.2, g + 1], [0.11, g + 13.5], [0.02, g + 13.6]], '#8e9497', 10); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5, u = x + Math.cos(a) * 0.5, v = -z + Math.sin(a) * 0.5; b.rod([x, g + 12.6, -z], [u, g + 12.9, v], 0.04, '#8e9497'); b.egg([u, g + 12.85, v], [0.2, 0.13, 0.2], '#fff3d2', a, 6); } b.block([x - 0.22, -z - 0.22, x + 0.22, -z + 0.22], g - 1, g + 8); lamps.add(x, g + 12.6, z, { power: 1.8, reach: 2.4 }); }
}

/** Bjørnefontenen: a round basin on the island between the streets, with a bear on a block of stone. */
export function bear(b: Works, y: Height): void {
  const [x, z] = BEAR, g = y(x, z), v = -z; b.lathe('stone', [x, v], [[1.3, g - 0.2], [1.3, g + 0.5], [1.08, g + 0.5], [1.08, g + 0.28]], '#b8b2a6', 16); b.lathe('top', [x, v], [[1.08, g + 0.34], [0, g + 0.341]], '#5f7f88', 16); b.box('stone', [x - 0.4, v - 0.4, x + 0.4, v + 0.4], g + 0.2, g + 1.05, '#a39d92');
  for (const [du, dy, dv, r, h, w] of [[0, 1.42, 0, 0.36, 0.3, 0.24], [0.28, 1.52, 0, 0.22, 0.24, 0.2], [0.52, 1.72, 0, 0.17, 0.16, 0.15], [0.68, 1.68, 0, 0.1, 0.07, 0.07], [0.46, 1.88, 0.1, 0.05, 0.06, 0.04], [0.46, 1.88, -0.1, 0.05, 0.06, 0.04]] as const) b.egg([x + du, g + dy, v + dv], [r, h, w], BRONZE, 0, 8);
  for (const [du, dv] of [[0.28, 0.12], [0.28, -0.12], [-0.22, 0.13], [-0.22, -0.13]] as const) b.tube([{ p: [x + du, g + 1.04, v + dv], r: 0.08 }, { p: [x + du, g + 1.35, v + dv], r: 0.1 }], BRONZE, 6);
  b.prism(Array.from({ length: 8 }, (_, i): [number, number] => [x + Math.cos((i / 8) * 6.2832) * 1.25, v + Math.sin((i / 8) * 6.2832) * 1.25]), g - 1, g + 1.6);
}
/** Rounds that people walk, well clear of the rails: before Majorstuhuset, over Vinkelplassen and through the park. */
export const ROUNDS: readonly (readonly Spot[])[] = [
  [front(-40, 1.9), front(-24, 1.3), front(8, 1.6), front(24, 2.4), front(29, 8.6), front(26, 12.6), front(13, 8), front(-4, 7.4), front(-25, 6.8), front(-38, 2.6)],
  [[-676, -1157.2], [-657.8, -1171.6], [-646, -1174], [-637, -1177.6], [-634, -1187.4], [-626, -1182], [-616, -1168.6], [-618.6, -1164.6], [-628, -1163.2], [-630, -1171.6], [-643, -1170.8], [-656.6, -1171], [-665.6, -1165]],
  [[-597.5, -1101.6], [-571.5, -1086.9], [-562.6, -1082.2], [-547, -1070.2], [-541, -1066.4], [-546, -1067.6], [-562.2, -1080.8], [-573, -1086.8], [-595, -1100]],
  [...[0, 12, 24, 36, 48, 60].map((s) => at(s, -14.3)), at(62, -21), ...[48, 36, 24, 12].map((s) => at(s, -20.8)), at(0, -17)],
];
