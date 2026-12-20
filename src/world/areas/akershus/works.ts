import { lamps } from '../../../shade/lamps';
import { noise, type Point } from '../../landmarks/builder';
import { PLAIN, face, lantern } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { DECKS, KONGENS, STRAND, ZONES, height, line, type Spot2 } from './ground';
import { Fort, STONE } from './kit';

const IRON = '#2c302f', BRONZE = '#5c7a69', RED = '#a5402f', PALE = '#d9d6cc', at = (x: number, z: number): number => height(x, z) ?? 0;
const zone = (name: string) => ZONES.find((o) => o.name === name)!;
/** Points every few metres along a line. */
function* along(p: readonly Spot2[], every: number, from = every / 2): Generator<[x: number, z: number, dx: number, dz: number]> {
  let next = from;
  for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (next <= l) { const t = next / l; yield [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; next += every; } next -= l; }
}
/** A line moved sideways, to the right for somebody who follows it. */
const beside = (p: readonly Spot2[], d: number): Spot2[] => p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * d, z + ((b[0] - a[0]) / l) * d]; });

// ---------- walls on the edge of the ramparts ----------

/** Earth parapet on the edge of a zone, with openings for guns between its pieces. Its outer side is flush with the wall below. */
function parapet(b: Fort, name: string, p: string, up: number, o: { every?: number; thick?: number; turf?: boolean; right?: boolean; css?: string } = {}): void {
  const { every = 0, thick = 0.8, turf = false, right = false, css } = o, z = zone(name), pts = line(p), out: string[][] = [[]];
  const push = (x: number, y: number, top: number): void => { out.at(-1)!.push(`${x.toFixed(2)},${y.toFixed(2)},${top.toFixed(2)}`); };
  const edge = beside(pts, (right ? 1 : -1) * (thick / 2)), top = (x: number, y: number): number => z.at(x, y) + up;
  if (!every) edge.forEach(([x, y]) => push(x, y, top(x, y)));
  else { let last: Spot2 = edge[0]; push(last[0], last[1], top(...last)); for (const [x, y, dx, dz] of along(edge, every)) { push(x - dx * 0.6, y - dz * 0.6, top(x, y)); out.push([]); push(x + dx * 0.6, y + dz * 0.6, top(x, y)); last = [x, y]; } push(...edge.at(-1)!, top(...edge.at(-1)!)); }
  for (const s of out) if (s.length > 1) b.wall3(s.join(' '), { thick, cap: turf ? 'turf' : 'stone', css, deep: up + 0.7 });
  if (every) for (const [x, y, dx, dz] of along(edge, every)) b.wall3(`${x - dx * 0.65},${y - dz * 0.65},${top(x, y) - up * 0.55} ${x + dx * 0.65},${y + dz * 0.65},${top(x, y) - up * 0.55}`, { thick, css, deep: up });
}
/** Where the parapets run; guns stand behind the openings in `GUNS`. */
const BASTION = '430,1061 429,1040 428,1008 430,1007.5 439,1015.5 453,1031 470.5,1048.5', RAMPART = '436.8,1183 437,1172 437.5,1150 437.7,1110 438,1061 430,1061';
const CARL = '487,1409 482.2,1416 482.2,1428 477,1440 563,1479 563,1413 529,1402 523,1406';
export function* parapets(): Generator<Fort> {
  let b = new Fort(); parapet(b, 'upper', BASTION, 1.15, { every: 7.5, thick: 1.8, turf: true, right: true }); yield b;
  b = new Fort(); parapet(b, 'upper', RAMPART, 1.3, { every: 13, thick: 1.8, turf: true, right: true }); yield b;
  b = new Fort(); parapet(b, 'carl', CARL, 1.1, { every: 8, thick: 1.8, turf: true, right: false }); yield b;
  b = new Fort();
  parapet(b, 'upper', '487,1129 487.5,1150 486,1200 490.5,1206 494,1210', 0.8, { right: true });
  parapet(b, 'upper', '499,1208.5 501.5,1212 504.5,1217 507.5,1224.5 505,1242 503,1256 501.5,1268 501,1278', 0.7, { right: true });
  yield b;
  b = new Fort(); parapet(b, 'ward', '577,1245 565,1270 558.6,1289 557.4,1304', 1.15, { right: true }); parapet(b, 'ward', '547.4,1337 545,1350 538,1370 533,1385 529.4,1400.6', 1.15, { right: true }); yield b;
  // Along Festningsplassen: a low white wall with an iron rail.
  b = new Fort(); for (const p of ['641,1199 627,1247 612,1282 600.6,1318', '596.2,1337.2 589,1347 585.5,1352 584.5,1400 583.5,1450 583.5,1500']) parapet(b, 'plass', p, 0.75, { thick: 0.4, right: false, css: '#dfd9cb' }); yield b;
  // Along the top of the rock, down to the sea.
  for (const [from, to] of [[6, 22], [22, 40], [40, 60]]) { b = new Fort(); b.edge(from, to, 0.95); yield b; }
}

// ---------- paths, streets and squares ----------

const FESTNING = '547,1318.5 541.5,1313 536,1303 530,1290 521.5,1272 520,1265 525,1245 534,1223 536,1189 538.7,1146 535,1132 524,1121 504,1115 487,1116 475,1122 471,1145 471,1182 469.3,1205 469,1218', UP = '466,1240 463,1250 458.5,1262 457,1274';
export function* paths(): Generator<Fort> {
  let b = new Fort();
  // Akershusstranda with its markings, kerbs and the strip of gravel under the rock.
  b.way(STRAND, 8, 'asphalt'); yield b; b = new Fort();
  for (const d of [-3.75, 3.75]) b.way(beside(STRAND, d), 0.12, 'paint'); yield b; b = new Fort();
  let k = 0; for (const [x, z, dx, dz] of along(STRAND, 9)) { if (k++ % 8 === 5) for (let i = -3; i <= 3; i++) b.way([[x - dx * 1.5 - dz * i, z - dz * 1.5 + dx * i], [x + dx * 1.5 - dz * i, z + dz * 1.5 + dx * i]], 0.5, 'paint'); else b.way([[x - dx * 1.5, z - dz * 1.5], [x + dx * 1.5, z + dz * 1.5]], 0.12, 'paint'); }
  yield b; b = new Fort();
  b.way(beside(STRAND, -5.4), 2.2, 'gravel', '#c9c2b4'); yield b; b = new Fort();
  b.way(KONGENS.slice(0, -3), 7.5, 'asphalt'); for (const d of [-4.7, 4.7]) b.way(beside(KONGENS.slice(0, -3), d), 2, 'asphalt', '#8f9091'); yield b; b = new Fort();
  // Inside the walls.
  for (const [from, to] of [[0, 8], [7, 14], [13, 99]]) { b.way(line(FESTNING).slice(from, to), 5, 'cobble'); yield b; b = new Fort(); } // a part at a time, as it takes a while
  b.way(line(UP), 5, 'cobble'); yield b; b = new Fort();
  b.square(line('524,1282 548,1290 546,1316 543,1334 530,1331 531.6,1325 498,1319.6 498,1313 502,1312 518.6,1317.8 524.8,1299.6 519,1297'), 'cobble'); yield b; b = new Fort(); // Michael von Sundts plass
  b.square(line('455.8,1259.6 465,1254 471,1262 472,1274.6 444,1274.6 446,1266'), 'cobble');
  b.way(line('555.9,1149 551,1200 551,1235 543,1277 538,1290'), 3.6, 'gravel'); b.way(line('538,1146 556,1149 600,1163 607,1182 603,1201 580,1228 573,1240 558,1284 549,1296'), 3.4, 'gravel'); yield b; b = new Fort();
  b.way(line('446,1057 446.4,1100 446,1146 444,1172 446,1190 452,1200 468,1203'), 2.4, 'gravel'); b.way(line('446,1057 438,1050 436,1022 443,1022 466,1050 456,1060 446,1066'), 2.2, 'gravel'); yield b; b = new Fort();
  b.way(line('439,1270 433.4,1277 434.6,1290 436,1300 436.5,1315 437,1325 440,1345 446.6,1365 451,1377 460,1388 475,1393 484,1393 500,1390.6 515,1386 522,1372 536,1352 541,1334'), 3.2, 'gravel'); b.way(line('454,1268 446,1272 439,1270'), 3, 'cobble'); yield b; b = new Fort();
  b.way(line('396.5,1200 402,1180 404,1150 401.6,1120 406,1100 404,1060 402,1030 400,990 400,974'), 0.1, 'gravel'); b.way(line('411,1184 412,1160 409,1140 407,1128 404.3,1121 405.2,1115.5 412.7,1108.3 418.5,1101 420,1086 418,1056 414,1040 410,1010 409,985 430,988 470,986 486,1000 486,1024 478,1038 476,1048 494,1058 506,1066'), 2.6, 'gravel'); yield b; b = new Fort();
  b.way(line('543,1404 540,1411 500,1406 492,1399 487,1394'), 2.6, 'gravel'); b.way(line('497,1409 500,1438 545,1458 548,1416'), 2.4, 'gravel'); b.way(line('497,1326 490,1340 490,1380 489,1392'), 2.6, 'gravel'); yield b; b = new Fort();
  // Festningsplassen: asphalt roads across the gravel, and the square of the museums in cobbles.
  b.way(line('595.5,1333.8 604,1337 618,1338 640,1338 700,1345 760,1352 799,1356'), 7, 'asphalt', '#7a7a79'); yield b; b = new Fort(); b.way(line('618,1337 630,1312 640,1285 655,1235 664,1200 668,1160'), 6, 'asphalt', '#7a7a79'); b.way(line('640,1338 628,1380 612,1420 606,1480 610,1520 625,1545'), 5, 'asphalt', '#7a7a79'); yield b; b = new Fort();
  b.square(line('668,1488 738,1462 756,1478 766,1518 700,1548 682,1520'), 'cobble'); yield b;
}

// ---------- the bridge ----------

/** Its arches from west to east: middle and width. The street goes through the second. */
const SPANS = [[15, 10], [30.2, 13], [43.2, 8]];
export function* bridge(): Generator<Fort> {
  const b = new Fort(), [p] = DECKS, [a, , , d] = p.p, [, c, e] = p.p, y = (x: number): number => p.at(x, 0);
  // Deck: cobbles on top, arches of stone underneath over the street.
  const q = (s: Spot2, h: number): Point => [s[0], h, -s[1]], n = 12, l = (s: Spot2, t: Spot2, i: number): Spot2 => [s[0] + ((t[0] - s[0]) * i) / n, s[1] + ((t[1] - s[1]) * i) / n];
  for (let i = 0; i < n; i++) { const [s0, s1, t0, t1] = [l(a, d, i), l(a, d, i + 1), l(c, e, i), l(c, e, i + 1)]; b.sett.quad('top', q(s0, y(s0[0])), q(s1, y(s1[0])), q(t1, y(t1[0])), q(t0, y(t0[0])), '#cfcac2', PLAIN); }
  yield b;
  const w = new Fort();
  for (const [s, t] of [[a, d], [e, c]] as const) { // south side, and north side from the other end
    const f = face([s[0], -s[1]], [t[0], -t[1]]), base = 5, holes = (s === a ? SPANS : [...SPANS].reverse().map(([x, wide]) => [f.len - x, wide])).map(([x, wide]) => ({ x, w: wide, y0: base - 0.4, y1: 9.4, depth: 3.5, rise: 1, shade: 0.6 }));
    w.pierce('brick', f, 0, f.len, base - 0.4, 10, '#cfc7b8', holes); for (const h of holes) w.hood('stone', f, h, 0.35, 0.08, '#d9d2c3'); w.bar(f, 0, f.len, 9.8, 10.05, 0, 0.12, '#d9d2c3');
    const from = s === a ? 0 : 6.2; // where the house of the bridge guard stands there is no parapet
    w.bar(f, from, f.len, 10, 10.95, -0.35, 0, '#cfc7b8'); w.bar(f, from, f.len, 10.95, 11.08, -0.42, 0.07, '#d9d2c3');
    const r = [w.at(f, from, 0, 0), w.at(f, f.len, 0, 0), w.at(f, f.len, 0, -0.4), w.at(f, from, 0, -0.4)].map((v): [number, number] => [v[0], v[2]]); w.prism(r, 8.5, 11.1);
    for (let i = 0; i <= holes.length; i++) { const l0 = holes[i - 1], l1 = holes[i], x0 = l0 ? l0.x + l0.w / 2 : 0, x1 = l1 ? l1.x - l1.w / 2 : f.len, m = [w.at(f, x0, 0, 0), w.at(f, x1, 0, 0), w.at(f, x1, 0, -3.5), w.at(f, x0, 0, -3.5)].map((v): [number, number] => [v[0], v[2]]); w.prism(m, 3, 8.6); }
  }
  yield w;
}

// ---------- small things ----------

/** Muzzle-loader on a low carriage, pointing along (dx, dz). */
function gun(b: Fort, x: number, z: number, dx: number, dz: number, big = 1): void {
  const y = at(x, z), p = (f: number, s: number, h: number): Point => [x + dx * f * big - dz * s * big, y + h * big, -(z + dz * f * big + dx * s * big)];
  b.tube([{ p: p(-0.95, 0, 0.78), r: 0.07 }, { p: p(-0.85, 0, 0.78), r: 0.2 }, { p: p(0.1, 0, 0.82), r: 0.17 }, { p: p(1.35, 0, 0.9), r: 0.12 }, { p: p(1.45, 0, 0.905), r: 0.155 }, { p: p(1.55, 0, 0.91), r: 0.13 }], BRONZE, 7);
  for (const s of [-0.24, 0.24]) { b.tube([{ p: p(-1.1, s, 0.36), r: 0.08, r2: 0.16 }, { p: p(0, s, 0.58), r: 0.08, r2: 0.27 }, { p: p(0.6, s, 0.56), r: 0.08, r2: 0.27 }], RED, 4); for (const f of [-0.7, 0.35]) b.tube([{ p: p(f, s * 1.45, 0.2), r: 0.2 }, { p: p(f, s * 1.9, 0.2), r: 0.2 }], '#3c3a38', 8); }
}
/** Pale sentry box with a pointed roof and a ball, its opening towards (dx, dz). */
function sentry(b: Fort, x: number, z: number, dx: number, dz: number): void {
  const y = at(x, z), p = (f: number, s: number, h: number): Point => [x + dx * f - dz * s, y + h, -(z + dz * f + dx * s)], q = 0.55, c = [[q, -q], [q, q], [-q, q], [-q, -q]];
  const wall = (i: number, k: number): void => { const [a, d] = [c[i], c[(i + 1) % 4]]; b.quad('stone', p(a[0], a[1], 0), p(d[0], d[1], 0), p(d[0], d[1], 2.2), p(a[0], a[1], 2.2), PALE, PLAIN, k); b.quad('stone', p(d[0], d[1], 0), p(a[0], a[1], 0), p(a[0], a[1], 2.2), p(d[0], d[1], 2.2), PALE, PLAIN, 0.6); };
  for (const i of [1, 2, 3]) wall(i, 1 - i * 0.04);
  for (const s of [-1, 1]) { b.quad('stone', p(q, s * q - (s > 0 ? 0.16 : 0), 0), p(q, s * q + (s > 0 ? 0 : 0.16), 0), p(q, s * q + (s > 0 ? 0 : 0.16), 2.2), p(q, s * q - (s > 0 ? 0.16 : 0), 2.2), PALE, PLAIN); } b.quad('stone', p(q, -q, 1.9), p(q, q, 1.9), p(q, q, 2.2), p(q, -q, 2.2), PALE, PLAIN); b.quad('stone', p(q + 0.02, -0.16, 1.94), p(q + 0.02, 0.16, 1.94), p(q + 0.02, 0.16, 2.17), p(q + 0.02, -0.16, 2.17), '#b03a2e', PLAIN);
  for (let i = 0; i < 4; i++) { const [a, d] = [c[i], c[(i + 1) % 4]], k = 1.25; b.quad('top', p(a[0] * k, a[1] * k, 2.2), p(d[0] * k, d[1] * k, 2.2), p(0, 0, 3), p(0, 0, 3), '#8d949a', PLAIN, 1 - i * 0.05); } b.egg(p(0, 0, 3.08), [0.11, 0.11, 0.11], '#d9b24c', 0, 6);
  b.prism(c.map(([f, s]): [number, number] => { const v = p(f, s, 0); return [v[0], v[2]]; }), y - 0.5, y + 2.6);
}
function bench(b: Fort, x: number, z: number, dx: number, dz: number): void {
  const y = at(x, z), p = (f: number, s: number, h: number): Point => [x + dx * f - dz * s, y + h, -(z + dz * f + dx * s)];
  for (const [f, h] of [[-0.15, 0.45], [0, 0.45], [0.15, 0.45], [-0.25, 0.7], [-0.3, 0.88]]) b.tube([{ p: p(f, -0.9, h), r: 0.06, r2: 0.025 }, { p: p(f, 0.9, h), r: 0.06, r2: 0.025 }], '#7a5a3f', 4, 0); for (const s of [-0.7, 0.7]) b.tube([{ p: p(0.12, s, 0), r: 0.04 }, { p: p(0.05, s, 0.43), r: 0.04 }, { p: p(-0.22, s, 0.45), r: 0.035 }, { p: p(-0.3, s, 0.92), r: 0.03 }], IRON, 5);
}
/** Where cannons stand: on the bastion in the north-west, the rampart, Prins Carls bastion, and in front of the museum. */
function* guns(): Generator<[number, number, number, number, number]> {
  for (const [p, every, d, s] of [[BASTION, 7.5, 3.2, 1], [CARL, 8, -3.2, -1], [RAMPART, 26, 3.2, 1]] as const) for (const [x, z, dx, dz] of along(beside(line(p), d), every)) yield [x, z, dz * s, -dx * s, 1.15];
  for (let i = 0; i < 6; i++) yield [692 + i * 7, 1500 - i * 2.6, -0.36, -0.93, 1.3];
  for (let i = 0; i < 4; i++) yield [425 + i * 0.6, 1228 + i * 3.2, -1, 0, 1.2];
}
const SENTRIES: readonly (readonly [number, number, number, number])[] = [[526.6, 1299, 0.94, 0.34], [452.4, 1273.6, 0, -1], [461.8, 1273.6, 0, -1], [558, 1323.6, 0.95, 0.3], [600.6, 1322.6, 0.9, 0.3], [688, 1449.4, 0, -1]];
export function* things(): Generator<Fort> {
  let b = new Fort(), n = 0;
  for (const g of guns()) { gun(b, ...g); if (++n % 12 === 0) { yield b; b = new Fort(); } }
  for (const s of SENTRIES) sentry(b, ...s); yield b; b = new Fort();
  for (const [x, z, dx, dz] of [[444, 1070, -1, 0], [444, 1092, -1, 0], [444, 1120, -1, 0], [443, 1160, -1, 0], [408.6, 1126, -1, 0], [408, 1168, -1, 0], [500.5, 1134, 1, 0], [521.5, 1170, -1, 0], [521.5, 1158, -1, 0], [497.5, 1180, 0.8, 0.6], [552, 1422, 0, 1], [503, 1410, 0, 1], [446, 1400, 0, 1], [432, 1232, -1, 0], [432, 1244, -1, 0], [530, 1306, 0.4, -0.9], [404.5, 1060, -1, 0], [404.5, 1025, -1, 0], [440, 946, 0, -1], [470, 946, 0, -1]]) bench(b, x, z, dx, dz);
  yield b; b = new Fort();
  // Guarded memorial for those who were shot here: two upright stones and a low one, on flags below a bank.
  { const y = at(478, 1204); b.box('stone', [474.6, -1206.6, 481.4, -1201.4], y - 0.6, y + 0.12, '#bdb8ad'); for (const s of [-1, 1]) b.box('stone', [478 + s * 1.5 - 0.5, -1204.2, 478 + s * 1.5 + 0.5, -1203.8], y, y + 2.5, '#a9a59c'); b.box('stone', [476.9, -1204.3, 479.1, -1203.7], y, y + 0.75, '#b7b2a8'); for (let i = 0; i < 5; i++) b.egg([477.2 + i * 0.4, y + 0.22, -1204.7], [0.13, 0.1, 0.13], i % 2 ? '#b8323a' : '#e9e2d2', 0, 6); b.block([474.6, -1206.6, 481.4, -1201.4], y - 1, y + 1); }
  // The stage by the dam: a grey roof like a tent that grows out of the bank.
  { const p = line('490.8,1168.6 497.8,1153.7 503.8,1164.2 505.2,1176.4'), y = [at(490.8, 1168.6) + 0.1, 16, 15.2, 15.6], q = (i: number, up = 0): Point => [p[i][0], y[i] + up, -p[i][1]], m: Point = [498.4, 18.6, -1166]; for (let i = 0; i < 4; i++) { b.lead.quad('top', q((i + 1) % 4), q(i), m, m, '#6d7883', PLAIN, 1 - i * 0.04); } for (const i of [1, 2, 3]) b.post(p[i][0], -p[i][1], at(...p[i] as [number, number]) - 0.3, y[i], 0.09, IRON); }
  // Flagpole behind Knutstårnet, and one on Festningsplassen.
  for (const [x, z, h] of FLAGS) { const y = at(x, z); b.lathe('stone', [x, -z], [[0.45, y - 0.4], [0.45, y + 0.3], [0.12, y + 0.35], [0.06, y + h]], '#efece4', 8); b.egg([x, y + h + 0.12, -z], [0.16, 0.16, 0.16], '#d9b24c', 0, 8); }
  yield b; b = new Fort();
  // Doors in the rock by the street, shut with iron: the tunnels behind are not for visitors.
  for (const [x, z, t, w, h] of [[404.2, 1101.4, -0.25, 3, 3.4], [396.1, 1150, 0, 2.6, 3], [396.1, 1124, 0, 2, 2.6], [388.6, 1003, 0, 2.8, 3.2]] as const) { const y = 2.2, f = face([x + Math.sin(t) * 2, -(z - 2)], [x - Math.sin(t) * 2, -(z + 2)]), o = { x: f.len / 2, w, y0: y, y1: y + h, depth: 0.5, rise: w / 2, fill: GLASS.oak }; b.pierce('brick', f, 0, f.len, y - 0.6, y + h + 1.1, STONE, [o]); b.hood('stone', f, o, 0.35, 0.1, '#d8d2c4', y); for (const s of [0, f.len]) { const g = b.at(f, s, 0, 0), k = b.at(f, s, 0, -5); s ? b.quad('brick', [g[0], y - 0.6, g[2]], [k[0], y - 0.6, k[2]], [k[0], y + h + 1.1, k[2]], [g[0], y + h + 1.1, g[2]], STONE, [0, 0, 1.1, 1]) : b.quad('brick', [k[0], y - 0.6, k[2]], [g[0], y - 0.6, g[2]], [g[0], y + h + 1.1, g[2]], [k[0], y + h + 1.1, k[2]], STONE, [0, 0, 1.1, 1]); } const c = [0, f.len].flatMap((s) => [b.at(f, s, y + h + 1.1, 0.1), b.at(f, s, y + h + 1.1, -5)]); b.quad('top', c[0], c[2], c[3], c[1], STONE, PLAIN); b.prism([c[0], c[2], c[3], c[1]].map((q): [number, number] => [q[0], q[2]]), y - 1, y + h + 1); }
  yield b;
  // Lamps: tall masts by the shore, iron lanterns inside.
  b = new Fort(); n = 0;
  for (const [x, z, dx, dz] of along(beside(STRAND, -4.7), 30)) { const y = at(x, z); b.lathe('stone', [x, -z], [[0.14, y - 0.3], [0.1, y + 3], [0.06, y + 9]], '#767b7d', 7); const e: Point = [x - dz * 1.6, y + 9.3, -(z + dx * 1.6)]; b.rod([x, y + 8.95, -z], e, 0.05, '#767b7d'); b.egg(e, [0.34, 0.09, 0.16], '#e9e6da', 0, 6); lamps.add(e[0], e[1], -e[2], { power: 1.2, reach: 1.7 }); if (++n % 9 === 0) { yield b; b = new Fort(); } }
  for (const [x, z] of LAMPS) { lantern(b, x, -z, at(x, z), 3.6, 0); if (++n % 9 === 0) { yield b; b = new Fort(); } }
  yield b;
}
const LAMPS = line(`464,1250 450,1268 473,1150 473,1180 473,1120 540,1160 539,1200 528,1250 517,1262 538,1284 545,1300 534,1312 441,1335 447,1360 470,1395 495,1396 522,1378 457,1290 455.5,1312 456,1334 467.5,1210
  753,1355 761,1340 686,1362 667,1354 685,1315 681,1330 691,1300 677,1346 656,1351 641,1346 622,1337 613,1345 594,1318 582,1380 561,1381 568,1412 581,1448 568,1483 656,1314 670,1304 640,1240 660,1190 700,1520 735,1500 660,1545`);
export const FLAGS: readonly (readonly [x: number, z: number, h: number])[] = [[425, 1260.6, 15], [640, 1322, 13]];

/** Karpedammen: the water in front of the stage, with a rim of stones. */
export function dam(): Fort {
  const b = new Fort();
  const p = line('519.2,1146.9 518.7,1153.9 516.9,1162.1 517,1170.8 516.7,1178.2 518.1,1182 515.1,1180.9 509,1173.9 507,1165.6 504,1156.1 503.9,1151 502.8,1146.4 502.9,1142.5 505,1140.2 508.3,1139.3 512.2,1140.3 516.8,1143.1'), n = p.length;
  for (let i = 0; i < n; i++) { const [a, c] = [p[i], p[(i + 1) % n]], l = Math.hypot(c[0] - a[0], c[1] - a[1]), m = Math.max(1, Math.round(l / 0.9)); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t, r = 0.4 + noise(i * 7 + k) * 0.25; b.egg([x, Math.max(at(x, z), 12.9) + 0.02, -z], [r, 0.22, r * 0.8], noise(k * 3 + i) > 0.5 ? '#a8a399' : '#969188', k, 6); } }
  b.prism(p.map(([x, z]): [number, number] => [x, -z]), 11, 13.5);
  return b;
}
export const POND = line('518.9,1146.9 518.4,1153.9 516.6,1162.1 516.7,1170.8 516.4,1178.2 517.8,1181.7 515.1,1180.6 509.3,1173.9 507.3,1165.6 504.3,1156.1 504.2,1151 503.1,1146.4 503.2,1142.6 505.1,1140.5 508.3,1139.6 512.2,1140.6 516.6,1143.3');

// ---------- trees ----------

/** Trees the map does not have, as it knows none south of z = 1250. The rest are planted with those of the town. */
const TREES = line(`434,1334 440,1361 425,1288 431,1314 439,1250 526,1396 514,1375 487,1389 476,1389 504,1381 530,1372 541,1403 519,1396 562,1410 526,1434 525,1426 531,1431 461,1363 534,1374 499,1294 478,1256 438,1302 726,1302 739,1554 676,1401 689,1485 720,1600 789,1372 707,1363 764,1294 761,1319 595,1534 678,1468 738,1286 772,1545 680,1390
  687,1482 733,1557 716,1365 778,1312 609,1584 733,1305 705,1457 747,1312 675,1410 697,1362 607,1543 683,1475 732,1297 678,1395 694,1479 675,1462 776,1536 680,1383 687,1360 736,1369 613,1570 622,1571 775,1319 558,1543 767,1601 779,1575 715,1549 788,1557 623,1355 558,1329 552,1349 556,1334 554,1342 567,1303 562,1315 555,1497 552,1490 564,1309 571,1289 497,1455 511,1461 493,1453
  646,1495 653,1498 660,1501 666,1504 652,1491 669,1497 676,1500 674,1488 668,1491 635,1473 643,1470 648,1467 654,1464 657,1456 648,1461 636,1465 642,1457 655,1562 640,1597 765,1245 776,1250 759,1241 789,1250 795,1253`);
/** Crowns and trunks, as the trees of the town are made. */
export function* trees(): Generator<Fort> {
  let b = new Fort();
  for (let i = 0; i < TREES.length; i++) {
    const [x, z] = TREES[i], y = at(x, z), s = 0.8 + noise(i * 3.3) * 0.5, r = 2.5 * s;
    b.lathe('stone', [x, -z], [[0.3 * s, y - 0.4], [0.2 * s, y + 3.4 * s]], '#5a4a3c', 6);
    const { crown } = b; crown.add(x, y + 5 * s, z, r, 1.1); crown.add(x + 0.9 * s, y + 6.5 * s, z + 0.6 * s, r * 0.8, 1.05);
    b.prism([[x - 0.25, -z - 0.25], [x + 0.25, -z - 0.25], [x + 0.25, -z + 0.25], [x - 0.25, -z + 0.25]], y - 1, y + 3);
    if (i % 12 === 11) { yield b; b = new Fort(); }
  }
  yield b;
}
/** Ivy and bushes at the foot and on the ledges of the rock are made with it; these stand on the slopes inside. */
export function* shrubs(): Generator<Fort> {
  let b = new Fort(), n = 0;
  for (const [p, every] of [['492,1124 492,1150 490,1176 491,1200', 3.4], ['463,1090 474,1100', 3], ['484,1300 492,1290 500,1276', 3.6], ['424,1250 426,1230 430,1212', 5], ['556,1318 557,1290', 6], ['455,1366 462,1372', 3], ['468,1430 474,1424 478,1432', 3]] as const) for (const [x, z] of along(line(p), every)) { const r = 0.9 + noise(x * 3 + z) * 1.1; b.bush([x + noise(z) * 2 - 1, at(x, z) - 0.25, -(z + noise(x) * 2 - 1)], r, r * 1.1, noise(x + z) > 0.75 ? '#8d8a4c' : '#6a8745'); if (++n % 25 === 0) { yield b; b = new Fort(); } }
  yield b;
}
