import * as THREE from 'three';
import type { ChunkData } from '../map';
import { FRONTS } from './houses/fronts';
import { Neighbours } from './houses/neighbours';
import { USE } from './houses/roofplan';
import { Roof } from './houses/roofs';
import { balconies, bay, bends, topped } from './houses/shape';
import { inQuad } from './areas/undergrounds/laid';
import { BURROWS, DOORWAYS, type Burrow } from './areas/undergrounds/plans';
import { GARAGE, GARAGES, streetfront } from './houses/streetfront';
import { Mesher, rgb, type Part, type RGB } from './mesh';

const BAY = 3.1, FLOOR = 3.3, SHOP = 4;
/** Layers of the facade texture, stored in the vertex colour's alpha. Those after `roof` are in houses/fronts.ts. */
export const LAYER = { home: 0, office: 1, shop: 2, plain: 3, roof: 4 } as const;
/** Plaster and brick tones seen along the line; offices get cooler ones, and villas are painted wood. */
const HOMES = ['#d9c7a3', '#e3d6b8', '#cfae84', '#c98f6b', '#b87a5c', '#d8cdbd', '#c5b59c', '#e0c48f', '#a9604a', '#cbb9b0', '#b9b4a6', '#dcb9a0'];
const OFFICES = ['#b9b6b0', '#c9c7c2', '#9fa3a6', '#a67a63', '#d4d0c8', '#8f9599'];
const VILLAS = ['#eceae4', '#e6e2d8', '#f0ede6', '#d9b968', '#e2cf9a', '#8c3f33', '#9d4a3a', '#7d8a86', '#c9c3b4', '#b9a27c', '#5f6f66', '#dfdcd3'];
/** From how near chimneys, dormers, gutters and whatever else is small on a roof is drawn, in metres from the square of the map it stands in. */
const FINE = 220;

type P = THREE.Vector2;
const STONE = rgb('#8f8c86');

/** Buildings of a chunk in quarters, so that only nearby ones are drawn and tested for collisions. `around` has them and those near by, for the walls they share. */
export function buildings(list: ChunkData['buildings'], x0: number, z0: number, size: number, height: (x: number, z: number) => number, town: (x: number, z: number) => boolean, shop?: (wall: { ax: number; az: number; bx: number; bz: number; y: number }) => void, around: Iterable<Pick<ChunkData['buildings'][number], 'p' | 'h'>> = list, tubes: readonly Burrow[] = [], drive?: (x: number, z: number, by: number) => boolean): Part[] {
  const quarters = Array.from({ length: 4 }, () => new Mesher(x0, z0, true)), small = quarters.map(() => new Mesher(x0, z0, true)), next = new Neighbours(around);
  for (const b of list) {
    const outer = orient(toPoints(b.p), true), holes = b.o.map((h) => orient(toPoints(h), false));
    if (outer.length < 3) continue;
    { const xs = outer.map((p) => p.x), zs = outer.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); under = tubes.filter(({ q }) => q.some((c) => c.x > x0 - 6 && c.x < x1 + 6 && c.z > z0 - 6 && c.z < z1 + 6)); }
    const at = (v: number, o: number) => (v - o > size / 2 ? 1 : 0), quarter = at(outer[0].x, x0) + 2 * at(outer[0].y, z0), out = quarters[quarter];
    const n = Math.abs(Math.round(b.p[0] * 13 + b.p[1] * 7)); // the same house gets the same colour every time
    const heights = outer.map((p) => height(p.x, p.y));
    const low = Math.min(...heights), street = Math.max(0, heights.reduce((a, h) => a + h, 0) / heights.length);
    const size2 = THREE.ShapeUtils.area(outer), villa = b.k === 0 && size2 < 330 && b.h < 11;
    const palette = b.k === 1 ? OFFICES : villa ? VILLAS : HOMES, tint = 0.92 + ((n * 31) % 17) / 100;
    const front = b.f ? FRONTS[b.f] : undefined, wallCss = b.c ?? palette[(n * 7919) % palette.length], color = rgb(wallCss, front ? 1 : tint);
    const painted = front ? rgb(wallCss, front.tone ** -2.2) : color, below = b.gc ? rgb(b.gc) : color; // a wall whose picture is grey is lit up again
    const roof = new Roof(b, next), top = street + b.h - roof.plan.lower;
    const shops = b.g ? b.g === 2 : (b.k === 1 || (b.k === 0 && !villa && b.h >= 9)) && town(b.p[0], b.p[1]), shop4 = front?.shop ?? SHOP, floor = front?.floor ?? FLOOR, rows = (from: number): number => Math.max(1, Math.round((top - from) / floor));

    for (const [ring, inner] of [[outer, false], ...holes.map((h) => [h, true] as const)] as [P[], boolean][]) {
      const hut = b.y ? b.y % 10 === USE.shed : b.k === 2, shared = hut ? undefined : bends(ring, front?.bay ?? BAY, 1.6);
      const doors = b.d && !inner ? gates(ring, drive) : undefined;
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], len = p.distanceTo(q);
        if (len < 0.05) return;
        const [bays, shift] = shared?.get(i) ?? [len < 1.6 ? 0 : Math.max(1, Math.round(len / (front?.bay ?? BAY))), 0];
        if (doors?.has(i)) { wall(out, p, q, low - 1, street, 1, 1, STONE, LAYER.plain); return wall(out, p, q, street, top, Math.max(1, Math.round(len / GARAGE)), 1, color, GARAGES); }
        if (hut && b.f === 5) return wall(out, p, q, low - 1, top, 0.6, (top - low + 1) / 2.9, color, front!.layer, 0.8); // sheds of boards: of the four bays of that picture the last has no window
        if (hut || bays === 0 || b.h < (b.f ? 2.4 : 4.5)) return wall(out, p, q, low - 1, top, 1, 1, color, LAYER.plain);
        if (!inner && b.w?.includes(i)) { const { bay, floor: high, layer } = FRONTS[11], u = len < 1.6 ? bays : Math.max(1, Math.round(len / bay)), from = street + 0.3; wall(out, p, q, low - 1, from, 1, 1, STONE, LAYER.plain); return wall(out, p, q, from, top, u, Math.max(1, Math.round((top - from) / high)), color, layer, shift); }
        const base = front?.foot && !shops && top - street > shop4 + 2.4 ? shop4 : 0, split = shops ? street + shop4 : street + (base || 0.3), floors = rows(split); // `base`: a ground floor with a picture of its own
        wall(out, p, q, low - 1, shops || base ? street : split, 1, 1, base ? STONE : below, LAYER.plain); // plinth down to sloping ground
        if (base) { // the houses of the 1890s: a ground floor like ashlar, one fine floor, and plainer ones; simpler towards the yard
          const ground = b.gc ? rgb(b.gc, front!.tone ** -2.2) : painted, one = floors > 2 && !inner ? split + (top - split) / floors : split;
          wall(out, p, q, street, split, bays, 1, ground, front!.foot!, shift); if (one > split) wall(out, p, q, split, one, bays, 1, painted, front!.first!, shift);
          return wall(out, p, q, one, top, bays, one > split ? floors - 1 : floors, painted, front!.layer, shift);
        }
        if (shops) wall(out, p, q, street, split, bays, 1, below, inner ? LAYER.plain : LAYER.shop, shift);
        if (shops && !inner && len >= 1.6) shop?.({ ax: p.x, az: p.y, bx: q.x, bz: q.y, y: street });
        const layer = front?.layer ?? (b.k === 1 ? LAYER.office : LAYER.home), first = b.gc && !shops && floors > 1 ? split + (top - split) / floors : split; // a ground floor of another colour, with windows like the others
        if (first > split) wall(out, p, q, split, first, bays, 1, rgb(b.gc!, front ? front.tone ** -2.2 : 1), layer, shift);
        wall(out, p, q, first, top, bays, first > split ? floors - 1 : floors, painted, layer, shift);
      });
    }
    if ((b.f === 9 || b.f === 10 || b.f === 12) && top - street > shop4 + 2.4) roof.crown(small[quarter], street + shop4 + 0.12, rgb(wallCss, 1.2), 0.24, 0.18); // between the ground floor and the first
    if (b.f === 4 || (roof.plan.old && b.f !== 13 && b.f !== 15)) roof.crown(b.f === 4 ? out : small[quarter], top, rgb(wallCss, 1.3));
    if (b.s) for (const s of b.s) streetfront(small[quarter], s, height, below);
    if (b.b) { const from = street + (shops ? shop4 : 0.3), n = rows(from); balconies(out, outer, b.b, front?.bay ?? BAY, from + (shops ? 0 : (top - from) / n), (top - from) / n, n - (shops ? 0 : 1)); }
    if (b.t) { topped(out, top, b.t); for (const t of b.t) if (t[0] === 5) { const c = rgb(t[5], front ? front.tone ** -2.2 : 1); bay(small[quarter], top, t, c, rgb(t[5]), front?.layer ?? LAYER.home, floor); } }
    roof.turret(out, top, color);
    roof.draw(out, small[quarter], top, { color: front?.layer === 9 ? painted : color, layer: front?.layer ?? -1 });
  }
  return [...quarters.flatMap((q) => q.part() ?? []), ...small.flatMap((q) => { const p = q.part(); return p ? { ...p, to: FINE } : []; })];
}

/**
 * The walls of a garage that have the doors. A small one has them in the wall nearest to where cars drive, a row of them in the long wall that
 * has that before it, or in both if the row is deep enough for cars from either side. The outline runs as `orient` turns it.
 */
export function gates(ring: readonly P[], drive?: (x: number, z: number, by: number) => boolean): Set<number> {
  const walls = ring.map((p, i) => { const q = ring[(i + 1) % ring.length], l = p.distanceTo(q) || 1; return { i, l, x: (p.x + q.x) / 2, z: (p.y + q.y) / 2, ux: (q.x - p.x) / l, uz: (q.y - p.y) / l }; }).filter((w) => w.l > 2.2);
  if (!walls.length) return new Set();
  // How far it is straight out from a wall to where cars drive; 20 if nobody does.
  const out = (w: (typeof walls)[number]): number => { for (let d = 1; d < 14; d += 1.5) if ([-0.3, 0, 0.3].some((t) => drive?.(w.x + w.ux * w.l * t + w.uz * d, w.z + w.uz * w.l * t - w.ux * d, 0.5))) return d; return 20; };
  const nearest = <T>(list: readonly T[], far: (t: T) => number): T => list.reduce((a, b) => (far(b) < far(a) ? b : a)), long = nearest(walls, (w) => -w.l);
  if (long.l < 9) return new Set([nearest(walls, (w) => out(w) + w.l * 0.1).i]); // with nothing to tell, under the gable
  const deep = Math.max(...ring.map((p) => Math.abs((p.x - long.x) * long.uz - (p.y - long.z) * long.ux))), sides = [1, -1].map((k) => walls.filter((w) => (w.ux * long.ux + w.uz * long.uz) * k > 0.9)).filter((l) => l.length);
  return new Set((deep > 9.5 ? sides.flat() : nearest(sides, (l) => Math.min(...l.map(out)))).map((w) => w.i));
}

function toPoints(p: number[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1]));
  return out;
}
export const orient = (p: P[], positive: boolean) => (THREE.ShapeUtils.area(p) > 0 === positive ? p : p.reverse());

/** The pieces of tunnel under the house that is being drawn: its walls stop over them. */
let under: readonly Burrow[] = [];

/** Each facade texture is four bays wide by one floor, hence u / 4. */
function wall(m: Mesher, p: P, q: P, y0: number, y1: number, u: number, v: number, c: RGB, layer: number, shift = 0): void {
  if (y1 - y0 < 0.02) return;
  // STNW2, doorways down to the metro and passages through foundations: the wall is drawn round them, with the same picture on it.
  const l = p.distanceTo(q), ux = (q.x - p.x) / l, uz = (q.y - p.y) / l, cuts: [s0: number, s1: number, low: number, high: number][] = [];
  for (const d of DOORWAYS) { const s = (d.x - p.x) * ux + (d.z - p.y) * uz; if (Math.abs((d.z - p.y) * ux - (d.x - p.x) * uz) < 0.3 && s > 0 && s < l) cuts.push([s - d.half, s + d.half, d.y, d.y + d.high]); }
  for (const b of [...BURROWS, ...under]) if (b.high > y0 && b.low < y1 && Math.abs(b.q[0].x - p.x) < l + 60 && Math.abs(b.q[0].z - p.y) < l + 60) { const t = inQuad({ x: p.x, z: p.y }, { x: q.x, z: q.y }, b.q); if (t) cuts.push([t[0] * l, t[1] * l, b.low, b.high]); }
  let parts: [t0: number, t1: number, a: number, b: number][] = [[0, l, y0, y1]];
  for (const [s0, s1, low, high] of cuts) parts = parts.flatMap((r) => {
    const [t0, t1, a, b] = r, u0 = Math.max(t0, s0), u1 = Math.min(t1, s1), v0 = Math.max(a, low), v1 = Math.min(b, high); if (u1 - u0 < 1e-3 || v1 - v0 < 1e-3) return [r];
    return ([[t0, u0, a, b], [u1, t1, a, b], [u0, u1, a, v0], [u0, u1, v1, b]] as typeof parts).filter((k) => k[1] - k[0] > 1e-3 && k[3] - k[2] > 0.01);
  });
  const h = (y: number): number => (v * (y - y0)) / (y1 - y0);
  for (const [t0, t1, a, b] of parts) m.quad([p.x + ux * t1, a, p.y + uz * t1], [p.x + ux * t0, a, p.y + uz * t0], [p.x + ux * t0, b, p.y + uz * t0], [p.x + ux * t1, b, p.y + uz * t1], c, layer, [shift + (u / 4) * (1 - t1 / l), h(a), shift + (u / 4) * (1 - t0 / l), h(b)]);
}
