/**
 * The lie of the land at Majorstuen, which the map does not know: the raised squares with their kerbs, and the underground in its
 * cutting behind Majorstuhuset. No graphics: the worker that builds the terrain, whoever walks or drives there, the models and the tests
 * all ask here. Outlines are from OpenStreetMap and follow the streets as the game draws them.
 */
import type { DeckPlan, Spot3 } from '../../decks';

export type Spot = readonly [x: number, z: number];
const line = (s: string): Spot[] => s.trim().split(/\s+/).map((q) => { const [x, z] = q.split(',').map(Number); return [x, z] as const; });
export function within(p: readonly Spot[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd;
  return odd;
}
type Box = readonly [x0: number, z0: number, x1: number, z1: number];
const boxOf = (p: readonly Spot[], more = 0): Box => [Math.min(...p.map((q) => q[0])) - more, Math.min(...p.map((q) => q[1])) - more, Math.max(...p.map((q) => q[0])) + more, Math.max(...p.map((q) => q[1])) + more];
const inBox = (b: Box, x: number, z: number): boolean => x > b[0] && x < b[2] && z > b[1] && z < b[3];
/** An outline made smaller by `d` metres, or larger if that is less than nothing. */
export function shrink(p: readonly Spot[], d: number): Spot[] {
  const way = Math.sign(p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0)), n = p.length;
  const side = (i: number): [number, number] => { const [x, z] = p[i], [a, b] = p[(i + 1) % n], l = Math.hypot(a - x, b - z) || 1; return [(-(b - z) / l) * way, ((a - x) / l) * way]; };
  return p.map(([x, z], i) => { const [a, b] = side((i + n - 1) % n), [c, e] = side(i), k = d / Math.max(0.35, 1 + a * c + b * e); return [x + (a + c) * k, z + (b + e) * k]; });
}

/** How high the squares lie over the street, and at the crossings. */
export const KERB = 0.12, LOW = 0.02;
export interface Square {
  name: 'front' | 'vinkel' | 'valkyrie' | 'bear';
  /** The kerb along the streets, and round the back, which is hidden in the houses. */
  kerb: Spot[]; back: Spot[];
  /** Stretches of the kerb let down for prams and wheelchairs. */
  dips: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[];
}
export const SQUARES: readonly Square[] = [
  { name: 'front', kerb: line(`-741,-1184.2 -734.4,-1177.8 -730.7,-1175.1 -728.5,-1174.3 -724.8,-1173.4 -721.2,-1173.1 -719.2,-1172.9 -715,-1173.3 -711.9,-1173.9 -708.5,-1175 -691.9,-1181.6 -664.1,-1203.2 -660.2,-1206.3 -657.3,-1208.4
      -654.9,-1210.4 -653,-1212.6 -652.3,-1214.6 -652.5,-1216.5 -655.8,-1220.7 -672.1,-1240.8`), back: line('-676.9,-1236.2 -667.9,-1224.4 -689.2,-1207.4 -727.2,-1177.7 -737.8,-1187.7'),
    dips: [[-727.6, -1174, -722.2, -1173.2], [-663.3, -1203.8, -661, -1205.7], [-653.3, -1217.6, -655.2, -1219.9]] },
  { name: 'vinkel', kerb: line(`-611.6,-1165.2 -627,-1184.3 -630.2,-1188.3 -631.6,-1189.9 -632.5,-1190.4 -634.3,-1190.6 -636,-1189.9 -643,-1184.2 -647,-1181.2 -681.4,-1154.8 -683.8,-1153.2 -687,-1151.1 -687.5,-1150.6 -687.6,-1150 -687.3,-1149 -684.2,-1146.9`),
    back: line('-679.6,-1149 -679.9,-1151.8 -663.9,-1164.2 -657.2,-1169.4 -650.7,-1161.5 -645,-1166.3 -641.3,-1167 -638,-1165.4 -626.2,-1151.6 -614.9,-1160.4 -609.7,-1160.6'), dips: [[-627.7, -1185.1, -629.6, -1187.5], [-643.8, -1183.6, -646.2, -1181.8], [-684.7, -1152.6, -687, -1151.1], [-687.3, -1149, -685.1, -1147.5]] },
  { name: 'valkyrie', kerb: line(`-527.6,-1059.9 -539.7,-1075 -560,-1100.5 -575,-1119.2 -581.1,-1126.8 -582,-1127.5 -583.1,-1127.6 -584.1,-1127.2 -588.5,-1123.8 -592.6,-1119.5 -597.4,-1115.6 -605.3,-1109.6 -609.4,-1106.6 -610.6,-1105.3 -610.5,-1104 -609.4,-1102.6
      -602.3,-1098.3 -568.2,-1078 -533,-1057 -530.5,-1055.9 -528.6,-1056.3 -527.4,-1057.8`), back: [], dips: [[-580, -1125.5, -581.5, -1127.2], [-582.4, -1127.6, -585.1, -1126.4], [-610, -1106.1, -608.2, -1101.9], [-531.6, -1056.4, -529.4, -1056.1]] },
  // The little island with the fountain, between the three arms of Sørkedalsveien.
  { name: 'bear', kerb: line('-732.2,-1158.3 -731.9,-1157.2 -727.4,-1149.7 -726.5,-1149.5 -722.7,-1153.6 -722.8,-1154.3'), back: [], dips: [] },
];
export const ringOf = (q: Square): Spot[] => [...q.kerb, ...q.back];
export const RINGS = SQUARES.map(ringOf);
const BOXES = RINGS.map((r) => boxOf(r));
/** The same a little larger, for the asphalt that the kerbs stand on: the painter of the ground fills it, as it lays no sidewalk there. */
export const APRONS: readonly number[][] = RINGS.map((r) => shrink(r, -1.5).flat());
/** Which square a place is on, if any. */
export const square = (x: number, z: number): Square | undefined => SQUARES.find((_, i) => inBox(BOXES[i], x, z) && within(RINGS[i], x, z));
/** How far a let-down kerb slopes up, in metres. */
export const RAMP = 1.5;
export function rise(q: Square, x: number, z: number): number {
  let near = RAMP;
  for (const [a, b, c, e] of q.dips) { const u = c - a, v = e - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); near = Math.min(near, Math.hypot(a + u * t - x, b + v * t - z)); }
  return LOW + ((KERB - LOW) * near) / RAMP;
}

/*
 * The station. It has a frame of its own: s metres along the tracks from the mouths of the tunnels, d metres to the right of the middle,
 * towards Slemdalsveien. Both tracks are straight there.
 */
export const STATION = { x: -694, z: -1237, ux: -0.633, uz: -0.7741, nx: 0.7741, nz: -0.633 };
export const at = (s: number, d: number): Spot => [STATION.x + STATION.ux * s + STATION.nx * d, STATION.z + STATION.uz * s + STATION.nz * d];
export const toStation = (x: number, z: number): [s: number, d: number] => { const a = x - STATION.x, b = z - STATION.z; return [a * STATION.ux + b * STATION.uz, a * STATION.nx + b * STATION.nz]; };
/** The middle of a track, as [s, d]: the one into town, and the one out of it. */
export const TRACKS: readonly (readonly Spot[])[] = [
  line('-40,-1.78 -20,-2.72 -6,-3.39 0,-3.57 163.4,-3.6 183,-3.1 201.1,-1 220,1.3 237.3,3.1 253.8,4.1 269.4,4.6 289.4,4.4 344.7,4 361.8,3.4 380.3,1.1 406.7,-1.5 429.6,-4.4'),
  line('-40,4.56 -20,4.18 -6,3.78 0,3.68 40.7,4.2 163.6,4.1 183,4.8 200.5,5.6 224.8,8.5 237,9.6 257.1,11 270,11.2 309.9,11.7 348.6,12 372,11 400,9 430,6.2'),
];
/**
 * The tunnels behind the portals are drawn here as far as `s` (40 m in, where `own` ends on their edges in network.json); from there on
 * tracks.ts draws them, a little higher and with its walls at `walls` across, the tracks having come together a little. `roof` is just
 * over the top of its roof there, which it keeps under the square (shallow() in tracks.ts).
 */
export const TUNNEL = { s: -39.6, walls: [-4.38, 7.17] as const, roof: 48.5 };
/** The platforms begin and end here, the open cutting behind them, and the rails at the edge of what is drawn. */
export const FROM = 41, TO = 161.5, CUT = 262, END = 429;
export const EDGE = { west: -5.1, east: 6 }, BACK = { west: -13.4, east: 14.75 };
const along = (p: readonly Spot[], s: number): number => { for (let i = 1; i < p.length; i++) if (s <= p[i][0] || i === p.length - 1) { const [a, b] = p[i - 1], [c, e] = p[i]; return b + ((e - b) * Math.max(0, Math.min(1, (s - a) / (c - a)))); } return 0; };
/** How far to the right of the middle each track is, s metres along. */
export const track = (n: 0 | 1, s: number): number => along(TRACKS[n], s);
/** Height of the platforms, and of the ground before them down from the square; then of the paths beside the tracks. The heights are estimated from photographs and the steps on the map. */
// The square lies a little higher over the portals, so that their roof under it leaves a train of 3.72 m its room.
// CLEAN2: the rails as the network has them (tools/metro.mjs), rounded where they climb out of the tunnel, and the platforms 1.1 m over them.
const FLOOR = line('-60,47.85 0,47.85 12,47.55 41,46.55 50,46.89 60,47.18 70,47.37 162,48.5 228,50 262,49.75');
const RAILS = line('-60,42.3 -50,42.73 -40,43.03 -30,43.24 -20,43.41 -10,43.58 -5,43.68 0,43.8 5,43.94 10,44.1 15,44.29 20,44.49 25,44.69 30,44.92 35,45.13 40,45.34 45,45.53 50,45.72 55,45.88 60,46.02 70,46.25 80,46.42 100,46.67 120,46.89 140,47.12 162,47.46 262,49.75');
export const floor = (s: number): number => along(FLOOR, s);
/** Top of the rails. Beyond the cutting they follow the land, see `bed`. */
export const rails = (s: number): number => along(RAILS, s);
/** The stones lie this far below the top of the rails. */
export const STONES = 0.185;
/** The steps from Slemdalsveien down to the platform, and the footbridge over the tracks. */
export const STEPS = { s0: 101.8, s1: 104.4, d0: BACK.east, d1: 17 }, BRIDGE = { s: 181, y: 52.8, west: -10, east: 15 };
const over = (s: number, d: number, y: number): Spot3 => [...at(s, d), y];
/** The footbridge with its two ramps down to the streets, and the stairs from both platforms: see decks.ts, where one can walk on them. */
export const MAJORSTUEN: readonly DeckPlan[] = [
  { name: 'Majorstuen footbridge', foot: true, line: [over(203, 17, 51.12), over(183.5, 15.4, 52.75), over(181, 13.6, BRIDGE.y), over(181, 2, BRIDGE.y), over(181, -8.6, BRIDGE.y), over(183.5, -10.6, 52.72), over(213, -15, 49.95)], half: [1.25, 1.25], thick: 0.45, beam: 0.12, rails: ['bars', 'bars'], abut: [true, true],
    piers: [{ s: 9, at: [0], size: 0.2 }, { s: 22, at: [0], size: 0.22 }, { s: 34.4, at: [0], size: 0.22 }, { s: 44.5, at: [0], size: 0.22 }, { s: 57, at: [0], size: 0.2 }] },
  { name: 'Majorstuen stairs east', foot: true, line: [over(158, 13.2, 48.45), over(160, 13.2, 48.9), over(177, 13.2, 52.7), over(180.4, 13.2, BRIDGE.y)], half: [1.1, 1.1], thick: 0.4, beam: 0.12, rails: ['bars', 'bars'], abut: [false, false], piers: [{ s: 13, at: [0], size: 0.16 }] },
  { name: 'Majorstuen stairs west', foot: true, line: [over(158, -11.4, 48.45), over(160, -11.2, 48.9), over(177, -9.4, 52.7), over(180.4, -9, BRIDGE.y)], half: [1.1, 1.1], thick: 0.4, beam: 0.12, rails: ['bars', 'bars'], abut: [false, false], piers: [{ s: 13, at: [0], size: 0.16 }] },
];
/** Outline of all that is made by hand here, as [s, d]: along the sidewalk of Slemdalsveien, out along the tracks, and back behind Vognhall 3. */
export const YARD: readonly Spot[] = line(`-10.9,16.6 14,16.9 30,17.1 39.3,17.5 48.9,18.6 57.6,19.4 66,19.9 76,20.1 94,20.4 108.4,20.8 116.5,21.1 117.6,19.7 122.8,19.8 125,20.7 126,21.8 129.8,22.1 144.5,22.9 155.9,23.5 162,23.6
  162.1,15.4 183,15.8 201,16.8 225,19.8 262,22.5 262,-6.9 237,-7.9 201,-12 183,-14.3 163,-14.8 162.9,-18.4 111.2,-18.8 111,-36 70.6,-36.7 70.4,-37.6 4,-37.6 -8.4,-38.4 -8.7,-27.7 -11.2,-27.7 -11.4,-14 -11.4,14`);
const YARDBOX = boxOf(YARD.map(([s, d]) => at(s, d)));
/** The hole in the map's own ground. What is drawn in it reaches a little over its edge. */
export const HOLE: number[] = shrink(YARD, 0.45).flatMap(([s, d]) => at(s, d));
export const inYard = (x: number, z: number): boolean => inBox(YARDBOX, x, z) && within(YARD, ...toStation(x, z));
const mix = (a: number, b: number, t: number): number => a + (b - a) * Math.max(0, Math.min(1, t));
/** Where the stones under the tracks end, s metres along. */
export const bedside = (s: number): [west: number, east: number] => (s <= 162 ? [EDGE.west, EDGE.east] : [track(0, s) - 2.6, track(1, s) + 2.6]);
/** Width of the paths beside the tracks out of town, and of the banks up from them. */
export const PATH = 3.4, BANK = 5;
/** Height of the ground at the station. `h` is the map's, as drawn. */
export function yard(s: number, d: number, h: number): number {
  const p = floor(s), [west, east] = bedside(s);
  if (s > 0 && d > west && d < east) return rails(s) - STONES;
  if (s > 162) { const up = h + 0.03, [k, out] = d < west ? [west - PATH - d, d < west - PATH] : [d - east - PATH, d > east + PATH]; return out ? mix(p, up, k / (BANK - 0.6)) : p; }
  if (d < 0) return mix(p, h + 0.03, (-15 - d) / 19);
  const street = h + KERB;
  if (d > BACK.east) return s > STEPS.s0 && s < STEPS.s1 && d < STEPS.d1 ? mix(p, street, (d - STEPS.d0) / (STEPS.d1 - STEPS.d0)) : street;
  return mix(p, street, (d - 8) / (BACK.east - 8) - Math.max(0, (s - 24) / 7)); // behind the platform there is a wall instead of a slope
}
/** The lawns of Valkyrie plass, with the paths between them. They lie in granite edges a step higher. */
export const LAWNS: readonly (readonly Spot[])[] = ['-567.2,-1096.6 -569.2,-1094.9 -570.4,-1092.7 -571.9,-1091.2 -588.2,-1100.8 -588.5,-1102.5 -585.3,-1103.9 -583.2,-1105.4 -581,-1109.1 -580.6,-1111.6 -579.2,-1112.9 -577.6,-1111.5', '-596.8,-1102.7 -592.3,-1102.9 -591.2,-1104.2 -589.7,-1109 -591.3,-1111.2 -590,-1113.7 -588.3,-1114 -586.5,-1112.7 -581.3,-1115.4 -581.2,-1117.9 -582.5,-1120.9 -585.3,-1121.4 -598.8,-1111.6 -599.8,-1110.1 -599.4,-1104',
  '-565.2,-1081.2 -564.6,-1082.6 -593.3,-1099.7 -594.6,-1098.9 -594.2,-1097.9', '-556.4,-1090.7 -555.5,-1091.7 -576.2,-1118 -577.7,-1117.7 -577.6,-1116.6', '-560.8,-1084.4 -557.6,-1087.6 -560.3,-1090.9 -561.3,-1088.8 -564.2,-1086.3']
  .map((s) => s.split(' ').map((q) => { const [x, z] = q.split(',').map(Number); return [x, z] as const; }));
/** They lie a step above the paving. */
export const LAWN_HIGH = 0.1;
export const onLawn = (x: number, z: number): boolean => LAWNS.some((p) => within(p, x, z));
/** The ground that is drawn here instead of the map's, if any is. `h` is the map's, as drawn. */
export function ground(x: number, z: number, h: number): number | undefined {
  if (x > -520 || x < -880 || z < -1460 || z > -1050) return undefined;
  if (inYard(x, z)) return yard(...toStation(x, z), h);
  const q = square(x, z); return q && h + rise(q, x, z) + (q.name === 'valkyrie' && onLawn(x, z) ? LAWN_HIGH : 0);
}
/** Whether the triangles of the ground count here, and not the curved surface between their corners. */
export const exact = (x: number, z: number): boolean => ground(x, z, 0) !== undefined;
/** No trees and no houses made up here: the squares have their own, and behind them are the tracks. */
export function kept(x: number, z: number): boolean {
  if (x > -520 || x < -1020 || z < -1620 || z > -1050) return false;
  if (inYard(x, z) || square(x, z)) return true;
  const [s, d] = toStation(x, z); return s > CUT - 2 && s < END + 4 && d > track(0, s) - 5 && d < track(1, s) + 5;
}
