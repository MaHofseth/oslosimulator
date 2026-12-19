/** The outside of the two houses with Big Dipper in them, in the frame of place.ts: green ceramic, and white concrete beside it. */
import * as THREE from 'three';
import type { Weather } from '../../../sim/tram';
import { noise, type Cell } from '../../landmarks/builder';
import { CERAMIC, PANE, ceramic, concrete, reflection, windows } from './houseTextures';
import { DOOR, FLOORS, GREEN, PAVEMENT, PORCH, WHITE, WINDOW } from './place';

type Skin = 'ceramic' | 'concrete' | 'metal' | 'pane' | 'clear' | 'snow';
type Point = readonly [u: number, y: number, v: number];
/** On a wall: from left to right and from below. */
type Hole = readonly [x0: number, x1: number, y0: number, y1: number];
type Plan = readonly (readonly [u: number, v: number])[];
/** An upright plane with its left end at u, v as seen from outside, running along du, dv. */
interface Face { u: number; v: number; du: number; dv: number; len: number }

const FOOT = -1.6, PARAPET = 0.9, LINING = 0.36, SLIDE = 0.61;
const top = (floors: number) => FLOORS.ground + (floors - 1) * FLOORS.upper;
const GREEN_TOP = top(FLOORS.green), WHITE_TOP = top(FLOORS.white);
/** Sill and height of the big windows in the green front, and of those in the white one. */
const SILL = 4.55, TALL = 2.5, WHITE_SILL = 4.7, WHITE_TALL = 2.45;
const METAL = '#2e5a4a', DEEP = '#1f4637', EDGE = '#587f6e', STEEL = '#b9bec0', RUST = '#5c2520', PALE = '#e6e5e0', BLACK = '#17191a';

const edge = (p: Plan, i: number): Face => { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length], len = Math.hypot(c - a, d - b); return { u: a, v: b, du: (c - a) / len, dv: (d - b) / len, len }; };
const at = (f: Face, x: number, y: number, out = 0): Point => [f.u + f.du * x + f.dv * out, y, f.v + f.dv * x - f.du * out];
/** The same outline moved inwards (outwards if negative), with mitred corners. */
const inset = (p: Plan, d: number): Plan => p.map((_, i) => {
  const a = edge(p, (i + p.length - 1) % p.length), b = edge(p, i), nu = -a.dv - b.dv, nv = a.du + b.du, k = d / (1 + a.du * b.du + a.dv * b.dv);
  return [p[i][0] + nu * k, p[i][1] + nv * k];
});

class Layer {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly col: number[] = []; readonly uv: number[] = []; readonly idx: number[] = [];
  private static readonly tint = new THREE.Color();
  get size(): number { return this.pos.length / 3; }
  /** Corners counter-clockwise from outside, u, y, v; `uv` belongs to the first and third. */
  quad(a: Point, b: Point, c: Point, d: Point, css: string, k = 1, uv: Cell = [0, 0, 0, 0]): void {
    const ax = b[0] - a[0], ay = b[1] - a[1], az = a[2] - b[2], bx = c[0] - a[0], by = c[1] - a[1], bz = a[2] - c[2], i = this.size;
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1, t = Layer.tint.set(css).multiplyScalar(k);
    [a, b, c, d].forEach((p, j) => { this.pos.push(p[0], p[1], -p[2]); this.nor.push(nx / l, ny / l, nz / l); this.col.push(t.r, t.g, t.b); this.uv.push(uv[j === 1 || j === 2 ? 2 : 0], uv[j > 1 ? 3 : 1]); });
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** A ready shape, with one point of the texture for what faces the street and one for the rest. */
  add(g: THREE.BufferGeometry, css: string, front: Cell = [0, 0, 0, 0], rest = front): void {
    const i = this.size, n = g.attributes.position.count, t = Layer.tint.set(css);
    this.pos.push(...(g.attributes.position.array as Float32Array)); this.nor.push(...(g.attributes.normal.array as Float32Array));
    for (let k = 0; k < n; k++) { this.col.push(t.r, t.g, t.b); this.uv.push(...(g.attributes.normal.getZ(k) > 0.5 ? front : rest).slice(0, 2)); }
    if (g.index) for (const k of g.index.array) this.idx.push(i + k); else for (let k = 0; k < n; k++) this.idx.push(i + k);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [name, list, n] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['uv', this.uv, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    return g.setIndex(this.idx);
  }
}

class Kit {
  readonly layers: Record<Skin, Layer> = { ceramic: new Layer(), concrete: new Layer(), metal: new Layer(), pane: new Layer(), clear: new Layer(), snow: new Layer() };

  /** A piece of wall plane. Concrete is textured in metres, glass by `uv`. */
  panel(skin: Skin, f: Face, x0: number, x1: number, y0: number, y1: number, out: number, css: string, k = 1, uv: Cell = [x0 / 3, y0 / 3, x1 / 3, y1 / 3]): void {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return;
    this.layers[skin].quad(at(f, x0, y0, out), at(f, x1, y0, out), at(f, x1, y1, out), at(f, x0, y1, out), css, k, uv);
  }
  /** What is left of a rectangle around holes. `put` gets the pieces. */
  around(x0: number, x1: number, y0: number, y1: number, holes: readonly Hole[], put: (x0: number, x1: number, y0: number, y1: number) => void): void {
    const ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h[2], h[3]])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) {
      let x = x0;
      for (const h of holes.filter((o) => o[2] < ys[i] - 1e-6 && o[3] > ys[i - 1] + 1e-6 && o[1] > x0 && o[0] < x1).sort((a, b) => a[0] - b[0])) { if (h[0] > x) put(x, h[0], ys[i - 1], ys[i]); x = h[1]; }
      if (x < x1) put(x, x1, ys[i - 1], ys[i]);
    }
  }
  wall(skin: Skin, f: Face, x0: number, x1: number, y0: number, y1: number, out: number, css: string, holes: readonly Hole[] = [], k = 1): void {
    this.around(x0, x1, y0, y1, holes, (a, b, c, d) => this.panel(skin, f, a, b, c, d, out, css, k));
  }
  /** The four sides of a hole, from the face of the wall inwards. */
  reveal(skin: Skin, f: Face, [x0, x1, y0, y1]: Hole, from: number, to: number, css: string): void {
    const l = this.layers[skin], p = (x: number, y: number, o: number) => at(f, x, y, o), d = (from - to) / 3, uv: Cell = [0, y0 / 3, d, y1 / 3], flat: Cell = [0, 0, (x1 - x0) / 3, d];
    l.quad(p(x0, y0, from), p(x0, y0, to), p(x0, y1, to), p(x0, y1, from), css, 0.85, uv);
    l.quad(p(x1, y0, to), p(x1, y0, from), p(x1, y1, from), p(x1, y1, to), css, 0.85, uv);
    l.quad(p(x0, y1, to), p(x1, y1, to), p(x1, y1, from), p(x0, y1, from), css, 0.7, flat);
    l.quad(p(x0, y0, from), p(x1, y0, from), p(x1, y0, to), p(x0, y0, to), css, 0.9, flat);
  }
  /** A bar lying on a wall, between two distances out from it. `snow` lets snow settle on it. */
  bar(skin: Skin, f: Face, x0: number, x1: number, y0: number, y1: number, from: number, to: number, css: string, { back = false, snow = false, ends = true, k = 1 } = {}): void {
    const l = this.layers[skin], p = (x: number, y: number, o: number) => at(f, x, y, o), d = (to - from) / 3, w = (x1 - x0) / 3, side: Cell = [0, y0 / 3, d, y1 / 3], flat: Cell = [0, 0, w, d];
    this.panel(skin, f, x0, x1, y0, y1, to, css, k);
    if (ends) { l.quad(p(x0, y0, from), p(x0, y0, to), p(x0, y1, to), p(x0, y1, from), css, k, side); l.quad(p(x1, y0, to), p(x1, y0, from), p(x1, y1, from), p(x1, y1, to), css, k, side); }
    l.quad(p(x0, y1, to), p(x1, y1, to), p(x1, y1, from), p(x0, y1, from), css, k, flat);
    l.quad(p(x0, y0, from), p(x1, y0, from), p(x1, y0, to), p(x0, y0, to), css, k * 0.8, flat);
    if (back) l.quad(p(x1, y0, from), p(x0, y0, from), p(x0, y1, from), p(x1, y1, from), css, k, side);
    if (snow) this.drift(p(x0, y1, to), p(x1, y1, to), p(x1, y1, from), p(x0, y1, from), 0.035);
  }
  /** Snow with a soft edge towards the street, on top of four points. */
  drift(a: Point, b: Point, c: Point, d: Point, h: number): void {
    const l = this.layers.snow, up = (p: Point): Point => [p[0], p[1] + h, p[2]], low = (p: Point): Point => [p[0], p[1] + 0.002, p[2]], css = '#eef2f6';
    l.quad(up(a), up(b), up(c), up(d), css);
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) l.quad(low(p), low(q), up(q), up(p), css);
  }
  /** Upright box over a rectangle in u, v; what stands on roofs. `cell` goes on all its sides. */
  box(skin: Skin, [u0, v0, u1, v1]: readonly [number, number, number, number], y0: number, y1: number, css: string, cell?: Cell): void {
    const plan: Plan = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (let i = 0; i < 4; i++) { const f = edge(plan, i); this.panel(skin, f, 0, f.len, y0, y1, 0, css, 1, cell); }
    this.layers[skin === 'pane' ? 'metal' : skin].quad([u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1], css, 1, [0, 0, (u1 - u0) / 3, (v1 - v0) / 3]);
    this.drift([u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1], 0.08);
  }
  /** A flat roof inside its parapet. */
  roof(plan: Plan, y: number, wall: string, coping: string): void {
    const inner = inset(plan, 0.3), a = inset(plan, -0.05), b = inset(plan, 0.34), m = this.layers.metal, flat = inner.map(([u, v]) => new THREE.Vector2(u, v)), rim = y + PARAPET;
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, [])) for (const [skin, h] of [['concrete', 0], ['snow', 0.09]] as const) {
      const l = this.layers[skin], n = l.size; // a triangle is a quad whose last corner is its first
      const p = [i, j, k].map((q): Point => [flat[q].x, y + h, flat[q].y]);
      l.quad(p[0], p[1], p[2], p[0], skin === 'snow' ? '#eef2f6' : '#4c4d4c'); l.idx.length -= 3;
      for (let q = 0; q < 3; q++) { l.uv[(n + q) * 2] = p[q][0] / 3; l.uv[(n + q) * 2 + 1] = p[q][2] / 3; }
    }
    plan.forEach((_, i) => {
      const n = (i + 1) % plan.length, P = (q: Plan, k: number, h: number): Point => [q[k][0], h, q[k][1]], len = edge(plan, i).len / 3;
      this.layers.concrete.quad(P(inner, n, y), P(inner, i, y), P(inner, i, rim), P(inner, n, rim), wall, 0.8, [0, 0, len, 0.3]);
      m.quad(P(a, i, rim - 0.1), P(a, n, rim - 0.1), P(a, n, rim + 0.03), P(a, i, rim + 0.03), coping);
      m.quad(P(b, n, rim - 0.04), P(b, i, rim - 0.04), P(b, i, rim + 0.03), P(b, n, rim + 0.03), coping);
      m.quad(P(a, i, rim + 0.03), P(a, n, rim + 0.03), P(b, n, rim + 0.03), P(b, i, rim + 0.03), coping);
      m.quad(P(b, i, rim - 0.1), P(b, n, rim - 0.1), P(a, n, rim - 0.1), P(a, i, rim - 0.1), coping, 0.8);
      this.drift(P(a, i, rim + 0.03), P(a, n, rim + 0.03), P(b, n, rim + 0.03), P(b, i, rim + 0.03), 0.05);
    });
  }
  /** Big window: metal frame in a hole, a mullion, and in each light its own piece of one of the pictures of the street. */
  glazing(f: Face, [x0, x1, y0, y1]: Hole, floor: number, css: string, seed: number, mullions: number[], w = 0.07, sink = 0.14, out = 0.03, whole?: Cell): void {
    const pick = whole ?? (floor < 0 ? PANE.street : PANE.floor[Math.min(5, floor)][noise(seed * 1.31) > 0.76 ? 1 : 0]), xs = [x0 + w, ...mullions.map((m) => x0 + (x1 - x0) * m), x1 - w], from = -sink - 0.04;
    this.bar('metal', f, x0, x0 + w, y0, y1, from, out, css); this.bar('metal', f, x1 - w, x1, y0, y1, from, out, css);
    this.bar('metal', f, x0 + w, x1 - w, y1 - w, y1, from, out, css, { ends: false }); this.bar('metal', f, x0 + w, x1 - w, y0, y0 + w * 0.8, from, out, css, { ends: false, snow: true });
    for (const x of xs.slice(1, -1)) this.bar('metal', f, x - 0.035, x + 0.035, y0 + w * 0.8, y1 - w, from, out - 0.05, css);
    for (let i = 1; i < xs.length; i++) {
      const wide = whole ? 1 : Math.min(0.96, (xs[i] - xs[i - 1]) / 2.6), [u0, v0, u1, v1] = pick, a = whole ? (xs[i - 1] - x0) / (x1 - x0) : noise(seed + i * 4.7) * (1 - wide), b = whole ? (xs[i] - x0) / (x1 - x0) : a + wide, s = u1 - u0;
      const flip = !whole && noise(seed * 2.7) > 0.5, k = whole ? 1 : 0.82 + noise(seed + i * 9.1) * 0.3;
      this.panel('pane', f, xs[i - 1], xs[i], y0 + w * 0.8, y1 - w, -sink, '#ffffff', k, flip ? [u0 + b * s, v0, u0 + a * s, v1] : [u0 + a * s, v0, u0 + b * s, v1]);
    }
  }
  /** Plain back or side of a house: render with rows of small windows. */
  plain(f: Face, x0: number, x1: number, y0: number, y1: number, css: string, from: number, floors: number): void {
    const n = Math.floor((x1 - x0 - 1.4) / 3.6), gap = n > 0 ? (x1 - x0) / n : 0, holes: Hole[] = [];
    for (let k = from; k < floors; k++) for (let i = 0; i < n; i++) { const x = x0 + gap * (i + 0.5), y = k ? top(k) + 0.95 : 1.1; if (noise(i * 7.7 + k * 3.1 + f.u) > 0.08) holes.push([x - 0.6, x + 0.6, y, y + 1.5]); }
    this.wall('concrete', f, x0, x1, y0, y1, 0, css, holes);
    for (const h of holes) {
      this.reveal('concrete', f, h, 0, -0.13, css); this.panel('pane', f, ...h, -0.13, '#ffffff', 0.75 + noise(h[0] * 3 + h[2]) * 0.35, PANE.small);
      this.bar('metal', f, h[0] - 0.05, h[1] + 0.05, h[2] - 0.04, h[2], -0.1, 0.05, '#8c918f', { snow: true });
    }
  }
}

/** Heavy round lower-case letters, drawn as outlines: 1 is the height of an x. Returns shapes and how wide they are. */
function letter(ch: string): { shapes: THREE.Shape[]; w: number } {
  const S = 0.385, shape = (...p: [number, number][]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  const rect = (x0: number, x1: number, y0: number, y1: number) => shape([x0, y0], [x1, y0], [x1, y1], [x0, y1]);
  const bowl = (x: number) => { const o = new THREE.Shape().absarc(x, 0.5, 0.515, 0, Math.PI * 2); o.holes.push(new THREE.Path().absarc(x, 0.5, 0.16, 0, Math.PI * 2, true)); return o; };
  switch (ch) {
    case 'b': return { shapes: [rect(0, S, 0, 1.4), bowl(0.56)], w: 1.075 };
    case 'p': return { shapes: [rect(0, S, -0.36, 1), bowl(0.56)], w: 1.075 };
    case 'd': return { shapes: [rect(1.075 - S, 1.075, 0, 1.4), bowl(0.515)], w: 1.075 };
    case 'i': return { shapes: [rect(0, S, 0, 0.97), new THREE.Shape().absarc(S / 2, 1.225, 0.205, 0, Math.PI * 2)], w: S };
    case 'g': {
      const hook = new THREE.Shape(); // from under the bowl round to the stem
      hook.moveTo(0.04, -0.09); hook.lineTo(0.42, -0.09); hook.bezierCurveTo(0.45, -0.15, 0.69, -0.16, 0.69, 0.04); hook.lineTo(1.075, 0.04); hook.bezierCurveTo(1.075, -0.28, 0.86, -0.42, 0.54, -0.42); hook.bezierCurveTo(0.24, -0.42, 0.06, -0.31, 0.04, -0.09);
      return { shapes: [rect(1.075 - S, 1.075, 0.04, 1), bowl(0.515), hook], w: 1.075 };
    }
    case 'e': {
      const o = new THREE.Shape(), c = 0.515, tail = -0.62, lip = -0.17;
      o.absarc(c, 0.5, 0.515, lip, tail + Math.PI * 2, false); o.lineTo(0.66, 0.335); o.quadraticCurveTo(0.56, 0.27, 0.47, 0.32); o.lineTo(0.41, 0.412);
      const eye = new THREE.Path(); eye.moveTo(0.36, 0.565); eye.bezierCurveTo(0.4, 0.8, 0.63, 0.8, 0.67, 0.565); o.holes.push(eye);
      return { shapes: [o], w: 1.03 };
    }
    default: { // r
      const arm = new THREE.Shape(); arm.moveTo(0.3, 0.42); arm.lineTo(S, 0.42); arm.bezierCurveTo(S, 0.62, 0.5, 0.67, 0.7, 0.63); arm.lineTo(0.7, 1.015); arm.bezierCurveTo(0.52, 1.04, 0.42, 0.95, S, 0.8); arm.lineTo(0.3, 0.8);
      return { shapes: [rect(0, S, 0, 1), arm], w: 0.7 };
    }
  }
}

export class House {
  readonly group = new THREE.Group();
  /** Never drawn: coarse walls for collisions. */
  readonly solids: THREE.Object3D[] = [];
  private readonly mat: Record<Skin, THREE.MeshStandardMaterial>;
  private readonly snow: THREE.Mesh;
  /** Corners of the sliding leaves, in two of the meshes. */
  private readonly moving: { at: THREE.BufferAttribute; from: number; to: number; way: number; shut: Float32Array }[] = [];
  private open = 0;

  constructor() {
    const kit = new Kit(), make = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    const leaves = green(kit);
    white(kit);
    this.mat = {
      ceramic: make({ ...ceramic(), normalScale: new THREE.Vector2(1, 1) }), concrete: make({ map: concrete() }), metal: make({ metalness: 0.1 }),
      pane: make({ ...windows(), emissive: '#ffffff' }), clear: make({ map: reflection(), roughness: 0.08, transparent: true, depthWrite: false, side: THREE.DoubleSide }), snow: make({ roughness: 0.95 }),
    };
    const mesh = (skin: Skin) => {
      const m = new THREE.Mesh(kit.layers[skin].geometry(), this.mat[skin]);
      m.name = `big dipper house ${skin}`; m.castShadow = skin !== 'pane' && skin !== 'clear' && skin !== 'snow'; m.receiveShadow = skin !== 'clear';
      this.group.add(m);
      return m;
    };
    const [, , , metal, clear] = (['ceramic', 'concrete', 'pane', 'metal', 'clear'] as const).map(mesh);
    this.snow = mesh('snow');
    for (const { skin, from, to, way } of leaves) { const a = (skin === 'metal' ? metal : clear).geometry.attributes.position as THREE.BufferAttribute; this.moving.push({ at: a, from, to, way, shut: (a.array as Float32Array).slice(from * 3, to * 3) }); }
    this.solids.push(...walls());
    this.setWeather('clear');
  }

  setWeather(w: Weather): void {
    const wet = w === 'rain', dim = wet ? 0.7 : 1;
    this.snow.visible = w === 'snow';
    for (const [skin, dry, shiny, dark] of [['ceramic', 0.36, 0.2, 0.85], ['concrete', 0.92, 0.55, dim], ['metal', 0.48, 0.24, 0.82], ['pane', 0.16, 0.1, 0.92]] as const) { this.mat[skin].roughness = wet ? shiny : dry; this.mat[skin].color.setScalar(wet ? dark : 1); }
  }

  /** Slides the leaves apart, behind the glass sides of the porch: 0 shut, 1 open. */
  door(open: number): void {
    const o = Math.max(0, Math.min(1, open));
    if (o === this.open) return;
    this.open = o;
    for (const m of this.moving) m.at.clearUpdateRanges(); // in case the house was out of sight since the last step
    for (const { at: a, from, to, way, shut } of this.moving) { for (let i = from; i < to; i++) a.setX(i, shut[(i - from) * 3] + way * SLIDE * o); a.addUpdateRange(from * 3, (to - from) * 3); a.needsUpdate = true; }
  }
}

interface Leaf { skin: 'metal' | 'clear'; from: number; to: number; way: number }

/** The green house with the shop in it. Says which corners belong to the sliding leaves. */
function green(kit: Kit): Leaf[] {
  const { layers } = kit, f = edge(GREEN, 0), rim = GREEN_TOP + PARAPET, strip = 8.62;
  const shop: Hole = [WINDOW[0] - 0.21, WINDOW[1] + 0.1, 0.04, 3.72], porch: Hole = [PORCH[0] - 0.1, PORCH[1] + 0.1, -0.02, 3.72], holes: Hole[] = [shop, porch];
  for (let k = 0; k < FLOORS.green - 1; k++) for (const [a, b] of [[1.9, 4.5], [5.26, 7.86]]) holes.push([a, b, SILL + k * FLOORS.upper, SILL + k * FLOORS.upper + TALL]);

  // Courses of fluted panels; joints line up with the sills and heads of the windows, as on the real front.
  const courses = [0.02, 1.9, 3.72, SILL];
  for (let k = 0; k < FLOORS.green - 1; k++) { const y = SILL + k * FLOORS.upper; courses.push(y + TALL / 2, y + TALL, y + FLOORS.upper); }
  const ribs = (g: Face, x0: number, x1: number, cut: Hole[]) => courses.forEach((y0, i) => {
    const y1 = courses[i + 1] ?? rim - 0.1, shift = Math.floor(noise(i * 3.7) * 6) * CERAMIC.panel, v = (i % 2) / 2, tall = Math.min(y1 - y0, CERAMIC.course - 0.001) / (y1 - y0) / CERAMIC.course / 2;
    kit.around(x0, x1, y0, y1, cut, (a, b, c, d) => kit.panel('ceramic', g, a, b, c, d, 0, '#ffffff', 0.88 + noise(i * 5.1 + Math.floor(a)) * 0.26, [(a + shift) / CERAMIC.wide, v + (c - y0) * tall, (b + shift) / CERAMIC.wide, v + (d - y0) * tall]));
  });
  ribs(f, 0, strip, holes);
  const left = edge(GREEN, 5), back = left.len - 3.04;
  ribs(left, back, left.len, []);
  for (const [g, a, b] of [[f, 0, porch[0]], [f, porch[1], f.len], [left, back, left.len + 0.02]] as const) kit.bar('concrete', g, a, b, FOOT, 0.02, -0.03, 0.02, '#9c9a92');
  kit.panel('concrete', f, porch[0], porch[1], FOOT, -0.02, 0, '#9c9a92');

  // Smooth strip at the right end, in sheets one storey high.
  kit.panel('metal', f, strip, 9.25, 0.02, rim, -0.012, '#060c0a');
  for (const [i, y] of [0.02, ...Array.from({ length: FLOORS.green }, (_, k) => SILL + k * FLOORS.upper - 0.83)].entries()) kit.bar('metal', f, strip + 0.012, 9.25, y + 0.008, i === FLOORS.green ? rim - 0.1 : SILL + i * FLOORS.upper - 0.838, -0.01, 0.02, METAL);

  for (const [i, h] of holes.slice(2).entries()) {
    kit.glazing(f, h, i >> 1, METAL, i * 3.9 + 2, [0.5]);
    kit.bar('metal', f, h[0] - 0.03, h[1] + 0.03, h[2] - 0.045, h[2], -0.02, 0.06, EDGE, { snow: true });
  }

  // Display window: plain fascia with a lip above it, deep metal panel below.
  const [a0, a1, b0, b1] = WINDOW, all = { back: true };
  kit.bar('metal', f, shop[0], a0, 0.04, 3.72, -LINING, 0.03, METAL, all); kit.bar('metal', f, a1, shop[1], 0.04, 3.72, -LINING, 0.03, METAL, all);
  kit.bar('metal', f, a0, a1, b1, 3.72, -LINING, 0.0, DEEP, { back: true, ends: false }); kit.bar('metal', f, a0, a1, 0.04, b0, -LINING, 0.02, METAL, { back: true, ends: false });
  kit.bar('metal', f, shop[0] - 0.02, shop[1] + 0.02, 3.68, 3.73, 0, 0.07, EDGE, { snow: true }); kit.bar('metal', f, shop[0] - 0.02, shop[1] + 0.02, b0 - 0.06, b0, 0.01, 0.075, METAL, { snow: true }); kit.bar('metal', f, shop[0], shop[1], 0.0, 0.05, 0.0, 0.06, EDGE);
  for (const [x0, x1, y0, y1] of [[a0, a0 + 0.035, b0, b1], [a1 - 0.035, a1, b0, b1], [a0 + 0.035, a1 - 0.035, b1 - 0.035, b1], [a0 + 0.035, a1 - 0.035, b0, b0 + 0.035]]) kit.bar('metal', f, x0, x1, y0, y1, -0.13, -0.08, BLACK, all);
  kit.panel('clear', f, a0 + 0.035, a1 - 0.035, b0 + 0.035, b1 - 0.035, -0.105, '#ffffff', 1, [0, 0, 0.9, 1]);

  // Porch: posts, fascia with the sign, transom light, header with the sensor, fixed glass at the sides.
  const [p0, p1, , head] = PORCH, [d0, d1, , lintel] = DOOR, bar = 2.82, jamb = 0.06;
  kit.bar('metal', f, porch[0], p0 + jamb, -0.02, 3.72, -LINING, 0.03, METAL, all); kit.bar('metal', f, p1 - jamb, porch[1], -0.02, 3.72, -LINING, 0.03, METAL, all);
  kit.bar('metal', f, p0 + jamb, p1 - jamb, head, 3.72, -LINING, -0.01, DEEP, { back: true, ends: false });
  kit.bar('metal', f, porch[0] - 0.02, porch[1] + 0.02, 3.68, 3.73, 0, 0.1, EDGE, { snow: true }); kit.bar('metal', f, p0 + jamb, p1 - jamb, head, head + 0.035, -0.01, 0.03, METAL, { ends: false });
  kit.bar('metal', f, p0 + jamb, p1 - jamb, lintel, bar, -0.27, -0.07, METAL, { back: true, ends: false });
  kit.bar('metal', f, 6.45, 6.69, 2.645, 2.705, -0.07, -0.025, BLACK); kit.bar('metal', f, 6.53, 6.61, 2.66, 2.69, -0.025, -0.02, '#4a1410');
  kit.panel('clear', f, p0 + jamb, p1 - jamb, bar, head, -0.1, '#ffffff', 1, [0.05, 0.6, 0.95, 0.9]);
  for (const s of [0, 1]) {
    const x = (a: number, b: number): [number, number] => (s ? [p0 + p1 - b, p0 + p1 - a] : [a, b]), [g0, g1] = x(p0 + jamb, 5.87), [q0, q1] = x(5.87, 5.955);
    kit.bar('metal', f, q0, q1, 0, lintel, -0.13, -0.08, METAL, all); kit.bar('metal', f, g0, g1, 0, 0.1, -0.13, -0.08, METAL, { back: true, ends: false });
    kit.panel('clear', f, g0, g1, 0.1, lintel, -0.105, '#ffffff', 1, [0.1 + s * 0.4, 0, 0.3 + s * 0.4, 1]);
  }
  kit.panel('pane', f, 7.53, 7.71, 1.5, 1.78, -0.1, '#ffffff', 1, PANE.hours); kit.panel('pane', f, 7.56, 7.65, 2.36, 2.48, -0.1, '#ffffff', 1, PANE.sticker);
  kit.panel('metal', { u: 7.71, v: 0, du: -1, dv: 0, len: 1 }, 0, 0.18, 1.5, 1.78, 0.11, '#9fb8b4', 0.55); // the back of the paper, seen from the shop

  // Threshold of light stone, with a short slope up to it from the pavement.
  const c = layers.concrete, t = -0.003, lip = PAVEMENT + 0.004, ramp = 0.5;
  c.quad([porch[0], t, 0], [porch[1], t, 0], [porch[1], t, 0.41], [porch[0], t, 0.41], '#d9d4c9', 1, [0, 0, 0.8, 0.13]);
  c.quad([porch[0], lip, -ramp], [porch[1], lip, -ramp], [porch[1], t, 0], [porch[0], t, 0], '#cfcabf', 1, [0, 0.2, 0.8, 0.36]);
  c.quad([porch[0], -0.6, -ramp], [porch[1], -0.6, -ramp], [porch[1], lip, -ramp], [porch[0], lip, -ramp], '#cfcabf');
  c.quad([porch[0], -0.6, 0], [porch[0], -0.6, -ramp], [porch[0], lip, -ramp], [porch[0], t, 0], '#bdb8ad'); c.quad([porch[1], -0.6, -ramp], [porch[1], -0.6, 0], [porch[1], t, 0], [porch[1], lip, -ramp], '#bdb8ad');
  for (let i = 1; i < 6; i++) kit.bar('metal', f, porch[0] + i * 0.436 - 0.004, porch[0] + i * 0.436 + 0.004, t - 0.02, t + 0.001, -0.4, -0.001, '#8d887e');

  // The two leaves, drawn shut.
  const leaves: Leaf[] = [], middle = (d0 + d1) / 2, wide = 0.625;
  for (const way of [-1, 1]) {
    const x0 = way < 0 ? middle - wide : middle + 0.004, x1 = way < 0 ? middle - 0.004 : middle + wide, m = layers.metal.size, g = layers.clear.size, hi = lintel + 0.02, lo = 0.012, stile = 0.075;
    for (const [a, b] of [[x0, x0 + stile], [x1 - stile, x1]]) kit.bar('metal', f, a, b, lo, hi, -0.21, -0.165, METAL, all);
    kit.bar('metal', f, x0 + stile, x1 - stile, lo, lo + 0.1, -0.21, -0.165, METAL, { back: true, ends: false }); kit.bar('metal', f, x0 + stile, x1 - stile, hi - 0.08, hi, -0.21, -0.165, METAL, { back: true, ends: false });
    const h = way < 0 ? x1 - stile / 2 : x0 + stile / 2;
    for (const y of [0.78, 1.28]) kit.bar('metal', f, h - 0.014, h + 0.014, y, y + 0.14, -0.165, -0.158, STEEL);
    layers.clear.quad(at(f, x0 + stile, lo + 0.1, -0.1875), at(f, x1 - stile, lo + 0.1, -0.1875), at(f, x1 - stile, hi - 0.08, -0.1875), at(f, x0 + stile, hi - 0.08, -0.1875), '#ffffff', 1, way < 0 ? [0.02, 0, 0.22, 1] : [0.6, 0, 0.8, 1]);
    leaves.push({ skin: 'metal', from: m, to: layers.metal.size, way }, { skin: 'clear', from: g, to: layers.clear.size, way });
  }

  sign(kit);

  // Closed box around the shop, facing in: keeps the sun out whatever way it stands, and is the inner face of the front.
  const inner = (u: number, v: number, du: number, dv: number, len: number): Face => ({ u, v, du, dv, len }), cap = 3.95;
  const front = inner(9.1, LINING, -1, 0, 8.95), mirror = (h: Hole): Hole => [9.1 - h[1], 9.1 - h[0], h[2], h[3]];
  kit.wall('concrete', front, 0, front.len, -0.3, cap, 0, '#cfcabe', [mirror(shop), mirror([porch[0], porch[1], -0.02, porch[3]])]);
  for (const g of [inner(0.15, LINING, 0, 1, 20.24), inner(9.1, 20.6, 0, -1, 20.24), inner(0.15, 20.6, 1, 0, 8.95)]) kit.panel('concrete', g, 0, g.len, -0.3, cap, 0, '#6a675f');
  c.quad([0.15, cap, 20.6], [9.1, cap, 20.6], [9.1, cap, LINING], [0.15, cap, LINING], '#4a4844');

  // Sides, back and roof.
  const render = '#66756d';
  kit.plain(edge(GREEN, 1), 0, edge(GREEN, 1).len, WHITE_TOP, rim, render, FLOORS.white, FLOORS.green);
  for (const i of [2, 3, 4]) kit.plain(edge(GREEN, i), 0, edge(GREEN, i).len, FOOT, rim, render, 1, FLOORS.green);
  kit.plain(left, 0, back, FOOT, rim, render, 1, FLOORS.green);
  kit.panel('pane', edge(GREEN, 2), 2, 3.1, 0, 2.1, 0.02, '#ffffff', 1, PANE.door);
  kit.roof(GREEN, GREEN_TOP, render, METAL);
  const y = GREEN_TOP;
  kit.box('concrete', [1.4, 8.5, 4.9, 12.6], y, y + 2.7, '#7d857f'); kit.panel('pane', { u: 2.2, v: 8.5, du: 1, dv: 0, len: 1 }, 0, 0.95, y, y + 2.05, 0.02, '#ffffff', 1, PANE.door);
  for (const [u, v] of [[6.2, 7], [6.2, 9.6], [6.2, 12.2]]) kit.box('pane', [u, v, u + 1.5, v + 1.9], y + 0.25, y + 1.5, '#c9cdca', PANE.louvre);
  kit.box('metal', [5.2, 10.2, 6.2, 10.6], y + 0.5, y + 0.9, '#9ba19e'); kit.box('pane', [2, 18.5, 6, 21], y, y + 1.9, '#aeb4b1', PANE.louvre);
  for (const [u, v, h] of [[7.8, 5, 1.6], [8.2, 16, 1.3], [1.2, 15.5, 1.3], [3.2, 10.4, 5.4]]) layers.metal.add(new THREE.CylinderGeometry(h > 4 ? 0.04 : 0.13, h > 4 ? 0.05 : 0.13, h, 8).translate(u, y + h / 2, -v), '#8e9492');
  return leaves;
}

/** Raised white letters on the fascia, lit from within, and the swirl of bent tube above them. */
function sign(kit: Kit): void {
  const X = 0.192, base = 3.335, gap = 0.075;
  const word = (s: string, start: number, fromRight: boolean) => {
    const list = [...s].map(letter), width = list.reduce((n, l) => n + l.w + gap, -gap) * X;
    let x = fromRight ? start - width : start;
    for (const { shapes, w } of list) {
      for (const s of shapes) kit.layers.pane.add(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false, curveSegments: 14 }).scale(X, X, X).translate(x, base, -0.01), '#ffffff', PANE.white, PANE.glow);
      x += (w + gap) * X;
    }
  };
  word('big', PORCH[0] + 0.1, false); word('dipper', PORCH[1] - 0.1, true);
  const tube = (r: number, ...p: [number, number, number][]) => kit.layers.metal.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([a, b, d]) => new THREE.Vector3(6.66 + a, 3.74 + b, 0.07 + d))), p.length * 6, r, 6), '#c9cfd2');
  tube(0.011, [-0.005, 0.47, -0.01], [0.015, 0.36, 0], [-0.01, 0.26, 0.02], [-0.12, 0.26, 0.03], [-0.2, 0.15, 0.02], [-0.17, 0.04, 0], [-0.07, 0.005, 0], [0.03, 0.06, 0.02], [0.06, 0.17, 0.04], [0.0, 0.26, 0.04], [-0.08, 0.18, 0.02], [-0.11, 0.07, 0.0], [-0.06, 0.005, 0.03]);
  tube(0.011, [-0.01, 0.27, 0.02], [0.09, 0.26, 0.03], [0.17, 0.19, 0.02], [0.2, 0.08, 0.0]); tube(0.019, [0.04, 0.25, 0.03], [0.1, 0.18, 0.04], [0.15, 0.09, 0.03]);
}

/** The white house: cast panels with open joints, eight bays of big windows in rust-red frames. */
function white(kit: Kit): void {
  const f = edge(WHITE, 0), rim = WHITE_TOP + PARAPET, pitch = 3.85, pier = 1.1, gap = 0.007, bays = 8, entrance = 4, holes: Hole[] = [];
  const head = (k: number) => (k ? WHITE_SILL + (k - 1) * FLOORS.upper + WHITE_TALL : 3.2), sill = (k: number) => (k ? WHITE_SILL + (k - 1) * FLOORS.upper : 0.35);
  for (let k = 0; k < FLOORS.white; k++) for (let i = 0; i < bays; i++) holes.push([pier + i * pitch, pier + i * pitch + 2.75, k || i !== entrance ? sill(k) : 0, head(k)]);
  kit.wall('concrete', f, 0, f.len, 0.02, rim, -0.03, '#3e3b36', holes.map((h) => [h[0], h[1], Math.max(0.02, h[2]), h[3]]));
  kit.bar('concrete', f, 0, f.len, FOOT, 0.02, -0.03, 0.02, '#8f8c84');
  const slab = (x0: number, x1: number, y0: number, y1: number, css: string) => kit.panel('concrete', f, x0 + gap, x1 - gap, y0 + gap, y1 - gap, 0, css, 0.93 + noise(x0 * 3.3 + y0) * 0.12);
  for (let i = 0; i <= bays; i++) {
    const x0 = i * pitch, x1 = i < bays ? x0 + pier : f.len;
    for (let k = 0; k <= FLOORS.white; k++) slab(x0, x1, k ? 4.03 + (k - 1) * FLOORS.upper : 0.02, k < FLOORS.white ? 4.03 + k * FLOORS.upper : rim, PALE);
    if (i < bays) for (let k = 0; k <= FLOORS.white; k++) { const y0 = k ? head(k - 1) : 0.02, y1 = k < FLOORS.white ? sill(k) : rim; if (k || i !== entrance) slab(x1, x0 + pitch, y0, y1, '#f6f6f3'); }
  }
  holes.forEach((h, n) => {
    const i = n % bays, k = (n - i) / bays, door = !k && i === entrance;
    kit.reveal('concrete', f, h, 0, -0.2, PALE);
    kit.glazing({ ...f, v: 0.12 }, h, k - 1, RUST, n * 2.3 + 1, door ? [0.28, 0.5, 0.72] : n ? [0.64] : [], 0.075, 0.07, 0.0, n ? undefined : PANE.round);
    if (!door) kit.bar('metal', f, h[0] + 0.004, h[1] - 0.004, h[2] - 0.03, h[2] + 0.012, -0.11, 0.05, RUST, { snow: true });
    else { kit.bar('metal', f, h[0] - 0.2, h[1] + 0.2, 3.2, 3.34, 0, 1.1, RUST, { snow: true }); kit.bar('metal', f, h[0], h[1], 2.32, 2.4, -0.15, -0.1, RUST); for (const x of [-0.12, 0.12]) kit.bar('metal', f, h[0] + 1.375 + x - 0.012, h[0] + 1.375 + x + 0.012, 0.85, 1.35, -0.1, -0.06, STEEL); }
  });

  // Thin parapet edge, the side street, the back, and what stands on the roof.
  const side = '#cfcdc6';
  for (const i of [1, 2]) kit.plain(edge(WHITE, i), 0, edge(WHITE, i).len, FOOT, rim, side, 0, FLOORS.white);
  kit.roof(WHITE, WHITE_TOP, side, '#9b978e');
  const y = WHITE_TOP;
  kit.box('concrete', [17, 11, 27, 17], y, y + 2.9, '#a9a69d'); for (const u of [17.8, 20.4, 23]) kit.panel('pane', { u, v: 11, du: 1, dv: 0, len: 2 }, 0, 2.2, y + 0.9, y + 2.4, 0.03, '#ffffff', 1, PANE.louvre);
  kit.box('concrete', [33, 18, 36.5, 22], y, y + 2.6, '#a9a69d');
  for (let i = 0; i < 4; i++) kit.box('pane', [12.5 + (i % 2) * 2.2, 12 + (i >> 1) * 3, 14.1 + (i % 2) * 2.2, 14.2 + (i >> 1) * 3], y + 0.3, y + 1.6, '#c9cdca', PANE.louvre);
  kit.box('metal', [27, 13, 33, 13.8], y + 0.4, y + 1.1, '#9ba19e'); kit.box('metal', [30, 5, 32, 7], y, y + 0.5, '#8f9a9e'); kit.box('metal', [35, 7, 37, 9], y, y + 0.5, '#8f9a9e');
  for (const [u, v, h] of [[22, 14, 7.4], [12, 20, 1.4], [29, 20, 1.4], [38, 14, 1.6]]) kit.layers.metal.add(new THREE.CylinderGeometry(h > 4 ? 0.05 : 0.15, h > 4 ? 0.07 : 0.15, h, 8).translate(u, y + h / 2, -v), '#8e9492');
  board(kit);
}

/** Where the chalk board stands: u, v, its turn, and half its foot. */
const BOARD = { u: 10.2, v: -0.76, turn: 0.7, spread: 0.36, wide: 0.3, tall: 1.02 };
/** Two black boards leaning together, hinged at the top and turned so that one side is read by people coming from the door. */
function board(kit: Kit): void {
  const { u, v, turn, spread, wide, tall } = BOARD, cos = Math.cos(turn), sin = Math.sin(turn);
  for (const s of [-1, 1]) {
    // Face s looks out along s; `x` is along the board from left to right for its reader, `t` up its slope, `o` out of it.
    const lean = Math.atan2(spread, tall), p = (x: number, t: number, o: number): Point => {
      const a = s * (spread * (1 - t) + 0.012 + o * Math.cos(lean)), b = -s * x;
      return [u + cos * a + sin * b, PAVEMENT + t * tall + o * Math.sin(lean), v + sin * a - cos * b];
    };
    const slab = (x0: number, x1: number, t0: number, t1: number, from: number, to: number, css: string) => {
      const q = (x: number, t: number, o: number) => p(x, t, o), m = kit.layers.metal;
      m.quad(q(x0, t0, to), q(x1, t0, to), q(x1, t1, to), q(x0, t1, to), css); m.quad(q(x1, t0, from), q(x0, t0, from), q(x0, t1, from), q(x1, t1, from), css);
      m.quad(q(x0, t0, from), q(x0, t0, to), q(x0, t1, to), q(x0, t1, from), css); m.quad(q(x1, t0, to), q(x1, t0, from), q(x1, t1, from), q(x1, t1, to), css);
      m.quad(q(x0, t1, to), q(x1, t1, to), q(x1, t1, from), q(x0, t1, from), css); m.quad(q(x0, t0, from), q(x1, t0, from), q(x1, t0, to), q(x0, t0, to), css);
    };
    const w = wide - 0.022;
    for (const e of [-1, 1]) slab(e < 0 ? -wide : w, e < 0 ? -w : wide, 0, 1, -0.012, 0.012, BLACK);
    slab(-w, w, 0.14, 0.165, -0.012, 0.012, BLACK); slab(-w, w, 0.975, 1, -0.012, 0.012, BLACK); slab(-w, w, 0.165, 0.975, -0.006, 0.004, BLACK);
    kit.layers.pane.quad(p(-w, 0.165, 0.006), p(w, 0.165, 0.006), p(w, 0.975, 0.006), p(-w, 0.975, 0.006), '#ffffff', 1, s < 0 ? PANE.boardLeft : PANE.boardRight);
  }
}

/** Coarse upright walls for collisions, with a way through the door. */
function walls(): THREE.Object3D[] {
  const pos: number[] = [], [d0, d1, , lintel] = DOOR, rim = GREEN_TOP + PARAPET;
  const line = (a: readonly [number, number], b: readonly [number, number], y0: number, y1: number) => { for (const [p, y] of [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]] as const) pos.push(p[0], y, -p[1]); };
  for (const v of [0, LINING]) { line([0, v], [d0, v], FOOT, rim); line([d1, v], [9.25, v], FOOT, rim); line([d0, v], [d1, v], lintel, rim); }
  for (const u of [d0, d1]) line([u, 0], [u, LINING], FOOT, lintel);
  GREEN.forEach((p, i) => { if (i) line(p, GREEN[(i + 1) % GREEN.length], FOOT, rim); });
  WHITE.forEach((p, i) => { if (i < 3) line(p, WHITE[i + 1], FOOT, WHITE_TOP + PARAPET); });
  const house = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
  const sandwich = new THREE.Mesh(new THREE.BoxGeometry(BOARD.spread * 2, 1.1, BOARD.wide * 2).rotateY(BOARD.turn).translate(BOARD.u, PAVEMENT + 0.55, -BOARD.v));
  house.name = 'big dipper walls'; sandwich.name = 'big dipper board';
  return [house, sandwich];
}
