import type { DeckPlan } from '../../decks';

/**
 * Skøyen: the ring at the end of Bygdøy allé lies on two bridges over E18, which runs below it in an open cutting. The lines are OpenStreetMap's; the
 * edges of the bridges and all heights are from Kartverket's laser survey. How thick the bridges are and what their railings look like are guesses.
 */
/** Southwards: the side to the left is the east. The eastern one carries the ring, the way out into Bygdøy allé and a path, and is wider where they meet. */
export const WEST_BRIDGE: DeckPlan = { name: 'Skøyen, west bridge', line: [[-2299.1, 44.4, 4.88], [-2299, 54, 5.02], [-2298.8, 63.9, 5.1]], half: [4.1, 4], beam: 0.35, thick: 0.8, rails: ['bars', 'bars'] };
export const EAST_BRIDGE: DeckPlan = {
  name: 'Skøyen, east bridge', walk: true, line: [[-2269.5, 35.4, 4.74], [-2270.8, 39.4, 4.78], [-2273, 46, 4.83], [-2274.4, 52, 4.87], [-2274.2, 56, 4.9], [-2273.6, 59.5, 4.9]],
  half: [[0, 14, 9.4], [4, 12, 9.2], [7, 10.5, 9.1], [13, 9, 8.6], [17.5, 8.4, 9.6], [21, 7.8, 14.5], [25, 6.6, 18.2]], beam: 0.35, thick: 0.8, rails: ['bars', 'bars'],
};
export const SKOYEN: readonly DeckPlan[] = [WEST_BRIDGE, EAST_BRIDGE];
/** The floor of the cutting, eastwards between the two carriageways: the side to the left is the north. `SIDES` are how far off its walls stand. */
export const FLOOR = [
  [-2385, 52.7, 2.7], [-2380, 53.5, 2.6], [-2370, 54.5, 2.35], [-2360, 55.2, 2.05], [-2350, 55.8, 1.68], [-2340, 56.2, 1.22], [-2330, 56.3, 0.72], [-2320, 56.2, 0.22], [-2310, 55.75, -0.2], [-2300, 54.75, -0.47], [-2290, 53.6, -0.66], [-2281, 52.2, -0.75],
  [-2271, 50.6, -0.73], [-2261, 48.8, -0.62], [-2251, 46.6, -0.4], [-2241, 44.2, -0.05], [-2232, 41.6, 0.4], [-2222, 38.7, 0.9], [-2213, 36.2, 1.42], [-2203, 33.8, 1.9], [-2193, 31.9, 2.33], [-2186, 31.3, 2.58],
] as const;
export const SIDES = [[0, 8.5, 7.7], [118, 8.5, 7.7], [126, 7.7, 7.7], [133, 7.7, 7.5], [140, 8.5, 7.5], [202, 8.5, 7.5]] as const;
/** The floor of the cycle path's tunnel, from west to east. */
export const TUNNEL = [[-2299.3, 82.8, 1.85], [-2296.8, 83.6, 1.75], [-2281.7, 89.7, 1.45], [-2279.2, 90.8, 1.5]] as const;
/** Round the cutting and the bridges, where no sidewalks are laid. */
export const NO_WALK = [[-2387, 43], [-2340, 46], [-2305, 45], [-2304, 43], [-2282, 41], [-2279, 35], [-2257, 35], [-2240, 34], [-2214, 26.5], [-2186, 22], [-2184, 40], [-2213, 45], [-2250, 55.5], [-2265, 60.5], [-2295, 64.5], [-2342, 65.5], [-2387, 62]] as const;
