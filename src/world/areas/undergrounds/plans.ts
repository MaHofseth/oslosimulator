/** The ways through all stations that draw their own halls, laid once for each map. No graphics: for walkers and for the ground. */
import type { NetworkData } from '../../../map';
import { across, floor as under, gates, lay, pits, stripsOf, walls, within, type Laid, type StationPlan } from './laid';
import { PLAN as CARL_BERNERS } from './carlberners/plan';
import { PLAN as GRONLAND } from './gronland/plan';
import { PLAN as JERNBANETORGET } from './jernbanetorget/plan';
import { PLAN as TOYEN } from './toyen/plan';
import { PLAN as NATIONALTHEATRET } from './nationaltheatret/plan';
import { PLAN as STORTINGET } from './stortinget/plan';
import { PLAN as STOVNER } from './stovner/plan';

/** One line for each station: PLAN in its own plan file. */
export const PLANS: readonly StationPlan[] = [CARL_BERNERS, GRONLAND, JERNBANETORGET, NATIONALTHEATRET, STORTINGET, STOVNER, TOYEN];
const known = new WeakMap<NetworkData, Laid[]>();
let last: Laid[] = [];
export function laid(net: NetworkData): Laid[] {
  let all = known.get(net); if (!all) known.set(net, (all = PLANS.filter((p) => net.stops.some((s) => s.name === p.station && net.edges[s.edge].third)).map((p) => lay(net, p))));
  return (last = all);
}
/** Whether a place is in one of them on the map laid last, deep as it may be. */
export const deep = (x: number, z: number): boolean => last.some((u) => within(u, x, z));
/** The floor under somebody at about height y in any of them. */
export function floor(all: readonly Laid[], x: number, z: number, y: number): number | undefined { for (const u of all) { const h = under(u, x, z, y); if (h !== undefined) return h; } return undefined; }
/** What stops people, and what stops cars only. */
export const barriers = (all: readonly Laid[]): { walls: ReturnType<typeof walls>; gates: ReturnType<typeof gates> } => ({ walls: all.flatMap(walls), gates: all.flatMap(gates) });

/** Doorways that lead down from houses: the middle of the sill, half the width, and how far up. The walls of the house are left open there (buildings.ts). */
export interface Doorway { x: number; z: number; y: number; half: number; high: number; /** Out of the house. */ nx: number; nz: number }
/**
 * Passages so close under the street that the foundations of houses would come down into them: the four corners of a leg, and its lowest
 * floor and highest ceiling. Houses leave out what lies in them (buildings.ts and doorways.ts).
 */
export interface Burrow { q: { x: number; z: number }[]; low: number; high: number }
export const BURROWS: readonly Burrow[] = PLANS.flatMap((p) => {
  const all = stripsOf(p), top = Math.min(Infinity, ...all.flatMap((s) => (s.mouth ? [s.mouth.lip, s.mouth.street] : []))) - 2.5;
  return all.flatMap((s) => s.legs.flatMap((l, i) => {
    // Sloping ones in pieces, so that no more is cut than the passage takes.
    const n = Math.max(1, Math.ceil(Math.abs(l.b.y - l.a.y) / 0.5)), h = s.wide / 2;
    return Array.from({ length: n }, (_, k): Burrow => { const a = across(s, i, k / n, h), b = across(s, i, k / n, -h), c = across(s, i, (k + 1) / n, -h), d = across(s, i, (k + 1) / n, h); return { q: [a, b, c, d], low: Math.min(a.y, c.y) - 0.05, high: Math.max(a.y, c.y) + s.high + 0.05 }; }).filter((b) => b.high > top);
  }));
});

/** Where the ways are open to the street, in pieces with four corners: areas that pave the ground leave it open there. */
export const PITS: readonly [x: number, z: number][][] = PLANS.flatMap((p) => pits(stripsOf(p)));
export const DOORWAYS: readonly Doorway[] = PLANS.flatMap((p) => p.strips.flatMap((s) => { if (s.mouth?.kind !== 'house') return []; const [x, z, y] = s.path[s.path.length - 1], [u, v] = s.path[s.path.length - 2], l = Math.hypot(x - u, z - v); return [{ x, z, y, half: s.wide / 2, high: s.high, nx: (x - u) / l, nz: (z - v) / l }]; }));
