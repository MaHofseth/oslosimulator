/** The shapes of the cab: a shell that every tram has, and the finer parts only the tram being driven gets. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { glassOf, type Glass } from '../../shade/cab';
import { Mesher, at, cell, loft } from '../mesh';
import { CAB_END, DOME, EYE, K, REACH, ROWS, cabColour, skin } from '../sl18';
import { BIG, BOARD, CONTROLS, DIAL, FACES, HMI, HUD, KEYS, KEY_ROW, LIVE, MUSHROOM, PAGE, PIVOT, RADIUS, RING, SCREENS, SLOW, TETRA, TIMES, TREAD, seen, spot, uv, type Control, type Face, type Name } from './layout';
import { PRINTED, capRect } from './print';

const C = { plastic: '#2e3133', panel: '#2b2d2f', rim: '#c3c7c6', sill: '#5d656a', lining: '#b4babb', ceiling: '#c9cdcd', metal: '#c6caca', black: '#101213', rubber: '#17191a', red: '#cf241c', cabinet: '#b9bebe', leather: '#1c1d1f' };
const z = (d: number) => (d - EYE) * K;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Floor of the cab, which is higher than the saloon's, and the ledge under the windows. */
const FLOOR = 0.95, LEDGE = 1.32, SIDE = 0.88, FRONT = -0.8;
const within = (s: number, y: number, inset = 0) => { const v = skin(s || 1e-6, y, -inset); v.z = z(v.z); return v; };
export const LEVER = at(PIVOT.x, PIVOT.y - 0.01, PIVOT.z);
const stopAt = spot(FACES.shelf, MUSHROOM.u, MUSHROOM.v);

/** Outline of a face with rounded corners, grown by `grow` metres. */
function plate(f: Face, grow = 0): THREE.Shape {
  const pts = f.outline.map(([u, v]) => new THREE.Vector2((u - 0.5) * (f.w + 2 * grow), (0.5 - v) * (f.h + 2 * grow)));
  const s = new THREE.Shape(), n = pts.length, r = f.round + grow;
  pts.forEach((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], near = (q: THREE.Vector2) => p.clone().add(q.clone().sub(p).setLength(Math.min(r, p.distanceTo(q) * 0.45)));
    const start = near(a), end = near(b);
    if (i) s.lineTo(start.x, start.y); else s.moveTo(start.x, start.y);
    s.quadraticCurveTo(p.x, p.y, end.x, end.y);
  });
  s.closePath();
  return s;
}

/** Solid things that others stand close to, for contact shadows and to stop clicks going through. */
const SOLIDS = [
  ...(['centre', 'left', 'right', 'radio', 'shelf'] as Name[]).map((n) => ({ m: FACES[n].m.clone().multiply(at(0, n === 'left' ? -0.02 : 0, -0.047)), half: V(FACES[n].w / 2, FACES[n].h / 2 - (n === 'left' ? 0.02 : 0), 0.045) })),
  { m: at(BOARD.x - 0.01, BOARD.y - 0.37, BOARD.z + 0.18), half: V(0.23, 0.365, 0.5) }, { m: at(0.02, 1.5, 0.22), half: V(0.25, 0.1, 0.25) },
].map(({ m, half }) => ({ back: m.clone().invert(), half }));
const q = new THREE.Vector3(), e = new THREE.Vector3(), m3 = new THREE.Vector3();
export interface Solid { back: THREE.Matrix4; half: THREE.Vector3 }
/** What close solids keep off a place, `reach` metres round them: 1 in the open. */
export function near(solids: readonly Solid[], p: THREE.Vector3, n: THREE.Vector3, reach = 0.2, deep = 0.7): number {
  let k = 1;
  for (const { back, half } of solids) {
    q.copy(p).applyMatrix4(back);
    e.set(THREE.MathUtils.clamp(q.x, -half.x, half.x), THREE.MathUtils.clamp(q.y, -half.y, half.y), THREE.MathUtils.clamp(q.z, -half.z, half.z)).sub(q);
    const d = e.length();
    if (d < 0.006 || d > reach) continue; // its own surface, or far away
    k *= 1 - deep * (1 - d / reach) ** 2 * Math.max(0, 0.4 + 0.6 * m3.copy(n).transformDirection(back).dot(e.divideScalar(d)));
  }
  return k;
}
/** Light that gets to a place: less near the floor, and less close to anything big. */
function light(p: THREE.Vector3, n: THREE.Vector3): number {
  return (0.4 + 0.6 * THREE.MathUtils.smoothstep(p.y, FLOOR - 0.1, 1.5)) * (1 + 1.6 * Math.max(0, -n.y)) * near(SOLIDS, p, n); // what faces down gets what the sill throws back
}
/** Distance along a ray in the cab to the first solid, or Infinity. */
export function blocked(ray: THREE.Ray): number {
  let near = Infinity;
  for (const { back, half } of SOLIDS) {
    const r = ray.clone().applyMatrix4(back), hit = r.intersectBox(new THREE.Box3(half.clone().negate(), half), q);
    if (hit) near = Math.min(near, hit.distanceTo(r.origin));
  }
  return near;
}

/** A ring of light aluminium round a dark face, with a housing that tapers away behind it. */
function module(to: Mesher, f: Face, deep = 0.085, taper = 0.9): void {
  const frame = plate(f, 0.007);
  frame.holes.push(plate(f));
  to.add(new THREE.ExtrudeGeometry(frame, { depth: 0.004, bevelThickness: 0.0025, bevelSize: 0.0022, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -0.003), C.rim, f.m);
  const ring = (grow: number, back: number, scale = 1) => { const pts = plate(f, grow).getPoints(4).map((p) => V(p.x * scale, p.y * scale, -back).applyMatrix4(f.m)); if (pts[0].distanceTo(pts.at(-1)!) > 1e-6) pts.push(pts[0].clone()); return pts; };
  const rings = [ring(0.004, deep, taper), ring(0.006, deep * 0.45, 0.985), ring(0.0085, 0.02), ring(0.0085, 0.002)];
  to.sheet(rings, C.plastic);
  const mid = V(0, 0, -deep).applyMatrix4(f.m), n = V(0, 0, -1).transformDirection(f.m), back = rings[0];
  for (let i = 1; i < back.length; i++) for (const p of [back[i], back[i - 1], mid]) to.vertex(p, n, C.plastic);
}

/** A strip between two lines of points, seen from both sides. */
function strip(to: Mesher, a: THREE.Vector3[], b: THREE.Vector3[], hex: string): void { to.sheet([a, b], hex).sheet([b, a], hex); }

/** Its windows, for the light in here: the windscreen, and two on each side. */
const GLAZED = [[-1, 1, 2.62], [1.42, 2.05, 2.5], [2.12, 2.42, 2.5], [-2.05, -1.42, 2.5], [-2.42, -2.12, 2.5]] as const;
export const cabGlass = (): Glass[] => GLAZED.flatMap(([a, b, top]) => glassOf((s, y) => within(s, y), [a, b], [1.25, top]));

/** The shell of the cab with its modules, as also seen through the windscreen. In the cab frame. */
export function cabShell(): Mesher {
  const trim = new Mesher();
  const half = [0.13, 0.44, 0.72, 0.86, 1.0, 1.1, 1.25, 1.42, 1.62, 1.84, 2.05, 2.12, 2.42, 2.72, REACH.at(-1)!];
  const ss = [...half.map((s) => -s).reverse(), ...half], rows = [...ROWS.filter(([y]) => y > 0.8), ...DOME];
  const grid = rows.map(([y]) => ss.map((s) => within(s, y)));
  loft(grid, (i, j, normals) => {
    const y = (rows[i][0] + rows[i + 1][0]) / 2, s = Math.abs(ss[j] + ss[j + 1]) / 2;
    if (y < 2.97 && cabColour(s, y) !== 'glass') cell(trim, grid, normals, i, j, y < 1.25 ? C.plastic : y > 2.5 && s < 1 ? C.rubber : C.lining, 0.035);
  });
  // Rubber round the windows: across the thickness of the body, then a narrow face on the inside.
  for (const [a, b, top] of GLAZED) {
    const loop = (grow: number, inset: number) => {
      const pts: THREE.Vector3[] = [], n = b - a > 1.5 ? 16 : 6, [l, r, d, u] = [a - grow, b + grow, 1.25 - grow, top + grow];
      for (let i = 0; i < n; i++) pts.push(within(l + ((r - l) * i) / n, d, inset));
      for (let i = 0; i < 6; i++) pts.push(within(r, d + ((u - d) * i) / 6, inset));
      for (let i = 0; i < n; i++) pts.push(within(r - ((r - l) * i) / n, u, inset));
      for (let i = 0; i <= 6; i++) pts.push(within(l, u - ((u - d) * i) / 6, inset));
      return pts;
    };
    strip(trim, loop(0, -0.002), loop(0, 0.043), C.rubber); strip(trim, loop(0, 0.043), loop(0.026, 0.043), C.rubber);
  }

  // Ledge under the windows all the way round, the wall below it, and the ceiling.
  const round = Array.from({ length: 41 }, (_, i) => -REACH.at(-1)! + (2 * REACH.at(-1)! * i) / 40);
  const inner = (v: THREE.Vector3, y: number) => V(THREE.MathUtils.clamp(v.x, -SIDE, SIDE), y, Math.max(v.z, FRONT));
  const edge = round.map((s) => within(s, 1.275, 0.03)), lip = edge.map((v) => inner(v, LEDGE));
  trim.sheet([0, 0.25, 0.5, 0.75, 1].map((t) => edge.map((v, i) => v.clone().lerp(lip[i], t))), C.sill);
  trim.sheet([FLOOR, 1.15, LEDGE].map((y) => lip.map((v) => V(v.x, y, v.z))).map((r) => r.reverse()), C.plastic);
  const top = round.map((s) => within(s, 2.64, 0.03));
  trim.sheet([0, 0.35, 0.7, 1].map((t) => top.map((v) => v.clone().lerp(V(v.x * 0.15, 2.7, THREE.MathUtils.clamp(v.z, -0.3, 0.7)), t))).reverse(), C.ceiling);
  trim.box(0.5, 0.02, 0.5, C.lining, 0, 2.69, -0.02).box(0.2, 0.012, 0.2, C.plastic, 0, 2.68, 0.16);
  const floor = [0, 0.25, 0.5, 0.75, 1];
  trim.sheet(floor.map((t) => floor.map((r) => V((r * 2 - 1) * SIDE, FLOOR, FRONT + t * (0.74 - FRONT)))), '#3b3e40');

  // Back wall: a glass door to the saloon between two pale cabinets.
  trim.box(1.3, 1.75, 0.03, '#59656e', 0, 1.82, z(CAB_END) - 0.005);
  for (const x of [-0.62, 0, 0.62]) trim.box(x ? 0.05 : 0.03, 1.75, 0.05, C.rubber, x, 1.82, z(CAB_END) - 0.03);
  trim.box(1.3, 0.06, 0.05, C.rubber, 0, 2.6, z(CAB_END) - 0.03);
  for (const x of [-1, 1]) {
    trim.box(0.6, 1.72, 0.34, C.cabinet, x * 0.94, 1.8, 0.56);
    for (const y of [1.55, 2.2]) trim.box(0.5, 0.004, 0.004, C.rubber, x * 0.94, y, 0.389).box(0.1, 0.02, 0.004, C.rubber, x * 0.94, y + 0.25, 0.389);
    trim.box(0.004, 1.7, 0.3, C.rubber, x * 0.638, 1.8, 0.56);
  }
  // Escape hammer with its sign on the right, and the folder for the papers on the left.
  trim.box(0.03, 0.16, 0.025, C.red, 0.8, 1.95, 0.375, 0, 0, 0.15).box(0.09, 0.03, 0.03, C.red, 0.79, 2.03, 0.375, 0, 0, 0.15).box(0.14, 0.07, 0.003, '#1d8048', 0.98, 1.95, 0.388);
  trim.box(0.24, 0.3, 0.05, '#d4d7d7', -0.94, 1.95, 0.37).box(0.16, 0.14, 0.006, '#8e9494', -0.94, 1.98, 0.343);

  for (const name of ['centre', 'left', 'right', 'radio', 'shelf', 'desk'] as Name[]) module(trim, FACES[name], name === 'desk' ? 0.04 : name === 'shelf' ? 0.07 : 0.085, name === 'desk' ? 1 : 0.9);
  // What the modules stand on.
  const foot = (face: Face, w: number, d: number, back: number, down = LEDGE, hex = C.plastic) => {
    const p = V(0, -face.h * 0.3, -back).applyMatrix4(face.m), yaw = Math.atan2(-p.x, -p.z) + Math.PI;
    trim.add(new RoundedBoxGeometry(w, p.y - down, d, 2, 0.02), hex, at(p.x, (p.y + down) / 2, p.z, 0, yaw));
  };
  foot(FACES.centre, 0.4, 0.14, 0.1); foot(FACES.left, 0.34, 0.1, 0.08); foot(FACES.radio, 0.24, 0.1, 0.07); foot(FACES.right, 0.5, 0.1, 0.09);
  // A small grey box in a black holder by the window, between the left module and the radio.
  trim.box(0.1, 0.14, 0.03, C.rubber, -1, 1.84, -0.59, 0, 1.0).box(0.076, 0.1, 0.05, '#9aa1a4', -0.98, 1.84, -0.577, 0, 1.0).box(0.03, 0.46, 0.03, C.rubber, -1.01, 1.55, -0.596);
  { // The box under the flat part of the left module, down to the floor, with the emergency call and the first aid sign on its side.
    const body = plate(FACES.desk, -0.006), f = FACES.desk;
    trim.add(new THREE.ExtrudeGeometry(body, { depth: 0.69, steps: 4, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -0.72), C.plastic, f.m);
    const x = f.m.elements[12] + 0.235;
    trim.box(0.004, 0.09, 0.09, '#1d8a4c', x, 1.46, BOARD.z + 0.1).box(0.006, 0.06, 0.02, '#eef1ef', x, 1.46, BOARD.z + 0.1).box(0.006, 0.02, 0.06, '#eef1ef', x, 1.46, BOARD.z + 0.1);
  }
  { const p = V(0, 0, 0).applyMatrix4(FACES.shelf.m); trim.add(new RoundedBoxGeometry(0.26, p.y - 0.07 - 1.2, 0.12, 2, 0.03), C.plastic, at(p.x + 0.05, (p.y - 0.07 + 1.2) / 2, p.z, 0, 0.66)); }
  // Seat.
  const pad = (w: number, h: number, d: number, r: number, x: number, y: number, zz: number, rx = 0) => trim.add(new RoundedBoxGeometry(w, h, d, 2, r), C.leather, at(x, y, zz, rx));
  pad(0.5, 0.12, 0.5, 0.045, 0.02, 1.44, 0.16); pad(0.13, 0.1, 0.46, 0.04, -0.2, 1.48, 0.16); pad(0.13, 0.1, 0.46, 0.04, 0.24, 1.48, 0.16);
  pad(0.48, 0.62, 0.12, 0.05, 0.02, 1.78, 0.47, 0.12); pad(0.27, 0.19, 0.1, 0.04, 0.02, 2.2, 0.54, 0.1); pad(0.07, 0.05, 0.32, 0.02, 0.31, 1.68, 0.22);
  trim.add(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 14), C.rubber, at(0.02, 1.17, 0.2));
  return trim.fine(0.4, 0.06).shade(light);
}

/** A part that moves by itself within a bigger mesh: which vertices, and the frame it moves in. */
export interface Part { from: number; count: number; frame: THREE.Matrix4 }
/** Moves and tints such parts by rewriting their vertices, so that the whole desk stays one draw call. */
export class Rig {
  private readonly rest: Float32Array;
  private readonly tint: Float32Array;
  private laid?: Float32Array;
  private readonly p = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  constructor(readonly geometry: THREE.BufferGeometry, private readonly parts: Map<string, Part>) {
    this.rest = (geometry.attributes.position.array as Float32Array).slice();
    this.tint = (geometry.attributes.color.array as Float32Array).slice();
    geometry.computeBoundingSphere();
  }
  /** `move` is in the part's own frame. */
  place(id: string, move: THREE.Matrix4): void {
    const part = this.parts.get(id)!, a = this.geometry.attributes.position as THREE.BufferAttribute;
    this.m.copy(part.frame).multiply(move).multiply(frameBack.copy(part.frame).invert());
    for (let i = part.from; i < part.from + part.count; i++) this.p.fromArray(this.rest, i * 3).applyMatrix4(this.m).toArray(a.array, i * 3);
    this.touch(a, part);
  }
  colour(id: string, k: number): void {
    const part = this.parts.get(id)!, a = this.geometry.attributes.color as THREE.BufferAttribute;
    for (let i = part.from * 3; i < (part.from + part.count) * 3; i++) a.array[i] = this.tint[i] * k;
    this.touch(a, part);
  }
  /** Slides its part of the texture by (u, v) from where it was first laid. */
  print(id: string, u: number, v: number): void {
    const part = this.parts.get(id)!, a = this.geometry.attributes.uv as THREE.BufferAttribute;
    this.laid ??= (a.array as Float32Array).slice();
    for (let i = part.from * 2; i < (part.from + part.count) * 2; i += 2) { a.array[i] = this.laid[i] + u; a.array[i + 1] = this.laid[i + 1] + v; }
    this.touch(a, part, 2);
  }
  private touch(a: THREE.BufferAttribute, part: Part, size = 3): void { a.addUpdateRange(part.from * size, part.count * size); a.needsUpdate = true; }
}
const frameBack = new THREE.Matrix4();

/** Everything only the driver sees. */
export function cabDetail() {
  const knobs = new Mesher(), faces = new Mesher(), caps = new Mesher(), live = new Mesher(), slow = new Mesher(), mirror = new Mesher(), head = new Mesher();
  const parts = new Map<string, Part>(), capParts = new Map<string, Part>();
  const part = (id: string, frame: THREE.Matrix4, build: () => void) => { const from = knobs.vertices; build(); parts.set(id, { from, count: knobs.vertices - from, frame }); };
  const turned = (m: THREE.Matrix4, x: number, y: number, zz: number, rx = 0, ry = 0, rz = 0) => m.clone().multiply(at(x, y, zz, rx, ry, rz));

  for (const f of Object.values(FACES) as Face[]) {
    const g = new THREE.ShapeGeometry(plate(f), 4).toNonIndexed(), p = g.attributes.position, [u0, v0, u1, v1] = uv(f.art, PAGE), n = V(0, 0, 1).transformDirection(f.m);
    for (let i = 0; i < p.count; i++) faces.vertex(V(p.getX(i), p.getY(i), 0).applyMatrix4(f.m), n, '#fff', u0 + (p.getX(i) / f.w + 0.5) * (u1 - u0), v0 + (p.getY(i) / f.h + 0.5) * (v1 - v0));
  }
  faces.face(0.62, 0.52, at(0.15, 0.985, -0.44, -Math.PI / 2 + 0.06), uv(TREAD, PAGE));

  const ring = new THREE.LatheGeometry([[0.0114, 0.0005], [0.0117, 0.0042], [0.0129, 0.0052], [0.0142, 0.0042], [RING, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 20).rotateX(Math.PI / 2);
  const flat = new THREE.LatheGeometry([[0.0114, 0.0004], [0.0118, 0.0022], [0.0132, 0.0022], [0.0138, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateX(Math.PI / 2);
  for (const k of CONTROLS) {
    const m = spot(FACES[k.face], k.u, k.v), size = k.big && k.kind === 'cap' ? BIG : 1;
    if (k.kind === 'knob' && k.id !== 'heater' && !k.big) knobs.add(ring, C.metal, m).add(new THREE.CylinderGeometry(0.0112, 0.0112, 0.003, 18), C.black, turned(m, 0, 0, 0.002, Math.PI / 2));
    if (k.kind === 'cap' || k.kind === 'lamp') knobs.add(k.kind === 'lamp' ? flat : ring, C.metal, m.clone().scale(V(size, size, 1)));
    if (k.kind === 'knob') part(k.id, m, () => handle(knobs, k, m));
    if (k.kind === 'stick') {
      knobs.add(ring, C.metal, m).add(new THREE.ConeGeometry(0.0108, 0.014, 14, 1, true), C.rubber, turned(m, 0, 0, 0.007, Math.PI / 2));
      part(k.id, m, () => knobs.add(new THREE.CylinderGeometry(0.0035, 0.004, 0.026, 8), C.metal, turned(m, 0, 0, 0.016, Math.PI / 2)).add(new RoundedBoxGeometry(0.009, 0.0125, 0.03, 2, 0.003), C.black, turned(m, 0, 0, 0.037)));
    }
    if (k.kind === 'cap' || k.kind === 'lamp') {
      const from = caps.vertices, r = RADIUS * size, out = k.kind === 'lamp' ? 0.0016 : 0.0046, [u0, v0, u1, v1] = uv(capRect(PRINTED.indexOf(k), false), PAGE), n = V(0, 0, 1);
      const rim = (i: number, rr: number, zz: number) => V(Math.cos((i / 22) * Math.PI * 2) * rr, Math.sin((i / 22) * Math.PI * 2) * rr, zz);
      const put = (p: THREE.Vector3, shade = '#fff') => caps.vertex(p.clone().applyMatrix4(m), n, shade, (u0 + u1) / 2 + (p.x / r) * 0.46 * (u1 - u0), (v0 + v1) / 2 + (p.y / r) * 0.46 * (v1 - v0));
      for (let i = 0; i < 22; i++) {
        for (const p of [V(0, 0, out), rim(i, r * 0.9, out), rim(i + 1, r * 0.9, out)]) put(p);
        for (const p of [rim(i, r * 0.9, out), rim(i, r, out - 0.0014), rim(i + 1, r, out - 0.0014), rim(i, r * 0.9, out), rim(i + 1, r, out - 0.0014), rim(i + 1, r * 0.9, out)]) put(p, '#b8b8b8');
        for (const p of [rim(i, r, out - 0.0014), rim(i, r, -0.001), rim(i + 1, r, -0.001), rim(i, r, out - 0.0014), rim(i + 1, r, -0.001), rim(i + 1, r, out - 0.0014)]) put(p, '#6a6a6a');
      }
      capParts.set(k.id, { from, count: caps.vertices - from, frame: m });
    }
  }

  // Screens with their bezels.
  const bezel = (s: { m: THREE.Matrix4; w: number; h: number }, wide: number, deep: number, hex = C.black) => {
    const o = new THREE.Shape(), i = new THREE.Path(), [w, h] = [s.w / 2, s.h / 2];
    o.moveTo(-w - wide, -h - wide).lineTo(w + wide, -h - wide).lineTo(w + wide, h + wide).lineTo(-w - wide, h + wide).closePath();
    i.moveTo(-w, -h).lineTo(-w, h).lineTo(w, h).lineTo(w, -h).closePath(); o.holes.push(i);
    knobs.add(new THREE.ExtrudeGeometry(o, { depth: deep, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1 }), hex, s.m);
  };
  const screen = (to: Mesher, s: { m: THREE.Matrix4; w: number; h: number }, rect: Parameters<typeof uv>[0], size: readonly [number, number]) => to.face(s.w, s.h, s.m, uv(rect, size));
  screen(live, SCREENS.hmi, HMI, LIVE); screen(live, SCREENS.dial, DIAL, LIVE); screen(slow, SCREENS.tetra, TETRA, SLOW); screen(slow, SCREENS.times, TIMES, SLOW);
  bezel(SCREENS.hmi, 0.014, 0.0035); bezel(SCREENS.dial, 0.0045, 0.005); bezel(SCREENS.tetra, 0.01, 0.003); bezel(SCREENS.times, 0.009, 0.004); bezel(SCREENS.mirror, 0.005, 0.003);
  const { m: glass, w, h } = SCREENS.mirror, gap = 0.0015;
  // Two pictures side by side. Each is flipped, as in a mirror.
  for (const c of [0, 1]) mirror.face(w / 2 - gap, h, turned(glass, (c - 0.5) * (w / 2), 0, 0), [(c + 1) / 2, 0, c / 2, 1]);
  knobs.add(new THREE.PlaneGeometry(gap * 2, h), C.black, turned(glass, 0, 0, 0.0002));
  // Head-up display: its box behind the middle module, and the picture that seems to float ahead of it.
  const top = FACES.centre.m, n = FACES.centre.h / 2;
  knobs.add(new RoundedBoxGeometry(0.2, 0.05, 0.1, 2, 0.004), C.black, turned(top, 0, n - 0.006, -0.07));
  { const p = seen(404, 383, 1.15), look = new THREE.Matrix4().lookAt(V(0, 2.2, 0), p, V(0, 1, 0)).setPosition(p); head.face(0.2, 0.06, look, uv(HUD, LIVE)); }

  // Microphones on goosenecks.
  const neck = (f: Face, pts: [number, number, number][], r: number) => {
    const p = pts.map(([u, v, o]) => V(0, 0, 0).applyMatrix4(spot(f, u, v, o))), from = spot(f, pts[0][0], pts[0][1]);
    knobs.add(new THREE.CylinderGeometry(0.016, 0.018, 0.008, 18), C.black, turned(from, 0, 0, 0.003, Math.PI / 2)).add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, 0.0032, 6), C.rubber);
    const end = p.at(-1)!, dir = end.clone().sub(p.at(-2)!).normalize();
    knobs.add(new THREE.CapsuleGeometry(r, r * 1.3, 4, 12), '#1b1c1e', new THREE.Matrix4().compose(end, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), V(1, 1, 1)));
  };
  neck(FACES.left, [[0.655, 0.8, 0], [0.655, 0.76, 0.035], [0.65, 0.66, 0.055], [0.645, 0.56, 0.058]], 0.0125);
  neck(FACES.centre, [[0.93, 0.33, 0], [0.945, 0.32, 0.04], [0.96, 0.24, 0.06], [0.955, 0.15, 0.062]], 0.0135);
  // Cup holder under the timetable screen, with a slot for the handle.
  { const p = V(0, 0, 0).applyMatrix4(spot(FACES.right, 0.68, 1.16, 0.055));
    const wall = new THREE.LatheGeometry([[0.037, -0.05], [0.042, 0.048], [0.041, 0.05], [0.038, 0.05], [0.037, 0.047], [0.033, -0.046]].map(([x, y]) => new THREE.Vector2(x, y)), 20, 0.4, Math.PI * 2 - 0.8);
    const m = at(p.x, p.y, p.z, 0, -0.9);
    knobs.add(wall, '#3a3d3f', m).add(new THREE.CylinderGeometry(0.036, 0.036, 0.004, 20), C.black, turned(m, 0, -0.046, 0)); }

  // The controller on its quadrant.
  knobs.add(new THREE.CylinderGeometry(0.046, 0.046, 0.036, 28, 1, false, -Math.PI / 2, Math.PI), C.black, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(PIVOT.x, PIVOT.y - 0.01, PIVOT.z));
  for (const x of [-0.021, 0.021]) knobs.box(0.004, 0.004, 0.1, '#3a3e41', PIVOT.x + x, PIVOT.y + 0.002, PIVOT.z);
  part('lever', LEVER, () => {
    const m = LEVER;
    knobs.add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.075, 14), C.metal, turned(m, 0, 0.066, 0)).add(new THREE.LatheGeometry([[0.0135, 0.094], [0.015, 0.1], [0.0185, 0.122], [0.0235, 0.142], [0.0245, 0.152], [0.0215, 0.158], [0.012, 0.16], [0, 0.1605]].map(([x, y]) => new THREE.Vector2(x, y)), 22), '#15171a', m);
    knobs.add(new THREE.TorusGeometry(0.0212, 0.0012, 5, 22).rotateX(Math.PI / 2), '#8a9092', turned(m, 0, 0.1565, 0));
  });
  // Rests for the hand and the arm.
  knobs.add(new RoundedBoxGeometry(0.09, 0.022, 0.17, 3, 0.01), C.leather, at(BOARD.x + 0.005, BOARD.y + 0.01, BOARD.z - 0.06, 0, -0.35)).add(new RoundedBoxGeometry(0.4, 0.034, 0.3, 3, 0.014), C.leather, at(BOARD.x - 0.005, BOARD.y + 0.016, BOARD.z + 0.27));
  // Emergency call on the side towards the driver.
  { const m = at(BOARD.x + 0.238, BOARD.y - 0.09, BOARD.z - 0.12, 0, Math.PI / 2); knobs.add(ring, C.metal, m).add(new THREE.CylinderGeometry(RADIUS, RADIUS, 0.005, 18), C.red, turned(m, 0, 0, 0.002, Math.PI / 2)); }
  // Red mushroom.
  knobs.add(new THREE.CylinderGeometry(0.02, 0.023, 0.014, 20), '#d9b21c', turned(stopAt, 0, 0, 0.006, Math.PI / 2));
  part('stop', stopAt, () => { const r = MUSHROOM.r; knobs.add(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 12), C.metal, turned(stopAt, 0, 0, 0.018, Math.PI / 2)).add(new THREE.LatheGeometry([[r * 0.8, 0.026], [r * 0.98, 0.0275], [r, 0.031], [r * 0.93, 0.0355], [r * 0.7, 0.04], [r * 0.35, 0.0425], [0, 0.043]].map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateX(Math.PI / 2), C.red, stopAt); });

  // Pedals: dead man in the middle, track brake on the left, height on the right.
  for (const [x, w, d] of [[0.13, 0.16, 0.1], [-0.08, 0.06, 0.13], [0.38, 0.05, 0.07]]) knobs.add(new RoundedBoxGeometry(w, 0.016, d, 2, 0.005), x > 0.3 ? C.metal : C.black, at(x, 1.005, -0.48, 0.06));
  // Sun blind: a cassette over the windscreen, and the cloth, which is drawn up into it.
  const tube = RUN.map((s) => within(s, 2.64, 0.05).add(V(0, 0.028, 0.01)));
  knobs.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tube), 24, 0.024, 8), '#777d7f');
  // Ceiling light.
  part('lamp', new THREE.Matrix4(), () => knobs.box(0.34, 0.012, 0.09, '#f4f6f4', 0, 2.676, -0.12));
  knobs.box(0.37, 0.016, 0.12, C.metal, 0, 2.684, -0.12);
  // Air vents below the windscreen.
  for (let i = -9; i <= 9; i++) knobs.box(0.02, 0.003, 0.11, C.black, i * 0.045, LEDGE + 0.0015 - Math.abs(i) * 0.0002, -0.98 + Math.abs(i) * 0.004);

  knobs.shade((p, nn) => Math.max(0.55, light(p, nn)));
  return {
    knobs: new Rig(knobs.build(), parts), caps: new Rig(caps.build(), capParts), faces: faces.build(), live: live.build(), slow: slow.build(), mirror: mirror.build(), head: head.build(),
    triangles: knobs.triangles + faces.triangles + caps.triangles,
  };
}

const RUN = Array.from({ length: 17 }, (_, i) => -0.92 + (1.84 * i) / 16);
/** The cloth of the sun blind, let down `t` of its 0.25 m: the horizon and the signals stay clear. */
export function blindGeometry(t: number): THREE.BufferGeometry {
  const cloth = new Mesher(), hang = (y: number) => RUN.map((s) => within(s, y, 0.055)), foot = 2.63 - 0.25 * t;
  strip(cloth, hang(foot), hang((foot + 2.63) / 2), '#3a3d40'); strip(cloth, hang((foot + 2.63) / 2), hang(2.63), '#3a3d40'); strip(cloth, hang(foot - 0.016), hang(foot), C.metal);
  return cloth.build();
}

function handle(to: Mesher, k: Control, m: THREE.Matrix4): void {
  const on = (x: number, y: number, zz: number, rx = 0) => m.clone().multiply(at(x, y, zz, rx));
  if (k.id === 'heater') { to.add(new RoundedBoxGeometry(0.016, 0.022, 0.008, 2, 0.002), C.black, on(0, 0, 0.003)); return; }
  if (k.id === 'key') { to.add(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 8), C.metal, on(0, 0, 0.008, Math.PI / 2)).add(new RoundedBoxGeometry(0.005, 0.02, 0.022, 2, 0.002), C.metal, on(0, 0, 0.024)); return; }
  const s = k.big ? 1.9 : 1;
  to.add(new THREE.CylinderGeometry(0.0082 * s, 0.0092 * s, 0.01 * s, 18), C.black, on(0, 0, 0.005 * s, Math.PI / 2)).add(new RoundedBoxGeometry(0.0062 * s, 0.02 * s, 0.013 * s, 2, 0.0015 * s), '#26292b', on(0, 0, 0.0125 * s));
  to.add(new THREE.BoxGeometry(0.0012 * s, 0.0085 * s, 0.0006), '#f2f4f4', on(0, 0.005 * s, 0.0192 * s)); // the mark that shows where it points
}

/** Where the touch keys, the controller and other things that are not round buttons can be clicked. */
export const ZONES: { action: string; label: string; hold?: boolean; m: THREE.Matrix4; half: THREE.Vector3 }[] = [
  ...KEYS.map(([action, , label], i) => { const { m, w, h } = SCREENS.hmi, k = w / KEYS.length; return { action, label, m: m.clone().multiply(at(-w / 2 + (i + 0.5) * k, -h / 2 + (h * KEY_ROW) / 2, 0)), half: V(k / 2, (h * KEY_ROW) / 2, 0.004) }; }),
  { action: 'notch', label: 'Kjørehendel: drag forward for power, back to brake (W, S)', hold: true, m: LEVER.clone().multiply(at(0, 0.09, 0)), half: V(0.029, 0.085, 0.032) },
  { action: 'KeyX', label: 'Nøytral: let it roll (X)', m: at(PIVOT.x - 0.062, PIVOT.y, PIVOT.z - 0.01), half: V(0.03, 0.006, 0.014) },
  { action: 'Space', label: 'Sikkerhetsbrems (sopp): emergency brake (Space)', m: stopAt.clone().multiply(at(0, 0, 0.03)), half: V(MUSHROOM.r + 0.004, MUSHROOM.r + 0.004, 0.022) },
  { action: 'cab:call', label: 'Nødanrop: emergency call', m: at(BOARD.x + 0.238, BOARD.y - 0.09, BOARD.z - 0.12, 0, Math.PI / 2), half: V(0.019, 0.019, 0.008) },
  { action: 'cab:tetra', label: 'TETRA-radio: shows the line and the destination', m: SCREENS.tetra.m, half: V(SCREENS.tetra.w / 2, SCREENS.tetra.h / 2, 0.002) },
  { action: 'cab:times', label: 'Kjøreinformasjon: next stops and how late you are', m: SCREENS.times.m, half: V(SCREENS.times.w / 2, SCREENS.times.h / 2, 0.002) },
  { action: 'cab:pedal', label: 'Dødmannspedal: dead man, not used in the game', m: at(0.13, 1.005, -0.48, 0.06), half: V(0.09, 0.02, 0.06) },
];

/** The glass seen from inside, for what falls on it: texture coordinates are metres round the nose and height. */
export function glassGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], uvs: number[] = [], index: number[] = [];
  for (const [a, b, top, n] of [[-1, 1, 2.62, 24], [1.42, 2.05, 2.5, 6], [2.12, 2.42, 2.5, 3], [-2.05, -1.42, 2.5, 6], [-2.42, -2.12, 2.5, 3]]) {
    const base = pos.length / 3, rows = 8;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, y = 1.25 + ((top - 1.25) * j) / rows, v = within(s, y); pos.push(v.x, v.y, v.z); uvs.push(s, y); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i; index.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(index);
  return g;
}
export { within };
