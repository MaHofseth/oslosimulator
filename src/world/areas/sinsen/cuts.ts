import type { Walls } from '../../../car/walls';
import { Deck, out, type DeckPlan, type Station } from '../../decks';

/**
 * What lies below the ground at Sinsenkrysset: lines with a floor of their own, open to the sky between walls or covered as tunnels. Between
 * the walls the floor takes the place of the land on top (land.ts), and model.ts draws walls, tunnels and portals.
 */
interface CutPlan {
  name: string;
  /** The floor along the middle. For the tram it is the height of the rails. */
  line: DeckPlan['line']; half: DeckPlan['half'];
  /** Where it is a tunnel, metres along, how wide that is to each side, and how high. */
  covered: readonly (readonly [number, number])[]; inner: number; clear: number;
  kind: 'tram' | 'road' | 'path';
}
export class Cut {
  readonly deck: Deck;
  /** Stretches open to the sky and covered ones, in order. */
  readonly parts: readonly { from: number; to: number; open: boolean; stations: readonly Station[] }[];
  constructor(readonly plan: CutPlan) {
    const deck = this.deck = new Deck({ name: plan.name, line: plan.line, half: plan.half, beam: 0 }), ends = [0, ...plan.covered.flat(), deck.length], parts: { from: number; to: number; open: boolean; stations: Station[] }[] = [];
    for (let i = 1; i < ends.length; i++) if (ends[i] - ends[i - 1] > 0.05) {
      const [from, to] = [ends[i - 1], ends[i]], between = deck.stations.filter((q) => q.s > from + 0.4 && q.s < to - 0.4);
      parts.push({ from, to, open: i % 2 === 1, stations: [deck.at(from), ...between, deck.at(to)] });
    }
    this.parts = parts;
  }
  covers(s: number): boolean { return this.plan.covered.some(([a, b]) => s > a && s < b); }
  /** The walls for the van and the walker to bump into, and the railings on top of them. `top` is the land above. */
  walls(to: Walls, owner: unknown, top: (x: number, z: number, y: number) => number): void {
    const line = (a: Station, b: Station, l: number, r: number, high: number): void => { const [ax, , az] = out(a, l), [bx, , bz] = out(b, r); to.add(owner, ax, az, bx, bz, Math.min(a.y, b.y) - 0.5, high); };
    for (const { open, stations: l } of this.parts) for (let i = 1; i < l.length; i++) for (const side of [-1, 1]) {
      const a = l[i - 1], b = l[i], w = (q: Station): number => side * (open ? (side < 0 ? q.l : q.r) : this.plan.inner);
      if (!open) { line(a, b, w(a), w(b), Math.min(a.y, b.y) + this.plan.clear); continue; }
      const up = Math.max(...[a, b].map((q) => { const [x, , z] = out(q, w(q)); return top(x, z, q.y); }));
      if (up - Math.min(a.y, b.y) > 1.2) line(a, b, w(a), w(b), up + 1.1);
    }
    // Beside and over the mouths of the tunnels.
    for (const s of this.plan.covered.flat()) {
      const q = this.deck.at(s), [x, , z] = out(q, 0), high = top(x, z, q.y) + 1.1, { inner, clear } = this.plan;
      if (q.l > inner + 0.1) { line(q, q, -q.l, -inner, high); line(q, q, inner, q.r, high); }
      const [ax, , az] = out(q, -inner), [bx, , bz] = out(q, inner); to.add(owner, ax, az, bx, bz, q.y + clear, high);
    }
  }
}

const PATH = { half: [1.9, 1.9], inner: 1.9, kind: 'path' } as const;
export const CUTS: readonly Cut[] = ([
  {
    name: 'Tram', kind: 'tram', inner: 4.35, clear: 5.55, covered: [[74.6, 99.9], [205.9, 253.6]],
    half: [[0, 3.5, 3.5], [10, 5, 5], [247.6, 5, 5], [253.6, 5.2, 6], [259.6, 5.2, 9.5], [278.6, 5, 10.5]],
    line: [[3067.28, -2024.33, 111.22], [3074.74, -2030.99, 110.9], [3088.17, -2042.97, 109.99], [3101.57, -2054.96, 108.99], [3105.87, -2059.06, 108.67], [3109.93, -2063.33, 108.38], [3113.59, -2067.86, 108.11], [3116.68, -2072.71, 107.86], [3119.1, -2077.93, 107.62], [3120.85, -2083.52, 107.4], [3121.96, -2089.21, 107.19], [3122.34, -2094.95, 107], [3121.87, -2100.64, 106.81], [3120.58, -2106.25, 106.63], [3118.6, -2111.79, 106.45], [3116.12, -2117.08, 106.28], [3113.24, -2122.2, 106.12], [3110.03, -2127.15, 105.95], [3106.58, -2132.01, 105.79], [3099.4, -2141.63, 105.47], [3095.9, -2146.56, 105.31], [3092.59, -2151.67, 105.16], [3089.61, -2157.04, 105], [3087.08, -2162.65, 104.84], [3085.14, -2168.52, 104.69], [3083.97, -2174.68, 104.55], [3083.68, -2180.9, 104.4], [3084.32, -2187.1, 104.27], [3085.88, -2193.13, 104.13], [3088.76, -2199.26, 104], [3092.52, -2203.76, 103.91], [3096.75, -2208, 103.81], [3101.2, -2212.01, 103.72], [3114.79, -2223.73, 103.5], [3122.9, -2230.9, 103.43], [3125.6, -2237, 103.4], [3127.6, -2244, 103.38], [3128.6, -2254, 103.36]],
  },
  // Both carriageways of Ring 3, under the roundabout.
  { name: 'Ring 3', kind: 'road', half: [11, 11], inner: 11, clear: 5, covered: [], line: [[3254.1, -2059.7, 111.1], [3244.8, -2067, 110.5], [3227.7, -2080.1, 109.3], [3219.2, -2087.2, 108.6], [3210.9, -2094.1, 108], [3202.2, -2101.7, 107.5], [3193.5, -2109.4, 107], [3185.1, -2117.4, 106.7], [3177.2, -2125.2, 106.8], [3169.5, -2133.5, 106.6], [3161.9, -2141.7, 106.7], [3154.1, -2150.3, 107], [3146.3, -2158.9, 107.4], [3138.7, -2167.8, 107.8], [3131.9, -2176.5, 108.3], [3125, -2185.5, 108.7], [3118.6, -2194.5, 109.1]] },
  // Cycleways: beside the tram's second tunnel, and the four into the middle of the roundabout.
  { ...PATH, name: 'Cycle tunnel', clear: 2.7, covered: [[8.1, 62]], line: [[3120.3, -2251.5, 103.55], [3118.3, -2245.9, 103.6], [3116.9, -2244.2, 103.65], [3112.7, -2240.5, 103.8], [3088.9, -2225, 104.9], [3084.7, -2221.6, 105.1], [3082.1, -2219.1, 105.25], [3079.9, -2215.9, 105.45], [3078.4, -2213.1, 105.6], [3077.1, -2209.6, 105.8], [3075.6, -2200.9, 106.2]] },
  { ...PATH, name: 'Underpass west', clear: 2.6, covered: [[9.4, 24.2]], line: [[3126.5, -2127, 110.7], [3130, -2127.6, 110.2], [3133.8, -2127.6, 109.8], [3142.3, -2126.1, 109.9], [3149.1, -2124.9, 110.1], [3154.8, -2122.5, 110.5], [3157.8, -2119.7, 110.9]] },
  { ...PATH, name: 'Underpass south', clear: 2.6, covered: [[17.2, 29.8]], line: [[3173.5, -2065, 110.5], [3175.5, -2071, 110.1], [3177, -2076, 109.8], [3176.9, -2079.6, 109.7], [3176.5, -2087.8, 109.8], [3175.6, -2094.5, 110.1], [3174.5, -2099, 110.5], [3171.5, -2105, 111]] },
  { ...PATH, name: 'Underpass east', clear: 2.6, covered: [[15.7, 28.6]], line: [[3231, -2124, 110.7], [3225, -2121, 110.1], [3219.8, -2121.2, 109.8], [3211, -2122.1, 109.9], [3202.9, -2124.4, 110.2], [3198, -2127, 110.7], [3194, -2130, 111.1]] },
  { ...PATH, name: 'Underpass north', clear: 2.6, covered: [[10.4, 24.1]], line: [[3179.2, -2172, 109.4], [3179.5, -2163.6, 109.6], [3180.3, -2155.9, 109.8], [3181.2, -2147.9, 110.2], [3183, -2143, 110.6], [3186.5, -2138, 111.1]] },
] satisfies CutPlan[]).map((p) => new Cut(p));
export const [TRAM, RING3] = CUTS;
