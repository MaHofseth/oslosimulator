/**
 * The metro's station houses in the open east of the centre: Helsfyr (the round house in the west and the low one in the east), Brynseng
 * (the house on the bridge, its lift and its stairs), Manglerud (the brick house on the lid over the tracks), the walls of the cutting at Oppsal,
 * the house on the bridge at Bøler, the brick house on its floor over the tracks at Linderud, the columns under Europaveien at Ryen and the long roof at Mortensrud. Outlines are OpenStreetMap's (ways 95118512, 1581803250, 93605934,
 * 870974478, 113281370, 1030903314, 120105916, 120166514, 120233912, 123383805 and 123209146), heights Kartverket's laser survey, and what they look like is from photographs on Wikimedia Commons and Panoramax. No graphics.
 *
 * Each stands in a frame of its own: u to the right as seen from its front, v in from the front, both in metres, y above the sea.
 */
import type { DeckPlan } from '../../decks';

export type P2 = [u: number, v: number];
export interface Site {
  id: string; /** Where u = 0, v = 0 is on the map. */ x: number; z: number; /** The way u runs on the map. */ ux: number; uz: number;
  /** The street or floor at its doors, above the sea. */ ground: number;
  /** Spots inside the houses of the map that it takes the place of. */ in: readonly (readonly [x: number, z: number])[];
}
export const HELSFYR: Site = { id: 'helsfyr-vest', x: 4001.6, z: 604, ux: -0.9165, uz: 0.4, ground: 81, in: [[4001.6, 604], [3991.8, 610]] };
export const HELSFYR_EAST: Site = { id: 'helsfyr-ost', x: 4120, z: 657, ux: 0.932, uz: 0.3625, ground: 81.15, in: [[4125, 658]] };
export const BRYNSENG: Site = { id: 'brynseng', x: 4755, z: 1030, ux: 1, uz: 0, ground: 90, in: [[4762, 1023], [4755.7, 1038.1], [4753.5, 1022]] };
export const MANGLERUD: Site = { id: 'manglerud', x: 4710, z: 2310, ux: 1, uz: 0, ground: 137.5, in: [[4708, 2311]] };
/** The walls of the cutting at the end by the kiosk over the tracks, which is one of the houses in metro/lids.ts. */
export const OPPSAL: Site = { id: 'oppsal', x: 6284, z: 2867, ux: 1, uz: 0, ground: 153.35, in: [] };
/** Under Europaveien: u runs with the track, v north. */
export const RYEN: Site = { id: 'ryen', x: 4286, z: 2545, ux: 0.9563, uz: -0.2924, ground: 125.09, in: [[4285, 2555.4]] };
/** The middle of the long roof: u runs south along it, v east to the tracks. */
export const MORTENSRUD: Site = { id: 'mortensrud', x: 5681.4, z: 7714.2, ux: 0.4087, uz: 0.9127, ground: 150.45, in: [] };
/** The house over the tracks beside Utmarkveien: u runs along that southwards, v east. */
export const BOLER: Site = { id: 'boler', x: 6550.65, z: 3822.85, ux: 0.366, uz: 0.9306, ground: 156.75, in: [[6550.65, 3822.85]] };
/** Over the tracks beside the bridge of Linderudveien: u runs along the track to that, v to the north side. The map has left the house out. */
export const LINDERUD: Site = { id: 'linderud', x: 6194.2, z: -2513.6, ux: 0.8331, uz: -0.5531, ground: 148.5, in: [] };
/** Lambertseter station, where Lambertseterveien crosses it: only stairs and ways there, and no model. u runs along the track out of town, v to the side of platform 2. */
export const LAMBERTSETER: Site = { id: 'lambertseter', x: 4605.7, z: 5015, ux: 0.3366, uz: 0.9416, ground: 156.1, in: [] };
export const SITES: readonly Site[] = [BOLER, LINDERUD, HELSFYR, HELSFYR_EAST, BRYNSENG, MANGLERUD, OPPSAL, RYEN, MORTENSRUD];
export const OWN: readonly (readonly [number, number])[] = SITES.flatMap((s) => s.in);

/** The turn about the upright that lays u along the front. */
export const turnOf = (s: Site): number => Math.atan2(-s.uz, s.ux);
/** A spot of the frame on the map, and the other way about. */
export const onMap = (s: Site, u: number, v: number): [x: number, z: number] => [s.x + s.ux * u + s.uz * v, s.z + s.uz * u - s.ux * v];
export const toFrame = (s: Site, x: number, z: number): P2 => [(x - s.x) * s.ux + (z - s.z) * s.uz, (x - s.x) * s.uz - (z - s.z) * s.ux];
/** An outline of the map in the frame, counter-clockwise as seen from above. */
export function outline(s: Site, p: readonly (readonly [number, number])[]): P2[] {
  const q = p.map(([x, z]) => toFrame(s, x, z)), area = q.reduce((t, [u, v], i) => { const [a, b] = q[(i + 1) % q.length]; return t + u * b - a * v; }, 0);
  return area < 0 ? q.reverse() : q;
}

/** Stations whose platforms have the grey roofs on arms of steel, and the blue sheds: see canopy.ts. */
export const VEE: ReadonlySet<string> = new Set(['Hellerud', 'Skøyenåsen', 'Oppsal', 'Skullerud', 'Risløkka']), BLUE: ReadonlySet<string> = new Set(['Brynseng']);
/** Whether a platform lies under a roof all along that is modelled as a building: the one into town at Mortensrud, by a spot on its track. */
export const roofed = (name: string, at: { x: number; z: number }): boolean => name === 'Mortensrud' && toFrame(MORTENSRUD, at.x, at.z)[1] < 9;

/** The yellow of the fences on the bridge at Brynseng. */
export const YELLOW: readonly [number, number, number] = [216, 165, 32];
/** The pale railings at Ryen. */
export const CREAM: readonly [number, number, number] = [204, 199, 182];
/** The black of the railings at Bøler. */
const INK: readonly [number, number, number] = [58, 62, 66];
const lam = (u: number, v: number, y: number): [number, number, number] => [...onMap(LAMBERTSETER, u, v), y];
const lin = (u: number, v: number, y: number): [number, number, number] => [...onMap(LINDERUD, u, v), y];
const bol = (u: number, v: number, y: number): [number, number, number] => [...onMap(BOLER, u, v), y];
/**
 * What the survey of the metro's footbridges (metro/bridges/survey.ts) does not know of these: at Brynseng the ramp comes down to the southern
 * platform, the bridge is as wide as the map's outline of it, and the lift, the stairs and the eastern arm open on to it. By the way's number.
 */
export const DRESS: Readonly<Record<number, Partial<DeckPlan>>> = {
  113281406: {
    line: [[4703.8, 1046.75, 85.76], [4718, 1048.15, 87.5], [4732.8, 1049.65, 89.5], [4738, 1049.85, 90.15], [4740.2, 1049.6, 90.2], [4744.4, 1049.1, 90.2], [4746.7, 1048.2, 90.2], [4748.9, 1047.2, 90.2], [4750.5, 1045.6, 90.2], [4751.5, 1043.7, 90.2], [4752.1, 1041.3, 90.2], [4752.3, 1038, 90.2], [4752.7, 1031.5, 90.2], [4753.3, 1025, 90.2], [4753.9, 1015.9, 90.05]],
    half: [[0, 1.45, 1.45], [38, 1.45, 1.45], [42.5, 1.8, 2.5], [49, 2.1, 2.5], [53, 2.1, 1.9], [80, 2.1, 1.9]], span: [12, 66.5], solid: [[0, 12]], tint: YELLOW, abut: [true, false],
    openings: [[1, 41, 51.5], [0, 54.2, 56.4], [1, 53.2, 57.2]], piers: [{ s: 19, at: [0], size: [1.2, 0.5] }, { s: 28, at: [0], size: [1.2, 0.5] }, { s: 37, at: [0], size: [1.4, 0.6] }, { s: 55.6, at: [0], size: [3, 1.2] }],
  },
  155228111: { half: [[0, 2, 2], [8, 2.3, 2.3], [38, 2.3, 2.3], [50, 1.7, 1.7]], tint: YELLOW, openings: [[0, 0, 4.5], [1, 0, 5.2]], piers: [{ s: 20.6, at: [-0.9, 0.9], size: 0.32 }] },
  // Ryen: level with the land at its southern end, with the ramp down to the platform into town along the back of that.
  311439591: {
    line: [[4346, 2536.4, 129], [4345.6, 2535, 129], [4341.5, 2521.6, 128.97], [4340.2, 2520.1, 128.95], [4339, 2519.4, 128.92], [4337.5, 2519.2, 128.8], [4322, 2524.1, 126.95], [4307, 2528.8, 125.12]],
    half: [1.25, 1.25], span: [0, 38], solid: [[38, 52]], tint: CREAM, abut: [true, false], piers: [{ s: 5.4, at: [-0.85, 0.85], size: 0.17 }, { s: 13.9, at: [-0.85, 0.85], size: 0.17 }, { s: 27, at: [0], size: [1.5, 0.35] }, { s: 34, at: [0], size: [1.5, 0.35] }],
  },
  // Bøler: the floor in front of the house, open to the ramps, the stairs and the ways past the house; and the pavement of Utmarkveien and the edge of its bridge, open to those; no railing stands between that and the roadway.
  334490952: { line: [bol(-14.4, 7.9, 156.75), bol(14.4, 7.9, 156.75)], half: [2.15, 2.15], span: [0.7, 28.1], tint: INK, abut: [false, false], shut: [true, true], openings: [[0, 0.35, 3.15], [0, 25.65, 28.45], [1, 0, 28.8]] },
  133895155: { openings: [[0, 28, 57.4], [1, 0, 120]] }, 133895153: { openings: [[1, 0, 120]] }, 68192377: { openings: [[0, 42.2, 71.4]] },
  // Lambertseter: where the stairs and the way down behind the platform join the footbridges.
  554317295: { openings: [[1, 43.3, 45.35]] }, 24214775: { openings: [[1, 44.95, 47]] }, 24161442: { openings: [[1, 18.1, 20.15], [0, 40, 41.95]] },
  // Linderud: no parapet between Linderudveien and the floor in front of the house.
  784305328: { openings: [[1, 18, 53.5]] },
  // Manglerud: the stairs from the platform into town and the ramp from the other come on to the way over the tracks.
  120105877: { openings: [[0, 18.2, 20.4], [0, 35.4, 39.2]], abut: [false, false] },
};

const STAIR = { foot: true, stepped: true, thick: 0.34, beam: 0.16, half: [1, 1], rails: ['wall', 'wall'], abut: [false, false] } as const;
/** The feet of the stairs stand where the game's land comes down to them, a little higher or nearer the track than in the survey where its banks are steeper.
 * Stairs at Brynseng with sides of concrete, on the lines the map has them (ways 155228110, 155228115, 555566509 and 555566510): from the middle platform to the bridge, and from Østensjøveien up to it both ways. */
export const FLIGHTS: readonly DeckPlan[] = [
  { ...STAIR, name: 'Stairs from the platform at Brynseng', line: [[4738.95, 1036.85, 85.52], [4749.6, 1037.87, 90.2], [4750.6, 1037.96, 90.2]], openings: [[0, 10.9, 11.8], [1, 10.9, 11.8]] },
  { ...STAIR, name: 'Stairs from the street to the bridge at Brynseng, east', line: [[4769.2, 1052.4, 85.4], [4760.1, 1051.85, 88], [4757.9, 1051.35, 88], [4753.3, 1051, 90.18], [4747.2, 1050.5, 90.2]], openings: [[0, 8.9, 11.6], [1, 17, 22.5]], piers: [{ s: 10.2, at: [-0.5, 0.5], size: 0.16 }, { s: 16.5, at: [-0.5, 0.5], size: 0.16 }] },
  { ...STAIR, name: 'Stairs from the street to the bridge at Brynseng, west', line: [[4747.5, 1054.35, 84.75], [4757.7, 1053.3, 88], [4759.8, 1053.2, 88]], openings: [[0, 11.2, 14]], shut: [false, true] },
  { ...STAIR, name: 'Stairs from the platform into town at Manglerud', half: [1.05, 1.05], line: [[4722.2, 2293.22, 131.83], [4716.73, 2297.09, 134.6], [4715.41, 2297.97, 134.6], [4711.25, 2300.75, 137.5], [4709, 2302.5, 137.5]], piers: [{ s: 7.4, at: [-0.6, 0.6], size: 0.15 }] },
  {
    ...STAIR, stepped: undefined, name: 'The ramp from the platform out of town at Manglerud', half: [1.35, 1.35], rails: ['bars', 'bars'], thick: 0.42, line: [[4762.2, 2275.7, 131.72], [4742.4, 2295.1, 134.5], [4723.4, 2313.8, 137.48], [4720.7, 2316.5, 137.5]], span: [14, 58], solid: [[0, 14]],
    piers: [{ s: 21, at: [0], size: [1.6, 0.35] }, { s: 30, at: [0], size: [1.6, 0.35] }, { s: 39, at: [0], size: [1.6, 0.35] }, { s: 48, at: [0], size: [1.6, 0.35] }, { s: 55, at: [0], size: [1.6, 0.35] }],
  },
  // Under the ends of the roof at Mortensrud, between its posts, up to the ways over the tracks (ways 174689437 and 174689439).
  { ...STAIR, name: 'Stairs from the platform at Mortensrud, south', half: [1.6, 1.6], line: [[5700.1, 7756, 150.45], [5704.3, 7765.3, 154.5], [5705.1, 7767.1, 154.52]] },
  { ...STAIR, name: 'Stairs from the platform at Mortensrud, north', half: [1.6, 1.6], line: [[5662.9, 7673.1, 150.45], [5658.2, 7662.9, 155.35], [5657.3, 7661, 155.4]] },
  // At Oppsal up behind the platforms on both sides, in three flights each (ways 120166525, 1206493464, 1206493462, 120166539, 1206493478 and 1206493476).
  { ...STAIR, name: 'Stairs from the platform into town at Oppsal', half: [0.95, 0.95], rails: ['wall', 'bars'], line: [[6283.75, 2857.1, 153.75], [6285.6, 2858.8, 154.82], [6286.3, 2859.4, 154.82], [6288.7, 2861.6, 156.3], [6289.5, 2862.4, 156.3], [6291.7, 2864.4, 157.72], [6293, 2865.6, 157.75]], solid: [[0, 13.5]], openings: [[0, 12, 13.6]] },
  { ...STAIR, name: 'Stairs from the platform out of town at Oppsal', half: [0.95, 0.95], rails: ['bars', 'wall'], line: [[6270.1, 2869, 153.35], [6273.1, 2871.9, 154.7], [6273.7, 2872.5, 154.7], [6276.3, 2875, 156.05], [6276.9, 2875.5, 156.05], [6279.2, 2877.8, 157.32], [6280.4, 2878.9, 157.35]], solid: [[0, 14.3]], openings: [[1, 12.7, 14.4]] },
  // Bøler: past the house at both ends and along the back of it to the pavement, down under the roof at each end, and the ramps that go out east and turn.
  ...[-1, 1].flatMap((k): DeckPlan[] => {
    const side = k < 0 ? 'north' : 'south', out = k < 0 ? 11.5 : 8.7, turn = [[35.6, 154.4], [36.7, 154.38]] as const, all = { foot: true, abut: [false, false], tint: INK } as const;
    const past: [number, number, number][] = [bol(12.75 * k, 5.8, 156.75), bol(12.75 * k, -5.6, 156.9), bol(12.75 * k, -out, 156.9)];
    return [
      { ...all, name: `The way past the house at Bøler, ${side}`, half: [1.65, 1.65], thick: 0.5, beam: 0.3, rails: ['bars', 'bars'], line: past, openings: [[k < 0 ? 0 : 1, 11.6, 18]] },
      { ...all, name: `Stairs from the platform at Bøler, ${side}`, stepped: true, half: [1.05, 1.05], thick: 0.34, beam: 0.12, rails: ['bars', 'bars'], line: [bol(9.92 * k, -5.2, 152.24), bol(9.92 * k, 4.6, 156.75), bol(9.92 * k, 5.85, 156.75)] },
      {
        ...all, name: `The ramp to the platform at Bøler, ${side}`, half: [1.3, 1.3], thick: 0.45, beam: 0.25, rails: ['bars', 'bars'], span: [0, 44], solid: [[44, 57]], openings: [[k < 0 ? 0 : 1, 54, 58]],
        line: [bol(12.6 * k, 9.95, 156.75), bol(12.6 * k, 13, 156.4), ...turn.map(([v, y]) => bol(12.6 * k, v, y)), bol(11.9 * k, 37.4, 154.38), bol(10.2 * k, 37.4, 154.38), bol(9.5 * k, 36.7, 154.38), bol(9.5 * k, 35.6, 154.36), bol(9.5 * k, 14.2, k < 0 ? 152.02 : 152.4)],
        piers: [{ s: 7, at: [0], size: [1.6, 0.4] }, { s: 15, at: [0], size: [1.6, 0.4] }, { s: 23, at: [0], size: [1.6, 0.4] }, { s: 29.4, at: [0], size: [0.4, 2.2] }, { s: 37, at: [0], size: [1.6, 0.4] }],
      },
    ];
  }),
  // Lambertseter: the steel stairs from the path behind platform 1 to Lambertseterveien (way 508157541), the stairs from that platform to the footbridge out of
  // town (way 554317298), and the way down behind platform 2 from the same bridge (way 508157544). That one really goes on under the road; there the game's
  // bridge has its wall, so it turns down to the platform in front of it.
  { ...STAIR, name: 'Stairs up to Lambertseterveien at Lambertseter', half: [0.95, 0.95], thick: 0.2, beam: 0.08, rails: ['bars', 'bars'], line: [lam(-17.2, -15.2, 158.3), lam(-8.3, -15.3, 161.47), lam(-5.7, -15.33, 161.49)] },
  { ...STAIR, name: 'Stairs from the platform into town at Lambertseter', rails: ['bars', 'bars'], line: [lam(46.2, -9.6, 156.1), lam(46.2, -13.3, 157.98), lam(46.2, -16.55, 158)], thick: 0.5, solid: [[0, 7]], openings: [[1, 4.85, 6.95]], shut: [false, true] },
  { ...STAIR, name: 'Stairs up to the footbridge at Lambertseter', rails: ['bars', 'bars'], line: [lam(45.2, -15.5, 158), lam(44.2, -15.5, 158.02), lam(37.7, -15.5, 160.33), lam(34.75, -15.5, 160.35)], thick: 0.5, solid: [[0, 10.5]] },
  { ...STAIR, name: 'The ramp behind platform 2 at Lambertseter', half: [0.95, 0.95], thick: 0.4, rails: ['bars', 'bars'], stepped: false, line: [lam(32.35, 6.3, 160.08), lam(30.4, 6.3, 160.05), lam(13.3, 6.3, 157.76), lam(11.25, 6.3, 157.75)], openings: [[0, 19.2, 21.1]], shut: [false, true], piers: [4.5, 9.5, 14.5, 20.1].map((s) => ({ s, at: [0], size: 0.24 })) },
  { ...STAIR, name: 'Stairs from platform 2 at Lambertseter', half: [0.9, 0.9], rails: ['bars', 'bars'], line: [lam(12.25, 2.8, 156.12), lam(12.25, 5.3, 157.74), lam(12.25, 5.5, 157.75)], solid: [[0, 2.8]], thick: 1.8 },
  // Linderud: the floor the house stands on, from the front over the way in to the bridge and out to the banks, and the stairs from both platforms beside
  // the house (ways 123209119 and 123209120). They start a little nearer the track than the map has them,
  // where the game's bank leaves room, and count as solid all through, so that no sign or lamp of the platform stands inside them.
  { foot: true, abut: [false, false], name: 'The floor at Linderud', half: [13.2, 13.2], thick: 1.1, beam: 0.05, rails: ['none', 'none'], line: [lin(23.96, 0, 148.5), lin(47.3, 0, 148.46), lin(48.15, 0, 148.36)] },
  ...[-1, 1].map((k): DeckPlan => ({ ...STAIR, name: `Stairs from the platform at Linderud, ${k < 0 ? 'south' : 'north'}`, half: [1, 1], thick: 3.4, rails: ['bars', 'bars'], line: [lin(6.4, 5.9 * k, 142.7), lin(10.4, 6.6 * k, 144.1), lin(22.9, 8.5 * k, 148.48), lin(24, 8.6 * k, 148.5)], solid: [[0, 18]] })),
  { foot: true, abut: [false, false], name: 'The floor behind the house at Bøler', half: [[0, 2.7, 2.6], [22.3, 1.6, 1.2]], thick: 0.5, beam: 0.05, rails: ['none', 'none'], line: [bol(-11.15, -8.3, 156.88), bol(11.15, -7.1, 156.88)] },
];
