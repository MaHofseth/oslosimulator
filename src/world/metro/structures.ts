import { afar } from '../../reach';
/**
 * The metro's bridges and its short tunnels under houses, beyond what tracks.ts draws for every bridge and tunnel (the deck with its
 * parapets and piers, the tube and its portal faces): the abutments at the ends of each bridge, with wing walls along the track, and the
 * walls on either side of the roads and paths that pass under them, in the land of bridges/land.ts; and the
 * houses that stand over a portal (lids.ts), set on the lid of the tunnel with the portal in the wall under them. The list of all of them
 * is in tests/metrostructures.test.ts. No graphics but the Mesher's.
 */
import * as THREE from 'three';
import { insides } from '../../shade/dark';
import type { NetworkData } from '../../map';
import type { Weather } from '../../sim/tram';
import type { Area } from '../areas';
import { drawCut, lampsIn } from '../cuts/model';
import { DeckLook, Works, drawDeck, geometry } from '../decks/model';
import { inside } from '../index2d';
import { land } from '../land';
import { Mesher, rgb, type RGB, type Vec } from '../mesh';
import { lend } from '../street/bed';
import { Terrain } from '../terrain';
import { OVER_PLACES, UNDER_PLACES } from './bridges/crossings';
import { STAIR_DECKS } from '../decks';
import { PLACES, TAKEN } from './bridges/land';
import { LEVEL_PLACES } from './bridges/levels';
import { LIDS, type Lid } from './lids';

/** Under a bridge's rails to the underside of its deck, as tracks.ts draws it; and its parapets, a little higher. */
const DECK = 0.9, PARAPET = 1.05;
/** The tube of a tunnel (tracks.ts): its ceiling and the top of its lid over the rails, and the outside of its walls from the middle of a track. */
const CEILING = 6.3, LID = 6.9, TUBE = 3.0;
/** The floor of a house on a lid lies so far over the rails under it. */
const FLOOR = LID + 0.15;
/** An abutment reaches so far to either side of its track, so far back under the deck, and its wing walls so far back along the track. */
const SIDE = 2.5, WING = 5, THICK = 0.45;
/** Nor nearer the middle of another track than this. */
const CLEAR = 2.15;
/** The ends of the two tracks' bridges nearer than this, and lined up, have one abutment. */
const PAIR = 9;
/** A storey, and the width of a bay of windows, as buildings.ts has them. */
const STOREY = 3.3, BAY = 3.1;

const CONCRETE = rgb('#9b978f'), COPING = rgb('#b6b3ab'), DARK = rgb('#77746e'), GLASS = rgb('#3d4a52'), ROOF = rgb('#5a5653'), SOFFIT = rgb('#6f6c67'), FILL = rgb('#5f564d');
/** Wall colours as buildings.ts picks them, so that a house keeps the colour it had. */
const HOMES = ['#d9c7a3', '#e3d6b8', '#cfae84', '#c98f6b', '#b87a5c', '#d8cdbd', '#c5b59c', '#e0c48f', '#a9604a', '#cbb9b0', '#b9b4a6', '#dcb9a0'];
const OFFICES = ['#b9b6b0', '#c9c7c2', '#9fa3a6', '#a67a63', '#d4d0c8', '#8f9599'];
const VILLAS = ['#eceae4', '#e6e2d8', '#f0ede6', '#d9b968', '#e2cf9a', '#8c3f33', '#9d4a3a', '#7d8a86', '#c9c3b4', '#b9a27c', '#5f6f66', '#dfdcd3'];

/** The end of a bridge, or of the two side by side: where the deck begins, the way into the span, how far it reaches to either side of (x, z), and the rails. */
export interface Abutment { x: number; z: number; y: number; dx: number; dz: number; left: number; right: number; edges: number[]; /** Metres its rails climb a metre towards the span. */ climb: number; /** Whether it has a wing wall on its left and right (both). */ wings?: [boolean, boolean] }

/** A track sample of the metro: where, which way, how high its rails, and whether in a tunnel. */
interface Sample { x: number; z: number; y: number; dx: number; dz: number; tunnel: boolean }

/** The ends of the metro's bridges that meet track on the ground, those of two tracks side by side taken together. The scenery's own (Forskningsparken) are left to it. */
export function abutments(net: Pick<NetworkData, 'edges'> & Partial<Pick<NetworkData, 'stops'>>): Abutment[] {
  const ends: { x: number; z: number; y: number; dx: number; dz: number; climb: number; edge: number }[] = [];
  net.edges.forEach((e, edge) => {
    if (!e.third || !e.bridge || e.own) return;
    const n = e.y.length - 1;
    for (const [end, k, o] of [['a', 0, 1], ['b', n, n - 1]] as const) {
      if (e.next[end].some((l) => net.edges[l.edge].bridge)) continue; // the bridge goes on
      const dx = e.p[o * 2] - e.p[k * 2], dz = e.p[o * 2 + 1] - e.p[k * 2 + 1], l = Math.hypot(dx, dz) || 1;
      ends.push({ x: e.p[k * 2], z: e.p[k * 2 + 1], y: e.y[k], dx: dx / l, dz: dz / l, climb: (e.y[o] - e.y[k]) / l, edge });
    }
  });
  const out: Abutment[] = [], used = new Set<number>(), track: { x: number; z: number; edge: number }[] = [];
  net.edges.forEach((e, edge) => { if (e.third && !e.tunnel) for (let k = 0; k < e.y.length; k++) track.push({ x: e.p[k * 2], z: e.p[k * 2 + 1], edge }); });
  ends.forEach((a, i) => {
    if (used.has(i)) return;
    used.add(i);
    const group = [a];
    ends.forEach((b, j) => { if (!used.has(j) && Math.hypot(b.x - a.x, b.z - a.z) < PAIR && a.dx * b.dx + a.dz * b.dz > 0.9) { used.add(j); group.push(b); } });
    // Across the first, to its right: where each lies, and along it, where the deck begins.
    const across = group.map((q) => (q.x - a.x) * -a.dz + (q.z - a.z) * a.dx), along = group.map((q) => (q.x - a.x) * a.dx + (q.z - a.z) * a.dz);
    const lo = Math.min(...across), hi = Math.max(...across), mid = (lo + hi) / 2, back = Math.max(...along); // under both decks
    const b: Abutment = { x: a.x - a.dz * mid + a.dx * back, z: a.z + a.dx * mid + a.dz * back, y: Math.max(...group.map((q) => q.y)), dx: a.dx, dz: a.dz, left: (hi - lo) / 2 + SIDE, right: (hi - lo) / 2 + SIDE, edges: group.map((q) => q.edge), climb: a.climb };
    // No nearer another track beside it, where it runs under the deck or close by below it (at Frøen), than a train needs.
    for (const s of track) {
      if (b.edges.includes(s.edge) || Math.abs(s.x - b.x) > 14 || Math.abs(s.z - b.z) > 14) continue;
      const along = (s.x - b.x) * b.dx + (s.z - b.z) * b.dz, across = (s.x - b.x) * -b.dz + (s.z - b.z) * b.dx;
      if (along < -WING - 0.8 || along > 0.8 || Math.abs(across) < (hi - lo) / 2 + 1) continue; // its own tracks, going on off the bridge
      if (across > 0) b.right = Math.min(b.right, across - CLEAR - THICK); else b.left = Math.min(b.left, -across - CLEAR - THICK);
    }
    // Where that leaves no room for a wing wall clear of its own track, it has none: the wall of the lower track's cutting goes on under it.
    const own = (hi - lo) / 2;
    if (b.left < own + CLEAR) { b.left = Math.max(0.3, b.left + THICK); b.wings = [false, b.wings?.[1] ?? true]; }
    if (b.right < own + CLEAR) { b.right = Math.max(0.3, b.right + THICK); b.wings = [b.wings?.[0] ?? true, false]; }
    // And none on the side where a platform lies along the track: it would stand on it (stops/).
    for (const p of net.stops ?? []) {
      const e = net.edges[p.edge]; if (!e.third || e.tunnel) continue;
      const n = e.y.length - 1;
      for (let k = Math.ceil((p.from / e.length) * n); k <= Math.min(n, (p.to / e.length) * n); k++) {
        const i = Math.max(0, k - 1), j = Math.min(n, k + 1), tx = e.p[j * 2] - e.p[i * 2], tz = e.p[j * 2 + 1] - e.p[i * 2 + 1], l = Math.hypot(tx, tz) || 1, r = 2.5 * p.side * p.dir;
        const x = e.p[k * 2] - (tz / l) * r - b.x, z = e.p[k * 2 + 1] + (tx / l) * r - b.z, along = x * b.dx + z * b.dz, across = x * -b.dz + z * b.dx;
        if (along < -WING - 1 || along > 1 || Math.abs(across) > own + 5 || Math.abs(across) < own + 0.5) continue;
        b.wings = across > 0 ? [b.wings?.[0] ?? true, false] : [false, b.wings?.[1] ?? true];
      }
    }
    out.push(b);
  });
  return out;
}

/** The metro's track under and around an outline, within `by` metres of it. */
function under(net: Pick<NetworkData, 'edges'>, p: readonly number[], by: number): Sample[] {
  const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1), box = [Math.min(...xs) - by, Math.min(...zs) - by, Math.max(...xs) + by, Math.max(...zs) + by];
  const out: Sample[] = [];
  net.edges.forEach((e) => {
    if (!e.third) return;
    const n = e.y.length - 1;
    for (let k = 0; k <= n; k++) {
      const x = e.p[k * 2], z = e.p[k * 2 + 1];
      if (x < box[0] || x > box[2] || z < box[1] || z > box[3]) continue;
      const a = Math.max(0, k - 1), b = Math.min(n, k + 1), dx = e.p[b * 2] - e.p[a * 2], dz = e.p[b * 2 + 1] - e.p[a * 2 + 1], l = Math.hypot(dx, dz) || 1;
      out.push({ x, z, y: e.y[k], dx: dx / l, dz: dz / l, tunnel: !!e.tunnel });
    }
  });
  return out;
}

/** The floor of a house over the track: on the lid of the tunnel under it, as high as the highest rails under it allow. */
export function lidFloor(net: Pick<NetworkData, 'edges'>, lid: Lid): number {
  const q = under(net, lid.p, 0).filter((s) => [-TUBE, 0, TUBE].some((o) => inside(s.x - s.dz * o, s.z + s.dx * o, lid.p as number[])));
  return Math.max(...q.map((s) => s.y)) + FLOOR;
}

/** Where a place lies over a track, under a house that stands on a lid: the height of the top of the way through, if it does. */
export function portalTop(samples: readonly Sample[], x: number, z: number): number | undefined {
  let best: { d: number; y: number } | undefined;
  for (const s of samples) {
    const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = Math.abs((x - s.x) * -s.dz + (z - s.z) * s.dx);
    if (Math.abs(along) > 1.2 || across > TUBE) continue;
    const top = s.y + (s.tunnel ? LID : CEILING);
    if (!best || top < best.y) best = { d: across, y: top };
  }
  return best?.y;
}

/** A quad, turned to face `toward`. */
function face(out: Mesher, a: Vec, b: Vec, c: Vec, d: Vec, color: RGB, toward: readonly [number, number, number]): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
  if (nx * toward[0] + ny * toward[1] + nz * toward[2] < 0) out.quad(a, d, c, b, color); else out.quad(a, b, c, d, color);
}

/**
 * An abutment: the wall under the end of the deck down to the ground in front of it, its sides, and a wing wall on either side that goes
 * back along the track over the ground there, a little higher than the ballast, as the parapets of the deck go on. `ground` is the land.
 */
export function drawAbutment(to: Works, b: Abutment, ground: (x: number, z: number) => number): boolean {
  const at = (side: number, along: number, y: number): Vec => [b.x - b.dz * side + b.dx * along, y, b.z + b.dx * side + b.dz * along];
  const land = (side: number, along: number): number => ground(b.x - b.dz * side + b.dx * along, b.z + b.dx * side + b.dz * along);
  const top = b.y - DECK - 0.02, front: [number, number, number] = [b.dx, 0, b.dz];
  // Nothing to hold up where the land in front lies at the deck.
  const free = Math.max(...[-b.left, 0, b.right].map((o) => top - land(o, 1.5)));
  if (free < 0.6) return false;
  // The face under the deck, in strips that follow the land.
  const n = Math.max(2, Math.ceil((b.left + b.right) / 2));
  for (let i = 0; i < n; i++) {
    const s0 = -b.left + ((b.left + b.right) * i) / n, s1 = -b.left + ((b.left + b.right) * (i + 1)) / n;
    const y0 = Math.min(top, land(s0, 0.3) - 0.5), y1 = Math.min(top, land(s1, 0.3) - 0.5);
    face(to.stone, at(s0, 0, y0), at(s1, 0, y1), at(s1, 0, top), at(s0, 0, top), CONCRETE, front);
  }
  // Behind it the bed goes on over the land. Where that has fallen away already, as the 10 m grid has it at Bryn, it is filled up to just under the ballast.
  const bed = (along: number): number => b.y + b.climb * along - 0.3;
  for (let i = 0; i < n * 2; i++) for (let a = 0; a > -WING; a--) {
    const s0 = -b.left + ((b.left + b.right) * i) / (n * 2), s1 = -b.left + ((b.left + b.right) * (i + 1)) / (n * 2);
    if (![s0, s1].some((s) => [a, a - 1].some((q) => land(s, q) < bed(q) - 0.1))) continue;
    face(to.stone, at(s0, a, bed(a)), at(s1, a, bed(a)), at(s1, a - 1, bed(a - 1)), at(s0, a - 1, bed(a - 1)), FILL, [0, 1, 0]);
  }
  for (const side of [-1, 1] as const) {
    if (b.wings && !b.wings[side < 0 ? 0 : 1]) continue;
    const o = side < 0 ? -b.left : b.right, out: [number, number, number] = [-b.dz * side, 0, b.dx * side], inward: [number, number, number] = [b.dz * side, 0, -b.dx * side];
    const hi = (along: number): number => b.y + PARAPET - (Math.max(0, -along) / WING) * (PARAPET - 0.35);
    const lo = (along: number, w: number): number => Math.min(land(w, along), along > -0.01 ? top : hi(along)) - 0.5;
    // The wing wall: from the front of the abutment back along the track, its outer and inner faces and its top.
    for (const [a0, a1] of [[0, -WING / 2], [-WING / 2, -WING]] as const) {
      const w1 = o + side * THICK;
      face(to.stone, at(w1, a0, lo(a0, w1)), at(w1, a1, lo(a1, w1)), at(w1, a1, hi(a1)), at(w1, a0, hi(a0)), CONCRETE, out);
      face(to.stone, at(o, a0, Math.max(lo(a0, o), b.y - 0.3)), at(o, a1, Math.max(lo(a1, o), b.y - 0.3)), at(o, a1, hi(a1)), at(o, a0, hi(a0)), CONCRETE, inward);
      face(to.stone, at(o, a0, hi(a0)), at(o, a1, hi(a1)), at(w1, a1, hi(a1)), at(w1, a0, hi(a0)), COPING, [0, 1, 0]);
    }
    // Its end towards the span, down to the land beside the face.
    const w1 = o + side * THICK;
    face(to.stone, at(o, 0, Math.min(land(o, 0.3), top) - 0.5), at(w1, 0, Math.min(land(w1, 0.3), top) - 0.5), at(w1, 0, hi(0)), at(o, 0, hi(0)), CONCRETE, front);
    face(to.stone, at(o, -WING, Math.max(lo(-WING, o), b.y - 0.3)), at(w1, -WING, lo(-WING, w1)), at(w1, -WING, hi(-WING)), at(o, -WING, hi(-WING)), CONCRETE, [-b.dx, 0, -b.dz]);
  }
  return true;
}

/** Corners of an outline, x and z pairs, counter-clockwise seen from above (x east, z south), as THREE's shapes want them. */
function ring(p: readonly number[]): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1]));
  if (THREE.ShapeUtils.isClockWise(out)) out.reverse();
  return out;
}

/** A flat face over an outline at height y, seen from above or from below. */
function flat(out: Mesher, pts: readonly THREE.Vector2[], y: number, color: RGB, up: boolean): void {
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape([...pts], [])) {
    const v = [pts[a], pts[b], pts[c]].map((q): Vec => [q.x, y, q.y]);
    face(out, v[0], v[1], v[2], v[2], color, [0, up ? 1 : -1, 0]);
  }
}

/**
 * A house on a lid: its walls from the floor up, with windows a storey apart (a band of them on offices), its flat roof, its floor seen
 * from below where it reaches out over the track, and under its walls a plinth of concrete down to the land, with the way through for the
 * track where it passes under them. Returns the floor.
 */
export function drawLid(to: Works, net: Pick<NetworkData, 'edges'>, lid: Lid, ground: (x: number, z: number) => number): number {
  const floor = lidFloor(net, lid), top = floor + lid.h, pts = ring(lid.p), samples = under(net, lid.p, TUBE + 2);
  const n0 = Math.abs(Math.round(lid.p[0] * 13 + lid.p[1] * 7)), size = Math.abs(THREE.ShapeUtils.area(pts));
  const palette = lid.k === 1 ? OFFICES : size < 330 && lid.h < 11 ? VILLAS : HOMES, wall = rgb(palette[(n0 * 7919) % palette.length], 0.92 + ((n0 * 31) % 17) / 100);
  const storeys = Math.max(1, Math.round(lid.h / STOREY)), storey = lid.h / storeys;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], l = p.distanceTo(q);
    if (l < 0.05) continue;
    const out: [number, number, number] = [(q.y - p.y) / l, 0, -(q.x - p.x) / l]; // counter-clockwise: out is to the right
    const v = (f: number, y: number, off = 0): Vec => [p.x + (q.x - p.x) * f + out[0] * off, y, p.y + (q.y - p.y) * f + out[2] * off];
    face(to.stone, v(0, floor), v(1, floor), v(1, top), v(0, top), wall, out);
    // Windows, a little out from the wall: a band along each storey on offices, one to a bay on homes; none on the floor over a portal.
    if (l > 2.4) for (let s = 0; s < storeys; s++) {
      const y0 = floor + s * storey + storey * 0.3, y1 = floor + s * storey + storey * 0.8;
      if (lid.k === 1) { const t = 0.5 / l; face(to.paint, v(t, y0, 0.03), v(1 - t, y0, 0.03), v(1 - t, y1, 0.03), v(t, y1, 0.03), GLASS, out); continue; }
      const bays = Math.max(1, Math.round(l / BAY));
      for (let b = 0; b < bays; b++) { const c = (b + 0.5) / bays, w = 0.6 / l; face(to.paint, v(c - w, y0, 0.03), v(c + w, y0, 0.03), v(c + w, y1, 0.03), v(c - w, y1, 0.03), GLASS, out); }
    }
    // The plinth, in pieces of a metre or so: down to the land, or to the top of the way through where the track passes under.
    const pieces = Math.max(1, Math.ceil(l));
    for (let k = 0; k < pieces; k++) {
      const f0 = k / pieces, f1 = (k + 1) / pieces, [mx, , mz] = v((f0 + f1) / 2, 0), way = portalTop(samples, mx, mz);
      const low = (f: number): number => { const [x, , z] = v(f, 0), g = ground(x, z) - 0.5; return way === undefined ? g : Math.max(way, g); };
      const y0 = Math.min(low(f0), floor), y1 = Math.min(low(f1), floor);
      if (floor - y0 > 0.02 || floor - y1 > 0.02) face(to.stone, v(f0, y0), v(f1, y1), v(f1, floor), v(f0, floor), way === undefined ? CONCRETE : DARK, out);
    }
  }
  flat(to.stone, pts, top, ROOF, true);
  flat(to.stone, pts, floor, SOFFIT, false);
  return floor;
}

const SIGHT: Record<Weather, number> = { clear: 900, rain: 500, snow: 360 }, MAKE = 700;

interface Site { x: number; z: number; r: number; draw(to: Works, ground: (x: number, z: number) => number, inner: Mesher): void; made?: THREE.Group; making?: boolean; solid?: THREE.Mesh }

/**
 * What the van and the walker bump into at a site: its concrete, once drawn. Until then it stands far off, so that nothing gathers it empty
 * (car/around.ts takes in the walls of what comes within reach, and once only).
 */
function standIn(): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(1e7, 0, 1e7), 0);
  const m = new THREE.Mesh(g); m.visible = false; m.matrixAutoUpdate = false;
  return m;
}

export class MetroStructures implements Area {
  readonly group = new THREE.Group();
  /** A stand-in for each abutment and house, there from the start, which takes its concrete once it is drawn. */
  readonly solids: THREE.Object3D[];
  private readonly look = new DeckLook();
  /** The insides of the tunnels, lit by their own lamps (cuts/model.ts). */
  private readonly inside = insides();
  private readonly terrain: Terrain;
  private readonly sites: Site[];
  private sight = SIGHT.clear;

  constructor(private readonly net: NetworkData) {
    this.terrain = new Terrain(net, import.meta.env.BASE_URL);
    lend((key) => this.terrain.cells.get(key)?.data?.roads); // these are drawn before the world has the roads beside them, which lift the land by the walls
    // The abutments a chunk at a time, the houses one by one.
    const chunks = new Map<string, Abutment[]>();
    for (const b of abutments(net)) { const k = `${Math.floor(b.x / net.chunkSize)}_${Math.floor(b.z / net.chunkSize)}`; chunks.set(k, [...(chunks.get(k) ?? []), b]); }
    this.sites = [
      ...[...chunks.values()].map((list): Site => {
        const xs = list.map((b) => b.x), zs = list.map((b) => b.z);
        return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, r: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2 + 12, draw: (to, ground) => { for (const b of list) drawAbutment(to, b, ground); }, solid: standIn() };
      }),
      // The walls beside what passes under a bridge.
      ...PLACES.map((p): Site => {
        const b = p.site.box;
        return { x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, r: (b[2] - b[0]) / 2, draw: (to, _ground, inner) => { for (const c of p.cuts) { drawCut(to, inner, c); lampsIn(to, c); } } }; // their walls are the cuttings' (car/around.ts)
      }),
      // The walls between the tracks where they lie at different heights.
      ...LEVEL_PLACES.map((p): Site => {
        const b = p.site.box;
        return { x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, r: Math.max(b[2] - b[0], b[3] - b[1]) / 2, draw: (to, _ground, inner) => { for (const c of p.cuts) drawCut(to, inner, c); } };
      }),
      // The roads over the track, with the walls of its cutting under them, and the paths under it in their tunnels.
      ...OVER_PLACES.map((p): Site => {
        const b = p.site.box;
        return { x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, r: Math.max(b[2] - b[0], b[3] - b[1]) / 2, draw: (to, ground, inner) => { if (p.cut) drawCut(to, inner, p.cut); drawDeck(to, p.deck, ground); } };
      }),
      // The stairs and the footbridge at Bekkestua.
      ...STAIR_DECKS.map((d): Site => { const b = d.box; return { x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, r: Math.max(b[2] - b[0], b[3] - b[1]) / 2, draw: (to, ground) => drawDeck(to, d, ground) }; }),
      ...UNDER_PLACES.filter((p) => !TAKEN.has(p)).map((p): Site => {
        const b = p.site.box;
        return { x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, r: Math.max(b[2] - b[0], b[3] - b[1]) / 2, draw: (to, _ground, inner) => { drawCut(to, inner, p.cut); lampsIn(to, p.cut); } };
      }),
      ...LIDS.map((lid): Site => {
        const xs = lid.p.filter((_, i) => i % 2 === 0), zs = lid.p.filter((_, i) => i % 2 === 1);
        return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, r: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2, draw: (to, ground) => { drawLid(to, net, lid, ground); }, solid: standIn() };
      }),
    ];
    this.solids = this.sites.flatMap((s) => (s.solid ? [s.solid] : []));
  }

  setWeather(w: Weather): void { this.look.setWeather(w); this.sight = SIGHT[w]; }

  update(camera: THREE.Vector3): void {
    for (const s of this.sites) {
      const d = Math.hypot(camera.x - s.x, camera.z - s.z) - s.r;
      if (s.made) s.made.visible = d < afar(this.sight);
      else if (d < afar(MAKE) && !s.making) void this.make(s);
    }
  }

  /** Draws a site once the land around it has come. */
  private async make(s: Site): Promise<void> {
    s.making = true;
    const size = this.net.chunkSize, keys = new Set<string>();
    // All that its square touches: a wide one may have its corners in the chunks around its own.
    const at = (v: number, side: number): number => Math.floor((v + side * (s.r + 15)) / size);
    for (let i = at(s.x, -1); i <= at(s.x, 1); i++) for (let j = at(s.z, -1); j <= at(s.z, 1); j++) keys.add(`${i}_${j}`);
    try { await Promise.all([...keys].map((k) => this.terrain.load(k))); } catch { s.making = false; return; } // tried again on the next frame
    const to = new Works(Math.round(s.x), Math.round(s.z)), inner = new Mesher(to.x0, to.z0); let bare: string | undefined;
    s.draw(to, (x, z) => { const y = this.terrain.drawn(x, z); if (y === undefined) bare ??= `${Math.round(x)}, ${Math.round(z)}`; return land(x, z, y ?? 0); }, inner);
    if (bare) console.warn(`Metro structure at ${to.x0}, ${to.z0}: no land known at ${bare}`);
    const g = new THREE.Group(), meshes = this.look.meshes(to), stone = meshes.find((m) => m.material === this.look.mats.stone), dark = inner.part();
    if (meshes.length) g.add(...meshes); // a site may have nothing to show
    if (dark) { const m = new THREE.Mesh(geometry(dark), this.inside); m.position.set(to.x0, 0, to.z0); m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; g.add(m); }
    g.updateMatrix(); g.matrixAutoUpdate = false;
    this.group.add(g);
    if (stone && s.solid) { s.solid.geometry = stone.geometry; s.solid.position.set(to.x0, 0, to.z0); s.solid.updateMatrix(); s.solid.updateMatrixWorld(true); }
    s.made = g; s.making = false;
  }
}
