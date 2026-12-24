/**
 * The level crossings on Holmenkollbanen (line 1), with barriers as the trams' have (src/world/crossings.ts draws them all): the six roads
 * that cross it on the level, at Vinderen, Slemdal, Gulleråsen, Vettakollen, Skådalen and Lillevann, and the footpaths with arms of their own.
 * Places, ways and kinds are OpenStreetMap's (railway=level_crossing and crossing, crossing:barrier); no.wikipedia, "Holmenkollbanen", counts six
 * level crossings. The metro has no line signals to close them: they close while a train comes near, from either way, and stay closed while
 * it stands at a platform beside them, as the real ones do.
 */
import type { Link } from '../../map';
import type { Network } from '../../sim/network';

/** As src/world/crossings.ts has them: `of` names the keys in `closed` that close it, here the crossing's own. */
export interface MetroCrossing {
  of: readonly [string, string];
  x: number; z: number; dx: number; dz: number; w: number;
  kind: 'half' | 'double' | 'full';
  by?: readonly [x: number, z: number];
  along?: boolean;
}
const road = (name: string, x: number, z: number, dx: number, dz: number, w: number, kind: MetroCrossing['kind'], ...paths: [x: number, z: number, dx: number, dz: number][]): MetroCrossing[] => {
  const of = [name, name] as const; // one for the road and its paths, as the trams' have
  return [{ of, x, z, dx, dz, w, kind }, ...paths.map(([u, v, du, dv]): MetroCrossing => ({ of, x: u, z: v, dx: du, dz: dv, w: 2.4, kind: 'full', by: [x, z] }))];
};
/** A footpath over the line by itself. */
const path = (name: string, x: number, z: number, dx: number, dz: number): MetroCrossing[] => [{ of: [name, name], x, z, dx, dz, w: 2.4, kind: 'full' }];

export const METRO_CROSSINGS: readonly MetroCrossing[] = [
  ...path('M Steinerud', -1330.7, -2316.9, -0.96, 0.27), // the path north of Steinerud
  ...road('M Vinderen', -1304.8, -2663.8, 0.88, 0.47, 8, 'double', [-1307.4, -2657.3, 0.9, 0.43], [-1302.5, -2669.5, 0.9, 0.43]), // Rasmus Winderens vei
  ...path('M Ris', -1312.8, -3293.2, -0.56, 0.83), // the path at Ris
  ...road('M Slemdal', -1864.8, -3582.1, 0.99, -0.17, 9, 'double', [-1868.3, -3588.7, 0.89, -0.46], [-1861.5, -3576.1, -0.99, 0.17]), // Risalléen
  ...path('M Gråkammen', -1468.7, -4088.3, -0.95, -0.31), // the path at Gråkammen
  ...road('M Gulleråsen', -1760.8, -4156.9, -0.58, 0.82, 8, 'full'), // Gulleråsveien
  ...road('M Vettakollen', -1805.5, -4613.1, 1, -0.05, 7, 'full'), // Huldreveien
  ...road('M Skådalen', -2095.5, -4845.1, 0.82, -0.57, 7, 'full'), // Skådalsveien
  ...path('M Besserud', -3033.5, -4380.8, 0.55, 0.84), // the path at Besserud
  ...road('M Lillevann', -4199.7, -6911.1, -0.93, 0.37, 7, 'full'), // Rødkleivfaret
];

/** Metres from a crossing at which a train coming towards it closes it, and how far past it it is open again. */
const NEAR = 170, PAST = 25;

/** Sets `closed` for each metro crossing: closed while a train on the metro's track is near and has not yet passed it. */
export function closeMetroCrossings(network: Network, trains: readonly { link: Link; s: number }[], closed: Map<string, boolean>): void {
  const shut = new Set<string>();
  for (const { link, s } of trains) {
    if (!network.data.edges[link.edge]?.third) continue;
    const p = network.pose(link.edge, s, link.dir);
    for (const c of METRO_CROSSINGS) {
      if (shut.has(c.of[0])) continue;
      const u = c.x - p.x, v = c.z - p.z, d = Math.hypot(u, v);
      if (d < NEAR && u * p.dx + v * p.dz > -PAST) shut.add(c.of[0]);
    }
  }
  for (const c of METRO_CROSSINGS) closed.set(c.of[0], shut.has(c.of[0]));
}
