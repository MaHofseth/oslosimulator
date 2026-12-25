/**
 * What the two older trams are put together from: sides with their windows and doors, a nose, bellows, door leaves, bogies and
 * seats. Sizes and colours come from sl79/model.ts and sl95/model.ts. As with the SL18, every section ends up as one mesh for
 * each material, and those materials are the SL18's own, so an older tram costs no more to draw.
 */
import * as THREE from 'three';
import type { Built, Model } from '../kinds';
import { lightRoom, type Saloon } from '../roomlight';
import { roomParts } from '../roommap';
import { Mesher, at, cell, loft, woven } from '../mesh';
import { coupledAfter, opens, SEAT_DEPTH, type Plan, type Seat } from '../plan';
import type { DeskPlan } from './desk';
import { inCab } from './shell';
import { sl18 } from '../sl18';
import type { Nose, Row } from './nose';

export interface Parts { paint: Mesher; glass: Mesher; lit: Mesher; signs: Mesher }
export const parts = (): Parts => ({ paint: new Mesher(), glass: new Mesher(), lit: new Mesher(true), signs: new Mesher() });
/** 'glass', 'hole' for nothing at all, or a colour. */
export type Skin = string;

/** The same rows with some more heights among them, so that a colour can change there. */
export function refine(rows: readonly Row[], ...ys: number[]): Row[] {
  const at = (y: number): Row => { let i = 1; while (i < rows.length - 1 && rows[i][0] < y) i++; const a = rows[i - 1], b = rows[i], t = (y - a[0]) / (b[0] - a[0]); return [y, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  return [...rows, ...ys.filter((y) => !rows.some((r) => Math.abs(r[0] - y) < 1e-3)).map(at)].sort((a, b) => a[0] - b[0]);
}
export const widthAt = (rows: readonly Row[], y: number): number => refine(rows, y).find((r) => Math.abs(r[0] - y) < 1e-3)![1];

export interface Wall {
  rows: readonly Row[]; half: number; z: (d: number) => number; from: number; to: number;
  /** Where colours change along the side, besides every half metre. */
  marks: (side: number) => number[];
  colour: (side: number, d: number, y: number) => Skin;
  /** The inside, from the floor to the ceiling. */
  lining: (d: number, y: number) => string | undefined;
  /** Ends that close towards bellows, and their colour if not black. */
  caps: number[]; collar?: string;
}
/** The parallel sides between two distances, outside and in. */
export function wall(p: Parts, { rows, half, z, from, to, marks, colour, lining, caps, collar = '#1b1e20' }: Wall): void {
  for (const side of [1, -1]) {
    const ds = [...new Set([from, to, ...marks(side)])].filter((d) => d >= from && d <= to).sort((a, b) => (a - b) * side);
    const grid = rows.map(([y, w]) => ds.map((d) => new THREE.Vector3(side * w * half, y, z(d))));
    loft(grid, (i, j, normals) => {
      const y = (rows[i][0] + rows[i + 1][0]) / 2, d = (ds[j] + ds[j + 1]) / 2, c = colour(side, d, y);
      if (c === 'hole') return;
      cell(c === 'glass' ? p.glass : p.paint, grid, normals, i, j, c === 'glass' ? '#fff' : c);
      const inner = c === 'glass' ? undefined : lining(d, y);
      if (inner) cell(p.lit, grid, normals, i, j, inner, 0.04);
    });
    for (const d of caps) {
      const front = d === from, n = new THREE.Vector3(0, 0, front ? -1 : 1), v = (i: number, k: number) => new THREE.Vector3(side * rows[i][1] * half * k, 1.7 + (rows[i][0] - 1.7) * k, z(d));
      for (let i = 0; i < rows.length - 1; i++) {
        const ring = [v(i, 1), v(i, 0.86), v(i + 1, 0.86), v(i, 1), v(i + 1, 0.86), v(i + 1, 1)];
        if (side * n.z > 0) ring.reverse();
        for (const q of ring) p.paint.vertex(q, n, collar);
      }
    }
  }
}

/** The skin of an end. `on` takes the nose's own frame, with z as metres back from it, to that of the section. */
export function face(p: Parts, nose: Nose, on: THREE.Matrix4, columns: readonly number[], colour: (s: number, y: number) => Skin, lining?: (s: number, y: number) => string | undefined): void {
  const ss = [...new Set(columns)].sort((a, b) => a - b), { rows } = nose;
  const grid = rows.map(([y]) => ss.map((s) => nose.skin(s, y).applyMatrix4(on)));
  loft(grid, (i, j, normals) => {
    const s = (ss[j] + ss[j + 1]) / 2, y = (rows[i][0] + rows[i + 1][0]) / 2, c = colour(s, y);
    if (c === 'hole') return;
    cell(c === 'glass' ? p.glass : p.paint, grid, normals, i, j, c === 'glass' ? '#fff' : c);
    const inner = c === 'glass' ? undefined : lining?.(s, y);
    if (inner) cell(p.lit, grid, normals, i, j, inner, 0.04);
  });
}
/** A textured patch on an end, so far out from its skin. */
export function decal(to: Mesher, nose: Nose, on: THREE.Matrix4, [s0, s1]: readonly [number, number], [y0, y1]: readonly [number, number], uv: readonly number[], out = 0.008): void {
  const n = 8, grid = [y0, (y0 + y1) / 2, y1].map((y) => Array.from({ length: n + 1 }, (_, j) => nose.skin(s0 + ((s1 - s0) * j) / n, y, out).applyMatrix4(on)));
  loft(grid, (i, j, normals) => {
    for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]])
      to.vertex(grid[a][b], normals[a][b], '#fff', uv[2] - (b / n) * (uv[2] - uv[0]), uv[1] + (a / 2) * (uv[3] - uv[1])); // read by somebody in front, who has its right to their left
  });
}
/** Something lying on an end: a box in the frame of the skin there. */
export const stick = (to: Mesher, nose: Nose, on: THREE.Matrix4, s: number, y: number, [w, h, deep]: readonly [number, number, number], hex: string, out = 0): void => void to.add(new THREE.BoxGeometry(w, h, deep), hex, on.clone().multiply(nose.frame(s, y, out)));
export const dot = (to: Mesher, nose: Nose, on: THREE.Matrix4, s: number, y: number, r: number, hex: string, out = 0.02): void => void to.add(new THREE.CircleGeometry(r, 16), hex, on.clone().multiply(nose.frame(s, y, out)));

/** Wheels and frame of a bogie, at a distance in its section. */
export function bogie(to: Mesher, z: number, covers?: { half: number; hex: string }): void {
  const hex = '#4c5154', under = '#1b1e20';
  for (const a of [-0.9, 0.9]) for (const s of [1, -1]) {
    to.add(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 20), hex, at(s * 0.735, 0.34, z + a, 0, 0, Math.PI / 2)).add(new THREE.CylinderGeometry(0.365, 0.365, 0.03, 20), hex, at(s * 0.675, 0.34, z + a, 0, 0, Math.PI / 2));
    to.add(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), under, at(s * 0.82, 0.34, z + a, 0, 0, Math.PI / 2));
  }
  for (const s of [1, -1]) to.box(0.12, 0.2, 2.3, under, s * 0.9, 0.42, z).box(0.1, 0.08, 0.7, under, s * 0.86, 0.13, z);
  if (covers) for (const s of [1, -1]) to.slab([[z - 1.38, 0.26], [z - 1.46, 0.36], [z - 1.4, 0.56], [z - 1.2, 0.64], [z + 1.2, 0.64], [z + 1.4, 0.56], [z + 1.46, 0.36], [z + 1.38, 0.26]], 0.09, covers.hex, s * (covers.half - 0.015));
}

/** A seat on a floor `y` high. `facing` is -1 towards the front, 1 towards the back. */
export function seat(lit: Mesher, { x, z, facing }: Seat, y: number, cloth: string, shell: string, stripe: string): void {
  const lean = -facing * 0.12, back = z - facing * 0.22; woven.add(cloth).add(stripe);
  lit.box(0.44, 0.07, SEAT_DEPTH, cloth, x, y + 0.45, z).box(0.43, 0.6, 0.05, cloth, x, y + 0.78, back + facing * 0.012, lean).box(0.44, 0.62, 0.03, shell, x, y + 0.78, back - facing * 0.022, lean);
  lit.box(0.06, 0.604, 0.054, stripe, x + 0.06, y + 0.78, back + facing * 0.012, lean).box(0.06, 0.074, SEAT_DEPTH + 0.004, stripe, x + 0.06, y + 0.451, z);
  lit.box(0.36, 0.4, 0.28, '#8b9093', x, y + 0.2, z - facing * 0.04);
}
/** One that tips up along the side: its back, and the cushion folded up before it, which springs up as soon as nobody sits there. */
export function tipUp(lit: Mesher, { x, z }: Seat, y: number, cloth: string, shell: string, stripe: string): void {
  const s = Math.sign(x), at = Math.abs(x) + 0.2; woven.add(cloth).add(stripe);
  lit.box(0.05, 0.44, 0.41, cloth, s * at, y + 0.74, z).box(0.054, 0.444, 0.06, stripe, s * at, y + 0.74, z);
  lit.box(0.06, 0.4, 0.4, cloth, s * (at - 0.062), y + 0.66, z).box(0.064, 0.404, 0.06, stripe, s * (at - 0.062), y + 0.66, z).box(0.02, 0.4, 0.41, shell, s * (at - 0.102), y + 0.65, z);
}
/** The cushion of such a seat with somebody on it. */
export function tipped(lit: Mesher, { x, z }: Seat, y: number, cloth: string, shell: string, stripe: string): void {
  lit.box(SEAT_DEPTH, 0.07, 0.41, cloth, x, y + 0.45, z).box(SEAT_DEPTH + 0.004, 0.074, 0.06, stripe, x, y + 0.451, z).box(SEAT_DEPTH - 0.02, 0.02, 0.4, shell, x, y + 0.405, z);
}
export function poles(lit: Mesher, plan: Plan, section: number, ceiling: number): void {
  for (const p of plan.poles) if (p.section === section) { const z = p.d - plan.sections[section].centre; lit.rod([p.x, plan.floor(0, p.d), z], [p.x, ceiling, z], 0.018, '#f2c21c', 6); }
}
/** A strip of floor between two distances, level or sloping, `half` wide to each side. */
export function floor(lit: Mesher, z: (d: number) => number, half: number, [a, ya]: readonly [number, number], [b, yb]: readonly [number, number], hex: string): void {
  const v = (x: number, d: number, y: number) => new THREE.Vector3(x, y, z(d)), n = new THREE.Vector3(0, b - a, ya - yb).normalize();
  for (const q of [v(-half, a, ya), v(-half, b, yb), v(half, b, yb), v(-half, a, ya), v(half, b, yb), v(half, a, ya)]) lit.vertex(q, n, hex);
}

/** The edge of a door is 0.8 m from its end here; narrower ones are scaled. */
export const WIDE = 0.8;
/** A door leaf for the right-hand side, from its edge at z = 0 in direction `dir`. */
export function leaf(dir: number, rows: readonly Row[], half: number, o: { sill: number; head: number; pane: readonly [number, number]; rim: number; hex: string; edge: string; inner: string; knob?: string; /** Of this colour, a seal round the pane with rounded corners, and rubber along both edges. */ seal?: string }): { paint: Mesher; glass: Mesher } {
  const paint = new Mesher(), glass = new Mesher(), zs = [0, 0.03, o.rim, WIDE - o.rim, ...(o.seal ? [WIDE - 0.025] : []), WIDE].map((v) => v * dir), ys = [o.sill, o.pane[0], (o.pane[0] + o.pane[1]) / 2, o.pane[1], o.head];
  if (dir < 0) zs.reverse();
  const grid = ys.map((y) => zs.map((v) => new THREE.Vector3(widthAt(rows, y) * half + 0.004, y, v)));
  loft(grid, (i, j, normals) => {
    const a = Math.abs(zs[j] + zs[j + 1]) / 2, y = (ys[i] + ys[i + 1]) / 2;
    if (a > o.rim && a < WIDE - o.rim && y > o.pane[0] && y < o.pane[1]) return cell(glass, grid, normals, i, j, '#fff');
    const rubber = a < 0.03 || (!!o.seal && a > WIDE - 0.025);
    cell(paint, grid, normals, i, j, rubber ? o.edge : o.hex);
    cell(paint, grid, normals, i, j, rubber ? o.edge : o.inner, 0.035);
  });
  if (o.seal) sealed(paint, (y) => { const k = Math.max(1, ys.findIndex((q) => q >= y)), t = (y - ys[k - 1]) / (ys[k] - ys[k - 1]); return grid[k - 1][0].x + (grid[k][0].x - grid[k - 1][0].x) * t; }, dir, o.pane, o.rim, o.seal);
  for (const v of [0.002, WIDE - 0.002]) paint.box(0.035, o.head - o.sill, 0.004, v < 0.1 || o.seal ? o.edge : o.hex, half - 0.016, (o.head + o.sill) / 2, v * dir);
  if (o.knob && dir > 0) paint.add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), o.knob, at(half + 0.012, 1.15, 0.09, 0, 0, Math.PI / 2));
  return { paint, glass };
}

/** The seal round a leaf's pane, inside and out: its corners are round, and it covers the square ones of the hole. `face` is the leaf's outer face by height. */
function sealed(m: Mesher, face: (y: number) => number, dir: number, [low, high]: readonly [number, number], rim: number, hex: string): void {
  // Round the pane, `by` metres in from the hole's edge (out from it if less than 0), with corners of radius r.
  const ring = (by: number, r: number) => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).flatMap(([sz, sy], k) => [0, 1, 2, 3, 4].map((i) => {
    const a = ((k + i / 4) * Math.PI) / 2, cz = WIDE / 2 + sz * (WIDE / 2 - rim - by - r), cy = (low + high) / 2 + sy * ((high - low) / 2 - by - r);
    return [(cz + r * Math.cos(a)) * dir, cy + r * Math.sin(a)] as const;
  }));
  const out = ring(-0.018, 0.08), into = ring(0.016, 0.075), n = out.length;
  for (const side of [1, -1]) {
    const v = ([z, y]: readonly [number, number]) => new THREE.Vector3(face(y) + (side > 0 ? 0.005 : -0.04), y, z), normal = new THREE.Vector3(side, 0, 0);
    for (let i = 0; i < n; i++) {
      const a = v(out[i]), b = v(out[(i + 1) % n]), c = v(into[(i + 1) % n]), d = v(into[i]);
      for (const q of side * dir > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) m.vertex(q, normal, hex);
    }
  }
}

/** The folds between the sections, on a straight tram from the nose back and skinned to the section on either side. */
export function bellows(plan: Plan, rows: readonly Row[], ceiling: number, hex: { fold: string; groove: string; floor: string }, rings = 17): THREE.BufferGeometry {
  const m = new Mesher(), joints: number[] = [], weights: number[] = [], loop = rows.filter((_, i) => i % 2 === 0 || i === rows.length - 1).map(([y, w]) => [w * plan.half, y]), { sections } = plan;
  for (let k = 0; k < sections.length - 1; k++) {
    if (coupledAfter(plan, k)) continue; // two units, cab to cab: no gangway
    const a = sections[k].to - 0.03, b = sections[k + 1].from + 0.03;
    const put = (p: THREE.Vector3, n: THREE.Vector3, c: string, t: number) => { m.vertex(p, n, c); joints.push(k, k + 1, 0, 0); weights.push(1 - t, t, 0, 0); };
    const point = (side: number, i: number, r: number) => new THREE.Vector3(side * loop[i][0] * (r % 2 ? 0.97 : 0.92), 1.7 + (loop[i][1] - 1.7) * (r % 2 ? 0.985 : 0.955), a + ((b - a) * r) / (rings - 1));
    for (const side of [1, -1]) for (let r = 0; r < rings - 1; r++) for (let i = 0; i < loop.length - 1; i++) {
      const q = [point(side, i, r), point(side, i + 1, r), point(side, i + 1, r + 1), point(side, i, r + 1)], n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).multiplyScalar(side).normalize();
      for (const v of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const ring = v > 1 ? r + 1 : r; put(q[v], n, ring % 2 ? hex.fold : hex.groove, ring / (rings - 1)); }
    }
    for (const [y, up, c] of [[plan.floor(0, (a + b) / 2), 1, hex.floor], [ceiling - 0.15, -1, '#fff']] as const) {
      const v = (x: number, t: number) => put(new THREE.Vector3(x * (plan.half - 0.15), y, a + (b - a) * t), new THREE.Vector3(0, up, 0), c, t);
      for (const [x, t] of up > 0 ? [[-1, 0], [-1, 1], [1, 1], [-1, 0], [1, 1], [1, 0]] : [[-1, 0], [1, 1], [-1, 1], [-1, 0], [1, 0], [1, 1]]) v(x, t);
    }
    // A board from that ceiling up to the roof at either end, or one would see out over the next section.
    const over = loop.filter(([, y]) => y > ceiling - 0.15);
    for (const t of [0, 1]) { const z = a + (b - a) * t, v = (side: number, i: number) => put(new THREE.Vector3(side * over[i][0] * 0.91, 1.7 + (over[i][1] - 1.7) * 0.95, z), new THREE.Vector3(0, 0, t ? 1 : -1), '#b9bdbb', t); for (let i = 1; i < over.length; i++) { v(-1, i - 1); v(1, i - 1); v(1, i); v(-1, i - 1); v(1, i); v(-1, i); } }
  }
  const g = m.build();
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return g;
}

/**
 * Light baked into the paint, as the SL18 gets it from its rounded sides: sides darken towards the skirt, and what faces down
 * is in shadow. Without it a flat-sided tram is lit evenly from top to bottom and looks washed out next to the SL18.
 */
export type Light = (p: THREE.Vector3, n: THREE.Vector3) => number;
const depth: Light = (p, n) => (n.y > 0.7 ? 1 : n.y < -0.5 ? 0.6 : 0.7 + 0.3 * Math.min(1, Math.max(0, (p.y - 0.3) / 2)) ** 0.7);
/**
 * The same, stronger, for the SL79 and SL95, whose light blue sides are flat from end to end: more shade low down, where the
 * street sees little sky, a shadow under the bend of the roof, and a roof that is not new. The light they are in is the same as
 * the SL18's; only the paint has its shade drawn in.
 */
export const weathered: Light = (p, n) => {
  if (n.y > 0.7) return 0.84; // the roof: grey with years of grime, and not a glare over the sides
  if (n.y < -0.5) return 0.5;
  const low = 0.56 + 0.44 * Math.min(1, Math.max(0, (p.y - 0.25) / 2.4)) ** 0.85;
  const under = n.y < 0.15 && p.y > 3.05 && p.y < 3.32 ? 0.88 : 1; // the gutter's shadow along the top of the side
  return low * under * (1 + 0.1 * Math.max(0, n.y)); // what turns up to the sky gets more of it
};
/** What a saloon's light depends on besides its plan. `wall` is the inner face of the sides, `lamp` how far out the lines of lamps hang, `door` the panes of its leaves, and `entry` how far from the nose the room begins where one gets on beside the driver. */
export interface Inside { ceiling: number; wall: number; lamp: number; door: { pane: readonly [number, number]; rim: number }; entry?: number; /** Its own floor and cloth. */ grain?: Saloon['grain'] }
/** The saloon of section i, for the light in it: all of it but a cab. */
export function saloonOf(plan: Plan, i: number, { ceiling, wall, lamp, door, entry, grain }: Inside): Saloon {
  const { from, to, centre } = plan.sections[i], cab = i === plan.sections.length - 1 && !plan.oneWay;
  const panes = plan.doors.filter((d) => d.section === i).flatMap((d) => {
    const leaves = d.single ? [[d.d - d.leaf, d.d + d.leaf]] : [[d.d - d.leaf, d.d], [d.d, d.d + d.leaf]];
    return leaves.flatMap(([a, b]) => { const rim = ((b - a) * door.rim) / WIDE; return [1, -1].filter((s) => opens(d, s)).map((side) => ({ side, z: [a + rim - centre, b - rim - centre] as const, y: door.pane })); });
  });
  return {
    plan, section: i, ceiling, wall, lamp, panes, grain, poles: plan.poles.filter((p) => p.section === i).map(({ x, d }) => ({ x, z: d - centre })),
    from: (i ? from : entry ?? plan.cab - 0.05) - centre, to: (cab ? to - plan.cab + 0.05 : i === plan.sections.length - 1 && entry ? to - entry : to) - centre, back: (z) => z + centre,
  };
}
/** A finished section. The windows of the cab, where `cab` says so by z, are clearer than the tinted ones of the saloon. */
export function finish(p: Parts, cab: (z: number) => boolean = () => false, light: Light = depth, room?: Saloon): Built {
  return { paint: p.paint.shade(light).build(), lit: (room ? lightRoom(p.lit, room) : p.lit).build(), glass: clear(p.glass.build(), cab), signs: p.signs.triangles ? p.signs.build() : undefined, ...(room && roomParts(room, p.glass.corners, p.lit.corners)) };
}
function clear(g: THREE.BufferGeometry, cab: (z: number) => boolean): THREE.BufferGeometry {
  const { position, color } = g.attributes, rgba = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) rgba.set([color.getX(i), color.getY(i), color.getZ(i), cab(position.getZ(i)) ? 0.42 : 1], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  return g;
}
/**
 * A tram put together. With `desk` it is one of the older ones, and its cab gets less of the sun than the rest: from the
 * driver's seat the first section is not drawn, so nothing else keeps the sun off the walls round the desk.
 */
export function model(built: Built[], folds: THREE.BufferGeometry, leaves: { paint: Mesher; glass: Mesher }[], trim: Mesher, light?: Light, desk?: DeskPlan): Model {
  const { material } = sl18();
  return { behind: desk?.partition && { back: desk.back, right: desk.right, floor: desk.floor }, parts: built, bellows: folds, leaves: leaves.map((l) => ({ paint: l.paint.shade(light ?? depth).build(), glass: clear(l.glass.build(), () => false) })), wide: WIDE, trim: trim.build(), material: desk ? { ...material, trim: cabMaterial(desk) } : material };
}
/** The share of the sun that gets into an older tram's cab, through its windows, more than into the MX3000's with its smaller glass; and of the sky, which its roof keeps off the walls. */
export const CAB_SUN = 0.42, CAB_SKY = 0.62;
/** As the SL18's trim, whose colour the cab light turns up, but indoors. */
const cabMaterial = (p: DeskPlan) => inCab(Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), { color: sl18().material.trim.color }), p, CAB_SUN, CAB_SKY);
