/** Light and geometry for the inside of Big Dipper: everything is lit once, into vertex colours. Frame of place.ts: x = u, z = -v. */
import * as THREE from 'three';
import { DOOR, FURNITURE, ROOM, STAFF_DOOR, WINDOW } from './place';
import { cell, type Cell } from './shopTextures';
import { seeded } from './records';

/** Light strips under the ceiling, [u, v] of their middles, all turned the same way. */
export const STRIPS: [u: number, v: number][] = [...[1.85, 4.7].flatMap((u) => [1.5, 3.9, 6.3, 8.7, 11.1, 13.5, 15.9].map((v): [number, number] => [u, v])), ...[1.5, 3.9, 6.3, 8.7, 11.1, 16].map((v): [number, number] => [7.55, v])];
export const STRIP = { y: 2.98, length: 1.15, turn: 0.45 };
const from: number[] = []; // x, y, z of the points that shine in their place
for (const [u, v] of STRIPS) for (const s of [-0.3, 0.3]) from.push(u + Math.cos(STRIP.turn) * s, STRIP.y, -v - Math.sin(STRIP.turn) * s);
/** Other things that shine: x, y, z, red, green, blue. Daylight at the window and the door, the sign, the lamps. */
const SPOTS = [
  [(WINDOW[0] + WINDOW[1]) / 2, 1.9, -0.25, 1.5, 1.75, 2], [(DOOR[0] + DOOR[1]) / 2, 1.4, -0.1, 1.3, 1.5, 1.7],
  [6.95, 2.7, -14.3, 0.28, 0.3, 0.45], [0.75, 1.5, -16.5, 0.75, 0.42, 0.16], [2.3, 1.35, -15.1, 0.3, 0.17, 0.07],
];
const BLOCKS = Object.values(FURNITURE).map(([u0, v0, u1, v1, h]) => [u0, 0, -v1, u1, h, -v0]);
function blocked(x: number, y: number, z: number, i: number): boolean {
  const d = [from[i] - x, from[i + 1] - y, from[i + 2] - z], o = [x, y, z];
  return BLOCKS.some((b) => {
    let t0 = 0, t1 = 1;
    for (let k = 0; k < 3; k++) { const a = (b[k] - o[k]) / (d[k] || 1e-9), c = (b[k + 3] - o[k]) / (d[k] || 1e-9); t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); }
    return t1 - t0 > 0.001;
  });
}
export type Light = (x: number, y: number, z: number, nx: number, ny: number, nz: number, shade: boolean, out: number[]) => void;
/** Light that reaches a point with a normal, as [r, g, b] written to `out`. `shade`: the furniture casts shadows on it. */
const light: Light = (x, y, z, nx, ny, nz, shade, out) => {
  let s = 0;
  for (let i = 0; i < from.length; i += 3) {
    const dx = from[i] - x, dy = from[i + 1] - y, dz = from[i + 2] - z, q = dx * dx + dy * dy + dz * dz, d = Math.sqrt(q);
    if (d > 7) continue;
    const cos = Math.max(0, ((nx * dx + ny * dy + nz * dz) / d + 0.18) / 1.18);
    if (cos && !(shade && blocked(x, y, z, i))) s += (cos * (dy > 0 ? 0.35 + (0.65 * dy) / d : 0.16)) / (q + 0.35);
  }
  s *= 1.2;
  const low = 0.62 + 0.38 * Math.min(1, y / 1.3), a = low * (0.86 + 0.14 * ny);
  out[0] = 0.52 * a + s; out[1] = 0.44 * a + s * 0.88; out[2] = 0.35 * a + s * 0.7;
  for (const [X, Y, Z, r, g, b] of SPOTS) {
    const dx = X - x, dy = Y - y, dz = Z - z, q = dx * dx + dy * dy + dz * dz, k = Math.max(0, ((nx * dx + ny * dy + nz * dz) / Math.sqrt(q) + 0.25) / 1.25) / (q + 0.5);
    out[0] += r * k * 0.6; out[1] += g * k * 0.6; out[2] += b * k * 0.6;
  }
};

export type P = readonly [x: number, y: number, z: number];
export interface Paint {
  cell?: Cell; /** Brightness, and the same for the edge a-b when it differs. */ k?: number; k0?: number;
  /** Shines by itself, not lit by anything. */ glow?: boolean;
  /** Longest side of a piece; large surfaces are cut so that pools of light show. */ step?: number;
  wood?: boolean; /** Print turned by a quarter. */ turn?: boolean;
}
const PLAIN = cell('plain'), WOOD = cell('wood'), MID: Cell = [(PLAIN[0] + PLAIN[2]) / 2, (PLAIN[1] + PLAIN[3]) / 2, (PLAIN[0] + PLAIN[2]) / 2, (PLAIN[1] + PLAIN[3]) / 2];
const random = seeded(99), colours = new Map<string, THREE.Color>(), lit = [0, 0, 0], p = new THREE.Vector3(), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
const linear = (css: string) => { let c = colours.get(css); if (!c) colours.set(css, (c = new THREE.Color(css))); return c; };

export class Bake {
  readonly m = new THREE.Matrix4();
  /** What lights it: the shop, unless told otherwise. */
  light = light;
  private readonly pos: number[] = []; private readonly uv: number[] = []; private readonly col: number[] = []; private readonly idx: number[] = [];
  constructor(private readonly shade = false) {}
  /** Everything after this is drawn in a frame at this place, turned about y and then tipped about its own x and z. */
  at(x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0): this { this.m.makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z); return this; }
  private vertex(x: number, y: number, z: number, u: number, v: number, css: string, k: number, glow?: boolean): void {
    const c = linear(css);
    if (glow) lit.fill(1); else this.light(x, y, z, n.x, n.y, n.z, this.shade, lit);
    this.pos.push(x, y, z); this.uv.push(u, v); this.col.push(c.r * lit[0] * k, c.g * lit[1] * k, c.b * lit[2] * k);
  }
  /** Corners counter-clockwise as seen from the front; the print stands on a-b. */
  quad(a: P, b: P, c: P, d: P, css: string, o: Paint = {}): this {
    const [A, B, C, D] = [a, b, c, d].map((q) => new THREE.Vector3(...q).applyMatrix4(this.m)), wide = A.distanceTo(B), high = A.distanceTo(D), k = o.k ?? 1, k0 = o.k0 ?? k;
    let uv = o.cell ?? MID, { turn } = o;
    if (o.wood) { turn = high > wide; const w = Math.min(1, (turn ? high : wide) / 1.7), h = Math.min(1, (turn ? wide : high) / 1), x = random() * (1 - w), y = random() * (1 - h), U = WOOD[2] - WOOD[0], V = WOOD[3] - WOOD[1]; uv = [WOOD[0] + x * U, WOOD[1] + y * V, WOOD[0] + (x + w) * U, WOOD[1] + (y + h) * V]; }
    n.crossVectors(e1.copy(B).sub(A), e2.copy(D).sub(A)).normalize();
    const step = o.step ?? 0.8, nx = Math.max(1, Math.ceil(wide / step)), ny = Math.max(1, Math.ceil(high / step)), i0 = this.pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const s = i / nx, t = j / ny; p.copy(A).lerp(B, s); e1.copy(D).lerp(C, s); p.lerp(e1, t);
      this.vertex(p.x, p.y, p.z, uv[0] + (uv[2] - uv[0]) * (turn ? t : s), uv[1] + (uv[3] - uv[1]) * (turn ? s : t), css, k0 + (k - k0) * t, o.glow);
      if (i && j) { const q = i0 + j * (nx + 1) + i; this.idx.push(q - nx - 2, q - nx - 1, q, q - nx - 2, q, q - 1); }
    }
    return this;
  }
  /** A box standing on y with its middle at x, z. `faces`: up, down, left, right, front (+z), back. `front`: print on its front only. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, css: string, o: Paint & { faces?: string; front?: Cell; top?: Cell } = {}): this {
    const { faces = 'ulrfb', front, top } = o, l = x - w / 2, r = x + w / 2, t = y + h, f = z + d / 2, b = z - d / 2, has = (q: string) => faces.includes(q);
    if (has('f')) this.quad([l, y, f], [r, y, f], [r, t, f], [l, t, f], front ? '#ffffff' : css, front ? { ...o, wood: false, cell: front } : o);
    if (has('b')) this.quad([r, y, b], [l, y, b], [l, t, b], [r, t, b], css, o);
    if (has('r')) this.quad([r, y, f], [r, y, b], [r, t, b], [r, t, f], css, o);
    if (has('l')) this.quad([l, y, b], [l, y, f], [l, t, f], [l, t, b], css, o);
    if (has('u')) this.quad([l, t, f], [r, t, f], [r, t, b], [l, t, b], top ? '#ffffff' : css, top ? { ...o, wood: false, cell: top } : o);
    if (has('d')) this.quad([l, y, b], [r, y, b], [r, y, f], [l, y, f], css, o);
    return this;
  }
  /** Any geometry of three.js, placed in the current frame. */
  add(g: THREE.BufferGeometry, css: string, o: Paint = {}): this {
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), tex = g.getAttribute('uv'), uv = o.cell ?? MID, i0 = this.pos.length / 3;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(this.m); n.fromBufferAttribute(nor, i).transformDirection(this.m);
      this.vertex(p.x, p.y, p.z, uv[0] + (uv[2] - uv[0]) * tex.getX(i), uv[1] + (uv[3] - uv[1]) * tex.getY(i), css, o.k ?? 1, o.glow);
    }
    for (let i = 0, n = g.index?.count ?? pos.count; i < n; i++) this.idx.push(i0 + (g.index ? g.index.getX(i) : i));
    return this;
  }
  /** Standing cylinder or cone: radii at the foot and the top. */
  rod(x: number, y: number, z: number, r0: number, r1: number, h: number, css: string, sides = 8, o: Paint & { open?: boolean } = {}): this { return this.add(new THREE.CylinderGeometry(r1, r0, h, sides, Math.max(1, Math.ceil(h / 1.2)), o.open).translate(x, y + h / 2, z), css, o); }
  /** A round bar from one point to another. */
  bar(a: P, b: P, r: number, css: string, sides = 6, o: Paint = {}): this {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), h = d.length();
    return this.add(new THREE.CylinderGeometry(r, r, h, sides, Math.max(1, Math.ceil(h / 1.1)), true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2), css, o);
  }
  /** A cable or a bent tube through points. */
  tube(points: P[], r: number, css: string, parts = points.length * 4, sides = 5, o: Paint = {}): this { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), parts, r, sides), css, o); }
  ball(x: number, y: number, z: number, r: number, css: string, o: Paint = {}, sides = 10): this { return this.add(new THREE.SphereGeometry(r, sides, Math.ceil(sides * 0.7)).translate(x, y, z), css, o); }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}

/** Side of a sleeve in metres. */
export const SIZE = 0.31;
/** Records standing in a row, seen from the spine. */
export function spineRow(b: Bake, x: number, y: number, z: number, w: number, d: number, kind: number, k = 1): void {
  const [u0, v0, u1, v1] = cell(`spines${kind}`), part = Math.min(1, w / 1.0);
  b.box(x, y, z, w, SIZE, d, '#ffffff', { cell: [u0, v0, u0 + (u1 - u0) * part, v1], faces: 'lrf', k, k0: k * 0.8 }); b.box(x, y, z, w, SIZE, d, '#b9b2a6', { faces: 'u', k });
}
/** A sheet on a wall or a board: middle of its lower edge at x, y, 4 mm off the surface. */
export const poster = (b: Bake, name: string, x: number, y: number, w: number, h: number, z = 0.004, k = 1.1) => b.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], '#ffffff', { cell: cell(name), k });

/** Floor, ceiling and the three walls, with prints in metres. */
export function room(): THREE.BufferGeometry {
  const b = new Bake(true), { u0, u1, v0, v1, height: h } = ROOM;
  const flat = (a: P, q: P, c: P, d: P, css: string, w: number, l: number, step: number) => b.quad(a, q, c, d, css, { cell: [0, 0, w / 4, l / 4], step });
  flat([u0, 0, -v0], [u1, 0, -v0], [u1, 0, -v1], [u0, 0, -v1], '#96826f', u1 - u0, v1 - v0, 0.28);
  flat([DOOR[0] - 0.61, 0, 0], [DOOR[1] + 0.61, 0, 0], [DOOR[1] + 0.61, 0, -v0], [DOOR[0] - 0.61, 0, -v0], '#96826f', 2.42, 0.4, 0.3);
  flat([u0, h, -v1], [u1, h, -v1], [u1, h, -v0], [u0, h, -v0], '#6f675f', u1 - u0, v1 - v0, 0.45);
  flat([u0, 0, -v0], [u0, 0, -v1], [u0, h, -v1], [u0, h, -v0], '#e2d6c3', v1 - v0, h, 0.4);
  flat([u1, 0, -v1], [u1, 0, -v0], [u1, h, -v0], [u1, h, -v1], '#e2d6c3', v1 - v0, h, 0.4);
  const [a, c, , top] = STAFF_DOOR; // the back wall, round the way to the office
  for (const [x0, x1, y0, y1] of [[u0, a, 0, h], [c, u1, 0, h], [a, c, top, h]]) b.quad([x0, y0, -v1], [x1, y0, -v1], [x1, y1, -v1], [x0, y1, -v1], '#8f4a35', { cell: [(x0 - u0) / 4, y0 / 4, (x1 - u0) / 4, y1 / 4], step: 0.4 });
  return b.geometry();
}
