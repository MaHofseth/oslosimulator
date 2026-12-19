/**
 * The harbour basin Pipervika seen from above: the edge of the quays, the piers, the jetties of the marina, and how high one stands
 * on them. Outlines are OSM's. Nothing here needs a browser, as the ground under feet and wheels (world.ts) and the painter of the
 * streets (ground.ts, in a worker) ask it too.
 */
export type Spot = [x: number, z: number];
const ring = (s: string): Spot[] => s.split(' ').map((q) => q.split(',').map(Number) as Spot);

/** Metres above sea level: the water, the quays and the piers, the floating jetties. The map has the quays sloping into the sea, as its ground is a 10 m grid. */
export const SEA = 0.3, QUAY = 2.2, FLOAT = 0.85;

/** The edge of the land with the water on its right, from Tjuvholmen past Aker brygge and Rådhusplassen to Akershusstranda. */
export const COAST = ring('-271.5,1246.1 -246.6,1196.4 -244.8,1192.6 -244.7,1181.8 -237.4,1181.8 -237.2,1151.5 -230.9,1150.1 -234.3,1131.9 -239.5,1103.3 -240.7,1103.4 -248.5,1065.7 -259.5,1009.9 -266.2,976.8 -267.3,967 -267.5,960.4 -266.4,953.9 -263.2,945 -259.7,939.1 -252.2,946.8 -248,952.3 -244.5,958.2 -243.6,963.8 -239.7,985.5 -236.2,1001.8 -235.6,1001.5 -231.3,1021.5 -232,1022.1 -229.8,1032.6 -219.2,1084.4 -211.9,1119.7 -210,1123.3 -209,1128.1 -200.5,1121.2 -194.6,1127.9 -48.8,994.7 51.1,903.1 79.9,876.7 88.5,867.9 100.7,871.8 115.1,853.2 140,863.2 143.4,854.8 172.6,858.7 183.3,832.5 186.5,831.2 239,852.4 335.2,891.4 336.6,894.2 326.3,923.1 334,925.8 332.9,928.8 356.6,939.2 357.8,1027.4 359.3,1139 269.9,1178.4 268.3,1181.8 274.8,1218.6 277.9,1221 350.2,1189 351.3,1189.8 363.1,1257.9 356.9,1259.8 360,1268.6 399.5,1380');
/** Where the paving ends on the land side: behind Aker brygge, along the National Museum and the trams, and at the street Akershusstranda. */
const INLAND = ring('417,1380 384,1290 372,1250 384,1150 384,985 376,940 392,905 425,868 446,845 420,806 340,768 262,735 205,710 160,710 118,735 60,772 -30,764 -78,806 -130,850 -180,893 -222,933 -262,927 -285,950 -290,1010 -272,1090 -285,1200 -290,1237');
export const LAND: Spot[] = [...COAST, ...INLAND];
/** Is the ground here laid by quay.ts, right up to the kerbs of the streets? Others put no pavements or strips of their own in there. */
export const paved = (x: number, z: number): boolean => x > -300 && x < 450 && z > 705 && z < 1385 && inside(LAND, x, z);
/** The water off it, out to where the ground is far below. */
export const BASIN: Spot[] = [...COAST, [399.5, 1700], [-271.5, 1700]];

/** The same a little into the land, where the paving covers it: what is cut out of the painted ground, whose dots are up to half a metre, and under the channel of Stranden. */
export const HOLE: Spot[] = [...COAST.map(([x, z], i): Spot => {
  const a = COAST[Math.max(0, i - 1)], b = COAST[Math.min(COAST.length - 1, i + 1)], n = (p: Spot, q: Spot): Spot => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; };
  const u = n(a, [x, z]), v = n([x, z], b), k = 1.2 / Math.max(0.5, 1 + u[0] * v[0] + u[1] * v[1]);
  return [x + (u[0] + v[0]) * k, z + (u[1] + v[1]) * k];
}), [399.5, 1700], [-271.5, 1700]];

export type Make = 'stone' | 'plank' | 'float';
export interface Pier { make: Make; y: number; p: Spot[]; /** A gangway: from the quay at the first end down to the second. */ slope?: { a: Spot; b: Spot; y0: number; y1: number } }
const deck = (make: Make, s: string, y = make === 'float' ? FLOAT : QUAY): Pier => ({ make, y, p: ring(s) });
const gangway = (ax: number, az: number, bx: number, bz: number, w = 0.75, y0 = QUAY, y1 = FLOAT): Pier => {
  const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * w, nz = ((bx - ax) / l) * w;
  return { make: 'float', y: y1, p: [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], slope: { a: [ax, az], b: [bx, bz], y0, y1 } };
};

/** Stranden, the promenade of Aker brygge, in its own frame: `s` metres along it from the playground to the corner by Tjuvholmen, `d` from the paving out over the water. */
export const STRANDEN = { x: 17.5, z: 933.9, ux: -0.7375, uz: 0.6753, nx: 0.6753, nz: 0.7375, length: 288 };
export const stranden = (s: number, d: number): Spot => [STRANDEN.x + STRANDEN.ux * s + STRANDEN.nx * d, STRANDEN.z + STRANDEN.uz * s + STRANDEN.nz * d];
const strip = (s0: number, s1: number, d0: number, d1: number, y: number): Pier => ({ make: 'plank', y, p: [stranden(s0, d0), stranden(s0, d1), stranden(s1, d1), stranden(s1, d0)] });
/** The boardwalk lies on piles outside the old edge. Between the playground and the pier with Bølgen it goes down to the water in three broad steps for sitting on. */
export const STEPS = { from: 41.2, to: 190.5, flat: 3.5, tread: 1.1, rise: 0.28, count: 3 };

export const PIERS: Pier[] = [
  strip(STEPS.from, STEPS.to, 0, STEPS.flat, QUAY),
  ...Array.from({ length: STEPS.count }, (_, i) => strip(STEPS.from, STEPS.to, STEPS.flat + i * STEPS.tread, STEPS.flat + (i + 1) * STEPS.tread, QUAY - (i + 1) * STEPS.rise)),
  deck('plank', '-118.7,1067.5 -134.9,1080.6 -136.2,1081.8 -139.9,1085.1 -198.3,1138.3 -199.3,1139.3 -209,1141.2 -210,1135 -208.3,1134.6 -207.2,1132.1 -208.5,1127.9 -200.5,1121.2 -194.6,1127.9 -122.8,1062.6'),
  deck('plank', '-8.3,966.8 -2.3,974.1 1.3,975.7 5.7,975.9 8.4,974.6 10.7,972.5 12,969.6 18.4,972 35.2,929.3 25.7,926.4 17.5,933.9 -13.1,961.9'), // the playground and the clock
  deck('plank', '25.7,926.4 35.2,929.3 49.5,934.9 60.3,908.3 62.1,904.1 58,902.5 84.1,878.1 79.9,876.7 51.1,903.1'), // Tingvallakaia, where the Nesodden ferries land
  deck('plank', '58,902.5 64.6,905 67.4,897.8 72,899.7 69.1,906.7 76,909.3 88.1,879.6 84.1,878.1'),
  deck('plank', '84.1,878.1 91,880.6 94,872.3 98.5,873.8 95.5,882.1 102.1,884.7 112.5,859.1 137.3,869.8 140,863.2 115.1,853.2 100.7,871.8 88.5,867.9 79.9,876.7'),
  deck('stone', '-118.7,1067.5 -115.5,1083.7 -103.1,1080.8 -89.2,1150.1 -119.9,1155.6 -134.9,1080.6'), // Tingvalla pier with Bølgen
  deck('stone', '143.4,854.8 118.4,916.2 135.9,923.3 160.9,861.9 167.5,864.5 172,864.3 173.4,862.8 172.6,858.7'), // Rådhusbrygge 4
  deck('stone', '212.3,841.6 158.8,973.2 159.8,975.7 173.3,981.2 176.1,980.3 229.6,848.6'), // 3
  deck('stone', '290,873.1 238.8,1007.1 239.7,1008.6 252,1013.2 253.8,1012.6 304.8,879.1'), // 2
  deck('stone', '326.3,923.1 302.6,990.4 310.5,993.2 332.9,928.8 334,925.8'), // 1
  deck('stone', '239,852.4 237,857.5 253.7,864.1 244.6,887.2 245.3,889 249.7,890.8 251.8,889.9 260.8,867.2 278.1,874.1 280.2,869.1'), // Honnørbrygga
  deck('plank', '183.3,832.5 172.6,858.7 173.4,862.8 184.7,834 211.5,843.6 212.3,841.6 186.5,831.2'), // the fishing boats' landing
  deck('plank', '-229.8,1032.6 -233.1,1035.3 -223.6,1083.4 -220,1085.4 -217.9,1096.6 -221,1097.2 -215.5,1124.9 -210,1123.3 -211.9,1119.7'),
  deck('plank', '-243.6,963.8 -246.1,964.1 -246.9,960.1 -252.5,952.3 -258.9,945.8 -262.9,954.6 -264.5,967.3 -263.7,974 -264.4,975.4 -259.8,999 -261.5,999.5 -266.2,976.8 -267.5,960.4 -265.2,949.7 -259.7,939.1 -252.2,946.8 -244.5,958.2'),
  // Afloat: the charging jetty of the island boats, Lekter'n, the moorings by the fish market, and the marina behind its breakwater.
  deck('float', '132.5,925.2 119.5,920 114.2,933.1 127.2,938.3', 1.3),
  deck('float', '-11.3,976.1 -33.7,1017.5 -19.1,1025.4 3.4,984 -1.4,981.5 1.3,975.7 -2.3,974.1 -4.7,979.6', 1.3),
  deck('float', '196.5,860.7 202.2,862.9 194.8,881.5 189.1,879.2 194.5,865.7'),
  deck('float', '-56,1017.1 -57.4,1018.5 -39.9,1035 -38.1,1033'),
  deck('float', '-72.3,1030 -73.9,1031.4 -60.4,1046.4 -57.9,1044.1'),
  deck('float', '-88,1046.1 -89.3,1047.1 -74.1,1065.9 -72,1064.2'),
  deck('float', '-98.8,1257.2 -114.6,1179 -119.4,1180 -123.8,1158 -186.2,1213.7 -196.7,1163.2 -193.4,1162.6 -184.2,1207.2 -151.1,1177.3 -159.4,1136.3 -156.2,1135.7 -148.2,1174.9 -124.5,1154.1 -134.2,1106.9 -135.3,1107.1 -137.5,1095.5 -133.2,1094.7 -121.3,1153 -120.3,1159.4 -102.7,1155.8 -84.3,1251.7 -198.7,1351.9 -199.4,1351.9 -218,1254.3 -213.9,1253.5 -197,1343.5 -160.3,1311.6 -175.5,1232.5 -172.4,1231.8 -157.7,1307.5 -156.7,1308.5 -121.1,1277.2 -136.5,1204 -133.3,1203.3 -118.5,1273.6 -117.5,1273.8', 1.1),
  deck('float', '-230.1,1160.1 -232,1160.4 -221.1,1219.8 -218,1219.2'),
  deck('float', '-239.7,989 -243.2,969.4 -246.2,970 -242.7,989.6'),
  deck('float', '350.8,1127 320.8,1125.6 320.4,1134.7 315.9,1134.5 317.7,1098.1 322.2,1098.3 321,1121.4 350.9,1122.7'),
  gangway(359.5, 1125.5, 350.2, 1125.2), gangway(-59.4, 1013.4, -55.6, 1017.6, 0.75, 1.36), gangway(-74.6, 1027, -71.2, 1031.4, 0.75, 1.36), gangway(-91.2, 1042.1, -87.1, 1047.2, 0.75, 1.36),
  gangway(-138.2, 1082.6, -135.2, 1096.6, 1.6, QUAY, 1.1), gangway(-118.6, 1154.6, -117.6, 1160.6, 1, QUAY, 1.1), gangway(-232.3, 1149.6, -230.7, 1161.4, 0.75), gangway(-242.9, 963.2, -242.2, 971.4, 0.75),
  gangway(-11.4, 964.6, -8.4, 978.6, 0.9, QUAY, 1.3), gangway(123.6, 917.2, 121.6, 922.6, 1.2, QUAY, 1.3), gangway(203.2, 837.1, 199.4, 863.4, 0.75),
];

/** The fingers one moors at in the marina: where they leave the jetty and where they end. */
export const FINGERS: readonly [number, number, number, number][] = ('-198.3,1138.3,-193.4,1143.5 -193.8,1134.2,-188.9,1139.4 -188.2,1129.1,-183.2,1134.2 -182.6,1124,-177.7,1129.1 -177.3,1119.2,-172.3,1124.3 -172,1114.4,-167.2,1119.6 -167.5,1110.2,-162.6,1115.5 -162.2,1105.4,-157.5,1110.5 -156.9,1100.6,-152,1105.7 -150.8,1095.1,-146.1,1100.2 -246.2,970.7,-251.5,971.6 -245.1,977,-250.5,977.9 -243.9,983.4,-249.4,984.4 -231.5,1024.4,-239,1025.7 -230.3,1030.5,-237.7,1032 -209.3,1126.7,-220.7,1127.1 -217.5,1115.3,-221.2,1116 -219.7,1104,-223.5,1104.8 -218.2,1095.7,-224.9,1097 -221.2,1084.8,-227,1085.8 -232.7,1037.3,-236,1037.9 -231.4,1043.9,-235,1044.5 -230.2,1050.2,-234,1050.9 -228.7,1057.7,-232.4,1058.5 -227.4,1064.6,-231,1065.3 -225.6,1073.8,-229.1,1074.5 '
  + '-158.3,1141.9,-167.8,1143.7 -156.5,1151.6,-165.7,1153.6 -153.4,1149.1,-144.1,1147.1 -155.4,1139.5,-148.5,1137.9 -154.4,1161.6,-163.8,1163.4 -151.5,1158.9,-144.7,1157.3 -152.4,1171.4,-162,1173.4 -86.4,1046.3,-81.5,1042.4 -88.6,1048.1,-93.3,1051.9 -82.5,1050.9,-77.7,1047.1 -84.9,1052.8,-89.7,1056.5 -78.9,1055.4,-74.1,1051.6 -81.3,1057.3,-86,1061.2 -75.1,1060.2,-70.3,1056.4 -77.5,1062.1,-82.2,1065.8 -192.6,1165.8,-186.2,1164.6 -190.9,1174.4,-184.3,1172.8 -189.4,1181.8,-182.9,1180.3 -187.9,1189.1,-181.4,1187.8 -186.4,1195.9,-180,1194.6 '
  + '-132.7,1205.7,-125.9,1204.4 -135.4,1209.8,-145.3,1211.8 -131.2,1213,-124.6,1211.5 -133.3,1219.7,-142.9,1221.7 -129.6,1220.1,-122.7,1218.6 -131.2,1229.6,-140.8,1231.7 -128.2,1227.3,-121.7,1226 -126.7,1234.3,-119.9,1233 -129.2,1239.4,-139,1241.5 -125.2,1241.7,-118.6,1240.2 -123.5,1248.7,-117,1247.4 -127.1,1249.4,-136.5,1251.4 -122.2,1256,-115.6,1254.5 -125,1259.2,-134.6,1261.2 -120.7,1262.9,-114,1261.4 -123,1268.5,-131,1270.1 '
  + '-171.9,1234.4,-163.4,1232.6 -174.5,1237.6,-185.6,1239.8 -170.2,1242.6,-163.3,1241.2 -172.5,1248.7,-183.6,1250.7 -168.5,1251.3,-160.4,1249.6 -170.4,1259.5,-181.4,1261.6 -166.8,1259.8,-158.8,1258.2 -165.3,1268.5,-157,1266.8 -168.4,1270.3,-179.3,1272.5 -166.2,1281.2,-177.2,1283.5 -163.6,1276.8,-155.4,1275.1 -161.9,1285.5,-153.7,1283.9 -164.3,1292,-175,1294.1 -160.3,1293.9,-152,1292.2 -162.1,1303.1,-173,1305.2 '
  + '-213.1,1258.2,-201.4,1256 -211.3,1267.5,-199.7,1265.2 -209.4,1276.8,-200.1,1275.1 -207.6,1286.8,-198,1284.8 -205.9,1295.9,-196.4,1294 -204.1,1305.3,-194.5,1303.4 -202.2,1315.3,-192.5,1313.4').split(' ').map((q) => q.split(',').map(Number) as [number, number, number, number]);
/** Half the width of a finger. */
export const FINGER = 0.32;
/** Height of the jetty a finger belongs to, less the step down. */
export const fingerY = (f: readonly number[]): number => (f[1] > 1100 && f[0] > -220 && f[1] > 1134 && f[0] < -100 ? 1 : 0.8);

export const inside = (p: readonly Spot[], x: number, z: number): boolean => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
};
/** The part of a convex shape on one side of a line, where a x + b z <= c. */
export function cut(p: Spot[], a: number, b: number, c: number): Spot[] {
  const out: Spot[] = [];
  for (let i = 0; i < p.length; i++) {
    const q = p[i], r = p[(i + 1) % p.length], d = a * q[0] + b * q[1] - c, e = a * r[0] + b * r[1] - c;
    if (d <= 0) out.push(q);
    if (d * e < 0) { const t = d / (d - e); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); }
  }
  return out;
}
export const area = (p: readonly Spot[]): number => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;

// What is where, in squares of 10 m, found out the first time somebody asks.
const G = 10, X0 = -300, Z0 = 700, X1 = 450, Z1 = 1700;
interface Square { decks: Pier[]; land: boolean; sea: boolean; mixed: boolean }
const squares = new Map<number, Square>();
const boxes = new Map<Pier, readonly [number, number, number, number]>();
const FINGER_PIERS: Pier[] = FINGERS.map((f) => { const [ax, az, bx, bz] = f, l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * FINGER, nz = ((bx - ax) / l) * FINGER; return { make: 'float', y: fingerY(f), p: [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]] }; });
function square(x: number, z: number): Square {
  const i = Math.floor(x / G), j = Math.floor(z / G), k = i * 4096 + j;
  let s = squares.get(k);
  if (!s) {
    if (!boxes.size) for (const d of [...PIERS, ...FINGER_PIERS]) { const xs = d.p.map((q) => q[0]), zs = d.p.map((q) => q[1]); boxes.set(d, [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]); }
    const x0 = i * G, z0 = j * G, decks = [...boxes].filter(([, b]) => b[0] < x0 + G && b[2] > x0 && b[1] < z0 + G && b[3] > z0).map(([d]) => d);
    const mixed = LAND.some((a, n) => { const b = LAND[(n + 1) % LAND.length]; return cut(cut(cut(cut([a, b], -1, 0, -x0), 1, 0, x0 + G), 0, -1, -z0), 0, 1, z0 + G).length > 0; });
    s = { decks, mixed, land: inside(LAND, x0 + G / 2, z0 + G / 2), sea: inside(BASIN, x0 + G / 2, z0 + G / 2) };
    squares.set(k, s);
  }
  return s;
}
export const deckY = (d: Pier, x: number, z: number): number => {
  if (!d.slope) return d.y;
  const { a, b, y0, y1 } = d.slope, dx = b[0] - a[0], dz = b[1] - a[1];
  return y0 + (y1 - y0) * Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
};
/**
 * The height of the ground round the basin, given what the map has there: quays and piers have an edge one falls off, and outside them
 * the bottom is far down. Elsewhere it is the map's own.
 */
export function harbour(x: number, z: number, ground: number): number {
  if (x < X0 || x > X1 || z < Z0 || z > Z1) return ground;
  const s = square(x, z);
  let best = -Infinity;
  for (const d of s.decks) if (inside(d.p, x, z)) best = Math.max(best, deckY(d, x, z));
  if (s.mixed ? inside(LAND, x, z) : s.land) return Math.max(ground, QUAY, best);
  if (best > -Infinity) return best;
  return (s.mixed ? inside(BASIN, x, z) : s.sea) ? Math.min(ground, -3) : ground;
}
/** Is this land with the paving of quay.ts, which lies flat on the two triangles of each square of the map's ground? The same as `paved`, but quick to ask. */
export function onPaving(x: number, z: number): boolean {
  if (x <= X0 || x >= X1 || z <= 705 || z >= 1385) return false;
  const s = square(x, z); return s.mixed ? inside(LAND, x, z) : s.land;
}
/** Is there a deck, a jetty or land here? */
export const dry = (x: number, z: number): boolean => harbour(x, z, 0) > 0.5;
/** The heights the map had to guess where it has none, at the water's edge, put right: a grid of (n + 1)^2 over one chunk. */
export function settle(h: Float32Array, n: number, x0: number, z0: number, size: number): void {
  if (x0 > X1 || x0 + size < X0 || z0 > Z1 || z0 + size < Z0) return;
  const g = size / n, land = (x: number, z: number): boolean => inside(LAND, x, z);
  for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
    const x = x0 + i * g, z = z0 + j * g, d = (x - STRANDEN.x) * STRANDEN.nx + (z - STRANDEN.z) * STRANDEN.nz;
    if (x < X0 || x > X1 || z < Z0 || z > 1400) continue;
    // Also the corners just outside, so that the ground does not begin to dip before the edge, where it is cut off.
    if (h[k] < QUAY) { if (land(x, z) || [-g, 0, g].some((a) => [-g, 0, g].some((b) => land(x + a, z + b)))) h[k] = QUAY; }
    // Stranden is level from the water to the houses, and rises gently behind them.
    else if (d > -90 && x < 25 && x > -230 && land(x, z)) h[k] = QUAY + (h[k] - QUAY) * Math.max(0, Math.min(1, (-42 - d) / 48));
  }
}
