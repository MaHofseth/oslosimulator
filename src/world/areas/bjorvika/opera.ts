import { mix, noise, type Kit, type Spot, type Style, type V3 } from './kit';
import type { Surface } from './surfaces';

/**
 * Operahuset (Snøhetta, 2008). The plan is OSM way 810259696. The heights and everything inside the outline were worked out
 * from two aerial photographs, one from the south-west and one from the north-west, by solving for the two cameras with points
 * of known position; corners agree to about two metres. All coordinates are map x, height, map z.
 */
const WHITE = '#ffffff', EDGE = '#eeeeea';
// Corners of the footprint at the water.
const NW: Spot = [1289.7, 1134.9], SW: Spot = [1261.3, 1233.8], WEST: Spot = [1268, 1207];
// The great slope: its foot, its northern edge up to the roof, its southern edge up to the lookout over the fjord.
const FOOT_N: V3 = [1297, 4.3, 1201.6], FOOT_S: V3 = [1304, 4.3, 1239.8], KINK: V3 = [1402, 20.5, 1172.2], NE: V3 = [1449, 21.5, 1187.7], SMID: V3 = [1389, 15, 1281.4], PROW: V3 = [1443, 21, 1307.4];
const DOORS: V3 = [1398, 10, 1170.8]; // where the lower north slope runs out against the wall
// The glass room around the auditorium: its floor, and the rim of its roof.
const G_NW: V3 = [1336.6, 9.9, 1210], G_SW: V3 = [1329, 8.9, 1237.5], G_N: V3 = [1396, 20, 1202], G_S: V3 = [1409, 18.4, 1277], RIM_NW: V3 = [1338.4, 22.8, 1209.6], RIM_SW: V3 = [1330.6, 22.2, 1238.6];
// Eastern edge of the part one can walk on.
const R1: V3 = [1455, 21.5, 1208], R2: V3 = [1436, 21.3, 1250], R3: V3 = [1424, 21, 1282], R4: V3 = [1449, 21, 1295];
const TERRACE = 3;

const UP: V3 = [0, 1, 0];
const lerp = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const drop = (p: V3, d: number): V3 => [p[0], p[1] - d, p[2]];
const at = (p: Spot, y: number): V3 => [p[0], y, p[1]];
/** Level direction to the right of the way from a to b. */
const right = (a: V3, b: V3): V3 => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [-(b[2] - a[2]) / l, 0, (b[0] - a[0]) / l]; };
const push = (p: V3, n: V3, d: number): V3 => [p[0] + n[0] * d, p[1], p[2] + n[2] * d];

export function opera(kit: Kit): void {
  kit.from = [1330, 0, 1210];
  const marble = (...p: V3[]) => kit.face('marble', p, UP, WHITE, { part: 'top' });
  const wall = (surface: Surface, a: V3, b: V3, y0: number, css = WHITE, style?: Style) => kit.face(surface, [[a[0], y0, a[2]], [b[0], y0, b[2]], b, a], right(a, b), css, style);

  // The roof comes up out of the fjord as a beach of marble.
  // It is a little steeper for the first metres than in reality, to stay above the shore the height data has there.
  const nw = at(NW, 1.4), west = at(WEST, 0.5), sw = at(SW, 0.2), quay: V3 = [1303, 4.2, 1251.2], k1: V3 = [1302, 3.3, 1139.15], k2: V3 = [1285, 2.8, 1204], k3: V3 = [1283, 2.8, 1242.9];
  marble(nw, west, k2); marble(nw, k2, k1); marble(west, sw, k3); marble(west, k3, k2);
  marble(k1, DOORS, FOOT_N); marble(k1, FOOT_N, k2); marble(k2, FOOT_N, FOOT_S); marble(k2, FOOT_S, k3); marble(k3, FOOT_S, quay);
  marble(FOOT_N, KINK, G_N, G_NW); marble(FOOT_N, G_NW, G_SW, FOOT_S); marble(FOOT_S, G_SW, G_S, SMID); marble(SMID, G_S, PROW);
  marble(KINK, NE, G_N);
  const hub: V3 = [1405, 22, 1240], rim = [RIM_NW, G_N, NE, R1, R2, R3, G_S, RIM_SW];
  rim.forEach((p, i) => marble(hub, p, rim[(i + 1) % rim.length]));
  marble(R3, R4, PROW); marble(R3, PROW, G_S);

  // Walls towards the street and the inlet. Counter-clockwise from above, so that `right` is always outside.
  const east = at([1451.5, 1188.5], 21.4);
  wall('cassette', NE, KINK, -1); wall('cassette', KINK, DOORS, -1); wall('cassette', DOORS, k1, -2, '#f4f4f0'); wall('cassette', k1, nw, -2, '#f4f4f0');
  wall('cassette', east, NE, -1);
  wall('marble', nw, west, -3, '#c9c8c2'); wall('marble', west, sw, -3, '#c9c8c2'); wall('marble', sw, k3, -3, '#d9d8d2'); wall('marble', k3, quay, -3, '#d9d8d2');
  // Slots in the north wall.
  const slot = (k0: number, k1: number, y0: number, y1: number) => { const n = right(DOORS, nw), p = push(lerp(DOORS, nw, k0), n, 0.06), q = push(lerp(DOORS, nw, k1), n, 0.06); wall('curtain', [p[0], y1, p[2]], [q[0], y1, q[2]], y0, '#8f9ca2'); };
  slot(0.02, 0.1, 1.6, 4.2); slot(0.16, 0.34, 2.4, 3.9);

  // Glass under the two ramps, with the edge of the slope standing over it.
  const n0 = right(KINK, FOOT_N), s0 = right(FOOT_S, SMID);
  kit.face('curtain', [push(FOOT_N, n0, -1), push(DOORS, n0, -1), push(KINK, n0, -1)], n0, '#86969d');
  for (const k of [0.3, 0.45, 0.6, 0.75, 0.88]) { const a = push(lerp(FOOT_N, DOORS, k), n0, -0.7), b = push(lerp(FOOT_N, KINK, k + 0.02), n0, -0.7); kit.rod(a, [b[0], b[1] - 1, b[2]], 0.28, '#e3e6e4', 6); }
  const lip = (a: V3, b: V3, n: V3, h = 1.15) => {
    const o = (p: V3, d: number) => push(p, n, d);
    kit.face('marble', [o(a, 0.5), o(b, 0.5), drop(o(b, 0.5), h), drop(o(a, 0.5), h)], n, EDGE);
    kit.face('marble', [o(a, 0.5), o(b, 0.5), o(b, -0.1), o(a, -0.1)], UP, WHITE, { part: 'top' });
    kit.face('plain', [drop(o(a, 0.5), h), drop(o(b, 0.5), h), drop(o(b, -1.6), h), drop(o(a, -1.6), h)], [0, -1, 0], '#b9bab6', { k: 0.8 });
  };
  lip(lerp(FOOT_N, KINK, 0.05), KINK, n0); lip(KINK, NE, right(NE, KINK), 1);
  lip(lerp(FOOT_S, SMID, 0.04), SMID, s0); lip(SMID, PROW, right(SMID, PROW));
  const glassS = push(SMID, s0, -1.4);
  kit.face('curtain', [[FOOT_S[0], TERRACE, FOOT_S[2]], [glassS[0], TERRACE, glassS[2]], [glassS[0], 14, glassS[2]], [FOOT_S[0], 3.6, FOOT_S[2]]].map((p) => push(p as unknown as V3, s0, -0.4)), s0, '#8fa2a8', { wide: 1.6 });

  // Terrace along the water with its quay, and parasols.
  const end: Spot = [1395.7, 1298.7], step: Spot = [1400.6, 1287], bend: V3 = [1342, 4, 1271.7], inner: V3 = [1342, 4, 1258.4];
  marble(FOOT_S, quay, bend); marble(FOOT_S, bend, inner); marble(bend, at(end, TERRACE), at(step, TERRACE), [SMID[0], TERRACE, SMID[2]], inner);
  wall('marble', quay, bend, -3, '#dcdbd6'); wall('marble', bend, at(end, TERRACE), -3, '#dcdbd6'); wall('marble', at(end, TERRACE), at(step, TERRACE), -3, '#dcdbd6');
  for (let i = 0; i < 7; i++) { const p = lerp(bend, at(end, TERRACE), 0.08 + i * 0.12), q = push(p, right(bend, at(end, TERRACE)), -4.5); kit.rod(q, [q[0], TERRACE + 2.6, q[2]], 0.04, '#777', 4); kit.rod([q[0], TERRACE + 2.3, q[2]], [q[0], TERRACE + 2.9, q[2]], 1.7, '#f3f2ee', 4, 0.1); }

  foyer(kit);
  workshops(kit, wall);

  // Stage tower and the lower box over the second stage, both open-topped to look at.
  const tower: Spot[] = [[1386.2, 1221.5], [1373.4, 1249.2], [1394.5, 1260], [1407.3, 1232.3]], small: Spot[] = [[1394.4, 1178.6], [1387, 1199.6], [1406.5, 1208], [1414, 1187]];
  for (const [p, y0, y1] of [[tower, 20.5, 36.5], [small, 19.5, 27.6]] as const) {
    kit.ring('cassette', p, y0, y1); kit.lid('felt', p, y1 - 0.5, '#8b9094');
    kit.ring('cassette', p.map(([x, z], i): Spot => { const c = p[(i + 2) % 4], l = Math.hypot(c[0] - x, c[1] - z); return [x + ((c[0] - x) / l) * 0.9, z + ((c[1] - z) / l) * 0.9]; }).reverse(), y1 - 0.5, y1);
    kit.bulk(p, y0, y1);
  }
  kit.bulk([[NE[0], NE[2]], [KINK[0], KINK[2]], [1336, 1209], [1329, 1238], [1395, 1284], [1468.5, 1319.7], [1499.9, 1212]], -2, 14);
  crowd(kit);
}

/** The foyer: clear glass to the fjord on three sides, oak within, white struts leaning every way. */
function foyer(kit: Kit): void {
  const sides = [[G_N, G_NW, G_N, RIM_NW], [G_NW, G_SW, RIM_NW, RIM_SW], [G_SW, G_S, RIM_SW, G_S]] as const;
  for (const [a, b, c, d] of sides) {
    const n = right(a, b);
    kit.face('plain', [a, b, drop(d, 1.1), drop(c, 1.1)], n, '#9db8b8', { part: 'clear' });
    // The rim of the roof.
    const o = (p: V3, k: number) => push(p, n, k);
    kit.face('marble', [o(c, 0.45), o(d, 0.45), drop(o(d, 0.45), 1.2), drop(o(c, 0.45), 1.2)], n, EDGE);
    kit.face('marble', [o(c, 0.45), o(d, 0.45), o(d, -0.2), o(c, -0.2)], UP, WHITE, { part: 'top' });
    // Joints between the panes.
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), count = Math.round(l / 4);
    for (let i = 1; i < count; i++) { const p = lerp(a, b, i / count), q = lerp(c, d, i / count); if (q[1] - p[1] > 2) kit.face('plain', [o(p, 0.02), [p[0] + (b[0] - a[0]) / l * 0.07 + n[0] * 0.02, p[1], p[2] + (b[2] - a[2]) / l * 0.07 + n[2] * 0.02], [q[0] + (b[0] - a[0]) / l * 0.07 + n[0] * 0.02, q[1] - 1.1, q[2] + (b[2] - a[2]) / l * 0.07 + n[2] * 0.02], drop(o(q, 0.02), 1.1)], n, '#8fa09f'); }
  }
  const inset = (p: V3, k: number): V3 => [mix(p[0], 1375, k), p[1], mix(p[2], 1236, k)];
  kit.face('plain', [drop(inset(RIM_NW, 0.02), 1.15), drop(inset(RIM_SW, 0.02), 1.15), drop(inset(G_S, 0.04), 1.2), drop(inset(G_N, 0.04), 1.2)], [0, -1, 0], '#dcdcd6', { k: 0.85 });
  // The oak wall is the outside of the round auditorium.
  const bend = Array.from({ length: 15 }, (_, i): Spot => { const a = 0.9 + (i / 14) * 4.2, r = 20 + Math.sin(i * 1.3) * 0.7; return [1373 + Math.cos(a) * r * 1.15, 1234 + Math.sin(a) * r * 0.95]; });
  for (let i = 1; i < bend.length; i++) { const [a, b] = [bend[i - 1], bend[i]]; kit.face('oak', [at(a, 8), at(b, 8), at(b, 21.2), at(a, 21.2)], right(at(a, 0), at(b, 0)), WHITE, { shift: [i * 2.6, 0] }); kit.face('oak', [at(a, 8), at(b, 8), at(b, 21.2), at(a, 21.2)], right(at(b, 0), at(a, 0)), WHITE); }
  // Struts behind the glass, in leaning pairs.
  for (const [a, b, c, d, list] of [[G_NW, G_SW, RIM_NW, RIM_SW, [0.2, 0.55, 0.86]], [G_N, G_NW, G_N, RIM_NW, [0.62, 0.78, 0.93]], [G_SW, G_S, RIM_SW, G_S, [0.06, 0.2, 0.36]]] as const) {
    const n = right(a, b);
    for (const k of list) for (const lean of [-0.05, 0.05]) { const p = push(lerp(a, b, k), n, -2.2), q = push(lerp(c, d, Math.min(1, Math.max(0, k + lean))), n, -1.2); kit.rod(p, drop(q, 1.1), 0.34, '#f0f1ee', 8); }
  }
}

/** The workshops behind, "the factory": white metal with ribbons of windows and big studios hanging over Operagata. */
function workshops(kit: Kit, wall: (surface: Surface, a: V3, b: V3, y0: number, css?: string, style?: Style) => void): void {
  const n17: Spot = [1499.9, 1212], e1: Spot = [1488.2, 1245.5], e2: Spot = [1483.2, 1256.1], split: Spot = [1481.5, 1274.5], se: Spot = [1468.5, 1319.7], n18: Spot = [1451.5, 1188.5];
  const low = 14.5, high = 17.2, level = (p: Spot, y: number) => at(p, y);
  kit.lid('felt', [n18, n17, e1, e2, split, [R2[0], R2[2]], [R1[0], R1[2]], [NE[0], NE[2]]], low, '#7c8184');
  kit.lid('felt', [split, se, [PROW[0], PROW[2]], [R4[0], R4[2]], [R3[0], R3[2]], [R2[0], R2[2]]], high, '#7c8184');
  // Outer walls, then ribbons of glass laid on them.
  const runs: [Spot, Spot, number][] = [[n17, n18, low], [e1, n17, low], [e2, e1, low], [split, e2, low], [se, split, high]];
  for (const [a, b, top] of runs) wall('cassette', level(a, top), level(b, top), -1);
  wall('cassette', level([split[0], split[1]], high), [R2[0], high, R2[2]], low);
  const n = right(SMID, PROW), ribbon = (a: V3, b: V3, k0: number, k1: number, y0: number, y1: number, surface: Surface = 'curtain', css = '#b8c6cb') => { const out = right(a, b), p = push(lerp(a, b, k0), out, 0.07), q = push(lerp(a, b, k1), out, 0.07); wall(surface, [p[0], y1, p[2]], [q[0], y1, q[2]], y0, css); };
  // South front, its head cut off by the ramp.
  const foot: V3 = [SMID[0], 0, SMID[2]], corner = at(se, 0);
  kit.face('cassette', [foot, corner, at(se, high), [PROW[0], high, PROW[2]], [PROW[0], 19.8, PROW[2]], [SMID[0], 13.8, SMID[2]]], n);
  for (const [k0, k1, y0, y1] of [[0.03, 0.97, 1.6, 3.4], [0.16, 0.6, 5.2, 6.5], [0.66, 0.97, 5.2, 6.5], [0.3, 0.74, 8.9, 10.1], [0.78, 0.98, 8.9, 10.1]]) ribbon(foot, corner, k0, k1, y0, y1);
  for (const [k0, k1, y0] of [[0.05, 0.17, 11.2], [0.05, 0.17, 8.6], [0.05, 0.17, 5.4], [0.36, 0.58, 11.6], [0.8, 0.94, 12.4]]) ribbon(foot, corner, k0, k1, y0, y0 + 1.3, 'plain', '#a9adae');
  kit.face('plain', [drop(PROW, 1.2), [R4[0], R4[1] - 1.2, R4[2]], [R3[0], R3[1] - 1.2, R3[2]], SMID], [0, -1, 0], '#b9bab6', { k: 0.7 });
  wall('marble', PROW, R4, high, EDGE); wall('marble', R4, R3, high, EDGE); wall('cassette', R3, R2, high, EDGE); wall('cassette', R2, R1, low, EDGE); wall('cassette', R1, NE, low, EDGE);
  // East front: studios high up, offices below, loading doors.
  const a = at(se, 0), b = at(split, 0), c = at(e1, 0), d = at(n17, 0), e = at(n18, 0);
  for (const [k0, k1] of [[0.04, 0.36], [0.4, 0.62], [0.65, 0.97]]) ribbon(a, b, k0, k1, 12, 16, 'curtain', '#a9c9c9');
  ribbon(a, b, 0.02, 0.98, 8.6, 9.9); ribbon(a, b, 0.02, 0.98, 5.2, 6.5); ribbon(a, b, 0.02, 0.98, 1.6, 3.6);
  ribbon(c, d, 0.05, 0.95, 10.2, 12.8, 'curtain', '#a9c9c9'); ribbon(c, d, 0.1, 0.9, 6.2, 7.8); ribbon(c, d, 0.05, 0.95, 2.8, 4.6, 'plain', '#6f777b');
  ribbon(d, e, 0.04, 0.96, 10.4, 11.8); ribbon(d, e, 0.04, 0.96, 6.9, 8.3); ribbon(d, e, 0.04, 0.6, 3.2, 5);
  // The raised studio roof with its sunken yard, and roof lights over the scenery workshop.
  const box: Spot[] = [[1420, 1279], [1463, 1298.6], [1474.5, 1273], [1431.5, 1253.4]], yard: Spot[] = [[1423, 1276.5], [1434, 1281.5], [1443, 1261.5], [1432, 1256.5]];
  kit.ring('cassette', box, low, 23); kit.lid('plain', box, 22.6, '#8d979a'); kit.lid('marble', yard, 22.65, '#c9c9c4');
  for (let i = 0; i < 5; i++) { const x = 1462 + i * 6.2, z = 1204 + i * 2.8, p: Spot[] = [[x, z], [x + 3.6, z + 1.7], [x - 8, z + 27], [x - 11.6, z + 25.3]]; kit.block('curtain', p, low, low + 0.9, '#b9cfd0', ['curtain', '#c5dada']); }
  kit.bulk(box, 10, 23);
}

/** People on the marble: there always are. Seen from the trams they are a few pixels of colour. */
function crowd(kit: Kit): void {
  const COATS = ['#3b4654', '#8d2f2b', '#2e2e30', '#c9b37d', '#4f6b50', '#5a5f8c', '#d8d5cc', '#b35a2d'];
  const spots = (a: V3, b: V3, c: V3, n: number, seed: number) => Array.from({ length: n }, (_, i) => { let u = noise(seed + i * 1.7), v = noise(seed + i * 3.1); if (u + v > 1) { u = 1 - u; v = 1 - v; } return [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * u + (c[q] - a[q]) * v) as unknown as V3; });
  const all = [...spots(at(WEST, 0), FOOT_N, FOOT_S, 14, 1), ...spots(FOOT_N, KINK, G_NW, 10, 40), ...spots(FOOT_N, G_NW, FOOT_S, 8, 80), ...spots([1405, 22, 1240], RIM_NW, G_N, 8, 120), ...spots(FOOT_S, G_S, SMID, 7, 160), ...spots([1405, 22, 1240], G_N, NE, 6, 200)];
  all.forEach((p, i) => {
    const y = p[1] - 0.05, css = COATS[i % COATS.length];
    kit.rod([p[0], y, p[2]], [p[0], y + 0.85, p[2]], 0.15, '#2b2f38', 5); kit.rod([p[0], y + 0.8, p[2]], [p[0], y + 1.45, p[2]], 0.25, css, 5, 0.17); kit.rod([p[0], y + 1.45, p[2]], [p[0], y + 1.74, p[2]], 0.12, '#c99a7c', 5, 0.09);
  });
}
