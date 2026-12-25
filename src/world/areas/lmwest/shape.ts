/** The shape of Holmenkollbakken's slope and stands in the frame of KOLLEN (plan.ts), for the model and for the land under it alike. No graphics. */

/** Straight lines between [x, y] pairs in order of x. */
export const along = (table: readonly (readonly [number, number])[]) => (x: number): number => {
  let i = 1; while (i < table.length - 1 && table[i][0] < x) i++;
  const [x0, y0] = table[i - 1], [x1, y1] = table[i]; return y0 + (y1 - y0) * Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
};
/** The knoll and the slope under it to the outrun. */
export const LAND = along([
  [107.5, 370.5], [112, 369.7], [116, 368.9], [120, 367.8], [124, 366.6], [128, 365.2], [132, 363.6], [136, 362], [140, 360], [144, 358], [148, 355.8], [152, 353.6], [156, 351.3], [160, 348.7], [164, 346.3], [168, 343.7],
  [172, 341], [176, 338.2], [184, 332.5], [192, 326.9], [200, 321.2], [208, 315.7], [216, 310.6], [224, 305.9], [232, 301.8], [240, 298.6], [248, 296], [256, 294.2], [264, 293], [272, 292.4], [288, 293], [296, 294.4],
  [304, 296.7], [312, 299.6], [320, 303], [328, 306.3], [336, 309.7], [344, 312.6], [352, 316.1], [360, 319.3], [368, 321.8], [374, 323.2],
]);
/** Half the width of the slope between its boards. */
export const HALF = along([[107.5, 4.6], [160, 12.2], [190, 13.4], [288, 13.4], [359, 9.6], [374, 9.6]]);
/** The upper stands: how high they are at the boards, and how far from the middle they reach. They rise to the sides. */
const EDGE = along([[160, 347.8], [164, 345.4], [172, 340.4], [180, 335.4], [188, 329.6], [196, 324.1], [204, 318.9], [212, 313.1], [220, 308.6], [228, 303.8], [236, 301.2], [242, 298.6]]);
export const REACH = along([[160, 21], [170, 37], [218, 47.5], [241, 15]]);
export const STAND = (u: number, w: number): number => EDGE(u) + ((w - 16) / 16) * 6.3;
/** The bowl round the outrun: rings about a point on the other side of the slope, `off` from its middle, from `from` to `to` out, `up` higher for each metre. */
export const BOWL = { u: 262, off: 38, from: 58, to: 98, y: 300.8, up: 0.49 } as const;
export const bowlAt = (r: number): number => BOWL.y + (r - BOWL.from) * BOWL.up;
/** Whether the rows of a ring reach a spot, `w` metres to the side: they end at the boards, and uphill at a slanting line. */
export const inBowl = (u: number, w: number): boolean => w > HALF(u) + 0.7 && u > 245 - (w - 15) * 0.62;
/** The bent house of the press lies below the rows on the right side. */
export const PRESS = { from: 73, to: 80, floor: 306, roof: 312.5 } as const;
/** How high the bowl is at a spot, if that is in it. */
export function bowl(u: number, v: number): number | undefined {
  const w = Math.abs(v), r = Math.hypot(u - BOWL.u, w + BOWL.off); if (!inBowl(u, w) || r > BOWL.to) return undefined;
  return v > 0 ? (r > BOWL.from ? bowlAt(r) : undefined) : r > PRESS.to ? bowlAt(r) : r > PRESS.from ? PRESS.floor : undefined;
}
