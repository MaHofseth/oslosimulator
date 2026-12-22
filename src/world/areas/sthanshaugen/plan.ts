import type { Spot } from '../gronland/kit';

/**
 * St. Hanshaugen: the park on its hill, Vår Frelsers gravlund below it, Gamle Aker kirke on Telthusbakken and Alexander Kiellands plass.
 * Every place here is OpenStreetMap's, as data/raw/tiles has it; heights of the ground are the map's. Where things stand that the map
 * does not have, such as the statues, it is told by the park's description on Wikipedia (no.wikipedia.org, St. Hanshaugen park).
 */
/** What it covers, x0, z0, x1, z1: from the cemetery up to the north end of the park, and from Ullevålsveien to Alexander Kiellands plass. */
export const BOX = [590, -1260, 1310, -95] as const;
export const MIDDLE = [800, -800] as const;

/** The map's houses drawn here instead, each by a spot inside its outline: Tårnhuset on the hill, the synagogue in Bergstien, Markus kirke in Ullevålsveien and Gamle Aker kirke. */
export const TARNHUSET: Spot = [747, -1024], SYNAGOGE: Spot = [855, -814], MARKUS: Spot = [648, -605], AKER: Spot = [1070, -580];
export const OWN: readonly Spot[] = [TARNHUSET, SYNAGOGE, MARKUS, AKER];

/** The park (way 3426697). */
export const PARK: readonly Spot[] = [[655.4, -721.5], [659.7, -717.3], [662.5, -713], [664.6, -707.7], [666.1, -700.7], [668.4, -694.6], [671.6, -694.9], [697.7, -696.8], [701.7, -698.1], [706.4, -700.3], [794.9, -843.2], [815.7, -889.2], [833.8, -940.4], [899.1, -1116.8], [901.4, -1148.9], [905.5, -1194.6], [905, -1199.4], [878.9, -1251.6], [871, -1252.5], [865.8, -1257.7], [861.3, -1252.8], [849.1, -1240], [823.6, -1212], [775.9, -1159.3], [729.7, -1109.3], [634.5, -1006.3], [630.7, -1001.7], [627.6, -993.8], [624, -985], [616.6, -966.9], [612.2, -947.6], [611.5, -944.1], [610.1, -937.7], [608.8, -933.8], [604.8, -927.1], [600.6, -896.4], [600.5, -895.6], [598.8, -895.7], [595, -863.7], [593.4, -844.3], [591.7, -821.9], [591.5, -813.6], [591.6, -806.9], [593.7, -799.4], [601.6, -777.7], [605.5, -769.9], [613.3, -760], [622.4, -751.5]];

/** A pool of water: its edge, and how many flat steps it is laid in down the slope, which runs along `fall` (a unit vector, downhill). */
export interface Basin { edge: readonly Spot[]; steps: number; fall: Spot; /** A paved walk round it, so wide, at the height of its rim. */ apron?: number }
/**
 * The basin on the top of the hill, over the reservoir of 1875 (way 111673347), with a fountain of copper petals in it; the swan pond at
 * the south end (the map's water there), and the water that runs down Alexander Kiellands plass in steps (ways 112897547, 112897556).
 */
export const POOL: Basin = { edge: [[744, -1007.3], [731, -1018.4], [710.3, -995], [723.2, -983.5]], steps: 1, fall: [1, 0], apron: 3.5 };
export const SWANS: Basin = { edge: [[662, -749.6], [664.4, -755.5], [668.7, -758.2], [676.9, -757.5], [687.8, -751.1], [693.4, -746.9], [694.4, -740.5], [694.4, -733.1], [691, -725.1], [688.7, -722.7], [685.5, -721.9], [682.5, -721.5], [679.3, -722.6], [675.3, -724], [671.2, -727.1], [665.8, -734.4], [662.2, -742.8]], steps: 1, fall: [1, 0] };
export const KIELLAND: readonly Basin[] = [
  { edge: [[1241.6, -1059.2], [1249.3, -1045.4], [1253.4, -1045.3], [1260, -1043.3], [1257.2, -1036.2], [1255.8, -1031.6], [1256.1, -1015.9], [1245.2, -1016], [1242.8, -1016], [1241.4, -1039.7]], steps: 4, fall: [0, 1] },
  { edge: [[1254.8, -1015.9], [1254.3, -1011.1], [1252.4, -1006.8], [1250.1, -1003.9], [1247.6, -1004.8], [1244.6, -1005.5], [1244.4, -1010.8], [1245.2, -1016]], steps: 1, fall: [0, 1] },
];
export const BASINS: readonly Basin[] = [POOL, SWANS, ...KIELLAND];
/** The fountain in the basin on the hill. */
export const FOUNTAIN: Spot = [727.2, -1001];

/** Flights of stone steps in the park, from one end to the other, with the number of steps OpenStreetMap counts and how wide they are. */
export const STEPS: readonly { a: Spot; b: Spot; n: number; wide: number }[] = [
  { a: [675.8, -826.4], b: [678.5, -835.3], n: 27, wide: 3 }, { a: [643.9, -836.4], b: [647.2, -845.7], n: 27, wide: 2.6 }, // up from Festplassen
  { a: [683.2, -974.9], b: [688.9, -981.1], n: 13, wide: 2.4 }, { a: [688.9, -981.1], b: [694.6, -987.5], n: 14, wide: 2.4 }, { a: [694.6, -987.5], b: [700.3, -993.8], n: 14, wide: 2.4 }, // up to the basin
  { a: [717.6, -966.9], b: [712.1, -960.3], n: 14, wide: 2.4 }, { a: [723.1, -973.2], b: [717.6, -966.9], n: 14, wide: 2.4 }, { a: [718.2, -955.2], b: [712.4, -948.7], n: 13, wide: 2.4 },
  { a: [643.7, -734.3], b: [647.8, -738.8], n: 15, wide: 2.4 }, { a: [751.4, -1018.6], b: [746.9, -1014], n: 11, wide: 1.8 }, { a: [737, -1022.7], b: [741.3, -1027.6], n: 11, wide: 1.8 },
];

/** The stage at Festplassen, on the southern slope (the roof of way 113718738), and the open place before it that it faces. */
export const STAGE: readonly Spot[] = [[688.6, -874.6], [693.8, -866.3], [703.5, -869.2], [703.1, -879], [700.9, -879.2], [698.2, -879], [696, -878.5], [693.1, -877.5]];
export const FESTPLASS: Spot = [678, -869];

/**
 * The statues, placed as the park's description has them: the lioness with her cubs north of Tårnhuset, Asbjørnsen on the slope above
 * Festplassen, the musicians at Festplassen, "Kvinne" in granite at the south gate (Knud Knudsens plass) and the swan by the pond.
 */
export type Statue = 'lioness' | 'asbjornsen' | 'musicians' | 'woman' | 'swan';
export const STATUES: readonly { kind: Statue; at: Spot; face: number }[] = [
  { kind: 'lioness', at: [741.5, -1047], face: 0.7 }, { kind: 'asbjornsen', at: [685, -893], face: 2.6 }, { kind: 'musicians', at: [669.5, -881.5], face: 0.3 },
  { kind: 'woman', at: [683, -703], face: 1.6 }, { kind: 'swan', at: [681, -741], face: 2.2 },
];

/** Vår Frelsers gravlund (way 32807655), round by its fence. */
export const CEMETERY: readonly Spot[] = [[1030.3, -515], [1031, -517], [1028.3, -525.5], [1027.3, -528.4], [1013.1, -526.9], [985.5, -528.4], [977.8, -528.6], [968.5, -528], [939.3, -515.2], [905, -503.6], [906.1, -499.2], [841.3, -475.6], [828.4, -470.4], [776.7, -439.7], [750.9, -424.5], [748.2, -418.7], [794.2, -297.6], [801, -279.9], [805.3, -268.8], [811.8, -257.7], [867.9, -159.8], [873.9, -148.4], [880.2, -133.9], [884.3, -120.7], [889.3, -98.4], [920.2, -118.7], [923.3, -122.8], [928.2, -123.9], [955.8, -137], [978.2, -143.7], [987.1, -144.9], [996.9, -144.2], [1006.7, -142.4], [1012.2, -154.9], [1015.3, -169.3], [1029.9, -247.3], [1027.7, -250.5], [1028, -254.7], [1028.5, -258.6], [1031.7, -261.1], [1034.2, -337.3], [1034.7, -402.3], [1035.1, -467], [1029.2, -467.8], [1028.4, -470.3], [1026.4, -476.9], [1034.8, -478.4], [1030.3, -515]];
/** Gravestones stand in rows along the fence, from this far inside it to that far, so many metres apart in a row and between rows. */
export const GRAVES = { from: 3.5, to: 24, along: 2.3, between: 3.2, most: 800 } as const;
/** How high the fence is, on its granite footing. */
export const FENCE = { foot: 0.45, high: 1.5, panel: 3 } as const;
