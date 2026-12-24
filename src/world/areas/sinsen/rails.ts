import type { Spot3 } from '../../decks';

/** x, z and the height of the rails: the map's tracks, 0.28 m over the bed in Kartverket's terrain model, evened out. From north to south. */
export const RAILWAY: readonly (readonly Spot3[])[] = [
  [[2996.1, -2269, 109.3], [2999.3, -2255, 109.23], [3002.9, -2239.4, 109.14], [3006.5, -2223.8, 109.03], [3010.1, -2208.2, 108.92], [3013.3, -2193.7, 108.81], [3016.7, -2178.6, 108.69], [3020.2, -2163, 108.51], [3023.8, -2147.4, 108.25], [3027.3, -2132.3, 107.97], [3030.9, -2116.7, 107.65], [3034.4, -2101.2, 107.31], [3038, -2085.6, 107], [3041.6, -2070, 106.7], [3045.2, -2054.4, 106.53], [3048.2, -2041.5, 106.43]],
  [[2991.7, -2268.3, 109.34], [2995.3, -2252.7, 109.3], [2998.9, -2237.1, 109.24], [3002.5, -2221.5, 109.15], [3006, -2205.9, 109.01], [3009.4, -2191, 108.87], [3012.7, -2176.4, 108.73], [3016.2, -2160.8, 108.53], [3019.8, -2145.2, 108.26], [3023.3, -2129.6, 107.94], [3026.6, -2115.9, 107.64], [3030.2, -2100.3, 107.36], [3033.7, -2084.7, 107.05], [3037.3, -2069.1, 106.73], [3040.9, -2053.5, 106.53], [3043.7, -2041.3, 106.41]],
  [[2986.8, -2269.1, 109.36], [2992.1, -2245.7, 109.29], [2995.6, -2230.1, 109.16], [2999.2, -2214.5, 108.98], [3002.6, -2199.5, 108.82], [3005.7, -2185.2, 108.66], [3009.2, -2169.6, 108.47], [3012.7, -2154, 108.25], [3016.1, -2138.3, 107.99], [3019.4, -2124, 107.69], [3022.7, -2109.1, 107.4], [3026.2, -2093.5, 107.12], [3029.7, -2077.9, 106.85], [3033.3, -2062.3, 106.59], [3036.8, -2046.7, 106.45], [3038.1, -2040.8, 106.39]],
];
/** Lower down, as far as the land is cut out for it. */
export const UNDERGROUND: readonly (readonly Spot3[])[] = [
  [[3000.5, -2149.3, 102.41], [3004.2, -2133.7, 102.29], [3007.8, -2118.2, 102.12], [3011.1, -2104.1, 101.9], [3014.8, -2088.5, 101.69], [3018.4, -2072.9, 101.48], [3022.1, -2057.4, 101.3], [3025.7, -2041.8, 101.19]],
  [[2996.8, -2111.8, 101.87], [3000.3, -2096.6, 101.77], [3003.8, -2081, 101.61], [3007.4, -2065.4, 101.39], [3010.9, -2049.8, 101.25], [3012.9, -2041, 101.17]],
];
/** Whether a place lies in the hill just behind the portal where one of these ends, some metres before OSM's tunnel begins (railway.ts): there the land stands over the track. */
export function behind(x: number, z: number): boolean {
  return UNDERGROUND.some((l) => { const [a, b] = [l[l.length - 2], l[l.length - 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d, s = (x - b[0]) * ux + (z - b[1]) * uz; return s > -1 && s < 30 && Math.abs((z - b[1]) * ux - (x - b[0]) * uz) < 2.5; });
}
const BOX = [2984, -2272, 3052, -2038];
/** Whether a place is so near one of these tracks that nothing can grow there. */
export function besideRails(x: number, z: number, room = 4): boolean {
  if (x < BOX[0] - room || x > BOX[2] + room || z < BOX[1] - room || z > BOX[3] + room) return false;
  return [...RAILWAY, ...UNDERGROUND].some((p) => p.some((b, i) => {
    if (!i) return false;
    const a = p[i - 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)));
    return Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z) < room;
  }));
}
