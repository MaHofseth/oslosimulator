import * as THREE from 'three';
import { Mesher, rgb, type RGB, type Vec } from '../../mesh';
import { geometry } from '../../decks/model';
import { dice } from '../gronland/kit';
import { together } from './copies';
import type { Put } from './kit';

/*
 * Sculptures for the park. They are simple figures of our own, seen as silhouettes: no copies or scans of the real ones, only as big, as dark and as
 * many. Each is made once near and once plainer for afar, at the origin with its front towards +x, and drawn in many copies.
 */
type Turn = (p: Vec) => Vec;
type Joint = readonly [x: number, y: number, z: number, r: number];
const straight: Turn = (p) => p;

/** A limb through its joints, as thick as each says, rounded off at both ends. */
function limb(to: Mesher, at: Turn, joints: readonly Joint[], c: RGB, sides: number, flat = 1): void {
  const n = joints.length, rings: number[] = [];
  const o = at([0, 0, 0]), dirs = (v: Vec): Vec => { const q = at(v); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; };
  for (let i = 0; i < n; i++) {
    const a = joints[Math.max(0, i - 1)], b = joints[Math.min(n - 1, i + 1)], [x, y, z, r] = joints[i];
    let d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = [d[0] / l, d[1] / l, d[2] / l];
    const s: Vec = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], e: Vec = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], el = Math.hypot(...e), f: Vec = [e[0] / el, e[1] / el, e[2] / el], g: Vec = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]];
    for (let k = 0; k < sides; k++) {
      const t = (k / sides) * Math.PI * 2, p = Math.cos(t) * flat, q = Math.sin(t), m: Vec = [f[0] * p + g[0] * q, f[1] * p + g[1] * q, f[2] * p + g[2] * q], nn = dirs(m), nl = Math.hypot(...nn) || 1;
      const j = to.vertex(...at([x + m[0] * r, y + m[1] * r, z + m[2] * r]), nn[0] / nl, nn[1] / nl, nn[2] / nl, c); if (!k) rings.push(j);
    }
  }
  for (let i = 1; i < n; i++) for (let k = 0; k < sides; k++) { const a = rings[i - 1] + k, b = rings[i - 1] + ((k + 1) % sides), d = rings[i] + k, e = rings[i] + ((k + 1) % sides); to.idx.push(a, b, e, a, e, d); }
  for (const i of [0, n - 1]) {
    const a = joints[i], b = joints[i ? n - 2 : 1], l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1, d: Vec = [(a[0] - b[0]) / l, (a[1] - b[1]) / l, (a[2] - b[2]) / l], nn = dirs(d), nl = Math.hypot(...nn) || 1;
    const j = to.vertex(...at([a[0] + d[0] * a[3] * 0.7, a[1] + d[1] * a[3] * 0.7, a[2] + d[2] * a[3] * 0.7]), nn[0] / nl, nn[1] / nl, nn[2] / nl, c);
    for (let k = 0; k < sides; k++) { const p = rings[i] + k, q = rings[i] + ((k + 1) % sides); if (i) to.idx.push(j, p, q); else to.idx.push(j, q, p); }
  }
}

type Reach = readonly [knee: Vec, end: Vec];
interface Pose { hip?: Vec; lean?: number; side?: number; arms: readonly [Reach, Reach]; legs: readonly [Reach, Reach]; head?: number }
const DOWN: Reach = [[0.02, -0.29, 0.05], [0.08, -0.54, 0.04]], UP: Reach = [[0.06, 0.24, 0.1], [0.04, 0.5, 0.02]], OUT: Reach = [[0.05, 0.02, 0.28], [0.1, 0.1, 0.52]], FOLD: Reach = [[0.06, -0.26, 0.09], [0.24, -0.16, -0.16]], FRONT: Reach = [[0.2, -0.16, 0.06], [0.46, -0.06, -0.02]];
const STAND: Reach = [[0.03, -0.46, 0.02], [0, -0.92, 0.03]], STRIDE: Reach = [[0.24, -0.4, 0], [0.26, -0.88, 0]], TRAIL: Reach = [[-0.1, -0.45, 0], [-0.44, -0.78, 0]], SIT: Reach = [[0.44, 0.02, 0.04], [0.42, -0.44, 0.03]], KNEEL: Reach = [[0.36, 0, 0.03], [0.3, -0.42, 0.02]], TUCK: Reach = [[0.38, 0.2, 0.04], [0.26, -0.22, 0.04]];
/** Somebody 1.8 units tall whose hip is at `hip`. An arm or leg is where its elbow or knee and its end are from the shoulder or the hip, the third number outwards. */
function body(to: Mesher, at: Turn, p: Pose, c: RGB, fine: boolean, stout = 1): void {
  const [hx, hy, hz] = p.hip ?? [0, 0.93, 0], l = p.lean ?? 0, s = p.side ?? 0, n = fine ? 7 : 4, q = (t: number): [number, number, number] => [hx + Math.sin(l) * t, hy + Math.cos(l) * t, hz + s * t];
  const [a, b, d, e] = [q(0), q(0.22), q(0.46), q(0.58)];
  limb(to, at, fine ? [[...a, 0.155 * stout], [...b, 0.135 * stout], [...d, 0.175 * stout], [...e, 0.075]] : [[...a, 0.16 * stout], [...d, 0.17 * stout]], c, n, 1.15);
  const h = q(0.76), nod = p.head ?? 0; limb(to, at, [[h[0] + nod * 0.4, h[1] - 0.08, h[2], 0.085], [h[0] + nod, h[1] + 0.05, h[2], 0.095]], c, fine ? 7 : 4);
  for (const [k, w] of [[0, -1], [1, 1]] as const) {
    const sh = q(0.48), A = p.arms[k], L = p.legs[k], from = (o: readonly number[], v: Vec, y: number): Joint => [o[0] + v[0], o[1] + v[1], o[2] + w * (y + v[2]), 0];
    const el = from(sh, A[0], 0.17), ha = from(sh, A[1], 0.17), kn = from(a, L[0], 0.09), fo = from(a, L[1], 0.09);
    limb(to, at, [[sh[0], sh[1], sh[2] + w * 0.17, 0.062 * stout], [el[0], el[1], el[2], 0.052 * stout], [ha[0], ha[1], ha[2], 0.036]], c, fine ? 5 : 3);
    limb(to, at, [[a[0], a[1], a[2] + w * 0.09, 0.095 * stout], [kn[0], kn[1], kn[2], 0.07 * stout], [fo[0], fo[1], fo[2], 0.045]], c, fine ? 6 : 3);
    if (fine && L !== TUCK) limb(to, at, [[fo[0] - 0.03, fo[1] - 0.02, fo[2], 0.045], [fo[0] + 0.15, fo[1] - 0.03, fo[2], 0.035]], c, 4);
  }
}
const put = (x: number, y: number, z: number, turn = 0, k = 1): Turn => { const s = Math.sin(turn), o = Math.cos(turn); return ([a, b, d]) => [x + (a * o - d * s) * k, y + b * k, z + (a * s + d * o) * k]; };

const BRONZE = rgb('#617d70'), WORN = rgb('#4f695e'), STONE = rgb('#b3aea2'), SHADE = rgb('#a19c90');
type Make = (to: Mesher, fine: boolean) => void;
const ring = (to: Mesher, at: Turn, y: number, r: number, w: number, c: RGB, n: number): void => { const p = (t: number): Joint => { const a = (t / n) * Math.PI * 2; return [0, y + Math.sin(a) * r, Math.cos(a) * r, w]; }; for (let k = 0; k < n; k++) limb(to, at, [p(k), p(k + 1)], c, 4); };

/** Bronzes of the bridge, granite groups round the Monolith, trees with people in them round the fountain, and a few single ones. */
export const FIGURES: Record<string, Make> = {
  calm: (to, f) => body(to, straight, { arms: [DOWN, FOLD], legs: [STAND, STAND], head: 0.03 }, BRONZE, f),
  folded: (to, f) => body(to, straight, { arms: [FOLD, FOLD], legs: [STAND, [[0.08, -0.45, 0.06], [0.05, -0.92, 0.08]]], lean: -0.05 }, WORN, f, 1.08),
  runner: (to, f) => body(to, straight, { arms: [FRONT, OUT], legs: [STRIDE, TRAIL], lean: 0.22 }, BRONZE, f),
  dancer: (to, f) => body(to, straight, { arms: [UP, OUT], legs: [STAND, [[0.2, -0.36, 0.12], [-0.1, -0.62, 0.1]]], lean: -0.12, side: 0.12, head: -0.06 }, BRONZE, f, 0.94),
  lifter: (to, f) => { body(to, straight, { arms: [UP, UP], legs: [STAND, STRIDE] }, WORN, f, 1.05); body(to, put(0.02, 1.62, 0, Math.PI / 2, 0.5), { hip: [0, 0.32, 0], arms: [OUT, OUT], legs: [TUCK, TUCK], lean: 0.2 }, WORN, f); },
  couple: (to, f) => { body(to, put(-0.08, 0, -0.24, 0.35), { arms: [DOWN, FRONT], legs: [STAND, STAND], head: 0.03 }, BRONZE, f, 1.05); body(to, put(0.1, 0, 0.26, -0.5, 0.94), { arms: [FRONT, FOLD], legs: [STAND, STRIDE], head: 0.04 }, BRONZE, f, 0.94); },
  wheel: (to, f) => { ring(to, straight, 1.08, 1.02, 0.07, WORN, f ? 18 : 9); body(to, put(0, 0.12, 0), { arms: [[[0, 0.16, 0.2], [0, 0.4, 0.42]], [[0, 0.16, 0.2], [0, 0.4, 0.42]]], legs: [[[0, -0.4, 0.2], [0, -0.8, 0.36]], [[0, -0.4, 0.2], [0, -0.8, 0.36]]] }, WORN, f); },
  small: (to, f) => body(to, put(0, 0, 0, 0, 0.55), { arms: [OUT, DOWN], legs: [STAND, STAND], head: 0.02 }, BRONZE, f, 1.2),
  playing: (to, f) => body(to, put(0, 0, 0, 0, 0.5), { hip: [0, 0.4, 0], arms: [FRONT, OUT], legs: [KNEEL, TUCK], lean: 0.25 }, BRONZE, f, 1.25),
  stamping: (to, f) => body(to, put(0, 0, 0, 0, 0.5), { arms: [OUT, [[0.06, -0.2, 0.16], [0.02, -0.42, 0.24]]], legs: [STAND, [[0.24, -0.22, 0.03], [0.14, -0.6, 0.03]]], lean: -0.1, head: 0.02 }, WORN, f, 1.25),
  // A tree with a round crown of thick boughs, and somebody among them.
  tree: (to, f) => grown(to, f, 0), bough: (to, f) => grown(to, f, 3),
  // Groups in granite, sitting close together, broader and plainer than the bronzes.
  sitting: (to, f) => { body(to, put(-0.22, 0, -0.3, 0.1, 1.12), { hip: [0, 0.42, 0], arms: [FOLD, DOWN], legs: [SIT, SIT], lean: 0.18, head: 0.05 }, STONE, f, 1.4); body(to, put(-0.22, 0, 0.36, -0.1, 1.08), { hip: [0, 0.42, 0], arms: [DOWN, FOLD], legs: [SIT, SIT], lean: 0.1, head: 0.04 }, SHADE, f, 1.35); seat(to, 0.5, 1.5); },
  leaning: (to, f) => { body(to, put(-0.3, 0, 0, 0, 1.2), { hip: [0, 0.42, 0], arms: [FRONT, FRONT], legs: [SIT, SIT], lean: 0.3, head: 0.06 }, STONE, f, 1.45); body(to, put(0.3, 0, 0, Math.PI, 1), { hip: [0, 0.36, 0], arms: [FOLD, FOLD], legs: [TUCK, TUCK], lean: 0.35, head: 0.06 }, SHADE, f, 1.35); seat(to, 0.44, 1.1); },
  carrying: (to, f) => { body(to, put(0, 0, 0, 0, 1.08), { arms: [FRONT, FRONT], legs: [STRIDE, STAND], lean: 0.08 }, STONE, f, 1.4); for (const s of [-1, 1]) body(to, put(0.2, 0.7, s * 0.3, s * 0.6, 0.55), { hip: [0, 0.4, 0], arms: [FRONT, FOLD], legs: [TUCK, TUCK], lean: 0.3 }, SHADE, f, 1.4); seat(to, 0.7, 0.9); },
  heap: (to, f) => { for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.36 * (1 - k * 0.1); body(to, put(Math.cos(a) * r, 0.05 + k * 0.24, Math.sin(a) * r, a + 1.2, 0.86), { hip: [0, 0.26, 0], arms: [k % 2 ? OUT : FOLD, FRONT], legs: [TUCK, k % 3 ? TUCK : KNEEL], lean: 0.7 }, k % 2 ? SHADE : STONE, f, 1.4); } },
  kneeling: (to, f) => { body(to, put(-0.2, 0, 0, 0, 1.15), { hip: [0, 0.4, 0], arms: [FRONT, FOLD], legs: [KNEEL, KNEEL], lean: 0.45, head: 0.08 }, STONE, f, 1.45); body(to, put(-0.1, 0.42, 0, 0, 1), { hip: [-0.3, 0.42, 0], arms: [FRONT, FRONT], legs: [[[0.3, -0.1, 0.16], [0.2, -0.4, 0.2]], [[0.3, -0.1, 0.16], [0.2, -0.4, 0.2]]], lean: 0.4 }, SHADE, f, 1.3); seat(to, 0.36, 1); },
  // On the high columns: somebody and a big lizard in each other's grip.
  lizard: (to, f) => {
    body(to, put(0, 0, 0, 0, 1.25), { arms: [FRONT, FOLD], legs: [STRIDE, STAND], lean: 0.12 }, STONE, f, 1.35);
    limb(to, straight, Array.from({ length: f ? 14 : 7 }, (_, i, l = f ? 13 : 6): Joint => { const t = i / l, a = t * 7.5; return [Math.cos(a) * (0.42 - t * 0.1), 0.12 + t * 2, Math.sin(a) * (0.42 - t * 0.1), 0.05 + Math.sin(t * Math.PI) * 0.13]; }), SHADE, f ? 6 : 4);
  },
  // Round the hub of the wheel at the end of the axis: a wreath of people holding on to each other.
  wreath: (to, f) => { for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, at: Turn = ([x, y, z]) => { const r = 1.02 + x * 0.8, t = a + (y - 0.9) * 0.62; return [z * 0.9, 1.55 + Math.sin(t) * r, Math.cos(t) * r]; }; body(to, at, { arms: [UP, UP], legs: [STAND, STAND], lean: 0.05 }, k % 2 ? BRONZE : WORN, f, 1.1); } },
};
function seat(to: Mesher, h: number, w: number): void { to.box(-0.25, 0, 0, 1, 0, w, h, 0.75, SHADE); }
function grown(to: Mesher, f: boolean, n: number): void {
  const s = f ? 5 : 3; limb(to, straight, [[0, 0, 0, 0.26], [0.03, 0.5, 0.02, 0.15], [0, 1.05, -0.03, 0.2]], WORN, f ? 7 : 4);
  for (let k = 0; k < (f ? 9 : 6); k++) { const a = k * 2.4 + n, r = 0.42 + dice(k, n) * 0.36, y = 1.62 + dice(n, k) * 0.34; limb(to, straight, [[0, 0.95, 0, 0.1], [Math.cos(a) * r * 0.7, 1.35, Math.sin(a) * r * 0.7, 0.1], [Math.cos(a) * r, y, Math.sin(a) * r, 0.17], [Math.cos(a) * r * 0.55, y + 0.22, Math.sin(a) * r * 0.55, 0.1]], k % 2 ? BRONZE : WORN, s); }
  body(to, put(0.16, 0.62, 0, n, 0.62), n ? { arms: [UP, OUT], legs: [STRIDE, TRAIL], lean: 0.3 } : { arms: [UP, FOLD], legs: [STAND, TUCK], lean: 0.05 }, BRONZE, f);
}

/** The column in the middle: people climbing over each other from its foot to the top, `high` metres up from y. Afar each of them is only a lump. */
export function* column(to: Mesher, afar: Mesher, x: number, y: number, z: number, high: number): Generator<void> {
  for (const [m, n] of [[to, 12], [afar, 8]] as const) limb(m, put(x, y, z), [[0, 0, 0, 1.3], [0, high * 0.6, 0, 1.12], [0, high * 0.93, 0, 0.86], [0, high - 0.5, 0, 0.5]], SHADE, n); yield;
  const rows = 15;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1), n = Math.round(9 - t * 3), radius = 1.3 - t * 0.42;
    for (let k = 0; k < n; k++) {
      const a = ((k + (r % 2) * 0.5) / n) * Math.PI * 2 + dice(r, k) * 0.35, tilt = (dice(k, r) - 0.5) * (1.7 - t), y0 = y + 0.05 + t * (high - 1.75), s = Math.sin(tilt), o = Math.cos(tilt), size = 0.86 + dice(r + 9, k) * 0.2;
      const at: Turn = ([p, q, w]) => { const up = (q - 0.9) * size, side = w * size, U = up * o - side * s, S = up * s + side * o, out = radius + p * 0.62 * size, b = a + S / radius; return [x + Math.cos(b) * out, y0 + 0.85 + U, z + Math.sin(b) * out]; };
      const tone = dice(k + 2, r) > 0.5 ? STONE : SHADE; limb(afar, at, [[0.02, 0.12, 0, 0.12], [0.06, 0.95, 0, 0.24], [0.04, 1.75, 0, 0.13]], tone, 3);
      body(to, at, { arms: [dice(k, r + 3) > 0.5 ? UP : FOLD, dice(k, r + 5) > 0.4 ? UP : DOWN], legs: [dice(r, k + 3) > 0.5 ? TUCK : STAND, STAND], lean: 0.06 }, tone, false, 1.35);
    }
    yield;
  }
}
/** One of the men who hold the basin of the fountain up: bent under it, his arms along its underside. */
export function bearer(to: Mesher, x: number, y: number, z: number, turn: number, k: number): void { body(to, put(x, y, z, turn, k), { arms: [[[0, 0.16, 0.2], [-0.1, 0.42, 0.3]], [[0, 0.16, 0.2], [-0.1, 0.42, 0.3]]], legs: [STRIDE, STAND], lean: 0.28, head: 0.1 }, WORN, true, 1.35); }

const NEAR = 46, STEP = 4, GROUP = 110;
/** Copies a figure into another mesh, turned and moved: `at` does that on the ground, and heights are stretched by k from y. */
function copy(from: Mesher, to: Mesher, at: (x: number, z: number) => [number, number], y: number, k: number): void {
  const first = to.pos.length / 3, [ox, oz] = at(0, 0);
  for (let i = 0; i < from.pos.length; i += 3) { const [x, z] = at(from.pos[i], from.pos[i + 2]); to.pos.push(x, y + from.pos[i + 1] * k, z); }
  for (let i = 0; i < from.nor.length; i += 4) { const [x, z] = at(from.nor[i], from.nor[i + 2]); to.nor.push(Math.round((x - ox) / k), from.nor[i + 1], Math.round((z - oz) / k), 0); }
  for (const c of from.col) to.col.push(c); for (const i of from.idx) to.idx.push(i + first);
}
/**
 * All the figures of a park. Groups of them that stand far off are one still mesh each, of plain figures; in a group where some are near they come from
 * one batch of bronze and one of granite, the near ones fine.
 */
export class Sculptures {
  readonly group = new THREE.Group();
  private readonly put: { mesh: THREE.BatchedMesh; id: number; fine: number; plain: number; x: number; z: number; near: boolean; group: string }[] = [];
  private readonly still = new Map<string, { mesh: THREE.Mesh; far: boolean }>();
  private readonly batches: THREE.BatchedMesh[] = [];
  private readonly last = new THREE.Vector2(1e6, 1e6);
  constructor(private readonly all: readonly Put[], private readonly bronze: THREE.Material, private readonly stone: THREE.Material, private readonly mixed: THREE.Material) {}
  get count(): number { return this.all.length; }
  *make(): Generator<void> {
    const granite = (kind: string): boolean => /sitting|leaning|carrying|heap|kneeling|lizard/.test(kind), up = new THREE.Vector3(0, 1, 0), groups = new Map<string, Put[]>();
    for (const p of this.all) { const k = `${Math.floor(p.x / GROUP)}_${Math.floor(p.z / GROUP)}`, l = groups.get(k); if (l) l.push(p); else groups.set(k, [p]); }
    for (const [k, l] of groups) {
      const { x: X, z: Z } = l[0], bronze = new Mesher(X, Z), stone = new Mesher(X, Z);
      for (const p of l) { const m = new Mesher(0, 0), to = granite(p.kind) ? stone : bronze, c = Math.cos(p.turn) * p.k, s = Math.sin(p.turn) * p.k; FIGURES[p.kind](m, false); copy(m, to, (x, z) => [p.x - X + x * c - z * s, p.z - Z + x * s + z * c], p.y, p.k); }
      yield; const mesh = new THREE.Mesh(geometry(together([[bronze.part(), 'bronze'], [stone.part(), 'plain']])!), this.mixed); mesh.position.set(X, 0, Z); mesh.castShadow = mesh.receiveShadow = true; this.still.set(k, { mesh, far: true }); this.group.add(mesh); yield;
    }
    for (const stone of [false, true]) {
      const list = this.all.filter((p) => granite(p.kind) === stone), shapes = new Map<string, THREE.BufferGeometry[]>(); if (!list.length) continue;
      for (const { kind } of list) if (!shapes.has(kind)) shapes.set(kind, [true, false].map((fine) => { const m = new Mesher(0, 0); FIGURES[kind](m, fine); return geometry(m.part()!); })), yield;
      const every = [...shapes.values()].flat(), mesh = new THREE.BatchedMesh(list.length, every.reduce((n, g) => n + g.attributes.position.count, 0), every.reduce((n, g) => n + g.index!.count, 0), stone ? this.stone : this.bronze);
      mesh.perObjectFrustumCulled = mesh.sortObjects = false; mesh.castShadow = mesh.receiveShadow = true; const ids = new Map<string, number[]>();
      for (const [kind, l] of shapes) { ids.set(kind, l.map((g) => { const id = mesh.addGeometry(g); g.dispose(); return id; })); yield; }
      for (const p of list) {
        const [fine, plain] = ids.get(p.kind)!, id = mesh.addInstance(plain);
        mesh.setMatrixAt(id, new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromAxisAngle(up, -p.turn), new THREE.Vector3(p.k, p.k, p.k))); this.put.push({ mesh, id, fine, plain, x: p.x, z: p.z, near: false, group: `${Math.floor(p.x / GROUP)}_${Math.floor(p.z / GROUP)}` }); mesh.setVisibleAt(id, false);
      }
      mesh.computeBoundingSphere(); mesh.computeBoundingBox(); mesh.visible = false; this.batches.push(mesh); this.group.add(mesh); yield;
    }
  }
  update(x: number, z: number): void {
    if (Math.hypot(x - this.last.x, z - this.last.y) < STEP) return; this.last.set(x, z);
    const close = new Set<string>(); for (const p of this.put) { const near = Math.hypot(p.x - x, p.z - z) < NEAR; if (near) close.add(p.group); if (near !== p.near) { p.near = near; p.mesh.setGeometryIdAt(p.id, near ? p.fine : p.plain); } }
    const turned = new Set<string>(); for (const [k, q] of this.still) if (q.far === close.has(k)) { q.far = !q.far; q.mesh.visible = q.far; turned.add(k); }
    if (turned.size) for (const p of this.put) if (turned.has(p.group)) p.mesh.setVisibleAt(p.id, close.has(p.group));
    for (const m of this.batches) m.visible = close.size > 0;
  }
}
