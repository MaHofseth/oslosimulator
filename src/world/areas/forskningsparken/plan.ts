import type { DeckPlan, Spot3 } from '../../decks';
import { ROUND } from './survey';

/**
 * The underground at Forskningsparken: its two tracks from Blindern to Ullevål stadion, the bridge over the tram and Problemveien, the two
 * platforms, and the smaller bridge over Tyrihansveien. Lines are those of the map, heights those of Kartverket's laser survey. No graphics.
 */

// ---------- the tracks ----------
/** Top of the rails along the middle of each track, from Ullevål stadion (east) to Blindern: the southern one, where trains leave town, and the northern one, where they come in. */
export const OUTWARD: readonly Spot3[] = [
  [209.1, -3125.8, 95.16], [201.1, -3118, 95.3], [192.8, -3109.6, 95.44], [183.6, -3100.9, 95.6], [173.7, -3092, 95.78], [164.4, -3084.4, 95.92], [155.3, -3077.2, 96.08], [144.6, -3069.3, 96.25], [131.9, -3060, 96.46],
  [50.6, -3000.5, 96.94], [37.3, -2991.2, 96.96], [22.2, -2980.6, 97], [11, -2973, 97.06], [0.6, -2966.4, 97.15], [-7.7, -2961.2, 97.25], [-17.9, -2955.1, 97.4], [-29.2, -2948.6, 97.6], [-41.5, -2942.1, 97.84],
  [-54.6, -2935.6, 98.09], [-66.2, -2930, 98.28], [-78.2, -2924.6, 98.45], [-91.8, -2918.8, 98.62], [-104, -2913.9, 98.6], [-119, -2908.6, 98.54], [-131.7, -2904.2, 98.43], [-141.8, -2901, 98.3], [-152.2, -2898, 98.08],
  [-162.2, -2895.1, 97.86], [-172.7, -2892.3, 97.62], [-183.5, -2889.6, 97.37], [-255.7, -2870.9, 96.04], [-269.7, -2867.5, 95.95], [-281.3, -2864.4, 95.89], [-291.8, -2861.3, 95.83], [-303.4, -2857.3, 95.76], [-312.5, -2853.9, 95.71],
  [-321.6, -2850.2, 95.66], [-331.3, -2845.7, 95.6], [-339.9, -2841.5, 95.54], [-349.5, -2836.4, 95.47], [-358.6, -2831.3, 95.4], [-367.9, -2825.9, 95.31], [-377.3, -2820, 95.03], [-388.1, -2813, 94.81], [-396.3, -2807.4, 94.63],
  [-410.6, -2797.4, 94.25], [-420, -2790.4, 93.98], [-427.8, -2784.6, 93.72], [-436, -2778.1, 93.4], [-444, -2771.2, 93.01], [-453.1, -2763.7, 92.53], [-460, -2757.5, 92.12], [-474.9, -2743, 91.14], [-483.1, -2734.1, 90.56],
  [-491.2, -2725, 90], [-499.8, -2714.5, 89.38], [-508.3, -2703.5, 88.75], [-514.5, -2695, 88.26], [-519.8, -2687.4, 87.84], [-530.8, -2670.1, 86.89], [-536.8, -2660.1, 86.35], [-541.9, -2650.7, 85.84], [-547.6, -2639.2, 85.21],
  [-553.9, -2625.5, 84.46], [-558.2, -2614.6, 83.86], [-561.9, -2604.8, 83.33], [-572, -2576, 81.75], [-576.9, -2562.1, 81], [-580.9, -2551.4, 80.42], [-585.2, -2540.7, 79.84], [-590.4, -2528.7, 79.21], [-595.2, -2518.1, 78.66],
  [-599.9, -2508.8, 78.16], [-605.5, -2498.2, 77.62], [-612, -2487, 77.05], [-617, -2478.9, 76.63], [-622.1, -2470.8, 76.26], [-627.6, -2462.6, 75.91], [-666.2, -2407.9, 74.81],
];
export const INWARD: readonly Spot3[] = [
  [206.3, -3128.5, 95.1], [198, -3120.4, 95.26], [189.7, -3112.3, 95.42], [180.6, -3104.1, 95.6], [170, -3095, 95.79], [161.2, -3087.5, 95.95], [152.4, -3080.7, 96.09], [142, -3072.9, 96.25], [129.1, -3063.5, 96.45],
  [47.6, -3003.9, 96.95], [34.5, -2994.6, 96.98], [19.6, -2984.1, 97.02], [7.8, -2976.2, 97.08], [-2.1, -2970, 97.17], [-10.1, -2965.1, 97.27], [-21.5, -2958.4, 97.44], [-31.6, -2952.6, 97.62], [-43.1, -2946.4, 97.84],
  [-56.5, -2939.7, 98.09], [-68.1, -2934, 98.29], [-80.4, -2928.6, 98.46], [-94.1, -2922.9, 98.59], [-105.5, -2918.5, 98.62], [-121, -2912.8, 98.56], [-133.2, -2908.6, 98.51], [-143, -2905.5, 98.32], [-153.8, -2902.3, 98.1],
  [-163.9, -2899.5, 97.87], [-174, -2896.8, 97.63], [-185.1, -2893.9, 97.36], [-256.9, -2875.5, 96.08], [-271, -2871.9, 95.97], [-282.5, -2868.9, 95.9], [-293.3, -2865.7, 95.83], [-304.9, -2861.7, 95.76], [-314.4, -2858, 95.7],
  [-323.6, -2854.1, 95.65], [-333.8, -2849.5, 95.59], [-342.6, -2844.9, 95.52], [-351.6, -2840, 95.45], [-361.3, -2834.5, 95.36], [-370.2, -2829.2, 95.24], [-380, -2823.2, 94.97], [-390.8, -2816.2, 94.74], [-399.4, -2810.4, 94.55],
  [-413.5, -2800.6, 94.17], [-422.7, -2793.7, 93.91], [-430.6, -2787.7, 93.64], [-439, -2780.9, 93.32], [-446.8, -2774.4, 92.97], [-455.5, -2767, 92.5], [-462.6, -2760.7, 92.09], [-477.8, -2746.3, 91.12], [-486.4, -2736.9, 90.53],
  [-494.6, -2727.6, 89.98], [-503.2, -2717.1, 89.37], [-512, -2706.2, 88.75], [-518.4, -2697.4, 88.26], [-523.8, -2690, 87.86], [-528.9, -2682.6, 87.45], [-534.9, -2673.3, 86.96], [-541, -2662.9, 86.42], [-546.1, -2653.3, 85.91],
  [-552.1, -2641, 85.26], [-558.3, -2627.1, 84.5], [-562.6, -2616.3, 83.89], [-566.6, -2605.9, 83.31], [-576.7, -2577.1, 81.71], [-581.5, -2563.9, 80.97], [-585.2, -2553.8, 80.41], [-589.8, -2542, 79.76], [-594.3, -2530.9, 79.17],
  [-599.4, -2520.4, 78.61], [-604.5, -2510.4, 78.1], [-610.2, -2499.8, 77.55], [-616.4, -2488.9, 77], [-626.6, -2472.7, 76.24], [-631.8, -2464.9, 75.91], [-668.9, -2411.9, 74.79],
];
/** Halfway between the two. */
export const MIDDLE: readonly Spot3[] = OUTWARD.map(([x, z, y]) => { const [u, v, w] = nearest(INWARD, x, z); return [(x + u) / 2, (z + v) / 2, (y + w) / 2]; });

export interface Place { /** Metres along, and to the right of the line. */ s: number; side: number; /** The spot on the line, with its height, and how far off it is. */ x: number; z: number; y: number; d: number; dx: number; dz: number }
/** The nearest place on a line. */
export function along(l: readonly Spot3[], x: number, z: number): Place {
  let best: Place | undefined, s = 0;
  for (let i = 1; i < l.length; i++) {
    const [ax, az, ay] = l[i - 1], [bx, bz, by] = l[i], ux = bx - ax, uz = bz - az, n = Math.hypot(ux, uz), t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (n * n))), px = ax + ux * t, pz = az + uz * t, d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { s: s + n * t, side: d * (ux * (z - az) > uz * (x - ax) ? 1 : -1), x: px, z: pz, y: ay + (by - ay) * t, d, dx: ux / n, dz: uz / n };
    s += n;
  }
  return best!;
}
function nearest(l: readonly Spot3[], x: number, z: number): Spot3 { const p = along(l, x, z); return [p.x, p.z, p.y]; }
/** A line beside another one, `off` metres to its right and `up` above it, between the places nearest to two points. */
export function beside(l: readonly Spot3[], off: number, up: number, from: readonly [number, number], to: readonly [number, number]): Spot3[] {
  const a = along(l, ...from), b = along(l, ...to), out: Spot3[] = [[a.x - a.dz * off, a.z + a.dx * off, a.y + up]]; let s = 0;
  for (let i = 1; i + 1 < l.length; i++) {
    s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    if (s < a.s + 3 || s > b.s - 3) continue;
    const dx = l[i + 1][0] - l[i - 1][0], dz = l[i + 1][1] - l[i - 1][1], n = Math.hypot(dx, dz);
    out.push([l[i][0] - (dz / n) * off, l[i][1] + (dx / n) * off, l[i][2] + up]);
  }
  return [...out, [b.x - b.dz * off, b.z + b.dx * off, b.y + up]];
}

// ---------- the street under the bridge ----------
/** The middle of the two tram tracks, at the height of their rails, towards Gaustadalléen. Offsets from it say where everything along the street is. */
export const STREET: readonly Spot3[] = [
  [-334.23, -2755.7, 92.09], [-342.05, -2763.44, 91.5], [-350.4, -2772.05, 90.85], [-358.71, -2780.71, 90.27], [-367, -2789.39, 89.78], [-375.28, -2798.07, 89.41], [-383.58, -2806.74, 89.12],
  [-391.88, -2815.4, 88.88], [-400.19, -2824.06, 88.68], [-408.5, -2832.71, 88.48], [-416.81, -2841.36, 88.3], [-425.09, -2850.06, 88.12], [-433.46, -2858.65, 87.99],
];
/** Where the tracks go on from there. The land as surveyed lies over the rails for the first metres. */
export const ONWARD: readonly Spot3[] = [STREET[STREET.length - 1], [-436.39, -2861.38, 87.955], [-439.51, -2863.93, 87.93], [-444.38, -2867.56, 87.92], [-449.6, -2870.85, 87.945], [-453.29, -2872.84, 87.985]];
/** Brick walls on both sides: left of the line the one with the stairs and the kiosk, right of it the long one beside the road. */
export const LEFT = -8.9, RIGHT = 13.8;
/** Metres along the street between which the left wall stands. Off it the land slopes down to the path by itself. */
export const WALLED: readonly [number, number] = [57, 107];

// ---------- decks ----------
/** From a track's middle to the edge of its platform, how wide that is, and how high above the rails. */
export const EDGE = 1.7, WIDE = 3.8, HIGH = 1.05;
/** The bed under the rails, and how thick the bridge is under it: a trough, whose platforms are the high girders on both sides (a guess after photos). */
export const BED = 0.22, THICK = 0.46;
/** Where a line crosses the two walls of the street, in metres along it: from the one beside the road to the one with the stairs, and `more` beyond both. */
function span(l: readonly Spot3[], more: number): [number, number] {
  const hit = (wall: number): number => {
    let was: number | undefined;
    for (let s = 0, i = 1; i < l.length; i++) {
      const [ax, az] = l[i - 1], [bx, bz] = l[i], n = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < n; t += 0.25) { const v = along(STREET, ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n).side - wall; if (was !== undefined && v < 0 !== was < 0) return s + t; was = v; }
      s += n;
    }
    throw new Error('The bridge does not cross the street');
  };
  return [hit(RIGHT) - more, hit(LEFT) + more];
}
const P1 = [[-353.2, -2840.7], [-448, -2775.8]] as const, P2 = [[-347.2, -2833.5], [-440.5, -2771.8]] as const;
/** A line beside platform 1 (the northern one, towards town) or 2, `out` metres from its middle away from the tracks. */
export const aside = (n: 1 | 2, out = 0, up = 0): Spot3[] => (n === 1 ? beside(INWARD, EDGE + WIDE / 2 + out, HIGH + up, ...P1) : beside(OUTWARD, -EDGE - WIDE / 2 - out, HIGH + up, ...P2));
/** A piece of that, between two places in metres along the platform. */
function piece(n: 1 | 2, out: number, up: number, from: number, to: number): Spot3[] {
  const l = aside(n), at = (s: number): Spot3 => { let i = 1, t = s; for (; i < l.length - 1; i++) { const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (t <= d) break; t -= d; } const [a, b] = [l[i - 1], l[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = t / d, o = (n === 1 ? out : -out) / d; return [a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) * o, a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) * o, a[2] + (b[2] - a[2]) * u + up]; };
  const n2 = Math.max(1, Math.round((to - from) / 8)); return Array.from({ length: n2 + 1 }, (_, i) => at(from + ((to - from) * i) / n2));
}
/** The bed of the tracks on the bridge, a little into the land at both ends. */
const ACROSS = beside(MIDDLE, 0, -BED, [-352, -2838], [-432, -2784]);
export const CROSSING: DeckPlan = { name: 'Forskningsparken, tracks', foot: true, line: ACROSS, half: [3.75, 3.75], beam: 0, thick: THICK, span: span(ACROSS, 1.2), rails: ['none', 'none'] };
const plain = { foot: true, half: [WIDE / 2, WIDE / 2], beam: 0, thick: THICK + BED + HIGH, rails: ['none', 'none'] } as const;
export const PLATFORMS: readonly DeckPlan[] = ([1, 2] as const).map((n) => { const line = aside(n); return { ...plain, name: `Forskningsparken, platform ${n}`, line, span: span(line, 2.2) }; });
/** Where the stairs come up beside each platform, in metres along it: there is a landing, and a gap in the fence. */
export const GAPS: Record<1 | 2, readonly [number, number]> = { 1: [66.6, 70.2], 2: [60.4, 63.6] };
const LANDING: Record<1 | 2, readonly [from: number, to: number]> = { 1: [1.85, 5.6], 2: [1.85, 5.1] };
export const LANDINGS: readonly DeckPlan[] = ([1, 2] as const).map((n) => { const [a, b] = LANDING[n]; return { name: `Landing by platform ${n}`, foot: true, line: piece(n, (a + b) / 2, 0, ...GAPS[n]), half: [(b - a) / 2, (b - a) / 2], beam: 0, span: null, rails: ['none', 'none'] }; });
/** What keeps people from stepping off the back of the platforms. */
export const FENCES: readonly DeckPlan[] = ([1, 2] as const).flatMap((n) => { const [a, b] = GAPS[n]; return [[0.1, a], [b, n === 1 ? 115.2 : 111.6]].map(([from, to], i): DeckPlan => ({ name: `Fence ${i + 1} of platform ${n}`, foot: true, line: piece(n, WIDE / 2 - 0.12, 0, from, to), half: [0.05, 0.05], beam: 0, span: null, rails: ['bars', 'none'] })); });
/** The white roofs over those who wait: metres along the platform, and how high above it. */
export const SHELTERS: Record<1 | 2, readonly [number, number]> = { 1: [53.4, 75.6], 2: [51.6, 71.8] }, ROOF = 3.6;
export const ROOFS: readonly DeckPlan[] = ([1, 2] as const).map((n) => ({ name: `Roof of platform ${n}`, foot: true, line: piece(n, 0, ROOF, ...SHELTERS[n]), half: [1.85, 1.85], beam: 0, thick: 0.15, rails: ['none', 'none'] }));

/** Stairs, as slopes for whoever walks: from the path up beside platform 1 in two flights, and from the other side of the bridge to platform 2. [along the street, aside, height] */
const street = (...p: (readonly [s: number, side: number, y: number])[]): Spot3[] => p.map(([s, side, y]) => { const i = Math.min(STREET.length - 2, Math.floor(s / 12)), a = STREET[i], b = STREET[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = s; for (let k = 0; k < i; k++) t -= Math.hypot(STREET[k + 1][0] - STREET[k][0], STREET[k + 1][1] - STREET[k][1]); return [a[0] + ((b[0] - a[0]) * t - (b[1] - a[1]) * side) / d, a[1] + ((b[1] - a[1]) * t + (b[0] - a[0]) * side) / d, y]; });
const flight = (name: string, line: readonly Spot3[]): DeckPlan => ({ name, foot: true, line, half: [1.1, 1.1], beam: 0, span: null, rails: ['none', 'none'] });
export const STAIRS: readonly DeckPlan[] = [
  flight('Stairs north', street([106.6, -10.2, 88.68], [105.6, -10.2, 88.75], [102.6, -10.2, 89.95], [101, -10.2, 90.05], [95, -10.2, 92.55], [92.2, -10.2, 92.6])),
  flight('Stairs north, upper', [[-405.9, -2816.4, 92.6], [-408.3, -2814.4, 92.65], [-411, -2812.3, 94], [-412, -2811.6, 94.1], [-414.4, -2809.8, 95.3], [-415.6, -2808.8, 95.33]]),
  flight('Stairs south', street([57, -10.2, 89.47], [58, -10.2, 89.5], [63.2, -10.2, 91.3], [64.6, -10.2, 91.4], [69.7, -10.2, 93.5], [72, -10.2, 93.55])),
  flight('Stairs south, upper', [[-390.2, -2799.9, 93.55], [-392.4, -2799.5, 93.6], [-396.9, -2797.9, 95.5], [-398.6, -2797.3, 95.55]]),
];
/** The level place at their foot, on the street's side of the slope. */
export const COURT: readonly Spot3[] = street([50.6, -9.15, 89.69], [53.8, -9.15, 89.57], [57.02, -9.15, 89.47]);
/** Along the wall beside the road there is no room for a pavement. */
export const NO_WALK: [number, number][] = [[0, 12.7], [71, 12.7], [143, 12.7], [143, 19], [71, 19], [0, 19]].map(([s, o]) => { const [x, z] = street([s, o, 0])[0]; return [x, z]; });
/** The bridge over Tyrihansveien, towards Ullevål stadion. */
export const SMALL: DeckPlan = { name: 'Underground over Tyrihansveien', foot: true, line: beside(MIDDLE, 0, -BED, [-103.9, -2916], [-118.6, -2910.5]), half: [4.2, 4.2], beam: 0.3, thick: 0.85, rails: ['bars', 'bars'] };
/** Elsewhere one can walk on the ballast too. */
const BEDS: readonly DeckPlan[] = ([[[205, -3126], [-103.9, -2916]], [[-118.6, -2910.5], [-321, -2852]], [[-459, -2762], [-660, -2413]]] as const).map(([a, b], i) => ({ name: `Underground ${i + 1}`, foot: true, line: beside(MIDDLE, 0, -BED, a, b), half: [3.7, 3.7], beam: 0, span: null, rails: ['none', 'none'] }));
export const FORSKNINGSPARKEN: readonly DeckPlan[] = [CROSSING, ...PLATFORMS, ...LANDINGS, ...FENCES, ...ROOFS, ...STAIRS, SMALL, ...BEDS];

// ---------- the land along the tracks ----------
const round = ROUND.trim().split(/\s+/).map((v) => 100 + Number(v) / 100), WEST = -210, NORTH = -3020, ROW = 22, ROWS = round.length / ROW;
/**
 * Towards Blindern and Ullevål stadion the map's land goes over the tracks here and there, as nobody has measured it so far from the tram. It is
 * lowered to just under the ballast there, on the map's grid of 10 m; `h` are the heights of a chunk whose corner is at (x0, z0). Round
 * Tyrihansveien the land is as surveyed, for there the street goes down under the tracks.
 */
export function shelve(h: Float32Array, n: number, x0: number, z0: number, size: number): void {
  const step = size / n;
  if (x0 > 240 || x0 + size < -700 || z0 > -2380 || z0 + size < -3160) return;
  for (let b = 0, k = 0; b <= n; b++) for (let a = 0; a <= n; a++, k++) {
    const x = x0 + a * step, z = z0 + b * step, i = Math.round((x - WEST) / 10), j = Math.round((z - NORTH) / 10), edge = Math.min(i, j, ROW - 1 - i, ROWS - 1 - j);
    if (edge > 0) h[k] += (round[j * ROW + i] - h[k]) * Math.min(1, edge / 4);
    if (x > 240 || x < -700 || z > -2380 || z < -3160 || (Math.abs(along(STREET, x, z).side) < 45 && x > -460 && x < -320)) continue;
    const p = along(MIDDLE, x, z), low = p.y - 0.75;
    if (p.d < 34 && h[k] > low) h[k] += (low - h[k]) * Math.min(1, (34 - p.d) / 20);
  }
}
/** No trees on the tracks, nor right beside them. */
export const swept = (x: number, z: number): boolean => x > -700 && x < 240 && z > -3160 && z < -2380 && along(MIDDLE, x, z).d < 7;
