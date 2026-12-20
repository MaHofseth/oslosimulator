import { lamps } from '../../../shade/lamps';
import { drum, faces, noise, turned, type Cell, type Face, type Point, type Rect } from '../../landmarks/builder';
import { grow, walls } from '../../jernbanetorget/kit';
import { face, PLAIN, rect, type Hole, type Plan } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { height } from './ground';
import { dormer } from './houses';
import { CAP, Fort, plan3, STONE } from './kit';

/** Colours of the walls: grey limestone below, pale red brick above, patched through four centuries. */
const WARM = '#cfc0ab', BRICK = '#dcb59c', SLATE = '#8f9497', GLAZE = '#4c4b4c', RED = '#c07a5c', COPPER = '#8fb3a2', LIME = '#e7e1d3', LEAD = '#878f92', IRON = '#2c302f', { dark, cross, white, tall, oak, night } = GLASS;
/** Rectangle from map coordinates: west, east, north, south. */
const area = (x0: number, x1: number, z0: number, z1: number): Rect => [x0, -z1, x1, -z0];
const low = (f: Face): number => { let h = 99; for (let i = 0; i <= 8; i++) { const x = (f.len * i) / 8; h = Math.min(h, height(f.u + f.du * x + f.dv * 0.7, -(f.v + f.dv * x - f.du * 0.7)) ?? 99); } return h === 99 ? 12 : h - 0.8; };

interface Look { /** Where stone gives way to brick. */ turn?: number; stone?: string; css?: string; holes?: Hole[]; foot?: number }
/** One side of a wing down to the ground: rubble below and brick above, with its openings cut through either. */
function side(b: Fort, f: Face, top: number, o: Look = {}): void {
  const foot = o.foot ?? low(f), t = Math.min(top, Math.max(foot, o.turn ?? top)), holes = o.holes ?? [];
  b.pierce('brick', f, 0, f.len, foot, t, o.stone ?? STONE, holes.filter((h) => h.y0 < t));
  if (t < top) b.red.pierce('brick', f, 0, f.len, t, top, o.css ?? BRICK, holes.filter((h) => h.y0 >= t));
  for (const h of holes) if (h.fill && h.fill !== oak) { b.bar(f, h.x - h.w / 2 - 0.06, h.x + h.w / 2 + 0.06, h.y0 - 0.14, h.y0, 0, 0.1, LIME); if (h.rise) b.red.hood('brick', f, h, 0.22, 0.03, RED); }
}
/** Windows at the same height: where along the wall, sill, width, height; round-headed if `rise`. */
const row = (xs: readonly number[], y: number, w: number, h: number, fill: Cell = cross, rise?: number, depth = 0.4): Hole[] => xs.map((x) => ({ x, w, y0: y, y1: y + h, depth, fill, rise }));
/** Gable in steps, a wall of its own that stands above the roof. */
function steps(b: Fort, f: Face, eaves: number, ridge: number, n: number, css = BRICK, thick = 0.7): void {
  const w = f.len / (n * 2 + 1), h = (ridge - eaves) / n, back = turned(f, thick);
  for (let i = 0; i <= n; i++) {
    const x0 = i * w, x1 = f.len - x0, y = eaves + i * h, y1 = y + (i === n ? h * 0.7 : h);
    b.red.slab('brick', f, x0, x1, y, y1, -thick, 0, css, 1, false); b.red.panel('brick', back, x0, x1, y, y1, 0, css);
    for (const [a, c] of i === n ? [[x0, x1]] : [[x0, x0 + w], [x1 - w, x1]]) b.slab('stone', f, a - 0.06, c + 0.06, y1, y1 + 0.12, -thick - 0.06, 0.06, RED);
  }
}
/** Two roof planes that meet in a ridge, from wall to wall; `a` and `b` are heights of the eaves west and east, or south and north. */
function roof(b: Fort, [u0, v0, u1, v1]: Rect, a: number, c: number, ridge: number, along: 'u' | 'v', css: string, mid = along === 'u' ? (v0 + v1) / 2 : (u0 + u1) / 2, over = 0.35): void {
  if (along === 'u') {
    const s = ((ridge - a) / (mid - v0)) * over, n = ((ridge - c) / (v1 - mid)) * over;
    b.slope([u0, a - s, v0 - over], [u1, a - s, v0 - over], [u1, ridge, mid], [u0, ridge, mid], css); b.slope([u1, c - n, v1 + over], [u0, c - n, v1 + over], [u0, ridge, mid], [u1, ridge, mid], css, 0.93);
  } else {
    const s = ((ridge - a) / (mid - u0)) * over, n = ((ridge - c) / (u1 - mid)) * over;
    b.slope([u0 - over, a - s, v1], [u0 - over, a - s, v0], [mid, ridge, v0], [mid, ridge, v1], css, 0.94); b.slope([u1 + over, c - n, v0], [u1 + over, c - n, v1], [mid, ridge, v1], [mid, ridge, v0], css);
  }
}
const solid = (b: Fort, r: Rect, y0: number, y1: number): void => b.prism(rect(r), y0, y1);

/** The rose window in the western gable: leaded glass in a ring of brick. */
function rose(b: Fort, f: Face, x: number, y: number, r: number): void {
  const n = 16, p = (i: number, q: number, o: number): Point => this_(b, f, x + Math.cos((i / n) * Math.PI * 2) * q, y + Math.sin((i / n) * Math.PI * 2) * q, o);
  for (let i = 0; i < n; i++) {
    b.quad('glass', p(0, 0, 0.04), p(i, r, 0.04), p(i + 1, r, 0.04), p(0, 0, 0.04), '#ffffff', night);
    b.quad('stone', p(i, r, 0.12), p(i, r + 0.3, 0.12), p(i + 1, r + 0.3, 0.12), p(i + 1, r, 0.12), RED, PLAIN); b.quad('stone', p(i, r, 0), p(i, r, 0.12), p(i + 1, r, 0.12), p(i + 1, r, 0), RED, PLAIN, 0.7);
    if (i % 2) b.rod(p(0, 0, 0.07), p(i, r, 0.07), 0.05, '#b9a893');
  }
}
const this_ = (b: Fort, f: Face, x: number, y: number, o: number): Point => b.at(f, x, y, o);

/** Northern wing with the way in, its long grey wall and its brick gables with steps. */
export function north(b: Fort): void {
  const r = area(443, 473.2, 1275.5, 1286.5), [S, E, N, W] = faces(r), eaves = 39.5, ridge = 45.5, gate = { w: 3.2, y0: 25, y1: 29.2, rise: 1.6, shade: 0.55 };
  side(b, N, eaves, { turn: 37.5, holes: [{ ...gate, x: 16.2, depth: 11 }, ...row([4, 9.6, 21.5, 26.6], 34.2, 0.9, 1.3, dark), ...row([7, 24.2], 30.2, 0.5, 1, dark)] });
  b.hood('stone', N, { ...gate, x: 16.2 }, 0.5, 0.18, '#dcd5c6', 25);
  b.panel('stone', N, 15.5, 16.9, 30.6, 32, 0.12, '#d9cfb8', 1, PLAIN); // a stone with the king's arms
  side(b, S, eaves, { turn: 31, holes: [{ ...gate, x: 14, depth: 0.02 }, ...row([3.5, 8, 19, 23.5, 27.5], 27, 1.2, 1.7), ...row([3.5, 8.5, 14, 19.5, 24.5, 28], 33, 1.3, 2.2, cross, 0.3)] });
  b.hood('stone', S, { ...gate, x: 14 }, 0.4, 0.14, '#dcd5c6', 25);
  side(b, E, eaves, { turn: 33, holes: [...row([3.2, 7.6], 35, 1, 1.5), ...row([5.4], 30, 0.8, 1.2, dark)] }); side(b, W, eaves, { turn: 33.5, holes: [...row([4.7, 6.3], 36.4, 0.9, 1.7, dark, 0.45), ...row([3, 8.4], 30.4, 0.8, 1.2, dark)] });
  steps(b, E, eaves, ridge + 0.9, 6); steps(b, W, eaves, ridge + 0.9, 6);
  rose(b, W, 5.5, 41.6, 1.35); for (const x of [4.9, 6.1]) b.eye('stone', W, x, 0.7, 44, 45.3, dark, RED, 0.1); b.eye('stone', E, 5.5, 1.2, 41.5, 43.4, dark, RED, 0.14);
  const [u0, v0, u1, v1] = r; roof(b, [u0 + 0.7, v0, u1 - 0.7, v1], eaves, eaves, ridge, 'u', SLATE);
  for (const u of [449, 455, 461, 467]) for (const s of [-1, 1]) dormer(b, [u, -1281 + s * 4.1], 'u', s, 42.1, '#85898b', LIME, 0.9, 0.7);
  for (const u of [452.5, 464.5]) b.chimney(u, -1281, 44, 47.4, 0.6, '#b0654f');
  const a = 457.2;
  solid(b, [u0, v0, a - 1.65, v1], 20, 44); solid(b, [a + 1.65, v0, u1, v1], 20, 44); solid(b, [a - 1.65, v0, a + 1.65, v1], 29.2, 44);
  // The gate stands open, its leaves against the walls.
  for (const s of [-1, 1]) b.box('stone', [a + s * 1.52 - 0.06, v1 - 2.4, a + s * 1.52 + 0.06, v1 - 0.8], 25.4, 27.9, '#4a3023');
  for (const s of [-1, 1]) lamp(b, a + s * 2.6, v1, 29, 1);
}
/** Iron lantern on a bracket, `s` metres out from a wall that looks north or south. */
function lamp(b: Fort, u: number, v: number, y: number, s: number): void {
  b.rod([u, y, v], [u, y + 0.1, v + s * 0.5], 0.03, IRON); b.lathe('stone', [u, v + s * 0.5], [[0.05, y - 0.55], [0.15, y - 0.15]], '#f6e7bb', 6); b.lathe('stone', [u, v + s * 0.5], [[0.19, y - 0.15], [0.04, y + 0.08]], IRON, 6); lamps.add(u, y - 0.35, -v - s * 0.5, { power: 0.6, reach: 0.7 });
}

/** The long western wing, and the writing room south of it with its turret. */
export function west(b: Fort): void {
  const r = area(439.8, 449.5, 1286.5, 1315.6), [S, E, N, W] = faces(r), end = (f: Face, a: number, c: number, x: number, top: number): void => b.red.shape('brick', f, [[0, Math.min(a, c)], [f.len, Math.min(a, c)], ...(c > a ? [[f.len, c]] : []), [x, top], ...(a > c ? [[0, a]] : [])] as [number, number][], 0, BRICK);
  side(b, N, 33, { turn: 28.5 }); end(N, 33, 34.8, N.len - 5.2, 39.4);
  side(b, W, 34.8, { turn: 28.5, holes: [...row([3, 7.5, 12, 16.5, 21, 25.5], 31.2, 0.9, 1.4), ...row([5, 14, 23], 26.5, 0.5, 1, dark)] });
  side(b, E, 33, { turn: 28.6, holes: [...row([3.4, 8.2, 13, 17.8, 25], 29.4, 1.15, 1.7), ...row([3.4, 8.2, 17.8, 25], 26.5, 0.8, 1.1), { x: 13, w: 1.4, y0: 25.5, y1: 28, depth: 0.5, fill: oak, rise: 0.7 }] });
  side(b, S, 33.5, { turn: 27, holes: row([4.8], 30.5, 1, 1.4) }); steps(b, S, 33.5, 40.2, 5);
  roof(b, [r[0], r[1] + 0.7, r[2], r[3]], 34.8, 33, 39.5, 'v', GLAZE, 445);
  for (const v of [-1292, -1300, -1308]) { dormer(b, [441.6, v], 'v', -1, 36.8, GLAZE, LIME, 0.9, 0.7); dormer(b, [447.8, v], 'v', 1, 35.8, GLAZE, LIME, 0.9, 0.7); }
  for (const v of [-1296, -1309]) b.chimney(445, v, 38, 41.2, 0.55, '#b0654f');
  solid(b, r, 10, 36);
  const s = area(445.5, 452, 1315.6, 1340), [, e, n, w] = faces(s);
  side(b, n, 34.5, { turn: 28.4 }); end(n, 34.5, 34.5, n.len / 2, 37.6);
  side(b, w, 34.5, { turn: 26.5, holes: [...row([4, 9, 14.5, 20], 31, 0.9, 1.4), ...row([6.5, 12], 27.5, 0.8, 1.2)] });
  side(b, e, 34.5, { turn: 28.4, holes: [...row([4.2, 9, 13.8, 18.6], 30.2, 1.1, 1.7), ...row([4.2, 13.8, 18.6], 26.6, 0.9, 1.3), { x: 9, w: 1.3, y0: 25.5, y1: 27.9, depth: 0.45, fill: oak, rise: 0.5 }] });
  roof(b, s, 34.5, 34.5, 37.7, 'v', GLAZE); b.chimney(448.7, -1328, 36.5, 39.4, 0.5, '#b0654f'); solid(b, s, 10, 36);
  // The closet hanging on the outer wall, on corbels.
  const t: Rect = [443.6, -1336.5, 445.6, -1333.5]; b.red.box('brick', t, 26, 33.4, BRICK); b.slope([443.4, 33.3, -1333.3], [443.4, 33.3, -1336.7], [445.6, 34.4, -1336.7], [445.6, 34.4, -1333.3], GLAZE);
  for (const v of [-1336, -1335, -1334]) b.box('stone', [444.2, v - 0.18, 445.6, v + 0.18], 25.3, 26, '#b5aea2');
}

/** The southern wing with the great hall: five tall windows over the fjord. */
export function south(b: Fort): void {
  const r = area(445.8, 477.8, 1339.7, 1352), [S, E, N, W] = faces(r), eaves = 36, tallest = [5, 10.4, 15.8, 21.2, 26.6];
  side(b, S, eaves, { turn: 23, css: '#dfbfa6', holes: [...row(tallest, 25.2, 1.9, 4.7, tall, 0.95, 0.5), ...row(tallest, 32.2, 1.5, 1.9, cross), ...row([8, 18.5], 21, 0.8, 1, dark), { x: 24.5, w: 1.6, y0: 19.2, y1: 22, depth: 0.5, fill: oak, rise: 0.8 }] });
  b.red.hood('brick', S, { x: 30.4, w: 1.7, y1: 29.6, rise: 0.85 }, 0.3, 0.06, RED, 25.3); // one that was walled up
  // Limewash left on the lower courses.
  for (let i = 0; i < 11; i++) { const x = i * 2.9 + noise(i) * 1.2, y = 18.6 + noise(i * 3.1) * 2.4; b.panel('brick', S, x, x + 1.6 + noise(i * 7) * 1.6, y - 1, y + 0.6, 0.02, '#f4efe6', 1.15); }
  side(b, W, eaves, { turn: 23, css: '#dfbfa6', holes: [...row([4, 8.6], 25.2, 1.8, 4.5, tall, 0.9, 0.5), ...row([3, 6.2, 9.4], 32.2, 1.3, 1.8)] });
  side(b, N, eaves, { turn: 29, holes: [...row([21, 25, 29], 31.4, 1.2, 1.8), ...row([21.5, 28], 26.8, 1, 1.4), { x: 24.8, w: 1.5, y0: 25.5, y1: 28.2, depth: 0.5, fill: oak, rise: 0.75 }] });
  side(b, E, eaves, { turn: 28, holes: [...row([3.4, 8.6], 31.6, 1.2, 1.8), ...row([6], 27, 1, 1.4)] });
  b.bar(S, -0.1, S.len + 0.1, eaves - 0.3, eaves, 0, 0.16, RED);
  b.hipped(r, eaves, 42.4, GLAZE, 0.4);
  for (const u of [453, 458, 463, 468, 473]) dormer(b, [u, -1350.2], 'u', -1, 38.5, GLAZE, GLAZE, 0.9, 0.5);
  b.chimney(456, -1345.8, 41, 44.2, 0.6, '#b0654f'); b.chimney(468, -1345.8, 41, 44.2, 0.6, '#b0654f');
  solid(b, r, 10, 40);
  // The royal mausoleum and the link to Jomfrutårnet under a low copper roof.
  const m = area(466.9, 477.7, 1352, 1362.6), [s2, e2, , w2] = faces(m);
  side(b, s2, 23.8, { holes: row([2.8, 8], 20, 0.9, 1.6, dark, 0.45) }); side(b, w2, 23.8, { holes: [...row([7.5], 20.4, 1, 1, dark), { x: 3.4, w: 1.4, y0: 18.6, y1: 21.2, depth: 0.5, fill: oak, rise: 0.7 }] }); side(b, e2, 23.8, { holes: row([3, 7.6], 19.6, 0.8, 1.4, dark) });
  const [u0, v0, u1, v1] = m, top = 25.8, mid: Point = [(u0 + u1) / 2, top, v1], q = (u: number, v: number): Point => [u, 23.8, v];
  for (const [a, c] of [[q(u0 - 0.3, v0 - 0.3), q(u1 + 0.3, v0 - 0.3)], [q(u1 + 0.3, v0 - 0.3), q(u1 + 0.3, v1)], [q(u0 - 0.3, v1), q(u0 - 0.3, v0 - 0.3)]]) b.lead.quad('top', a, c, [mid[0], top, v0 + 4], [mid[0], top, v0 + 4], COPPER, PLAIN);
  b.lead.quad('top', q(u1 + 0.3, v1), [mid[0], top, v1], [mid[0], top, v0 + 4], [mid[0], top, v0 + 4], COPPER, PLAIN); b.lead.quad('top', mid, q(u0 - 0.3, v1), [mid[0], top, v0 + 4], [mid[0], top, v0 + 4], COPPER, PLAIN, 0.9);
  solid(b, m, 8, 25);
}

/** The lower houses on the eastern side of the courtyard. */
export function east(b: Fort): void {
  const a = area(463.4, 471.6, 1286.5, 1309), c = area(462.8, 471, 1309, 1325.6), d = area(462.6, 477.8, 1325.6, 1339.7);
  for (const [r, w, e, ridge, css, n] of [[a, 32, 31.5, 35, RED, 4], [c, 33, 33, 36.2, RED, 3]] as const) {
    const [S, E, N, W] = faces(r), at = (f: Face): number[] => Array.from({ length: n }, (_, i) => ((i + 0.5) * f.len) / n);
    side(b, E, e, { turn: 29, holes: [...row(at(E), 29.6, 1, 1.4), ...row(at(E).slice(1), 26.8, 0.7, 1, dark)] });
    side(b, W, w, { turn: 25, css: '#d9a98e', holes: [...row(at(W), 29.4, 1.1, 1.6), ...row(at(W).slice(0, -1), 26.5, 1, 1.4), { x: at(W)[n - 1], w: 1.3, y0: 25.5, y1: 27.9, depth: 0.4, fill: oak, rise: 0.4 }] });
    for (const f of [S, N]) { side(b, f, Math.min(w, e), { turn: 29 }); b.red.shape('brick', f, [[0, Math.min(w, e)], [f.len, Math.min(w, e)], [f.len / 2, ridge - 0.05]], 0, BRICK); }
    roof(b, r, w, e, ridge, 'v', css); solid(b, r, 14, 33);
  }
  const [S, E, N, W] = faces(d);
  side(b, E, 31, { turn: 27.5, holes: [...row([3, 7, 11], 28.4, 1.1, 1.5), ...row([5, 9], 24, 0.6, 1, dark)] }); side(b, W, 34.5, { turn: 29, holes: [...row([11], 31, 1.1, 1.7), ...row([11], 26.8, 1, 1.4)] });
  for (const f of [S, N]) { side(b, f, 31, { turn: 28 }); b.red.shape('brick', f, f === S ? [[0, 31], [f.len, 31], [0, 34.4]] : [[0, 31], [f.len, 31], [f.len, 34.4]], 0, BRICK); }
  const [u0, v0, u1, v1] = d; b.slope([u1 + 0.35, 30.9, v0], [u1 + 0.35, 30.9, v1], [u0, 34.5, v1], [u0, 34.5, v0], RED); solid(b, d, 10, 33);
  for (const [u, v] of [[467.5, -1297], [467, -1317], [470, -1332]]) b.chimney(u, v, 33, 37.6, 0.5, '#b0654f');
  // The steps up to the courtyard from the garden, along the outer wall.
  b.ruin([472.6, -1309.4], [470.4, -1325.2], 0.8, 2.2, () => 26.2, 3, '#b98672');
}

/** Both towers, brick with a spire. Blåtårnet has clocks on all four sides. */
export function towers(b: Fort): void {
  const tower = (u: number, v: number, w: number, d: number, top: number): void => { const r: Rect = [u - w / 2, v - d / 2, u + w / 2, v + d / 2]; for (const f of faces(r)) side(b, f, top, { foot: 24.6, turn: 27, css: '#d69f85', holes: [...row([f.len / 2], 31, 0.7, 1.2, dark, 0.3), ...row([f.len / 2], 36, 0.7, 1.2, dark, 0.3), ...row([f.len / 2], 40.4, 0.8, 1.4, dark, 0.4)] }); for (const y of [34, 39.4]) b.red.band('brick', r, y, y + 0.25, 0.1, 0.1, RED); solid(b, r, 20, top + 4); };
  const eight = (u: number, v: number, p: [number, number][], css: string): void => b.lead.lathe('top', [u, v], p, css, 8, -Math.PI * 7 / 8, Math.PI * 9 / 8);
  const open = (u: number, v: number, r: number, y0: number, y1: number, css: string): void => { // eight posts round a dark core
    b.lathe('stone', [u, v], [[r * 0.72, y0], [r * 0.72, y1]], '#33302d', 8); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; b.post(u + Math.cos(a) * r * 0.92, v + Math.sin(a) * r * 0.92, y0, y1, 0.13, css, 5); } };
  const vane = (u: number, v: number, y: number, h: number): void => { b.post(u, v, y - 0.6, y + h, 0.05, IRON, 5); b.egg([u, y + 0.35, v], [0.28, 0.28, 0.28], '#d9b24c', 0, 8); b.quad('stone', [u, y + h - 0.9, v], [u + 1, y + h - 0.75, v + 0.3], [u + 1, y + h - 0.35, v + 0.3], [u, y + h - 0.2, v], '#d9b24c', PLAIN); b.quad('stone', [u + 1, y + h - 0.75, v + 0.3], [u, y + h - 0.9, v], [u, y + h - 0.2, v], [u + 1, y + h - 0.35, v + 0.3], '#d9b24c', PLAIN); };
  { // Blåtårnet
    const [u, v] = [459.7, -1337.5], r: Rect = [u - 2.4, v - 2.8, u + 2.4, v + 2.8]; tower(u, v, 4.8, 5.6, 43.2);
    b.band('stone', r, 43.2, 43.5, 0.25, 0.2, LIME); for (const f of faces(r)) { b.panel('stone', f, 0, f.len, 43.5, 45.4, 0, LIME, 1, PLAIN); clock(b, f, f.len / 2, 44.45); } b.band('stone', r, 45.3, 45.7, 0.35, 0.3, LIME);
    const q: Rect = [u - 2.75, v - 3.15, u + 2.75, v + 3.15], c = grow(rect(q), 0), t = ring8(u, v, 1.55); c.forEach((p, i) => { const n = c[(i + 1) % 4], k = [5, 7, 1, 3][i]; b.lead.quad('top', [p[0], 45.7, p[1]], [n[0], 45.7, n[1]], [t[(k + 1) % 8][0], 46.5, t[(k + 1) % 8][1]], [t[k][0], 46.5, t[k][1]], LEAD, PLAIN); b.lead.quad('top', [n[0], 45.7, n[1]], [t[(k + 2) % 8][0], 46.5, t[(k + 2) % 8][1]], [t[(k + 1) % 8][0], 46.5, t[(k + 1) % 8][1]], [n[0], 45.7, n[1]], LEAD, PLAIN, 0.94); });
    open(u, v, 1.5, 46.3, 48, LIME); eight(u, v, [[1.85, 47.9], [1.9, 48.1], [1.5, 48.6], [0.85, 49.2], [0.5, 50], [0.3, 51.6], [0.06, 53.6]], LEAD); vane(u, v, 53.4, 2.8);
  }
  { // Romerikstårnet
    const [u, v] = [451.6, -1288.8]; tower(u, v, 4.6, 4.8, 44); b.band('stone', [u - 2.3, v - 2.4, u + 2.3, v + 2.4], 44, 44.4, 0.3, 0.25, RED);
    const s = (y: number, w: number): Point[] => [[u - w, y, v - w], [u + w, y, v - w], [u + w, y, v + w], [u - w, y, v + w]], A = s(44.4, 2.7), B = s(46, 1.35); for (let i = 0; i < 4; i++) b.lead.quad('top', A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i], COPPER, PLAIN, 1 - i * 0.03);
    open(u, v, 1.35, 45.8, 47.3, '#5b6a63'); eight(u, v, [[1.75, 47.2], [1.75, 47.35], [1.25, 48], [0.6, 49], [0.4, 50.4], [0.05, 54.8]], COPPER); vane(u, v, 54.6, 3.2);
  }
}
const ring8 = (u: number, v: number, r: number): [number, number][] => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return [u + Math.cos(a) * r, v + Math.sin(a) * r]; });
/** Dark dial with gilt marks and hands, which always say ten to two. */
function clock(b: Fort, f: Face, x: number, y: number): void {
  const p = (a: number, r: number, o: number): Point => b.at(f, x + Math.sin(a) * r, y + Math.cos(a) * r, o), n = 12, R = 0.82;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2; b.quad('stone', p(0, 0, 0.06), p(c, R, 0.06), p(a, R, 0.06), p(0, 0, 0.06), '#23282c', PLAIN); b.rod(p(a, R * 0.78, 0.09), p(a, R * 0.95, 0.09), 0.035, '#d9b24c'); }
  b.rod(p(0, 0, 0.1), p(-1.05, 0.45, 0.1), 0.045, '#d9b24c'); b.rod(p(0, 0, 0.1), p(1.1, 0.68, 0.1), 0.035, '#d9b24c');
}

/** Roof over any outline to a point in the middle. */
function pyramid(b: Fort, p: Plan, y: number, top: number, css: string, over = 0.35, to = b.tiles): Point {
  const q = grow(p, over), c: Point = [p.reduce((s, a) => s + a[0], 0) / p.length, top, p.reduce((s, a) => s + a[1], 0) / p.length];
  q.forEach((a, i) => { const n = q[(i + 1) % q.length], w = Math.hypot(n[0] - a[0], n[1] - a[1]) / 2; to.quad('top', [a[0], y - 0.15, a[1]], [n[0], y - 0.15, n[1]], c, c, css, [0, 0, w, w], 1 - (i % 3) * 0.04); });
  return c;
}
/** Teeth along the top of a wall plane, each with a small tiled cap. */
function teeth(b: Fort, f: Face, y: number, css = STONE, thick = 0.7): void {
  const n = Math.max(1, Math.round(f.len / 2.6)), w = f.len / n;
  for (let i = 0; i < n; i++) { const [x0, x1] = [i * w + w * 0.18, i * w + w * 0.82], p = (x: number, h: number, o: number): Point => b.at(f, x, h, o); b.slab('brick', f, x0, x1, y, y + 1.1, -thick, 0, css, 1, false); b.panel('brick', turned(f, thick), f.len - x1, f.len - x0, y, y + 1.1, 0, css); b.tiles.quad('top', p(x0 - 0.08, y + 1.05, 0.12), p(x1 + 0.08, y + 1.05, 0.12), p(x1 + 0.08, y + 1.45, -thick / 2), p(x0 - 0.08, y + 1.45, -thick / 2), CAP, [0, 0, 0.8, 0.3]); b.tiles.quad('top', p(x1 + 0.08, y + 1.05, -thick - 0.12), p(x0 - 0.08, y + 1.05, -thick - 0.12), p(x0 - 0.08, y + 1.45, -thick / 2), p(x1 + 0.08, y + 1.45, -thick / 2), CAP, [0, 0, 0.8, 0.3], 0.92); }
}

/** Knutstårnet, Jomfrutårnet and the ring walls between the towers. */
export function ringwalls(b: Fort): void {
  const knut = plan3('419.3,1266.6 418.9,1277.4 430,1277.6 429.7,1266.4');
  for (const f of walls(knut)) { side(b, f, 30, { stone: WARM, holes: row([f.len / 2], 25.4, 0.6, 1.1, dark) }); b.panel('brick', turned(f, 0.7), 0, f.len, 29, 30, 0, WARM); teeth(b, f, 30, WARM); }
  b.flat([418.9, -1277.6, 430, -1266.4], 29, '#a8a196'); b.prism(knut, 10, 30.6);
  b.gate([430, 1277.2], [442.9, 1276.8], 1.3, 23.4, 28.3, 3.2, 3.9, { at: 3.6, cap: false, css: WARM }); for (const f of [face([442.9, -1276.8], [430, -1277.2])]) { teeth(b, turned(f, 1.3), 28.3, WARM, 1.3); }
  b.gate([432.4, 1315.6], [440, 1315.3], 0.9, 17.2, 22.6, 2.8, 3.5, { at: 4, css: WARM });
  b.wall3('419.5,1266.6,27.2 418.6,1258,27 418.4,1248,26.6', { thick: 1, cap: 'none', teeth: 1.1, css: WARM });
  const jom = plan3('477.6,1362.6 483.6,1361.3 485.4,1370.1 476.2,1372 474.6,1364.1'), wallsOf = walls(jom);
  for (const f of wallsOf) side(b, f, 28.5, { holes: f.len > 5 ? [...row([f.len * 0.5], 25.6, 0.7, 1, dark), ...row([f.len * 0.35, f.len * 0.7], 20.4, 0.5, 1.1, dark)] : [] });
  const tip = pyramid(b, jom, 28.6, 31.9, RED, 0.4); b.post(tip[0], tip[2], 31.6, 33.6, 0.05, IRON, 5); b.egg([tip[0], 32.2, tip[2]], [0.2, 0.2, 0.2], '#d9b24c'); b.prism(jom, 6, 29);
  // Down to Munks tårn, with the arch that the road goes through.
  b.wall3('477.6,1371.6,17.6 480,1380,17.4 482.4,1389,17.2', { thick: 1, cap: 'tile' }); b.gate([483.6, 1388.6], [484.2, 1397.4], 1.2, 10.8, 17.2, 3.2, 3.9, {}); b.wall3('483.4,1397,17 482.6,1401,16.8 481.6,1404.6,16.6', { thick: 1, cap: 'tile' });
  // Terrace south of the hall, with an arcade of brick along its edge.
  for (const s of ['448.4,1357 448.6,1361.2 453,1361.4 457.4,1369 468.8,1368.6 469.4,1372.4 474.6,1371.8']) b.wall3(s.split(' ').map((q) => `${q},${Number(q.split(',')[0]) > 456 ? 17 : 18.2}`).join(' '), { thick: 0.7, cap: 'tile', css: '#cfa893' });
  const well: Rect = [473.4, -1384.6, 477.4, -1380.2]; for (const f of faces(well)) side(b, f, 13.6, { stone: '#d8d1c1', holes: f.du ? row([2], 12, 0.7, 0.8, dark) : [] }); pyramid(b, rect(well), 13.7, 15.6, '#a3543f', 0.4); solid(b, well, 9, 14);
}

/** Munks tårn: a round gun tower from 1559 on the southern point, under a copper cone. */
export function munk(b: Fort): void {
  const [u, v, r] = [481.5, -1408.5, 5.2], d = drum(u, v, r, -Math.PI, Math.PI), n = 10;
  b.lathe('brick', [u, v], [[r + 0.45, 2.2], [r, 13]], WARM, 22, -Math.PI, Math.PI, true);
  const holes: Hole[] = Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * d.len) / n, w: 0.8, y0: i % 2 ? 16.2 : 13.8, y1: i % 2 ? 17 : 14.6, depth: 0.5, fill: night }));
  b.wall('brick', d, 0, d.len, 13, 19.5, WARM, holes); b.lathe('stone', [u, v], [[r + 0.1, 19.2], [r + 0.3, 19.3], [r + 0.3, 19.5]], LIME, 22);
  b.lead.lathe('top', [u, v], [[r + 0.45, 19.45], [r + 0.4, 19.55], [0.12, 23.8]], COPPER, 22, -Math.PI, Math.PI); b.egg([u, 24.1, v], [0.3, 0.35, 0.3], COPPER);
  for (let i = 0; i < 22; i += 2) { const a = (i / 22) * Math.PI * 2; b.rod([u + Math.cos(a) * (r + 0.4), 19.6, v + Math.sin(a) * (r + 0.4)], [u + Math.cos(a) * 0.15, 23.82, v + Math.sin(a) * 0.15], 0.05, '#7fa392'); }
  b.prism(Array.from({ length: 12 }, (_, i): [number, number] => [u + Math.cos((i / 6) * Math.PI) * (r + 0.1), v + Math.sin((i / 6) * Math.PI) * (r + 0.1)]), 1, 21);
  // Wooden stair to the red door.
  const f = face([476.5, -1403.2], [480.4, -1401.2]); void f;
  for (let i = 0; i < 8; i++) b.box('stone', [475.6 - i * 0.02, -1406 + i * 0.28, 477.2, -1405.72 + i * 0.28], 12.2, 14.4 - i * 0.26, '#8a6f56'); b.box('stone', [476.4, -1407.6, 476.9, -1406.4], 14.4, 16.5, '#9c3f30');
}
/** Den store pille: the stump of a tower by the gate to the garden. */
export function pillar(b: Fort): void {
  const p = plan3('487.5,1310.9 496.9,1310.3 496.8,1318 487.9,1317.7'); for (const f of walls(p)) side(b, f, 18.6, { stone: WARM, holes: f.len > 8 ? row([f.len / 2], 14.6, 0.7, 1.1, dark) : [] }); pyramid(b, p, 18.7, 20, RED, 0.3); b.prism(p, 6, 19);
}

/** Det dobbelte batteri: guns in two storeys, now a house of red timber on a battered stone base. */
export function battery(b: Fort): void {
  const p = plan3('436.8,1183 444,1185 441,1198.3 418.5,1201.7 418.2,1213.1 416,1216.3 412.4,1216.1 410.2,1213 409.2,1191 434.8,1186.8'), top = 26.6, eaves = 31.4;
  for (const f of walls(p)) {
    const foot = low(f), lean = Math.min(1.1, Math.max(0, (top - foot) * 0.09)), q = (x: number, y: number, o: number): Point => b.at(f, x, y, o);
    b.quad('brick', q(-lean * 0.5, foot, lean), q(f.len + lean * 0.5, foot, lean), q(f.len, top, 0), q(0, top, 0), WARM, [0, foot / 4.4, f.len / 4.4, top / 4.4]);
    b.bar(f, 0, f.len, top - 0.1, top + 0.15, 0, 0.12, '#6d2f25');
    const n = Math.max(1, Math.round(f.len / 2.6)), holes = row(Array.from({ length: n }, (_, i) => ((i + 0.5) * f.len) / n), 28.1, 1, 1.3, white, undefined, 0.12);
    b.pierce('yellow', f, 0, f.len, top, eaves, '#8d4234', f.len > 3 ? holes : []);
    for (let i = 0; i <= n; i++) { const x = Math.min(f.len - 0.1, Math.max(0.1, (i * f.len) / n)); b.panel('stone', f, x - 0.1, x + 0.1, top, eaves, 0.05, '#6d2f25', 1, PLAIN); } for (const y of [27.7, 29.8, 31.1]) b.bar(f, 0, f.len, y, y + 0.16, 0, 0.05, '#6d2f25');
    if (f.len > 9 && foot < 21) for (let i = 0; i < 3; i++) b.panel('glass', f, f.len * (0.22 + i * 0.28) - 0.7, f.len * (0.22 + i * 0.28) + 0.7, 22.4, 23.5, 0.42, '#ffffff', 0.7, night);
  }
  b.prism(p, 10, 33);
  // Two hipped roofs that meet over the corner.
  b.hipped([409.4, -1200.5, 442.4, -1185.6], eaves, 35.4, RED, 0.5); b.hipped([409.8, -1216, 418.4, -1190], eaves, 34.4, RED, 0.5); b.chimney(426, -1193, 34, 37, 0.6, '#b0654f');
}

/** Skarpenords kruttårn: heavy stone under a very steep tiled roof with rows of small shuttered hatches. */
export function powder(b: Fort): void {
  const p = plan3('477,1072.7 473,1079.7 466.5,1091 462.9,1097.2 476.9,1100.6 489.2,1107.4 499.2,1103.8 508.7,1098.2 503.7,1091.6 490,1081.5'), eaves = 27, ridge = 34.5;
  for (const f of walls(p)) { side(b, f, eaves, { stone: '#cfc5b3', holes: f.len > 6 ? [...row([f.len * 0.28, f.len * 0.72], 23, 0.9, 1.2, dark), ...(low(f) < 18 ? row([f.len * 0.5], 18.6, 0.9, 1.2, dark) : [])] : [] }); b.bar(f, -0.1, f.len + 0.1, eaves - 0.3, eaves, 0, 0.2, '#ddd5c4'); }
  const q = grow(p, 0.5), a: Point = [478, ridge, -1088], c: Point = [493, ridge, -1096];
  q.forEach((s, i) => {
    const n = q[(i + 1) % q.length], near = (w: readonly [number, number]): Point => (Math.hypot(w[0] - a[0], w[1] - a[2]) < Math.hypot(w[0] - c[0], w[1] - c[2]) ? a : c), w = Math.hypot(n[0] - s[0], n[1] - s[1]) / 2;
    b.tiles.quad('top', [s[0], eaves - 0.3, s[1]], [n[0], eaves - 0.3, n[1]], near(n), near(s), RED, [0, 0, w, 5], 1 - (i % 3) * 0.05);
    if (w > 3) for (const t of [0.3, 0.7]) for (const k of [0.25, 0.52]) { const m: [number, number] = [s[0] + (n[0] - s[0]) * t, s[1] + (n[1] - s[1]) * t], r = near(m), u = m[0] + (r[0] - m[0]) * k, v = m[1] + (r[2] - m[1]) * k, y = eaves + (ridge - eaves) * k, f = face([s[0], s[1]], [n[0], n[1]]), at = { u: u - f.du * 0.5 + f.dv * 0.6, v: v - f.dv * 0.5 - f.du * 0.6, du: f.du, dv: f.dv, len: 1 }; b.slab('stone', at, 0, 1, y - 0.5, y + 0.5, -1.4, 0, '#6d3a2c'); }
  });
  b.prism(p, 10, 29);
}
/** Corps de Garde: the guard house before the castle, pale and baroque, with an open hall of pillars in front. */
export function guard(b: Fort): void {
  const r = area(445.4, 455.4, 1248.2, 1258.3), [S, E, N, W] = faces(r), eaves = 29.2, at = (xs: number[]) => row(xs, 26.4, 1, 1.7, cross, undefined, 0.15);
  for (const f of [N, E, W]) { b.pierce('yellow', f, 0, f.len, 24, eaves, '#ead9b4', at([2.2, 5, 7.9])); for (const o of at([2.2, 5, 7.9])) b.trim(f, o, 0.12, LIME); }
  const back = turned(turned(S, 2.4), 0); void back; const inner: Face = { ...S, v: S.v + 2.4 }; b.pierce('yellow', inner, 0, inner.len, 24, eaves, '#ead9b4', [...at([2, 8]), { x: 5, w: 1.4, y0: 25.2, y1: 27.8, depth: 0.2, fill: oak }]);
  for (let i = 0; i < 5; i++) { const x = 0.3 + (i * (S.len - 0.6)) / 4, q = b.at(S, x, 0, -0.35); b.box('stone', [q[0] - 0.28, q[2] - 0.28, q[0] + 0.28, q[2] + 0.28], 24.6, 28.6, '#f0ebde'); if (i < 4) b.hood('stone', S, { x: x + 1.17, w: 1.75, y1: 28.7, rise: 0.6 }, 0.2, 0, LIME); }
  b.bar(S, 0, S.len, 28.6, eaves, -0.6, 0, '#ead9b4'); for (const f of [S, E, N, W]) b.bar(f, -0.2, f.len + 0.2, eaves - 0.3, eaves, 0, 0.25, LIME);
  b.hipped(r, eaves, 33, RED, 0.3); b.chimney(450.4, -1253, 32.4, 34.4, 0.45, '#b0654f'); b.prism(rect([r[0], r[1] + 2.4, r[2], r[3]]), 20, 30);
}
/** The gate over Kongens gate: two houses with the arch between, where the drawbridge used to fall. */
export function gatehouse(b: Fort): void {
  const a: [number, number] = [554.6, 1316.2], c: [number, number] = [552.9, 1322.6], g = (at: [number, number], back: [number, number]): void => b.gate(at, back, 4.4, 9.9, 15.6, 3.6, 3.9, { css: '#dcd3c0', trim: '#efe9db' });
  g(c, a);
  for (const [s, w] of [['557.6,1306.3 554.6,1316.6', 6.2], ['552.9,1322.4 549.4,1333', 6.4]] as const) {
    const p = s.split(' ').map((q) => q.split(',').map(Number)), [x0, z0] = p[0], [x1, z1] = p[1], f = face([x1, -z1], [x0, -z0]), four = [f, face([x0, -z0], [x0 - f.dv * w * 1, -z0 + f.du * w]), turned(f, w), face([x1 - f.dv * w, -z1 + f.du * w], [x1, -z1])];
    for (const q of four) { const n = Math.max(1, Math.round(q.len / 3)), foot = low(q); b.panel('brick', q, 0, q.len, foot, 10.2, 0, STONE); b.pierce('yellow', q, 0, q.len, 10.2, 13.6, '#efe9db', row(Array.from({ length: n }, (_, i) => ((i + 0.5) * q.len) / n), 11.3, 0.95, 1.3, white, undefined, 0.15)); b.bar(q, -0.1, q.len + 0.1, 13.4, 13.6, 0, 0.15, LIME); }
    const plan: Plan = four.map((q) => [q.u, q.v]); pyramid(b, plan, 13.7, 16.4, RED, 0.3); b.prism(plan, 4, 14);
  }
}
