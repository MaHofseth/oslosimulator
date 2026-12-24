import type { Spot } from './plan';

/*
 * What lies in Frognerparken beside its axis, in x and z: the old farm, the pavilion, the playgrounds, the baths, the stadium and the tennis courts.
 * Outlines are OpenStreetMap's (ODbL), heights Kartverket's laser survey (CC BY 4.0), what cannot be read there is marked (A) for assumed. No graphics.
 */

/** A box along (ux, uz) from `o`: s along it, d to the right of it. `y` is the ground, `eaves` and `ridge` are over the sea. */
export interface Wing { name: string; o: Spot; ux: number; uz: number; s: Spot; d: Spot; eaves: number; ridge: number; across?: boolean; /** Rows of windows, as heights over the sea. */ rows: readonly number[] }
const wing = (name: string, o: Spot, to: Spot, s: Spot, d: Spot, eaves: number, ridge: number, rows: readonly number[], across = false): Wing => { const l = Math.hypot(to[0] - o[0], to[1] - o[1]); return { name, o, ux: (to[0] - o[0]) / l, uz: (to[1] - o[1]) / l, s, d, eaves, ridge, rows, across }; };
/** Frogner hovedgård, the old farm, with its ridge turret. s runs along the garden front towards the east, d towards the yard. */
export const FARM = { main: wing('main', [-1396.5, -658.9], [-1371.8, -647.3], [-27.3, 27.3], [-5.2, 5.2], 46.3, 50.7, []), ground: 40.2, turret: 58.4 };
/** The farm's other houses round the yard, white under red tiles. */
export const WINGS: readonly Wing[] = [
  wing('west', [-1416.4, -650.1], [-1426.7, -628.4], [0, 32], [0, 11.8], 44.3, 47, [41.2]),
  wing('south', [-1447.4, -611.3], [-1399.7, -589.9], [0, 52.2], [-17, 0], 44.2, 47.1, [41.4]),
  wing('east', [-1403.3, -610.1], [-1390.5, -638.4], [-10, 31], [0, 12.5], 44.2, 47.4, [41.2]),
  wing('stairs', [-1403.3, -610.1], [-1390.5, -638.4], [4.5, 24], [12, 21.5], 43.7, 46.9, [38.6, 41.4], true),
  wing('cottage', [-1368.7, -634.3], [-1351.4, -626.8], [0, 18.8], [0, 9.6], 40.2, 43.1, [37.4]),
  wing('stable', [-1374.2, -602.5], [-1364.2, -598], [0, 11], [-18.7, 0], 39.4, 42.9, [36.7], true),
];
/** The round bed with a fountain in the yard. */
export const YARD: Spot = [-1410.9, -627.6];
export const PAVILION = { at: [-1280.6, -525] as Spot, room: 3.3, ring: 5 };
/** The café by the ponds, a wooden house (A). */
export const CAFE = wing('cafe', [-1345.7, -711.6], [-1337.8, -723.5], [0, 14.3], [0, 8.6], 41.2, 44.2, [38.6]);
export const SHED = wing('shed', [-1327.5, -710.7], [-1318.8, -704.3], [0, 10.8], [-6.6, 0], 40, 41.8, [38]);

/** The castle of the playground Frognerborgen: its towers, and how high they are (A). */
export const CASTLE: readonly { at: Spot; r: number; h: number }[] = [
  { at: [-1198.9, -652.6], r: 1.35, h: 8.6 }, { at: [-1187.1, -642.1], r: 1.35, h: 6.6 }, { at: [-1198.4, -638.3], r: 1.35, h: 8.6 }, { at: [-1201.3, -640.9], r: 1.35, h: 6.8 }, { at: [-1205.7, -645], r: 0.9, h: 5.4 }, { at: [-1193.2, -633.8], r: 0.9, h: 5.4 },
];
export const CASTLE_AT = { at: [-1197, -643] as Spot, r: 13 };
/** Which towers have a gangway between them. */
export const WAYS: readonly Spot[] = [[0, 4], [4, 3], [3, 2], [2, 5], [5, 1], [1, 0]];

/** Frognerbadet: level floors of concrete round the basins, each floor with its height. */
export const DECKS: readonly { y: number; p: readonly Spot[] }[] = [
  { y: 43.4, p: [[-1184.4, -983], [-1156.4, -980], [-1162.6, -919], [-1168.8, -892], [-1190.4, -894], [-1191.4, -921]] },
  { y: 40.2, p: [[-1210.4, -984], [-1184.4, -983], [-1191.4, -921], [-1190.4, -894], [-1211.6, -896]] },
];
export const POOLS: readonly { y: number; p: readonly Spot[]; lanes?: number }[] = [
  { y: 43.4, p: [[-1180.1, -974.9], [-1159.9, -972.6], [-1165.4, -923], [-1185.7, -925.3]], lanes: 8 },
  { y: 40.2, p: [[-1202.2, -979.2], [-1186.6, -977.5], [-1192.2, -927], [-1207.8, -928.6]], lanes: 6 },
  { y: 40.2, p: [[-1203.4, -914.8], [-1197, -914.1], [-1198.7, -899.2], [-1205.1, -899.9]] },
  { y: 43.4, p: [[-1186.6, -914.5], [-1180.8, -918], [-1173.2, -917.4], [-1168.6, -914.3], [-1166.7, -911.6], [-1168.1, -903.2], [-1172.7, -902.6], [-1182.1, -902.6], [-1187.6, -905.4]] },
];
/** The diving tower beside its basin, and the seats of concrete up the slope behind the big one: from the lowest row to the highest. */
export const TOWER = { at: [-1179.2, -897.6] as Spot, to: [-1179.7, -902.6] as Spot, y: 43.4, h: 10 };
export const SEATS = { a: [-1154.1, -974.6] as Spot, b: [-1160.6, -918] as Spot, wide: 7, rows: 6, y: 43.4, up: 0.6 };
/** The water slides: a tower, and the way the water takes from it. */
export const SLIDE = { at: [-1215, -1069] as Spot, h: 8.4, way: [[-1213.7, -1070.2], [-1207.4, -1070.5], [-1204, -1075.3], [-1201.1, -1079.7], [-1196.2, -1079.7], [-1193.8, -1075.7], [-1195.6, -1071.3], [-1200.1, -1071.2], [-1204, -1075.3], [-1206, -1078.3], [-1212.8, -1080.2], [-1215.7, -1085.3], [-1214.4, -1088.8], [-1210.3, -1090.2], [-1207.5, -1088.3], [-1206.6, -1085], [-1207.8, -1081.6], [-1212.5, -1076.7], [-1211.6, -1073.7], [-1206.4, -1070.3], [-1204.9, -1065.9], [-1205.4, -1058.1]] as readonly Spot[] };

/** Frogner stadion: the edge of its turf, and its stand round the western end with the houses behind. Heights over the ground. */
export const TURF: readonly Spot[] = [[-1092.5, -968.3], [-997.8, -899], [-990.1, -895.1], [-982.4, -893.6], [-973.2, -894.1], [-964.6, -896.4], [-957.7, -900.7], [-952, -906], [-946.7, -916.3], [-945, -926.1], [-945.1, -932.8], [-947.1, -941.8], [-952.6, -949.9], [-959.9, -956], [-1048.8, -1020.8], [-1056.8, -1025.9], [-1065.8, -1028.5], [-1075.7, -1028.7], [-1085.1, -1026], [-1092.6, -1021.3], [-1098.7, -1015.1], [-1103.2, -1007], [-1105.1, -1000.5], [-1105.6, -993.5], [-1104.1, -985.9], [-1101.5, -978.8], [-1097.9, -973.4]];
export const STAND = { h: 8, p: [[-1115.2, -1026.4], [-1122.4, -1017.1], [-1127.5, -1006.7], [-1129.9, -998.1], [-1130.8, -992.8], [-1133.2, -990.2], [-1133.3, -984.5], [-1116.7, -984.9], [-1115.3, -975.3], [-1111.2, -964.6], [-1118.6, -960.5], [-1114.4, -953.5], [-1108.1, -958.3], [-1099.9, -969.5], [-1105.4, -978.1], [-1108.4, -986.6], [-1111.1, -992.9], [-1109.1, -998.6], [-1106.2, -1009.5], [-1103.7, -1014.3], [-1108.6, -1017.1], [-1101.6, -1023.7], [-1092.1, -1029.2], [-1082.6, -1032.5], [-1072.3, -1033.7], [-1062.7, -1032.8], [-1054.1, -1029.9], [-1033.7, -1015], [-1027.4, -1023.4], [-1047.6, -1038.4], [-1056.4, -1042], [-1066, -1044.4], [-1078.6, -1044.5], [-1092.4, -1041.1], [-1104.4, -1035.2]] as readonly Spot[] };
export const HUTS: readonly { h: number; p: readonly Spot[] }[] = [
  { h: 3.4, p: [[-1098.4, -1065.5], [-1102.3, -1060.2], [-1088.8, -1050.2], [-1084.9, -1055.6]] },
  { h: 3.9, p: [[-1109.6, -1058.7], [-1102.4, -1069.1], [-1105.5, -1071.6], [-1104.6, -1073], [-1127.4, -1090.5], [-1137.5, -1079.7], [-1117.5, -1064.7]] },
];
/** The masts of the floodlights (A), as in the shadows on the aerial photograph. */
export const MASTS: readonly Spot[] = [[-1083.6, -957.8], [-1008.6, -902.7], [-1040.2, -1017.8], [-968.5, -965.6]];

/** The tennis courts, each with its corners, those of clay and those of asphalt, and the fence round them all. */
export const COURTS: readonly { clay: boolean; p: readonly Spot[] }[] = [
  { clay: false, p: [[-1070.6, -866.4], [-1086.2, -876.8], [-1106.7, -846.1], [-1091, -835.7]] }, { clay: false, p: [[-1091, -835.7], [-1106.7, -846.1], [-1127.2, -815.2], [-1111.5, -804.8]] }, { clay: false, p: [[-1111.5, -804.8], [-1127.2, -815.2], [-1149.9, -781.2], [-1134.2, -770.8]] },
  { clay: true, p: [[-1050.3, -857.7], [-1065.3, -867.7], [-1085.7, -837], [-1070.7, -827.1]] }, { clay: true, p: [[-1073.2, -823.6], [-1088, -833.3], [-1108.5, -802.3], [-1093.7, -792.6]] }, { clay: true, p: [[-1092.9, -792.1], [-1108.5, -802.3], [-1131.1, -768], [-1115.5, -757.8]] },
  { clay: true, p: [[-1032.5, -838.2], [-1047.7, -848.2], [-1067.5, -818.1], [-1052.4, -808.1]] }, { clay: true, p: [[-1052.4, -808.1], [-1067.5, -818.1], [-1087.2, -788.3], [-1072, -778.4]] }, { clay: true, p: [[-1077.3, -781.9], [-1092.9, -792.1], [-1115.5, -757.8], [-1099.9, -747.6]] },
  { clay: true, p: [[-1017.6, -828.4], [-1032.5, -838.2], [-1052.4, -808.1], [-1037.5, -798.4]] }, { clay: true, p: [[-1037.5, -798.4], [-1052.4, -808.1], [-1072, -778.4], [-1057.1, -768.6]] }, { clay: true, p: [[-1061.8, -771.6], [-1077.3, -781.9], [-1099.9, -747.6], [-1084.4, -737.3]] },
];
export const COURT_FENCE: readonly Spot[] = [[-1068.5, -869.8], [-1086.2, -876.8], [-1149.9, -781.2], [-1134.2, -770.8], [-1131.1, -768], [-1084.4, -737.3], [-1061.8, -771.6], [-1057.1, -768.6], [-1017.6, -828.4], [-1047.7, -848.2], [-1050.3, -857.7], [-1062.5, -865.8]];

/** The wooden bridge at the upper end of the lower pond, from bank to bank. */
export const PLANKS = { a: [-1520.6, -724] as Spot, b: [-1510.7, -697.3] as Spot, wide: 3.4 };

/** The houses of the map that are drawn here instead, each known by a spot inside its outline. */
export const HOUSES: readonly Spot[] = [[-1396.5, -658.9], [-1422, -606], [-1362, -626], [-1280.6, -525], [-1338, -715], [-1321, -710], [-1118, -1010], [-1094, -1058], [-1118, -1074], [-1152, -945], [-1179.2, -898], [-1215, -1068.8]];
