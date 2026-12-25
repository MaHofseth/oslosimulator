import type { DeckPlan, Spot3 } from '../../decks';

/**
 * Røa station (Arne Henriksen, 1995): two platforms in an open cutting, stairs down from the bridge over the tunnel's mouth, and a ramp along
 * each side. Everything is told in metres along the middle of the two tracks from the mouth (`s`, towards town) and to its right (`d`, south).
 * Lines and outlines are OpenStreetMap's, heights Kartverket's laser survey, the rest after photographs. No graphics.
 */

/** Halfway between the tracks, every 6 m from 8 m inside the tunnel. */
const MIDDLE: readonly (readonly [x: number, z: number])[] = [
  [-4728.11, -3161.95], [-4722.51, -3159.8], [-4716.91, -3157.65], [-4711.33, -3155.45], [-4705.75, -3153.23], [-4700.18, -3151.02], [-4694.6, -3148.81], [-4689.02, -3146.6], [-4683.43, -3144.42], [-4677.84, -3142.24], [-4672.25, -3140.07], [-4666.65, -3137.9],
  [-4661.06, -3135.73], [-4655.46, -3133.57], [-4649.86, -3131.43], [-4644.23, -3129.35], [-4638.6, -3127.28], [-4632.96, -3125.23], [-4627.31, -3123.21], [-4621.64, -3121.25], [-4615.93, -3119.4], [-4610.21, -3117.59], [-4604.49, -3115.79],
];
const FIRST = -8, EVERY = 6;
/** The way of the line at a place along it, turned gently from piece to piece. */
export function way(s: number): { x: number; z: number; dx: number; dz: number } {
  const n = MIDDLE.length, f = (s - FIRST) / EVERY, i = Math.max(0, Math.min(n - 2, Math.floor(f))), t = f - i, [a, b] = [MIDDLE[i], MIDDLE[i + 1]], dir = (k: number): [number, number] => { const p = MIDDLE[Math.max(0, k - 1)], q = MIDDLE[Math.min(n - 1, k + 1)]; return [q[0] - p[0], q[1] - p[1]]; };
  const u = dir(i), v = dir(i + 1), w = Math.max(0, Math.min(1, t)), dx = u[0] + (v[0] - u[0]) * w, dz = u[1] + (v[1] - u[1]) * w, l = Math.hypot(dx, dz);
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx: dx / l, dz: dz / l };
}
/** Where that is on the map. */
export const spot = (s: number, d: number): [x: number, z: number] => { const q = way(s); return [q.x - q.dz * d, q.z + q.dx * d]; };
/** And back again: metres along and to the right of the line. */
export function place(x: number, z: number): [s: number, d: number] { let s = 50; for (let k = 0; k < 6; k++) { const q = way(s); s += (x - q.x) * q.dx + (z - q.z) * q.dz; } const q = way(s); return [s, (z - q.z) * q.dx - (x - q.x) * q.dz]; }
export const at3 = (s: number, d: number, y: number): Spot3 => { const [x, z] = spot(s, d); return [x, z, y]; };

// ---------- heights ----------
/** The top of the rails, level through the station; the stones under them; the platforms, as high as the train's floor (METRO.rise in stops/layout.ts); and the square over the tunnel. */
export const RAILS = 143.48, STONES = RAILS - 0.28, FLOOR = RAILS + 1, SQUARE = 148.5;
const mix = (a: number, b: number, t: number): number => a + (b - a) * Math.max(0, Math.min(1, t));
/** The ramps from the square down to the platforms: along the north side and the south side. */
export const RAMPS = { north: { from: 0, to: 47, high: 148.42 }, south: { from: 0, to: 49, high: 148.28 } } as const;
export const ramp = (side: 'north' | 'south', s: number): number => { const r = RAMPS[side]; return mix(r.high, FLOOR, (s - r.from) / (r.to - r.from)); };

// ---------- lines across the station ----------
/** From the middle: the edge of a platform, its back, the back of the wall between it and the ramp, and the walls that hold the land. */
export const EDGE = 4.15, BACK = 8.1, INNER = 8.42, NORTH = 11.9, NORTH_EAST = 10.95, SOUTH = 10.85;
export const PLATFORM = { from: 7.5, to: 117 } as const;
/** Where the platforms' back is wider past the foot of the north ramp, until the wall comes close again. */
export const WIDE = { from: 47, to: 104.5 } as const;
/** The stairs from the square: two flights with a landing. [along, height] */
export const STAIR: readonly (readonly [s: number, y: number])[] = [[0.1, SQUARE], [3.4, 146.5], [4.6, 146.5], [7.45, FLOOR]];
export const STAIRS = { inner: 5, outer: BACK } as const;
/** From the foot of the south ramp up to the path along the car park. */
export const STEPS = { from: 53, to: 57.4, d: 9.6, half: 1.05, high: 146.62 } as const;
/** The way under the square's south side to the lower floor of Røa torg: from the platform to the sunken court. */
export const PASSAGE = { s: 9.2, half: 1.35, from: BACK, to: 16.6, clear: 2.35 } as const, LOW = 144.95;
/** The sunken court, and the stairs up from it: to the square with the fountain, and to the library's path. */
export const COURT = { s0: 1.4, s1: 11.9, d0: 16.6, d1: 23.4 } as const;
export const UP: readonly (readonly [s: number, d: number, y: number])[] = [[10.25, 23.3, LOW], [10.45, 24.6, LOW + 0.02], [11.2, 29.2, 147.35], [11.45, 30.7, 147.4], [12.15, 35.3, 149.95], [12.3, 36.3, 150]], UP_HALF = 1.45;
export const ASIDE: readonly (readonly [s: number, d: number, y: number])[] = [[11.8, 17.85, LOW], [12.6, 17.65, LOW + 0.02], [17.6, 16.3, 147.25], [18.6, 16.05, 147.3]], ASIDE_HALF = 1.1;

/** The wall that holds the land in the north: the top of its concrete in steps, and of the red fence on it. */
export const TERRACES: readonly (readonly [from: number, to: number, concrete: number, fence: number])[] = [[0, 19, 149.15, 150.95], [19, 31, 150.05, 151.75], [31, 44, 149.85, 151.45], [44, 53, 148.55, 150.2], [53, 76, 148.3, 149.95], [76, 84, 147.65, 149.3], [84, 104.5, 146.6, 148.25], [104.5, 117, 146.3, 147.8]];
/** How far north that wall stands. */
export const hold = (s: number): number => -(s < 50 ? NORTH : s < 52 ? mix(NORTH, NORTH_EAST, (s - 50) / 2) : s < WIDE.to ? NORTH_EAST : BACK + 0.1);
/** The coping of the lower wall between the north ramp and the platform: level by the stairs, then down in a bend, and gently on. */
export const coping = (s: number): number => (s < 7.6 ? 149.3 : s < 14 ? mix(149.3, 147.75, (1 - Math.cos((Math.PI * Math.max(0, s - 8.2)) / 5.8)) / 2) : s < 30 ? mix(147.75, 147.3, (s - 14) / 16) : mix(147.3, 145.6, (s - 30) / 17));
/** And of the south one, a parapet along the ramp. */
export const parapet = (s: number): number => (s < 7.6 ? 149.3 : ramp('south', s) + mix(1.02, 0.75, (s - 7.6) / 8));

/** The shelters: metres along, and which side of the tracks. */
export const SHELTERS: readonly { from: number; to: number; side: -1 | 1 }[] = [{ from: 32.4, to: 40.6, side: -1 }, { from: 32.4, to: 42.5, side: 1 }];

// ---------- what one walks on ----------
const plain = { foot: true, beam: 0, span: null, rails: ['none', 'none'] } as const;
const line = (from: number, to: number, d: number, y: (s: number) => number, step = 6): Spot3[] => { const n = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: n + 1 }, (_, i) => { const s = from + ((to - from) * i) / n; return at3(s, d, y(s)); }); };
const flight = (p: readonly (readonly [number, number])[], d: number): Spot3[] => p.map(([s, y]) => at3(s, d, y));
const { from: P0, to: P1 } = PLATFORM, half = (EDGE + BACK) / 2, wide = (BACK - EDGE) / 2;
export const ROA: readonly DeckPlan[] = [
  ...([[P0, WIDE.from, BACK], [WIDE.from, WIDE.to, NORTH_EAST], [WIDE.to, P1, BACK]] as const).map(([a, b, back], k): DeckPlan => ({ ...plain, name: `Røa, platform towards Østerås ${k + 1}`, line: line(a, b, -half, () => FLOOR), half: [back - half, wide] })),
  ...([[P0, RAMPS.south.to, BACK], [RAMPS.south.to, STEPS.from, SOUTH], [STEPS.from, P1, BACK]] as const).map(([a, b, back], k): DeckPlan => ({ ...plain, name: `Røa, platform towards town ${k + 1}`, line: line(a, b, half, () => FLOOR), half: [wide, back - half] })),
  { ...plain, name: 'Røa, north ramp', line: line(-0.4, 50, -(INNER + NORTH) / 2, (s) => ramp('north', s)), half: [(NORTH - INNER) / 2, (NORTH - INNER) / 2], thick: 0.3 },
  { ...plain, name: 'Røa, south ramp', line: line(-0.4, STEPS.from, (INNER + SOUTH) / 2, (s) => ramp('south', s)), half: [(SOUTH - INNER) / 2, (SOUTH - INNER) / 2], thick: 0.3, span: [PASSAGE.s - PASSAGE.half + 0.4, PASSAGE.s + PASSAGE.half + 0.4], abut: [false, false] },
  ...([-1, 1] as const).map((o): DeckPlan => ({ ...plain, name: `Røa, ${o < 0 ? 'north' : 'south'} stairs`, line: flight([[-0.4, SQUARE], ...STAIR], (o * (STAIRS.inner + STAIRS.outer)) / 2), half: [(STAIRS.outer - STAIRS.inner) / 2, (STAIRS.outer - STAIRS.inner) / 2] })),
  { ...plain, name: 'Røa, steps to the path', line: flight([[STEPS.from, FLOOR], [STEPS.to, STEPS.high], [STEPS.to + 0.7, STEPS.high]], STEPS.d), half: [STEPS.half + 0.15, STEPS.half + 0.15] },
  { ...plain, name: 'Røa, way to the court', line: [at3(PASSAGE.s, PASSAGE.from - 0.1, FLOOR), at3(PASSAGE.s, SOUTH + 0.1, FLOOR)], half: [PASSAGE.half, PASSAGE.half] },
];

// ---------- houses ----------
/** Houses of the map that are drawn here instead, by a spot inside each: Samfunnshuset, the low red one over the tunnel and the grey-blue one behind it. */
export const HOUSES = {
  samfunnshus: { p: [[-4694.6, -3128.9], [-4717.3, -3134.5], [-4721, -3119.5], [-4725.6, -3100.6], [-4703, -3095]], low: 144.9, floor: 147.25, top: 164 },
  red: { p: [[-4739, -3154.5], [-4740.7, -3154.9], [-4740.9, -3154], [-4729.9, -3151.4], [-4723.8, -3167.3], [-4729.7, -3169.8], [-4726.2, -3181], [-4732.4, -3182.4], [-4733.1, -3179.5]], low: 147.6, top: 153.05 },
  blue: { p: [[-4733.1, -3179.5], [-4744.4, -3182.2], [-4750.5, -3157.2], [-4739, -3154.5]], low: 147.6, eaves: 155.4, ridge: 158.4 },
} as const;
export const OWN: readonly (readonly [number, number])[] = [[-4711, -3115], [-4731.4, -3162.9], [-4742.1, -3166.7]];
/** The glass hall on the square: a long roof with its ridge in the middle, [along, right] of its corners, and its heights. */
export const HALL = { corners: [[-25.3, 24.5], [7.9, 20.4], [9.5, 32.2], [-24.2, 36.5]], floor: 149.6, eaves: 153.1, ridge: 157.4 } as const;
