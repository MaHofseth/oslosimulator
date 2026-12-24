/**
 * The MX3000's saloon as everybody sees it, also from outside: walls with their deep window surrounds, ceiling, seats, poles and
 * the ways through to the next car. What only somebody on board gets to see is in inside.ts. After photographs of the real one
 * (Wikimedia Commons, and the player's own): shapes, colours and what stands where are from those; sizes are judged by eye
 * against the published ones. In a car's own frame: x to the right, y up from the rail, z back from its middle.
 */
import * as THREE from 'three';
import { DOTS, grainTexture, PATCH } from '../../shade/cabin';
import type { Mesher } from '../mesh';
import { at, woven } from '../mesh';
import type { Seat } from '../plan';
import { SIGN } from '../signs';
import { AFTER, CAB, CEILING, DOORS, FLOOR, HALF, LEANING, LEAF, MX3000, SCREENS, SECTIONS, WAY } from './plan';
import { PANE } from './nose';

export const C = {
  wall: '#e8e4d9', kick: '#5b5f62', rubber: '#141617', ceiling: '#c8c7c2', cove: '#dcd9d0', grille: '#767b7e', trim: '#aeb3b5', lamp: '#fffdfa', floor: '#86837a',
  cloth: '#4a4646', shell: '#abafb1', orange: '#dd8a1e', pole: '#ee981a', cast: '#8f9598', bracket: '#24272a', sill: '#a2a7a9', plate: '#8b9092',
};
/** The inner face of the walls, where they end under the ceiling's sloping sides, and those: from the air grilles down to the wall. */
export const WALL = 1.48, TOP = 3.03, COVE = [[0.92, 3.2], [1.42, TOP]] as const;
/** The lines of lamps, from and to, out from the middle; and the air grilles outside them. */
export const LAMPS = [0.52, 0.74] as const, GRILLE = [0.76, COVE[0][0]] as const;
/** The pillars beside the doors: how far in, and from where to where, out from the middle of the door. */
export const PILLAR = { x: 1.39, z: [LEAF + 0.005, AFTER - 0.012] as const };

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** A flat piece with straight edges, seen from where `way` points to. */
export function flat(to: Mesher, ps: readonly THREE.Vector3[], hex: string, way: THREE.Vector3): void {
  const n = new THREE.Vector3();
  for (let i = 0; i < ps.length; i++) { const a = ps[i], b = ps[(i + 1) % ps.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
  n.normalize(); const turn = n.dot(way) < 0; if (turn) n.negate();
  for (let i = 2; i < ps.length; i++) for (const p of turn ? [ps[0], ps[i], ps[i - 1]] : [ps[0], ps[i - 1], ps[i]]) to.vertex(p, n, hex);
}
/** A rectangle with round corners as points round it, in some plane: from (a0, b0) to (a1, b1). */
export function round(a0: number, a1: number, b0: number, b1: number, r: number, n = 4): [number, number][] {
  return ([[a1 - r, b1 - r, 0], [a0 + r, b1 - r, 1], [a0 + r, b0 + r, 2], [a1 - r, b0 + r, 3]] as const).flatMap(([a, b, q]) => Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = ((q + i / n) * Math.PI) / 2; return [a + r * Math.cos(t), b + r * Math.sin(t)]; }));
}
/** The band between two such outlines on side `s` of the car, given as (z, y), each so far out, smooth all round. */
export function collar(to: Mesher, s: number, loops: readonly (readonly [x: number, ps: readonly [number, number][]])[], hex: string): void {
  const grid = loops.map(([x, ps]) => [...ps, ps[0]].map(([z, y]) => V(s * x, y, z)));
  to.sheet(s > 0 ? grid : grid.map((row) => [...row].reverse()), hex);
}

/** The windows as seen from inside, back from the nose, narrower than the panes: there is a pillar between two of them. */
export const windows = (i: number): (readonly [number, number])[] => spans(i).flatMap(({ a, b, gate }) => { const m = (a + b) / 2; return b - a > 3 ? [[a + 0.2, m - 0.13], [m + 0.13, b - 0.2]] as const : [[a + (gate < 0 ? WAY.deep + 0.12 : 0.2), b - (gate > 0 ? WAY.deep + 0.12 : 0.2)]] as const; });
/** The stretches of wall between the doors of a car, from pillar to pillar. `gate`: at this end is the way to the next car. */
export function spans(i: number): { a: number; b: number; gate: number }[] {
  const { from, to } = SECTIONS[i], doors = DOORS.filter((d) => d.section === i).map((d) => d.d), out = doors.slice(1).map((d, k) => ({ a: doors[k] + AFTER, b: d - AFTER, gate: 0 }));
  if (i > 0) out.unshift({ a: from, b: doors[0] - AFTER, gate: -1 });
  if (i < 2) out.push({ a: doors.at(-1)! + AFTER, b: to, gate: 1 });
  return out;
}
const opening = (z0: number, z1: number) => (by: number, r: number): [number, number][] => round(z0 - by, z1 + by, PANE[0] - by * 0.85, PANE[1] + by * 0.6, r, 3);
/** The black rubber round a pane. */
export function rubber(to: Mesher, s: number, z0: number, z1: number): void { const loop = opening(z0, z1); collar(to, s, [[1.562, loop(-0.045, 0.1)], [1.556, loop(-0.005, 0.13)]], C.rubber); }
/** One window's surround and the hole for it in the wall, on side `s`. */
function surround(to: Mesher, s: number, z0: number, z1: number): [number, number][] {
  const loop = opening(z0, z1), hole = loop(0.085, 0.2);
  collar(to, s, [[1.556, loop(-0.005, 0.13)], [1.5, loop(0.05, 0.17)], [WALL, hole]], C.wall);
  return hole;
}
function wallOf(to: Mesher, i: number, z: (d: number) => number): void {
  const cut = windows(i);
  for (const { a, b, gate } of spans(i)) for (const s of [1, -1]) {
    const holes = cut.filter(([p, q]) => p > a && q < b).map(([p, q]) => surround(to, s, z(p), z(q)));
    const l0 = z(a) - (gate < 0 ? 0 : 0.015), l1 = z(b) + (gate > 0 ? 0 : 0.015); // on to the pillars
    const shape = new THREE.Shape([[l0, FLOOR], [l1, FLOOR], [l1, TOP], [l0, TOP]].map(([u, v]) => new THREE.Vector2(u, v)));
    shape.holes = holes.map((h) => new THREE.Path([...h].reverse().map(([u, v]) => new THREE.Vector2(u, v))));
    const g = new THREE.ShapeGeometry(shape).toNonIndexed(), p = g.attributes.position, n = V(-s, 0, 0);
    for (let k = 0; k < p.count; k += 3) for (const q of s > 0 ? [k, k + 1, k + 2] : [k, k + 2, k + 1]) to.vertex(V(s * WALL, p.getY(q), p.getX(q)), n, C.wall);
    // The dark duct along the floor.
    const l = b - a, m = z((a + b) / 2);
    flat(to, [V(s * (WALL - 0.05), FLOOR, m - l / 2), V(s * (WALL - 0.05), FLOOR, m + l / 2), V(s * (WALL - 0.05), FLOOR + 0.13, m + l / 2), V(s * (WALL - 0.05), FLOOR + 0.13, m - l / 2)], C.kick, V(-s, 0, 0));
    flat(to, [V(s * (WALL - 0.05), FLOOR + 0.13, m - l / 2), V(s * (WALL - 0.05), FLOOR + 0.13, m + l / 2), V(s * WALL, FLOOR + 0.15, m + l / 2), V(s * WALL, FLOOR + 0.15, m - l / 2)], C.kick, V(0, 1, 0));
  }
}

/** Upright, with the given outline seen from above as (x, z), open towards the wall. */
function column(to: Mesher, ps: readonly (readonly [number, number])[], y0: number, y1: number, hex: string, middle: THREE.Vector3): void {
  for (let i = 1; i < ps.length; i++) { const [[x0, z0], [x1, z1]] = [ps[i - 1], ps[i]]; flat(to, [V(x0, y0, z0), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z0)], hex, V((x0 + x1) / 2, 0, (z0 + z1) / 2).sub(middle)); }
}
function doorways(to: Mesher, i: number, z: (d: number) => number): void {
  for (const { section, d } of DOORS) if (section === i) for (const s of [1, -1]) {
    for (const e of [-1, 1]) {
      const [a, b] = PILLAR.z.map((v) => z(d) + e * v), n = e * 0.045, x = PILLAR.x;
      column(to, [[s * 1.56, a], [s * (x + 0.05), a], [s * (x + 0.012), a + n * 0.35], [s * x, a + n], [s * x, b - n], [s * (x + 0.012), b - n * 0.35], [s * (x + 0.05), b], [s * 1.56, b]], FLOOR, 3.05, C.wall, V(s * 1.5, 0, (a + b) / 2));
    }
    flat(to, [V(s * 1.52, 2.985, z(d) - LEAF), V(s * 1.52, 2.985, z(d) + LEAF), V(s * 1.52, 3.03, z(d) + LEAF), V(s * 1.52, 3.03, z(d) - LEAF)], C.trim, V(-s, 0, 0));
    flat(to, [V(s * 1.55, 2.985, z(d) - LEAF - 0.05), V(s * 1.55, 2.985, z(d) + LEAF + 0.05), V(s * 1.55, 3.08, z(d) + LEAF + 0.05), V(s * 1.55, 3.08, z(d) - LEAF - 0.05)], C.rubber, V(s, 0, 0)); // from outside, over the leaves
    flat(to, [V(s * 1.4, 3.026, z(d) - LEAF), V(s * 1.4, 3.026, z(d) + LEAF), V(s * 1.575, 3.02, z(d) + LEAF), V(s * 1.575, 3.02, z(d) - LEAF)], C.trim, V(0, -1, 0));
    to.box(0.09, 0.008, LEAF * 2, C.sill, s * 1.525, FLOOR + 0.004, z(d));
  }
}

/** A strip along the car, cut across just as often as the light on it asks for (see lightRoom), which cuts long pieces up less well. */
function strip(to: Mesher, [x0, y0]: readonly number[], [x1, y1]: readonly number[], z0: number, z1: number, hex: string, way: THREE.Vector3): void {
  const w = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil((z1 - z0) / (0.99 * Math.max(0.1 / w, Math.sqrt(Math.max(0, 0.36 - w * w))))), at0 = (k: number) => z0 + ((z1 - z0) * k) / n;
  for (let k = 0; k < n; k++) flat(to, [V(x0, y0, at0(k)), V(x0, y0, at0(k + 1)), V(x1, y1, at0(k + 1)), V(x1, y1, at0(k))], hex, way);
}
function overhead(to: Mesher, z0: number, z1: number): void {
  const band = (s: number, [x0, y0]: readonly number[], [x1, y1]: readonly number[], hex: string) => strip(to, [s * x0, y0], [s * x1, y1], z0, z1, hex, V(0, -1, 0));
  for (const s of [1, -1]) {
    band(s, [0, CEILING + 0.01], [LAMPS[0] - 0.02, CEILING - 0.006], C.ceiling);
    band(s, [LAMPS[0] - 0.02, CEILING - 0.006], [LAMPS[0], CEILING - 0.03], C.trim); band(s, [LAMPS[0], CEILING - 0.03], [LAMPS[1], CEILING - 0.03], C.lamp); band(s, [LAMPS[1], CEILING - 0.03], [GRILLE[0], CEILING - 0.02], C.trim);
    band(s, [GRILLE[0], CEILING - 0.02], COVE[0], C.grille); band(s, COVE[0], COVE[1], C.cove); band(s, COVE[1], [WALL + 0.02, TOP - 0.002], C.cove);
  }
}

// ---------- seats ----------

/** Two or three seats side by side: their middles across the car, and where they are. */
export interface Row { xs: readonly number[]; z: number; facing: 1 | -1; section: number }
export function rows(seats: readonly Seat[], section: number): Row[] {
  const by = new Map<string, Seat[]>();
  for (const s of seats) if (s.section === section) { const k = `${s.z.toFixed(3)}|${Math.sign(s.x)}`, l = by.get(k); if (l) l.push(s); else by.set(k, [s]); }
  return [...by.values()].map((l) => ({ xs: l.map((s) => s.x).sort((a, b) => a - b), z: l[0].z, facing: l[0].facing, section }));
}
export const PITCH = 0.45;
/** How far the backs lean, their middle over the floor and behind that of the cushion, and how far down and up from there they reach. */
const LEAN = 0.12, MID = 0.78, BEHIND = 0.222, DOWN = -0.37, UP = 0.32, THICK = 0.042;
/** The frame of a row: x across the car, z towards the knees; and that of its backs in it. */
export const rowAt = ({ z, facing }: Row): THREE.Matrix4 => at(0, FLOOR, z, 0, facing > 0 ? 0 : Math.PI);
export const backAt = (r: Row): THREE.Matrix4 => rowAt(r).multiply(at(0, MID, -BEHIND, -LEAN));

/**
 * One moulded grey shell for the whole row, open below, its top edge arched over each seat; cushions and backs in dark cloth; and
 * behind each back a panel in orange, as is what closes the gap between two rows back to back.
 */
export function row(to: Mesher, r: Row, orange: boolean): void {
  woven.add(C.cloth);
  const M = rowAt(r), B = backAt(r), xs = r.xs.map((x) => x * r.facing).sort((a, b) => a - b), x0 = xs[0] - PITCH / 2, x1 = xs[xs.length - 1] + PITCH / 2, R = 0.085, ahead = V(0, 0, 1).transformDirection(B), behind = ahead.clone().negate();
  // Its outline from the left foot over the top to the right one.
  const edge: [number, number][] = [[x0, DOWN], [x0, UP - R - 0.02]];
  xs.forEach((x, k) => {
    const l = k ? x - PITCH / 2 : x0, rr = k < xs.length - 1 ? x + PITCH / 2 : x1;
    if (!k) edge.push([l + 0.007, UP - 0.07], [l + 0.026, UP - 0.04], [l + 0.055, UP - 0.021]); else edge.push([l, UP - 0.026]);
    edge.push([x - 0.12, UP - 0.006], [x, UP], [x + 0.12, UP - 0.006]);
    if (k === xs.length - 1) edge.push([rr - 0.055, UP - 0.021], [rr - 0.026, UP - 0.04], [rr - 0.007, UP - 0.07]);
  });
  edge.push([x1, UP - R - 0.02], [x1, DOWN]);
  const p = (u: number, v: number, w: number) => V(u, v, w).applyMatrix4(B), mid = (x0 + x1) / 2;
  for (const [w, way] of [[THICK / 2, ahead], [-THICK / 2, behind]] as const) for (let i = 1; i < edge.length; i++) flat(to, [p(mid, DOWN, w), p(...edge[i - 1], w), p(...edge[i], w)], C.shell, way);
  for (let i = 1; i < edge.length; i++) { const [a, b] = [edge[i - 1], edge[i]], out = V((a[0] + b[0]) / 2 - mid, (a[1] + b[1]) / 2 + 0.1, 0).transformDirection(B); flat(to, [p(...a, THICK / 2), p(...b, THICK / 2), p(...b, -THICK / 2), p(...a, -THICK / 2)], C.shell, out); }
  const panel = (ps: readonly (readonly [number, number])[], w: number, hex: string, way: THREE.Vector3) => flat(to, ps.map(([u, v]) => p(u, v, w)), hex, way);
  // The pan under the cushions, turned up at the front, seen grey along the side.
  const pan: [number, number][] = [[0.235, 0.435], [0.215, 0.398], [0.1, 0.385], [-0.2, 0.375], [-0.215, 0.45], [0.225, 0.462]], q = (x: number, [z, y]: readonly number[]) => V(x, y, z).applyMatrix4(M);
  for (let i = 0; i < pan.length; i++) if (i !== 3) { /* that one is behind the back */ const a = pan[i], b = pan[(i + 1) % pan.length]; flat(to, [q(x0, a), q(x1, a), q(x1, b), q(x0, b)], C.shell, V(0, (a[1] + b[1]) / 2 - 0.42, (a[0] + b[0]) / 2).transformDirection(M)); }
  for (const [x, s] of [[x0, -1], [x1, 1]]) flat(to, pan.map((c) => q(x, c)), C.shell, V(s, 0, 0).transformDirection(M));
  const top: [number, number][] = [[0.222, 0.45], [0.215, 0.482], [0.18, 0.495], [-0.19, 0.478]];
  for (const x of xs) {
    const h = PITCH / 2 - 0.027;
    panel([[x - h, DOWN + 0.04], [x + h, DOWN + 0.04], [x + h, UP - 0.12], [x + h - 0.02, UP - 0.065], [x + h - 0.075, UP - 0.038], [x - h + 0.075, UP - 0.038], [x - h + 0.02, UP - 0.065], [x - h, UP - 0.12]], THICK / 2 + 0.014, C.cloth, ahead);
    for (let i = 1; i < top.length; i++) flat(to, [q(x - h, top[i - 1]), q(x + h, top[i - 1]), q(x + h, top[i]), q(x - h, top[i])], C.cloth, V(0, 1, i === 1 ? 1 : 0.1).transformDirection(M));
    for (const s of [-1, 1]) flat(to, [...top.map((c) => q(x + s * h, c)), q(x + s * h, [-0.19, 0.45])], C.cloth, V(s, 0, 0).transformDirection(M));
    if (orange) panel([[x - h, DOWN + 0.03], [x + h, DOWN + 0.03], [x + h, UP - 0.12], [x + h - 0.075, UP - 0.045], [x - h + 0.075, UP - 0.045], [x - h, UP - 0.12]], -THICK / 2 - 0.004, C.orange, behind);
  }
}
/** What holds a row: a dark beam from the wall, and at the aisle end of a wide row a leg. */
export function holds(to: Mesher, r: Row): void {
  const M = rowAt(r), xs = r.xs.map((x) => x * r.facing), x0 = Math.min(...xs) - PITCH / 2, x1 = Math.max(...xs) + PITCH / 2;
  const beam = V((x0 + x1) / 2, 0.335, -0.02).applyMatrix4(M); to.box(x1 - x0 - 0.06, 0.07, 0.13, C.bracket, beam.x, beam.y, beam.z);
  if (xs.length > 2) { const x = Math.min(...r.xs.map(Math.abs)) * Math.sign(r.xs[1]), l = V(x * r.facing, 0.17, -0.02).applyMatrix4(M); to.box(0.05, 0.34, 0.1, C.bracket, l.x, l.y, l.z).box(0.09, 0.015, 0.16, C.bracket, l.x, FLOOR + 0.008, l.z); }
}
/** The rows of a car that stand back to back with another one, each with that other one. */
export const backToBack = (all: readonly Row[]): (readonly [Row, Row])[] => all.flatMap((a) => all.filter((b) => a.facing < 0 && b.facing > 0 && b.z > a.z && b.z - a.z < 1 && a.xs[0] * b.xs[0] > 0).map((b) => [a, b] as const));

// ---------- poles ----------

/** How a pole leans out on its way up: so high over the floor, that share of the way. */
const BEND = [[0, 0], [0.62, 0.02], [0.92, 0.1], [1.2, 0.28], [1.45, 0.54], [1.66, 0.8], [1.8, 0.94], [1.92, 1]] as const, ABOVE = [[1.06, 0], [1.3, 0.16], [1.52, 0.46], [1.7, 0.78], [1.83, 0.95], [1.94, 1]] as const;
/** Where they end, outside the lamps and the grilles. */
export const CUP = 0.95;
export const poleR = 0.02;
export const leaning = (s: number, z: number): THREE.Vector3[] => [...BEND.map(([y, k]) => V(s * (LEANING + (CUP - LEANING) * k), FLOOR + y, z)), V(s * CUP, 3.2, z)];
/** From the shoulder of a row, whose aisle edge is at x: those of the wide rows end inside the lamps. */
export const shoulder = (x: number, z: number): THREE.Vector3[] => { const s = Math.sign(x), end = Math.abs(x) < 0.3 ? 0.46 : CUP, a = Math.abs(x) + 0.03; return [...ABOVE.map(([y, k]) => V(s * (a + (end - a) * k), FLOOR + y, z)), V(s * end, 3.2, z)]; };
/** Where poles start on the shoulders of the middle rows of a car: the aisle edge of the one that looks ahead. */
export const shoulders = (all: readonly Row[]): { x: number; z: number }[] => backToBack(all).map(([a]) => { const s = Math.sign(a.xs[0]); return { x: s * (Math.min(...a.xs.map(Math.abs)) - PITCH / 2), z: a.z + 0.262 }; });
/** All the poles of a car. For whoever looks in from outside they are square and end in nothing; the round ones with their cups lie close round those. */
export function polesOf(to: Mesher, i: number, z: (d: number) => number, all: readonly Row[], fine: boolean): void {
  const pole = (path: THREE.Vector3[]) => to.tube(path, fine ? poleR : poleR * 0.88, C.pole, fine ? 8 : 4);
  const cup = (x: number, y: number, at0: number, r = 0.03, h = 0.07) => fine && to.tube([V(x, y, at0), V(x, y + h, at0)], r, C.cast);
  for (const q of SCREENS) if (q.section === i) for (const s of [1, -1]) { pole(leaning(s, z(q.d))); cup(s * CUP, 3.14, z(q.d)); }
  for (const { x, z: q } of shoulders(all)) {
    const path = shoulder(x, q), a = Math.abs(x) < 0.3 ? 3.16 : 3.14; pole(path); cup(path.at(-1)!.x, a, q);
    if (fine) to.tube([V(x + Math.sign(x) * 0.012, FLOOR + 0.98, q), V(x + Math.sign(x) * 0.026, FLOOR + 1.05, q), V(x + Math.sign(x) * 0.03, FLOOR + 1.16, q)], 0.027, C.cast);
  }
  for (const { section, d } of DOORS) if (section === i) { pole([V(0, FLOOR, z(d)), V(0, CEILING, z(d))]); cup(0, FLOOR, z(d), 0.026, 0.11); if (fine) to.tube([V(0, 3.12, z(d)), V(0, 3.2, z(d)), V(0, CEILING + 0.01, z(d))], 0.036, C.cast); }
}

/** The way to the next car at `d`, seen facing it (`e`: 1 back, -1 ahead): a tall cupboard on the left, the ladder's niche on the right, and the display over it. */
function gate(p: { lit: Mesher; signs: Mesher }, d: number, e: 1 | -1, z: (d: number) => number): void {
  const { half, high, deep } = WAY, q = z(d), front = q - e * deep, end = q + e * 0.006, to = p.lit;
  for (const s of [1, -1]) {
    const niche = s === -e ? 0.1 : 0, f = front + e * niche; // the right hand of somebody facing it
    flat(to, [V(s * half, FLOOR, f), V(s * (WALL + 0.01), FLOOR, f), V(s * (WALL + 0.01), 3.2, f), V(s * half, 3.2, f)], C.wall, V(0, 0, -e));
    flat(to, [V(s * half, FLOOR, f), V(s * half, FLOOR, end), V(s * half, 3.2, end), V(s * half, 3.2, f)], C.trim, V(-s, 0, 0));
    flat(to, [V(s * (half + 0.004), FLOOR, f - e * 0.004), V(s * (WALL - 0.02), FLOOR, f - e * 0.004), V(s * (WALL - 0.02), FLOOR + 0.13, f - e * 0.004), V(s * (half + 0.004), FLOOR + 0.13, f - e * 0.004)], C.kick, V(0, 0, -e));
  }
  // The frame from behind, for whoever comes from the other car.
  for (const [x0, x1, y0] of [[-WALL - 0.08, -half, FLOOR], [half, WALL + 0.08, FLOOR], [-half, half, high]]) flat(to, [V(x0, y0, end), V(x1, y0, end), V(x1, CEILING + 0.12, end), V(x0, CEILING + 0.12, end)], C.trim, V(0, 0, e));
  flat(to, [V(-half, high, front), V(half, high, front), V(half, CEILING + 0.01, front), V(-half, CEILING + 0.01, front)], C.wall, V(0, 0, -e));
  flat(to, [V(-half, high, front), V(half, high, front), V(half, high, end), V(-half, high, end)], C.trim, V(0, -1, 0));
  to.box(half * 2, 0.012, 0.34, C.plate, 0, FLOOR + 0.006, q - e * 0.17);
  p.signs.face(0.66, 0.11, at(0, 3.1, front - e * 0.006, 0, e > 0 ? Math.PI : 0), SIGN.side);
}
/** Where the display over the door to the cab hangs, and that over the ways to the next car (`e` as above). */
export const DISPLAYS = { cab: { y: 3.1, w: 0.7, h: 0.117 }, gate: { y: 3.1, w: 0.66, h: 0.11 } };

/** Everything in the saloon of an end car (0) or the middle one (1). The rear car is the front one turned round. */
export function saloon(p: { lit: Mesher; signs: Mesher }, i: 0 | 1): void {
  const { from, to, centre } = SECTIONS[i], z = (d: number) => d - centre, all = rows(MX3000.seats, i), start = i ? from : CAB, { lit } = p, near = (r: Row) => SCREENS.some((q) => q.section === i && Math.abs(z(q.d) - r.z) < 0.5);
  for (let k = 0; k < 7; k++) strip(lit, [(WALL + 0.09) * ((k * 2) / 7 - 1), FLOOR], [(WALL + 0.09) * ((k * 2 + 2) / 7 - 1), FLOOR], z(start), z(to), C.floor, V(0, 1, 0));
  overhead(lit, z(start), z(to)); wallOf(lit, i, z); doorways(lit, i, z);
  for (const r of all) row(lit, r, near(r));
  for (const [a, b] of backToBack(all)) { // what closes the gap between them at the aisle, orange behind the grey rims
    const s = Math.sign(a.xs[0]), x = s * (Math.min(...a.xs.map(Math.abs)) - PITCH / 2 + 0.03), y = (v: number) => FLOOR + v;
    flat(lit, [V(x, y(0.4), a.z + 0.18), V(x, y(0.4), b.z - 0.18), V(x, y(1.06), b.z - 0.24), V(x, y(1.06), a.z + 0.24)], C.orange, V(-s, 0, 0));
  }
  polesOf(lit, i, z, all, false);
  gate(p, to, 1, z); if (i) gate(p, from, -1, z);
  else { // the back of the cab
    lit.box(HALF * 2 - 0.1, CEILING - FLOOR + 0.04, 0.05, C.wall, 0, (CEILING + FLOOR) / 2 + 0.02, z(CAB)).box(WALL * 2, 0.13, 0.012, C.kick, 0, FLOOR + 0.065, z(CAB) + 0.031);
    p.signs.face(DISPLAYS.cab.w, DISPLAYS.cab.h, at(0.05, DISPLAYS.cab.y, z(CAB) + 0.032), SIGN.side);
  }
}

/** What the floor and the seats are made of: a grey floor strewn with small pale chips, and ribbed cloth with rows of blue squares, and between them pale outlined ones and tiny dots. */
function weave(): Uint8Array {
  let seed = 11; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = DOTS, data = new Uint8Array(n * n * 4), mm = n / (PATCH * 1000);
  for (let i = 0; i < n * n; i++) { const x = i % n, rib = 1 + 0.13 * Math.sin((2 * Math.PI * 128 * x) / n) + 0.16 * (rand() - 0.5); data[i * 4] = 121; data[i * 4 + 1] = 127.5 * rib; data[i * 4 + 3] = 255; }
  const box = (cx: number, cy: number, w: number, h: number, put: (k: number, edge: boolean) => void) => { for (let v = -h; v <= h; v++) for (let u = -w; u <= w; u++) put(((((cy + v) % n) + n) % n) * n + ((((cx + u) % n) + n) % n), Math.abs(u) > w - 1.5 || Math.abs(v) > h - 1.5); };
  for (let k = 0; k < 2600; k++) { const r = rand(), w = rand() > 0.75 ? 1 : 0, by = r > 0.3 ? 185 + 70 * rand() : 60 + 25 * rand(); box(Math.floor(rand() * n), Math.floor(rand() * n), w, rand() > 0.6 ? w : 0, (i) => { data[i * 4] = by; }); }
  const cell = n / 5, at0 = (a: number) => Math.round(a * cell);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    box(at0(x + 0.25), at0(y + 0.25), Math.round(8.5 * mm), Math.round(8.5 * mm), (i) => { data[i * 4 + 2] = 185; });
    box(at0(x + 0.75), at0(y + 0.75), Math.round(5 * mm), Math.round(6 * mm), (i, edge) => { if (edge) data[i * 4 + 3] = 150; });
    for (const [u, v] of [[0.75, 0.25], [0.25, 0.75]]) box(at0(x + u), at0(y + v), 1, 1, (i) => { data[i * 4 + 3] = 185; });
  }
  return data;
}
let woven3000: THREE.DataTexture | undefined;
export const grain = (): THREE.DataTexture => (woven3000 ??= grainTexture(weave()));
