/**
 * Steps and raised paving that areas draw on top of the terrain, which knows nothing of them: whoever walks or drives there
 * stands on them, step by step. Plain numbers in map metres, so the game and the tests can ask without any graphics.
 */
import { inside } from './index2d';
import { FLIGHTS as JERNBANETORGET, LANDINGS as UPPER } from './jernbanetorget/steps';

export type Spot2 = readonly [number, number];
/** A flight of `n` steps between two edges, each from left to right: `foot`, whose first step rises from y0, and `head` at y1. */
export interface Flight { foot: readonly [Spot2, Spot2]; head: readonly [Spot2, Spot2]; y0: number; y1: number; n: number }
/** A level floor: corners as x, z, x, z ... */
export interface Landing { p: readonly number[]; y: number }

/** Those of Jernbanetorget, which are always there. Buildings with steps at their doors add theirs with `lay` as they are made. */
export const FLIGHTS: readonly Flight[] = [...JERNBANETORGET];
export const LANDINGS: readonly Landing[] = [...UPPER];

const CELL = 20, cells = new Map<string, (Flight | Landing)[]>(), known = new Set<string>();
const key = (i: number, j: number): string => `${i}_${j}`;
const corners = (f: Flight): number[] => [...f.foot[0], ...f.foot[1], ...f.head[1], ...f.head[0]];
const put = (o: Flight | Landing): void => {
  const p = 'p' in o ? o.p : corners(o), x = p.filter((_, i) => i % 2 === 0), z = p.filter((_, i) => i % 2 === 1);
  for (let i = Math.floor(Math.min(...x) / CELL); i <= Math.floor(Math.max(...x) / CELL); i++) for (let j = Math.floor(Math.min(...z) / CELL); j <= Math.floor(Math.max(...z) / CELL); j++) {
    const l = cells.get(key(i, j)); if (l) l.push(o); else cells.set(key(i, j), [o]);
  }
};
for (const o of [...FLIGHTS, ...LANDINGS]) put(o);

/** Adds flights of steps to stand on, and floors (CLEAN2). The same flight or floor, made again, is added once. */
export function lay(flights: readonly Flight[], landings: readonly Landing[] = []): void {
  for (const f of flights) { const k = corners(f).map((v) => v.toFixed(1)).join(); if (!known.has(k)) { known.add(k); put(f); } }
  for (const l of landings) { const k = `${l.y.toFixed(2)}:${l.p.map((v) => v.toFixed(1)).join()}`; if (!known.has(k)) { known.add(k); put(l); } }
}

/** CLEAN2: flights and floors drawn in a model's own frame, where u, v stands at u, -v, as the model is placed at x, z and turned. */
export function placed(at: { x: number; z: number; turn: number }, flights: readonly Flight[], landings: readonly Landing[] = []): { flights: Flight[]; landings: Landing[] } {
  const c = Math.cos(at.turn), s = Math.sin(at.turn), to = ([u, v]: Spot2): Spot2 => [at.x + u * c - v * s, at.z - u * s - v * c];
  return {
    flights: flights.map((f) => ({ ...f, foot: [to(f.foot[0]), to(f.foot[1])], head: [to(f.head[0]), to(f.head[1])] })),
    landings: landings.map((l) => ({ y: l.y, p: Array.from({ length: l.p.length / 2 }, (_, i) => to([l.p[i * 2], l.p[i * 2 + 1]])).flat() })),
  };
}

/** How far up from foot to head a place lies on a flight, 0 to 1, or nothing if it is not on it. */
export function across(f: Flight, x: number, z: number): number | undefined {
  if (!inside(x, z, corners(f))) return undefined;
  // The edge through the place, found by halving: which side of the edge at t the place is on.
  const side = (t: number): number => {
    const ax = f.foot[0][0] + (f.head[0][0] - f.foot[0][0]) * t, az = f.foot[0][1] + (f.head[0][1] - f.foot[0][1]) * t;
    const bx = f.foot[1][0] + (f.head[1][0] - f.foot[1][0]) * t, bz = f.foot[1][1] + (f.head[1][1] - f.foot[1][1]) * t;
    return (bx - ax) * (z - az) - (bz - az) * (x - ax);
  };
  let lo = 0, hi = 1; const s0 = Math.sign(side(0));
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (Math.sign(side(m)) === s0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** The tread under a place on a flight. Each step's tread lies between two edges, as drawn. */
export const tread = (f: Flight, t: number): number => f.y0 + ((Math.min(f.n - 1, Math.floor(t * f.n)) + 1) * (f.y1 - f.y0)) / f.n;

/** The height of drawn steps or paving here, if there are any: the highest, where they lie over each other. */
export function stepped(x: number, z: number): number | undefined {
  const l = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!l) return undefined;
  let best: number | undefined;
  for (const o of l) {
    const h = 'p' in o ? (inside(x, z, o.p as number[]) ? o.y : undefined) : ((t) => (t === undefined ? undefined : tread(o, t)))(across(o, x, z));
    if (h !== undefined && (best === undefined || h > best)) best = h;
  }
  return best;
}
