/**
 * Landmarks of the west and north-west that are seen from the trams and the metro: Holmenkollbakken above line 1, Colosseum kino and
 * Chateau Neuf at Majorstuen, Ullevaal stadion beside its station, Holmenkollen Park Hotel over line 1, Kringkastingshuset at Marienlyst, and the tower beside Skøyen station. Outlines are OpenStreetMap's (Colosseum: way 115958003; Chateau Neuf: way 28005775; the ski jump: ways 173145217
 * and 81176911; the pitch: way 181769523; the hotel: ways 82213404 and 923828381; Kringkastingshuset: relation 8848680; the tower at Skøyen: ways 881429738 and 881429739), heights Kartverket's laser survey, and what they look like is from photographs on Wikimedia Commons.
 *
 * Each stands in a frame of its own: u runs along the building, v to the left of it, both in metres, and y is the height above the sea.
 */
export interface Site {
  id: string; /** Where u = 0, v = 0 is on the map. */ x: number; z: number; /** The way u runs, on the map. */ ux: number; uz: number; /** The ground at the doors, above the sea. */ ground: number;
  /** The middle of it in its own frame, and how far from there it is still drawn, as many times as far as an ordinary house. */ middle: readonly [u: number, v: number]; far: number;
  /** Spots inside the outlines of the map's plain houses that are left out. */ in: readonly (readonly [number, number])[];
}
const F = { x: -3551.9, z: -5175.5, ux: 0.8637, uz: 0.504 };
/** What the map has as plain houses there: the tower and its foot, the café, the way in, both upper stands, both curved ones and the judges' boxes. */
const KOLLEN_IN = ([[20, 0], [58, -9], [101, 18.5], [120, 25], [200, 30], [200, -30], [262, 40], [290, -45], [175, 38], [188, -38.6]] as const).map(([u, v]) => [F.x + F.ux * u + F.uz * v, F.z + F.uz * u - F.ux * v] as const);
/** u runs down the hill from the back of the tower, along the middle of the track. */
export const KOLLEN: Site = { id: 'holmenkollbakken', ...F, ground: 364, middle: [150, 0], far: 1.6, in: KOLLEN_IN };
/** The middle of the dome; the doors look along -v, east, and u runs north, to the right for whoever stands before them. */
export const COLOSSEUM: Site = { id: 'colosseum', x: -983, z: -1238, ux: -0.245, uz: -0.96952, ground: 45.9, middle: [0, 0], far: 1, in: [[-985, -1235]] };
/** The middle of the pitch; u runs along it, a little north of east, and v to the north-west. */
export const ULLEVAAL: Site = { id: 'ullevaal', x: 353.3, z: -3413.7, ux: 0.93934, uz: -0.34301, ground: 97.6, middle: [0, 0], far: 1.2, in: [[355.1, -3350.5], [264.8, -3344.1], [240.8, -3409.9]] };
/** The western corner; u runs along the front with the doors, which looks south-east along -v. */
export const NEUF: Site = { id: 'chateauneuf', x: -866.3, z: -1531.4, ux: 0.7826, uz: -0.6225, ground: 54, middle: [19, 19], far: 0.8, in: [[-863, -1558]] };
/** The south-west corner of the old timber house; u runs along its south front, eastwards. */
export const HOTEL: Site = { id: 'holmenkollenhotel', x: -3632.7, z: -4882.6, ux: 0.98745, uz: -0.15794, ground: 336.4, middle: [20, 70], far: 1.5, in: [[-3627, -4903.8], [-3644.7, -4979.9]] };
/** The south-west corner, under the clock's end of the roof; u runs along the side to the park, a little south of east. */
export const NRK: Site = { id: 'kringkastingshuset', x: -604.5, z: -1846, ux: 0.7593, uz: 0.6507, ground: 66, middle: [45, 52], far: 1.1, in: [[-598, -1850]] };
/** The north-west corner of the tower at Skøyen; u runs a little south of east, and v = -40 is the side towards the railway. The map has the wing only: the tower itself is missing there. */
export const TOWER: Site = { id: 'skoyentower', x: -2574.5, z: -433.4, ux: 0.9709, uz: 0.2394, ground: 3.4, middle: [0, -22], far: 1.3, in: [[-2600, -412]] };
export const SITES: readonly Site[] = [KOLLEN, COLOSSEUM, ULLEVAAL, NEUF, HOTEL, NRK, TOWER];
export const OWN = SITES.flatMap((s) => s.in);
/** The turn about the upright that lays u along the building. */
export const turnOf = (s: Site): number => Math.atan2(-s.uz, s.ux);
/** A spot of the frame on the map. */
export const onMap = (s: Site, u: number, v: number): [x: number, z: number] => [s.x + s.ux * u + s.uz * v, s.z + s.uz * u - s.ux * v];
