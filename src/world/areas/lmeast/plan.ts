/**
 * Buildings one knows the town by, seen from the lines in the centre and to the east of it: Tollboden, Havnelageret,
 * Trefoldighetskirken, Jakob kirke, Sofienberg kirke, the house of the supreme court, VG-huset, the hotel by the opera and Clarion
 * Hotel Oslo, Torshov, Grefsen, Iladalen, Manglerud, Lambertseter and Bøler kirke, Økernsenteret, the silos of the mill at Bjølsen, and
 * the old grain silos at Grünerløkka and Sinsen. Outlines are OpenStreetMap's, heights Kartverket's laser survey, and what they look like is
 * from photographs on Wikimedia Commons and Panoramax.
 *
 * Each stands in a frame of its own: u along the building and v to the left of that, both in metres.
 */
import type { Site } from '../churches/plan';

/** The front with the clock is the short side at the end of u, towards the harbour. */
export const TOLLBODEN: Site = { id: 'tollboden', x: 1197.6, z: 1017.64, ux: 0.8913, uz: 0.4535, ground: 2.6, in: [1198.4, 1020] };
/** u runs north-east, along the water, which is on the side of -v. */
export const HAVNELAGERET: Site = { id: 'havnelageret', x: 1057.31, z: 1230.22, ux: 0.7174, uz: -0.6967, ground: 2.7, in: [1059, 1202] };
/** u runs east from the front at Akersgata; the middle of the dome is at u = -2. */
export const TREFOLDIGHET: Site = { id: 'trefoldighetskirken', x: 962.66, z: 193.25, ux: 0.9968, uz: -0.0799, ground: 23.3, in: [962.8, 193.5] };
export const JAKOB: Site = { id: 'jakob-kirke', x: 1470.63, z: 45.29, ux: 0.7809, uz: -0.6246, ground: 11.7, in: [1470.7, 44.6] };
/** v runs along the rows of silos, to the tower with the lifts. */
export const SILO: Site = { id: 'silo-lokka', x: 1442.14, z: -507.34, ux: 0.9001, uz: 0.4356, ground: 10.6, in: [1442.2, -507.3] };
/** u runs along the house to the east-south-east; the front with the columns is on the side of +v. */
export const HOYESTERETT: Site = { id: 'hoyesterett', x: 918.66, z: 443.74, ux: 0.8721, uz: 0.4893, ground: 16.7, in: [918.6, 443.5] };
/** The ridge runs along v, and the front is at the end of -v. */
export const MANGLERUD: Site = { id: 'manglerud-kirke', x: 4621.08, z: 2467.38, ux: 0.7885, uz: -0.6151, ground: 135.5, in: [4623.6, 2466.9] };
/** The silos are at u = -17 to 5 and the granary with its gable from there to u = 61. */
export const SINSEN: Site = { id: 'sinsen-silo', x: 3024.36, z: -1832.53, ux: 0.5294, uz: 0.8484, ground: 102.8, in: [3016.8, -1838.5] };
/** The front with the tower is at the end of -u, and +v is the side to the west. It stands 1.6 m lower than it should: the map's ground is without the mound it has. */
export const SOFIENBERG: Site = { id: 'sofienberg-kirke', x: 2134.26, z: -435.84, ux: 0.4921, uz: -0.8705, ground: 24.6, in: [2132.8, -438] };
/** The ends with the balconies are at -u, towards the opera, and the lower house with the round end lies on the side of +v. */
export const HOTEL: Site = { id: 'hotell-opera', x: 1427.81, z: 976.68, ux: 0.43459, uz: -0.90063, ground: 4.9, in: [1428.7, 977.7] };
/** u runs north, to the bell tower, and the rooms of the parish are on the side of +v, down the hill. */
export const LAMBERTSETER: Site = { id: 'lambertseter-kirke', x: 4793.05, z: 5393.29, ux: 0.0909, uz: -0.9959, ground: 160.5, in: [4793.4, 5393.7] };
/** The silos of the mill: v runs along the rows, from the street down to the river. Its ground is the street's; the map's falls away behind it. */
export const BJOLSEN: Site = { id: 'bjolsen-molle', x: 2233.66, z: -2334.05, ux: 0.4944, uz: -0.8692, ground: 80, in: [2233.7, -2334] };
/** The front with the cross is at the end of -v, and the wing for the parish on the side of +u. */
export const TORSHOV: Site = { id: 'torshov-kirke', x: 2544.62, z: -2223.92, ux: 0.813, uz: 0.5823, ground: 91.8, in: [2538.8, -2239.5] };
/** u runs east along the ridge, from the tower to the choir, and v to the north. */
export const GREFSEN: Site = { id: 'grefsen-kirke', x: 2868.47, z: -3978.82, ux: 1, uz: -0.0042, ground: 183.4, in: [2868.5, -3978.8] };
/** u runs east from the front, and v to the north: the tower is at the corner of -u and -v, and the wings are on the side of +v. */
export const ILADALEN: Site = { id: 'iladalen-kirke', x: 1395.95, z: -1596.11, ux: 0.9987, uz: 0.0515, ground: 47, in: [1396, -1596.1] };
/** u runs along the bar by the road, which is on the side of -v, from the church to the hall. Its ground is the yard's. */
export const BOLERK: Site = { id: 'boler-kirke', x: 6274.11, z: 3984.17, ux: 0.5431, uz: -0.8397, ground: 148.1, in: [6257.3, 3995.4] };
/** u runs east and v north; the frame is that of the low houses, and the tower stands at u -14 to 5, v -6 to 37. */
export const OKERN: Site = { id: 'okernsenteret', x: 4275.9, z: -1082.14, ux: 1, uz: 0.0023, ground: 94.2, in: [4270, -1100] };
/** u runs along the block, with the street and the trams on the side of +v. */
export const CLARION: Site = { id: 'clarion-hotel', x: 1622.44, z: 1202.89, ux: 0.9003, uz: 0.4354, ground: 3.6, in: [1622.4, 1195.7] };
/** u runs up Akersgata, which is on the side of -v; the side street is on that of -u and falls towards +v. */
export const VG: Site = { id: 'vg-huset', x: 858.77, z: 348.11, ux: 0.4928, uz: -0.8702, ground: 14.7, in: [858.8, 348.1] };
export const SITES: readonly Site[] = [TOLLBODEN, HAVNELAGERET, TREFOLDIGHET, JAKOB, SILO, HOYESTERETT, MANGLERUD, SINSEN, SOFIENBERG, HOTEL, LAMBERTSETER, BJOLSEN, TORSHOV, GREFSEN, ILADALEN, BOLERK, OKERN, CLARION, VG];
/** The map has the granary at Sinsen, the tower of Sofienberg kirke, the lower house by the hotel and the tower of Lambertseter kirke as houses of their own, and the silos at Bjølsen as three. The low houses of Økernsenteret are taken away by metro/lids.ts. */
export const OWN: readonly (readonly [number, number])[] = [...SITES.map((s) => s.in), [3040.3, -1803.2], [2121.9, -421.9], [1370, 997.8], [4800.8, 5366.5], [2244.4, -2349.9], [2249, -2361]];
