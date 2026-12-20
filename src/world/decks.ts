/**
 * Road bridges, and streets that run at heights of their own. The map gives streets as flat lines only, so wherever roads cross
 * over each other or over the tram they are written down as a `DeckPlan`: a line with heights and widths. The models are made
 * from it (decks/model.ts), and whatever drives or walks asks here how high the road is. No graphics.
 */
import type { Walls } from '../car/walls';
import { FORSKNINGSPARKEN } from './areas/forskningsparken/plan';
import { GAUSTAD } from './areas/gaustad/plan';
import { MAJORSTUEN } from './areas/majorstuen/plan';
import { OSLOS } from './areas/oslos/plan';
import { SAETER } from './areas/saeter/plan';
import { SINSEN } from './areas/sinsen/plan';
import { SKOYEN } from './areas/skoyen/plan';
import { STORO } from './areas/storo/plan';

export type Spot3 = readonly [x: number, z: number, y: number];
/** `guard` crash barrier of steel, `bars` a railing for people, `wall` a parapet of concrete, `screen` a noise wall on a low parapet. */
export type Rail = 'guard' | 'bars' | 'wall' | 'screen' | 'none';
export interface Pier {
  /** Metres along the deck, and how far to the right of its line each column stands. */
  s: number; at: readonly number[];
  /** Radius of round columns, or [across, along] of square ones and walls. */
  size: number | readonly [number, number];
  /** Height of a crosshead on top of them. */
  head?: number;
}
export interface DeckPlan {
  name: string;
  /** The middle of the road and the height of its surface. Corners are rounded off. */
  line: readonly Spot3[];
  /** Metres from the line out to the edges, left and right as seen along the line: one pair, or [along, left, right] at several places. */
  half: readonly [number, number] | readonly (readonly [number, number, number])[];
  /** Where it is a bridge, metres along from and to. The rest lies on the ground and has no underside. All of it if left out, nothing if null. */
  span?: readonly [number, number] | null;
  /** Stretches off the span where it stands on walls that go straight down to the ground, as ramps do. */
  solid?: readonly (readonly [number, number])[];
  /** From the road down to the underside (1.2). */
  thick?: number;
  /** Width of the edge beams, outside `half` (0.45). */
  beam?: number;
  rails?: readonly [left: Rail, right: Rail];
  /** White lines: metres to the right of the line, dashed if so many metres on and off, from and to if not all along, and width. */
  marks?: readonly { at: number; dash?: readonly [on: number, off: number]; from?: number; to?: number; w?: number }[];
  piers?: readonly Pier[];
  /** End walls under the two ends of the bridge, down to the ground (both). */
  abut?: readonly [boolean, boolean];
  /** Lamp posts: metres along, and to the right of the line. */
  lamps?: readonly (readonly [s: number, side: number])[];
  /** For people, not for cars. */
  foot?: boolean;
  /** A road with paths of the map on it as well: these are not painted on the ground below either. */
  walk?: boolean;
}
/** A cross-section: the middle of the road, the direction of the line, and the width to either side. */
export interface Station { s: number; x: number; y: number; z: number; dx: number; dz: number; l: number; r: number }
export interface Found { /** Metres along. */ s: number; /** To the right of the line. */ side: number; y: number; dx: number; dz: number }

const STEP = 3; // metres between stations
/** How much above or below its surface something still counts as being on a deck. */
export const REACH = 1.3;

export class Deck {
  readonly stations: Station[] = [];
  readonly length: number;
  readonly thick: number; readonly beam: number;
  readonly box: readonly [number, number, number, number];

  constructor(readonly plan: DeckPlan) {
    this.thick = plan.thick ?? 1.2; this.beam = plan.beam ?? 0.45;
    const p = plan.line, n = p.length, along = [0], between = (a: Spot3, b: Spot3): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
    // A curve through the points, so that the map's corners are rounded off.
    const at = (i: number, t: number): [number, number, number] => {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n - 1, i + 2)], l = between(b, c), ka = l / (l + between(a, b) || 1), kd = l / (l + between(c, d) || 1), t2 = t * t, t3 = t2 * t;
      const one = (k: 0 | 1 | 2): number => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * (c[k] - a[k]) * ka + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * (d[k] - b[k]) * kd;
      return [one(0), one(1), one(2)];
    };
    const fine: Spot3[] = [p[0]];
    for (let i = 0; i + 1 < n; i++) { const m = Math.max(1, Math.ceil(between(p[i], p[i + 1]))); for (let k = 1; k <= m; k++) { const q = at(i, k / m); along.push(along[along.length - 1] + between(fine[fine.length - 1], q)); fine.push(q); } }
    this.length = along[along.length - 1];
    const count = Math.max(1, Math.round(this.length / STEP)), cuts = new Set(Array.from({ length: count + 1 }, (_, i) => (this.length * i) / count));
    for (const s of plan.span ?? []) if (s > 0.5 && s < this.length - 0.5) { for (const q of [...cuts]) if (Math.abs(q - s) < STEP / 2 && q > 0 && q < this.length) cuts.delete(q); cuts.add(s); }
    let k = 0;
    for (const s of [...cuts].sort((a, b) => a - b)) {
      while (k + 2 < fine.length && along[k + 1] < s) k++;
      const u = Math.max(0, Math.min(1, (s - along[k]) / (along[k + 1] - along[k] || 1))), a = fine[k], b = fine[k + 1], c = fine[Math.max(0, k - 1)], d = fine[Math.min(fine.length - 1, k + 2)], l = between(c, d) || 1, [left, right] = this.half(s);
      this.stations.push({ s, x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u, dx: (d[0] - c[0]) / l, dz: (d[1] - c[1]) / l, l: left, r: right });
    }
    const xs = this.stations.map((q) => q.x), zs = this.stations.map((q) => q.z), w = Math.max(...this.stations.map((q) => Math.max(q.l, q.r))) + this.beam + 1;
    this.box = [Math.min(...xs) - w, Math.min(...zs) - w, Math.max(...xs) + w, Math.max(...zs) + w];
  }

  /** Width left and right of the line at a place along it. */
  half(s: number): [number, number] {
    const h = this.plan.half;
    if (typeof h[0] === 'number') return [h[0], h[1] as number];
    const list = h as readonly (readonly [number, number, number])[], i = Math.max(0, list.findIndex((_, k) => s < (list[k + 1]?.[0] ?? Infinity))), a = list[i], b = list[i + 1];
    if (!b) return [a[1], a[2]];
    const t = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0] || 1)));
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  at(s: number): Station {
    const l = this.stations, f = l.findIndex((q) => q.s >= s), i = Math.max(1, f < 0 ? l.length - 1 : f), a = l[i - 1], b = l[i], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))), m = (p: number, q: number): number => p + (q - p) * t;
    const dx = m(a.dx, b.dx), dz = m(a.dz, b.dz), d = Math.hypot(dx, dz) || 1;
    return { s, x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), dx: dx / d, dz: dz / d, l: m(a.l, b.l), r: m(a.r, b.r) };
  }
  /** Whether it is a bridge there. */
  open(s: number): boolean { const { span } = this.plan; return span === undefined || (span !== null && s >= span[0] - 0.01 && s <= span[1] + 0.01); }

  /** Where a place lies on it, if it is between the edges or at most `more` metres outside them. */
  find(x: number, z: number, more = 0): Found | undefined {
    const b = this.box;
    if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) return undefined;
    let best: Found | undefined, near = Infinity, wide = 0, beyond = 0;
    for (let i = 1; i < this.stations.length; i++) {
      const p = this.stations[i - 1], q = this.stations[i], ux = q.x - p.x, uz = q.z - p.z, l = Math.hypot(ux, uz), raw = ((x - p.x) * ux + (z - p.z) * uz) / (l * l), t = Math.max(0, Math.min(1, raw)), d = Math.hypot(x - p.x - ux * t, z - p.z - uz * t);
      if (d >= near) continue;
      const side = ((z - p.z) * ux - (x - p.x) * uz) / l;
      near = d; wide = side < 0 ? p.l + (q.l - p.l) * t : p.r + (q.r - p.r) * t;
      beyond = (i === 1 && raw < 0) || (i === this.stations.length - 1 && raw > 1) ? Math.abs(raw - t) * l : 0; // past an end
      best = { s: p.s + (q.s - p.s) * t, side, y: p.y + (q.y - p.y) * t, dx: ux / l, dz: uz / l };
    }
    return best && Math.abs(best.side) <= wide + more && beyond <= Math.max(0.05, more) ? best : undefined;
  }

  /** Parapets and columns, for the van, the walker and the loose tram to bump into. */
  walls(to: Walls, owner: unknown, ground: (x: number, z: number) => number): void {
    const rails = this.plan.rails ?? ['guard', 'guard'], l = this.stations;
    for (const w of this.plan.solid ?? []) for (let i = 1; i < l.length; i++) if (l[i].s > w[0] + 0.01 && l[i].s <= w[1] + 0.01) for (const side of [0, 1]) {
      const [ax, , az] = out(l[i - 1], side ? l[i - 1].r : -l[i - 1].l), [bx, , bz] = out(l[i], side ? l[i].r : -l[i].l);
      to.add(owner, ax, az, bx, bz, ground(ax, az) - 1, l[i].y - 0.7);
    }
    for (const side of [0, 1]) if (rails[side] !== 'none') for (let i = 1; i < l.length; i++) {
      const [ax, , az] = out(l[i - 1], side ? l[i - 1].r : -l[i - 1].l), [bx, , bz] = out(l[i], side ? l[i].r : -l[i].l);
      to.add(owner, ax, az, bx, bz, Math.min(l[i - 1].y, l[i].y) - 0.6, Math.max(l[i - 1].y, l[i].y) + 1.1);
    }
    for (const p of this.plan.piers ?? []) {
      const q = this.at(p.s), [w, d] = typeof p.size === 'number' ? [p.size * 2, p.size * 2] : p.size;
      for (const o of p.at) {
        const c = (f: number, g: number): [number, number] => { const [x, , z] = out(q, o + (f * w) / 2); return [x + (q.dx * g * d) / 2, z + (q.dz * g * d) / 2]; }, [x, , z] = out(q, o), low = ground(x, z) - 1;
        for (const [a, b, e, f] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) to.add(owner, ...c(a, b), ...c(e, f), low, q.y - this.thick);
      }
    }
  }
}
/** A point `side` metres to the right of a station and `up` above its road. */
export const out = (q: Station, side: number, up = 0): readonly [number, number, number] => [q.x - q.dz * side, q.y + up, q.z + q.dx * side];

// ---------- where they are ----------
/** Every deck in town. Each part of town writes its own in a plan.ts without graphics, and adds it here. */
const PLANS: readonly (readonly DeckPlan[])[] = [SINSEN, GAUSTAD, OSLOS, STORO, MAJORSTUEN, FORSKNINGSPARKEN, SAETER, SKOYEN];
const CELL = 20, grid = new Map<string, Deck[]>(), cell = (x: number, z: number): string => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
export const DECKS: readonly Deck[] = PLANS.flat().map((p) => {
  const d = new Deck(p), seen = new Set<string>();
  for (const q of d.stations) for (let o = -q.l - 4; o < q.r + 12; o += 8) { const [x, , z] = out(q, Math.min(o, q.r + 4)); for (const a of [-4, 4]) for (const b of [-4, 4]) seen.add(cell(x + a, z + b)); }
  for (const k of seen) { const l = grid.get(k); if (l) l.push(d); else grid.set(k, [d]); }
  return d;
});
const NONE: readonly Deck[] = [], here = (x: number, z: number): readonly Deck[] => grid.get(cell(x, z)) ?? NONE;

/** Height of the road under something now at height y: the nearest deck within `REACH`. Nothing if it is on the ground, under or beside the bridges. */
export function deckHeight(x: number, z: number, y: number): number | undefined {
  let best: number | undefined, off = REACH;
  for (const d of here(x, z)) { const f = d.find(x, z); if (f && Math.abs(f.y - y) < off) { off = Math.abs(f.y - y); best = f.y; } }
  return best;
}
/** Height of the street that runs along (dx, dz) through a place, for putting cars on it: of bridges that cross there, the right one. */
export function streetHeight(x: number, z: number, dx: number, dz: number): number | undefined {
  let best: number | undefined, off = Infinity; const l = Math.hypot(dx, dz) || 1;
  for (const d of here(x, z)) { if (d.plan.foot) continue; const f = d.find(x, z); if (f && Math.abs(f.dx * dx + f.dz * dz) / l > 0.85 && Math.abs(f.side) < off) { off = Math.abs(f.side); best = f.y; } }
  return best;
}
/** The lowest underside above y, for cameras, masts, the wire, and whoever might hit the roof. */
export function ceiling(x: number, z: number, y: number): number | undefined {
  let best: number | undefined;
  for (const d of here(x, z)) { const f = d.find(x, z, d.beam); if (f && d.open(f.s) && f.y - d.thick > y && (best === undefined || f.y - d.thick < best)) best = f.y - d.thick; }
  return best;
}
/** Whether a piece of street on the map runs along one of these, and so is not to be painted on the ground. */
export function carried(ax: number, az: number, bx: number, bz: number, foot = false): boolean {
  const l = Math.hypot(bx - ax, bz - az) || 1;
  return [0.02, 0.5, 0.98].every((t) => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; return here(x, z).some((d) => { const f = !!d.plan.foot === foot || (foot && d.plan.walk) ? d.find(x, z, 0.3) : undefined; return !!f && Math.abs(f.dx * (bx - ax) + f.dz * (bz - az)) / l > 0.85; }); });
}
/** The parts of a street on the map (x, z pairs) that lie on the ground; `foot` for a path. */
export function grounded(p: number[], foot = false): number[][] {
  let near = false;
  for (let i = 2; i < p.length && !near; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]), n = Math.ceil(l / CELL) || 1; for (let k = 0; k <= n && !near; k++) near = here(p[i - 2] + ((p[i] - p[i - 2]) * k) / n, p[i - 1] + ((p[i + 1] - p[i - 1]) * k) / n).length > 0; }
  if (!near) return [p];
  const out: number[][] = []; let run: number[] | undefined;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2], az = p[i - 1], ux = p[i] - ax, uz = p[i + 1] - az, n = Math.max(1, Math.ceil(Math.hypot(ux, uz) / 2));
    for (let k = 0; k < n; k++) {
      const a = [ax + (ux * k) / n, az + (uz * k) / n], b = [ax + (ux * (k + 1)) / n, az + (uz * (k + 1)) / n];
      if (carried(a[0], a[1], b[0], b[1], foot)) { run = undefined; continue; }
      if (run) run.push(b[0], b[1]); else out.push(run = [...a, ...b]);
    }
  }
  return out;
}
