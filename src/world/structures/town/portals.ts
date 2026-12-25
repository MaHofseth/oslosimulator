/** The mouth of a tunnel: where the road goes in, which way, half its width, its height, and how far the mouth goes back into the slope. */
export interface Portal { name: string; x: number; z: number; dx: number; dz: number; half: number; y: number; deep: number }

/** Mouths of road tunnels in the town away from the lines. Written by tools/portals.mjs, which says how: do not edit. Places are OpenStreetMap's, how they look is a guess. */
export const PORTALS: readonly Portal[] = [
  { name: 'Evjetunnelen at -12007, 2641', x: -12007.4, z: 2640.7, dx: 0.671, dz: -0.742, half: 4.5, y: 7.45, deep: 30 },
  { name: 'Løkkeåstunnelen at -11476, 2583', x: -11476.1, z: 2582.9, dx: 0.845, dz: 0.534, half: 3, y: 15.92, deep: 14 },
  { name: 'Løkkeåstunnelen at -11326, 2653', x: -11325.8, z: 2653.4, dx: -0.751, dz: -0.66, half: 3, y: 6.37, deep: 5 },
  { name: 'Sandviksåstunnelen at -11247, 2782', x: -11247.4, z: 2782.1, dx: 0.567, dz: 0.824, half: 3, y: 7.69, deep: 30 },
  { name: 'Teleplanlokket at -5615, 1108', x: -5614.5, z: 1107.9, dx: 0.589, dz: 0.808, half: 3.7, y: 19.57, deep: 16 },
  { name: 'Teleplanlokket at -5608, 1106', x: -5607.6, z: 1106.4, dx: 0.468, dz: 0.884, half: 4.5, y: 18.12, deep: 10 },
  { name: 'Teleplanlokket at -5599, 1103', x: -5599, z: 1103.1, dx: 0.472, dz: 0.881, half: 3.4, y: 18.5, deep: 12 },
  { name: 'Teleplanlokket at -5594, 1102', x: -5594.3, z: 1101.8, dx: 0.51, dz: 0.86, half: 3.4, y: 20.45, deep: 17 },
  { name: 'Teleplanlokket at -5590, 1100', x: -5590.1, z: 1100.1, dx: 0.396, dz: 0.918, half: 3.4, y: 21.69, deep: 20 },
  { name: 'Teleplanlokket at -5586, 1099', x: -5585.8, z: 1098.8, dx: 0.324, dz: 0.946, half: 3.4, y: 21.12, deep: 18 },
  { name: 'Strandveitunnelen at -5188, 775', x: -5187.5, z: 775.4, dx: 0.437, dz: 0.899, half: 3, y: 23.69, deep: 25 },
  { name: 'Strandveitunnelen at -5179, 773', x: -5179, z: 773.1, dx: 0.036, dz: 0.999, half: 4.5, y: 23.53, deep: 24 },
  { name: 'Lysakerlokket at -5070, 635', x: -5069.8, z: 634.9, dx: -0.965, dz: 0.262, half: 6.7, y: 11.69, deep: 30 },
  { name: 'Lysakerlokket at -5064, 647', x: -5064.5, z: 647.1, dx: -0.966, dz: 0.259, half: 6.4, y: 12.08, deep: 30 },
  { name: 'Strandveitunnelen at -4986, 879', x: -4986.3, z: 878.9, dx: -1, dz: -0.007, half: 3, y: 10.86, deep: 22 },
  { name: 'Tunnel at 1888, -3858', x: 1887.9, z: -3858, dx: -0.817, dz: -0.577, half: 3.4, y: 125.33, deep: 23 },
  { name: 'Tåsentunnelen at 1917, -3888', x: 1917.4, z: -3887.6, dx: -0.995, dz: 0.103, half: 5.9, y: 125.85, deep: 8 },
  { name: 'Tåsentunnelen at 1918, -3878', x: 1917.6, z: -3878.3, dx: -0.997, dz: 0.072, half: 4.3, y: 125.17, deep: 19 },
  { name: 'Operatunnelen / Ekebergtunnelen at 3030, 1732', x: 3030.4, z: 1732.2, dx: -0.037, dz: 0.999, half: 3.7, y: 23.18, deep: 15 },
  { name: 'Operatunnelen / Svartdalstunnelen at 3049, 1789', x: 3049.3, z: 1789.4, dx: -0.284, dz: 0.959, half: 3.7, y: 35.82, deep: 7 },
  { name: 'Operatunnelen / Ekebergtunnelen at 3053, 1732', x: 3053.4, z: 1732.2, dx: -0.574, dz: 0.819, half: 4.5, y: 22.07, deep: 20 },
  { name: 'Operatunnelen / Svartdalstunnelen at 3060, 1793', x: 3059.8, z: 1792.7, dx: -0.284, dz: 0.959, half: 3.4, y: 37.62, deep: 6 },
  { name: 'Operatunnelen / Ekebergtunnelen at 3068, 1740', x: 3068.1, z: 1740.4, dx: -0.493, dz: 0.87, half: 6.9, y: 22.21, deep: 12 },
  { name: 'Vålerengtunnelen at 3207, 1458', x: 3206.5, z: 1457.6, dx: 0.536, dz: -0.844, half: 4.5, y: 27.41, deep: 11 },
  { name: 'Vålerengtunnelen at 3227, 1461', x: 3227.4, z: 1460.8, dx: 0.535, dz: -0.845, half: 6.9, y: 27.75, deep: 12 },
];
/** From the road to the top of a mouth, and to the top of its opening. */
export const TOP = 5.4, OPENING = 4.5;
