import * as THREE from 'three';
import type { ChunkData } from '../map';
import { FRONTS } from './houses/fronts';
import { balconies, cornice, hipped, topped } from './houses/shape';
import { Mesher, rgb, type Part, type RGB, type Vec } from './mesh';

const BAY = 3.1, FLOOR = 3.3, SHOP = 4;
/** Layers of the facade texture, stored in the vertex colour's alpha. Those after `roof` are in houses/fronts.ts. */
export const LAYER = { home: 0, office: 1, shop: 2, plain: 3, roof: 4 } as const;
/** Plaster and brick tones seen along the line; offices get cooler ones, and villas are painted wood. */
const HOMES = ['#d9c7a3', '#e3d6b8', '#cfae84', '#c98f6b', '#b87a5c', '#d8cdbd', '#c5b59c', '#e0c48f', '#a9604a', '#cbb9b0', '#b9b4a6', '#dcb9a0'];
const OFFICES = ['#b9b6b0', '#c9c7c2', '#9fa3a6', '#a67a63', '#d4d0c8', '#8f9599'];
const VILLAS = ['#eceae4', '#e6e2d8', '#f0ede6', '#d9b968', '#e2cf9a', '#8c3f33', '#9d4a3a', '#7d8a86', '#c9c3b4', '#b9a27c', '#5f6f66', '#dfdcd3'];
const ROOFS = ['#6b6560', '#5a5653', '#7a4a3c', '#4d4c4d'];

type P = THREE.Vector2;

/** Buildings of a chunk in quarters, so that only nearby ones are drawn and tested for collisions. */
export function buildings(list: ChunkData['buildings'], x0: number, z0: number, size: number, height: (x: number, z: number) => number, town: (x: number, z: number) => boolean, shop?: (wall: { ax: number; az: number; bx: number; bz: number; y: number }) => void): Part[] {
  const quarters = Array.from({ length: 4 }, () => new Mesher(x0, z0, true));
  for (const b of list) {
    const outer = orient(toPoints(b.p), true), holes = b.o.map((h) => orient(toPoints(h), false));
    if (outer.length < 3) continue;
    const at = (v: number, o: number) => (v - o > size / 2 ? 1 : 0), out = quarters[at(outer[0].x, x0) + 2 * at(outer[0].y, z0)];
    const n = Math.abs(Math.round(b.p[0] * 13 + b.p[1] * 7)); // the same house gets the same colour every time
    const heights = outer.map((p) => height(p.x, p.y));
    const low = Math.min(...heights), street = Math.max(0, heights.reduce((a, h) => a + h, 0) / heights.length);
    const size2 = THREE.ShapeUtils.area(outer), villa = b.k === 0 && size2 < 330 && b.h < 11;
    const palette = b.k === 1 ? OFFICES : villa ? VILLAS : HOMES, tint = 0.92 + ((n * 31) % 17) / 100;
    const front = b.f ? FRONTS[b.f] : undefined, wallCss = b.c ?? palette[(n * 7919) % palette.length], color = rgb(wallCss, front ? 1 : tint), roof = rgb(b.rc ?? ROOFS[b.k === 1 || !villa ? 0 : n % ROOFS.length], b.rc ? 1 : tint);
    const painted = front ? rgb(wallCss, front.tone ** -2.2) : color, below = b.gc ? rgb(b.gc) : color; // a wall whose picture is grey is lit up again
    const ridge = (b.rs || (b.r === undefined && (villa || b.k === 2) && b.h < 11)) && !holes.length ? boxOf(outer, size2) : undefined, gable = ridge && b.rs === 2 ? { ...ridge, ux: -ridge.uz, uz: ridge.ux, a: ridge.b, b: ridge.a } : ridge;
    const pitch = gable ? b.r ?? Math.min(gable.b * 0.42, 3.2) : 0, top = street + b.h - (gable && b.r === undefined && b.h > 5 ? pitch * 0.4 : 0);
    const shops = b.g ? b.g === 2 : (b.k === 1 || (b.k === 0 && !villa && b.h >= 9)) && town(b.p[0], b.p[1]), shop4 = front?.shop ?? SHOP, floor = front?.floor ?? FLOOR, rows = (from: number): number => Math.max(1, Math.round((top - from) / floor));

    for (const [ring, inner] of [[outer, false], ...holes.map((h) => [h, true] as const)] as [P[], boolean][]) {
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], len = p.distanceTo(q);
        if (len < 0.05) return;
        const bays = len < 1.6 ? 0 : Math.max(1, Math.round(len / (front?.bay ?? BAY)));
        if (b.k === 2 || bays === 0 || b.h < (b.f ? 2.4 : 4.5)) return wall(out, p, q, low - 1, top, 1, 1, color, LAYER.plain);
        const split = shops ? street + shop4 : street + 0.3, floors = rows(split);
        wall(out, p, q, low - 1, shops ? street : split, 1, 1, below, LAYER.plain); // plinth down to sloping ground
        if (shops) wall(out, p, q, street, split, bays, 1, below, inner ? LAYER.plain : LAYER.shop);
        if (shops && !inner) shop?.({ ax: p.x, az: p.y, bx: q.x, bz: q.y, y: street });
        const layer = front?.layer ?? (b.k === 1 ? LAYER.office : LAYER.home), first = b.gc && !shops && floors > 1 ? split + (top - split) / floors : split; // a ground floor of another colour, with windows like the others
        if (first > split) wall(out, p, q, split, first, bays, 1, rgb(b.gc!, front ? front.tone ** -2.2 : 1), layer);
        wall(out, p, q, first, top, bays, first > split ? floors - 1 : floors, painted, layer);
      });
    }
    if (b.f === 4) cornice(out, outer, top, 0.5, 0.45, rgb(wallCss, 1.3));
    if (b.b) { const from = street + (shops ? shop4 : 0.3), n = rows(from); balconies(out, outer, b.b, front?.bay ?? BAY, from + (shops ? 0 : (top - from) / n), (top - from) / n, n - (shops ? 0 : 1)); }
    if (b.t) topped(out, top, b.t);
    if (gable) { saddle(out, gable, top, pitch, roof, color); continue; }
    if (b.r && !holes.length && hipped(out, outer, top, b.r, roof)) continue;
    const all = [...outer, ...holes.flat()], first = out.count;
    for (const p of all) out.vertex(p.x, top, p.y, 0, 1, 0, roof, LAYER.roof);
    for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(outer, holes)) {
      const up = (all[c].x - all[a].x) * (all[d].y - all[a].y) - (all[c].y - all[a].y) * (all[d].x - all[a].x) < 0;
      out.idx.push(first + a, first + (up ? c : d), first + (up ? d : c));
    }
  }
  return quarters.flatMap((q) => q.part() ?? []);
}

interface Box { x: number; z: number; ux: number; uz: number; /** Half-lengths along and across the ridge. */ a: number; b: number }
/** The rectangle around a house, if the house nearly fills it; it can then carry a pitched roof. */
function boxOf(ring: P[], area: number): Box | undefined {
  let best: Box | undefined, least = Infinity;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = p.distanceTo(q);
    if (l < 2) return;
    const ux = (q.x - p.x) / l, uz = (q.y - p.y) / l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const r of ring) { const a = r.x * ux + r.y * uz, b = -r.x * uz + r.y * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const size = (a1 - a0) * (b1 - b0);
    if (size >= least) return;
    least = size;
    const a = (a0 + a1) / 2, b = (b0 + b1) / 2, long = a1 - a0 >= b1 - b0;
    best = { x: a * ux - b * uz, z: a * uz + b * ux, ux: long ? ux : -uz, uz: long ? uz : ux, a: Math.max(a1 - a0, b1 - b0) / 2, b: Math.min(a1 - a0, b1 - b0) / 2 };
  });
  return best && area > least * 0.72 ? best : undefined;
}

function saddle(out: Mesher, g: Box, y: number, rise: number, roof: RGB, side: RGB): void {
  const eave = 0.35, at = (a: number, b: number, up: number): Vec => [g.x + g.ux * a - g.uz * b, y + up, g.z + g.uz * a + g.ux * b];
  const A = g.a + eave, B = g.b + eave, drop = (-rise * eave) / g.b;
  for (const s of [1, -1]) {
    out.quad(at(-A * s, B * s, drop), at(A * s, B * s, drop), at(A * s, 0, rise), at(-A * s, 0, rise), roof, LAYER.roof);
    out.quad(at(-A * s, 0, rise - 0.12), at(A * s, 0, rise - 0.12), at(A * s, B * s, drop - 0.12), at(-A * s, B * s, drop - 0.12), side, LAYER.plain);
    // Gable wall: a triangle, written as a quad with two corners at the ridge.
    out.quad(at(g.a * s, g.b * s, 0), at(g.a * s, -g.b * s, 0), at(g.a * s, 0, rise - 0.05), at(g.a * s, 0, rise - 0.05), side, LAYER.plain);
  }
}

function toPoints(p: number[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1]));
  return out;
}
const orient = (p: P[], positive: boolean) => (THREE.ShapeUtils.area(p) > 0 === positive ? p : p.reverse());

/** Each facade texture is four bays wide by one floor, hence u / 4. */
function wall(m: Mesher, p: P, q: P, y0: number, y1: number, u: number, v: number, c: RGB, layer: number): void {
  if (y1 - y0 < 0.02) return;
  m.quad([q.x, y0, q.y], [p.x, y0, p.y], [p.x, y1, p.y], [q.x, y1, q.y], c, layer, [0, 0, u / 4, v]);
}
