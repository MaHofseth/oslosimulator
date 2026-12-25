import type { Spot } from '../gronland/kit';

/**
 * Enerhaugen with its five blocks, St. Hallvard kirke and the steps up to it, and what people know Grønland by besides Politihuset and the church
 * (areas/gronland/): the three mosques, Olympen, the upper floors of the station house, and the square with its planters and lamps.
 * Every place here is OpenStreetMap's (ODbL). Heights are from Kartverket's models of the ground and of what stands on it (dtm1 and dom1, December 2026, CC BY 4.0).
 */
export const MIDDLE = [2200, 680] as const;
/** What it covers, x0, z0, x1, z1. */
export const BOX = [1820, 390, 2600, 910] as const;

/** One of the five blocks: a spot in it, its height to the edge of the roof, its storeys, and the corners of the tower of stairs at its end, that stands higher and wider than the rest. */
export interface Block { at: Spot; h: number; storeys: number; head?: readonly Spot[] }
export const BLOCKS: readonly Block[] = [
  { at: [2295, 700], h: 43.7, storeys: 14, head: [[2301.7, 677.3], [2314.2, 682.5], [2308.7, 695.8], [2296.2, 690.4]] }, // Enerhauggata 7
  { at: [2230, 675], h: 35.3, storeys: 12, head: [[2250.2, 653.4], [2257.8, 659.9], [2254.2, 664.1], [2246.6, 657.6]] }, // 5
  { at: [2225, 618], h: 35.3, storeys: 12, head: [[2241.2, 597.4], [2248.8, 603.8], [2245.3, 608.1], [2237.7, 601.7]] }, // 3
  { at: [2244, 576], h: 15.8, storeys: 5 }, // 1
  { at: [2378, 517], h: 42.2, storeys: 14, head: [[2358.5, 535.4], [2367.3, 542.8], [2370.2, 539.4], [2361.4, 532]] }, // Smedgata 34
];
/** How much higher than the roof the towers of stairs go. */
export const HEAD = 2.8;

/** St. Hallvard kirke with the convent (1966): a square house of dark brick round a round church. */
export const HALLVARD = { at: [2300, 640] as Spot, h: 10.4, drum: { r: 7.5, up: 2.4 } } as const;
/** The mosque in Åkebergveien (1995): a front of blue tiles between two minarets, whose middles these are, from left to right as seen from the street, and a dome behind. */
export const TILED = { at: [2577, 886] as Spot, h: 13.8, front: [[2564.1, 884.6], [2581.5, 897.6]] as readonly [Spot, Spot], minarets: [[2566.4, 886.9], [2578.7, 896.6]] as readonly Spot[], tall: 32.5, dome: { at: [2577.2, 884.6] as Spot, r: 4.6, top: 20.3 } } as const;
/** The mosque on the corner of Tøyenbekken and Rubina Ranas gate, with a round minaret on the corner. */
export const CORNER = { at: [1932, 732] as Spot, h: 10.7, ridge: 14.4, minaret: [1917.4, 745.2] as Spot, tall: 21.6 } as const;
/** The mosque in Motzfeldts gate: pale walls over a foot of dark granite, and a low round tower. */
export const PALE = { at: [2005, 425] as Spot, h: 12.6, tower: [1990.8, 451.8] as Spot, tall: 16.8 } as const;
/** Olympen in Grønlandsleiret 15, by the two ends of its front. */
export const OLYMPEN = { at: [2035, 700] as Spot, h: 10.6, front: [[2030.7, 690.5], [2042.3, 695.8]] as readonly [Spot, Spot] } as const;
/** The upper floors of the station house at Grønlands torg, drawn back from the edge of the two that the map has: its outline is the map's. */
export const STATION = { at: [1848, 640] as Spot, low: 8.5, top: 19.4, back: 2.2 } as const;

/** The map's houses drawn here instead, each by a spot inside its outline. The station house stays on the map, as the way down to the T-bane goes in through it. */
export const OWN: readonly Spot[] = [...BLOCKS.map((b) => b.at), HALLVARD.at, TILED.at, CORNER.at, PALE.at, OLYMPEN.at];

/** Steps out of doors that rise by half a metre or more, by their middle line, and how wide they are. */
export const STEPS: readonly { l: readonly Spot[]; w: number }[] = [
  { l: [[2236.3, 646.2], [2241.4, 647.3], [2252.1, 648.3]], w: 2.2 }, { l: [[2201.3, 631.3], [2209.3, 639], [2210.7, 641.5], [2212.3, 642.6], [2214.7, 642.1], [2217.6, 640.7], [2222, 640.8]], w: 2.2 }, // up between the blocks from Platous gate to Enerhauggata
  { l: [[2216.8, 571.7], [2213.5, 574.5], [2206.2, 575.8], [2201.1, 574.7], [2196.3, 572.1]], w: 2.6 }, // Gartnerløkka
  { l: [[2264.8, 565.4], [2259.1, 560.6]], w: 2 }, { l: [[2256.1, 558.1], [2250.1, 553]], w: 2 }, { l: [[2298.3, 518.7], [2308.6, 526.9], [2322.4, 532.6]], w: 2.2 }, { l: [[2296.3, 553.9], [2298.5, 556.9]], w: 2 }, { l: [[2268.1, 642.5], [2275.7, 638.6]], w: 2 },
  { l: [[2398.1, 621.5], [2392.5, 618.1]], w: 2 },
];

/** Grønlands torg: planters of red granite with benches along them, each from one end to the other, the lamps over the square, and the dancer of bronze at the end of Smalgangen (places of the furniture judged from photographs). */
export const SQUARE = {
  at: [1900, 648] as Spot,
  planters: [[[1889.6, 645.2], [1897, 647.7]], [[1900.6, 648.9], [1908, 651.4]], [[1911.6, 652.6], [1919, 655.1]], [[1886.2, 652.6], [1892.6, 654.8]], [[1899.4, 657], [1905.8, 659.2]]] as readonly (readonly [Spot, Spot])[],
  lamps: [[1882.4, 645.3], [1898.4, 654], [1911.2, 657.4], [1923.4, 659], [1874.8, 663], [1846.3, 674.6], [1834.6, 679]] as readonly Spot[],
  dancer: [1856, 667.5] as Spot,
} as const;
