import { grow, walls } from '../../jernbanetorget/kit';
import type { Face } from '../../landmarks/builder';
import { PLAIN, type Works } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import { P, looks, mass, pole, sheet, sides, sign, type Build, type Height, type Side } from './kit';

const STONE = '#a7a39a', RED = '#9c3a35', BRICK = '#b79c94', COPPER = '#7c9c90', ROOF = '#77797a', SILL = '#cfc9bd';

/** Two floors of shops between stone piers: lit windows, a red field, and a window with thin bars. Bays in `open` are left out, for the way through. */
function piers(b: Works, y: Height, f: Face, top: number, n: number, open: readonly number[] = []): void {
  const w = f.len / n, g = (x: number): number => { const q = b.at(f, x, 0, 0.6); return y(q[0], -q[2]); }, low = Math.min(g(0), g(f.len)) - 0.6, d = -0.45;
  for (let i = 0; i <= n; i++) if (!open.includes(i) || !open.includes(i - 1)) { const x = Math.max(0.35, Math.min(f.len - 0.35, i * w)); b.slab('stone', f, x - 0.35, x + 0.35, low, top, d, 0, STONE, 1, false); }
  for (let i = 0; i < n; i++) if (!open.includes(i)) {
    const a = i * w, c = a + w, foot = Math.max(g(a), g(c)) + 0.35, mid = top - 4.1, door = i % 3 === 1;
    b.panel('stone', f, a, c, low, foot, d, '#5b5751', 1, PLAIN); b.panel('glass', f, a, c, door ? g((a + c) / 2) - 0.1 : foot, mid, d + 0.02, '#ffffff', 1.05, GLASS[door ? 'door' : (['fashion', 'cafe', 'bags'] as const)[i % 3]]);
    b.bar(f, a, c, mid, mid + 1.15, d, d + 0.12, RED); for (const k of [0.36, 0.74]) b.panel('stone', f, a + 0.35, c - 0.35, mid + k, mid + k + 0.06, d + 0.14, '#5e1f1d', 1, PLAIN);
    sheet(b, 'leaded', f, a + 0.35, c - 0.35, mid + 1.15, top - 0.2, 1, 1.7, d + 0.02); b.panel('stone', f, a, c, top - 0.2, top, d, STONE, 0.8, PLAIN);
  }
}
/** Windows in rows on a brick wall, each with a pale frame. */
function rows(b: Works, f: Face, xs: readonly number[], w: number, h: number, y0: number, storey: number, floors: number, out = 0.04): void {
  for (let k = 0; k < floors; k++) for (const x of xs) { const t = y0 + k * storey + 0.95; b.panel('stone', f, x - w / 2 - 0.09, x + w / 2 + 0.09, t - 0.12, t + h + 0.09, out, SILL, 1, PLAIN); b.panel('glass', f, x - w / 2, x + w / 2, t, t + h, out + 0.03, '#ffffff', 0.85 + (((x * 7 + k * 3) | 0) % 4) * 0.08, GLASS.tall); }
}

/** Folketeaterbygningen (1935, Morgenstierne and Eide): the brick tower on Youngstorget, the theatre behind it, and the house with the long canopy on Storgata, with the arcade through them all. */
export const folketeater: Build = function* ({ b, y, outline }) {
  const G = 8, base = G + 14.7, depth = 17, nx = 0.737, nz = 0.675;
  const back = (x: number, z: number): [number, number] => [x + nx * depth, z + nz * depth];
  const wings = [P([1226.4, 419], [1220.8, 425.1], back(1220.8, 425.1), back(1226.4, 419)), P([1201.8, 445.9], [1196.2, 451.9], back(1196.2, 451.9), back(1201.8, 445.9))];
  const tower = P([1222.1, 426.3], [1202.9, 447], back(1202.9, 447), back(1222.1, 426.3)), square = (s: Side): boolean => looks(s, -nx, -nz, 0.98);
  const stone = (s: Side, n: number, open: number[] = []): void => {
    const { f } = s;
    if (!square(s)) { b.panel('stone', f, 0, f.len, 5, base, 0, STONE); return; }
    piers(b, y, f, G + 8.2, n, open); b.panel('stone', f, 0, f.len, G + 8.2, base, 0, STONE);
    const m = n * 2, w = (f.len - 0.8) / m; for (let i = 0; i < m; i++) b.panel('yellow', f, 0.4 + i * w + 0.25, 0.4 + (i + 1) * w - 0.25, G + 10.3, G + 12.5, 0.04, '#ffffff', 1, [0.755, 0.26, 0.87, 0.37]);
  };
  const high = base + 8 * 3.7, wing = base + 4 * 3.95;
  const shafts = (f: Face, n: number, y1: number, wide = 0.5): void => { for (let i = 0; i <= n; i++) { const x = Math.max(wide / 2, Math.min(f.len - wide / 2, (f.len * i) / n)); b.slab('brick', f, x - wide / 2, x + wide / 2, base + 0.3, y1 + 0.75, 0, 0.42, BRICK); } };
  for (const p of wings) mass(b, p, wing, ROOF, (s) => { stone(s, 2); const { f } = s; b.panel('brick', f, 0, f.len, base, wing, 0, BRICK); if (!square(s) && s.f.len < 10) return; const n = square(s) ? 3 : 5; rows(b, f, Array.from({ length: n }, (_, i) => (f.len * (i + 0.5)) / n), 1.35, 2.2, base, 3.95, 4); if (square(s)) shafts(f, 3, wing); }, COPPER);
  const face = sides(tower).find(square)!.f, n = 14, w = face.len / n;
  mass(b, tower, high, ROOF, (s) => { stone(s, 7, [2, 3, 4]); b.panel('brick', s.f, 0, s.f.len, base, high, 0, BRICK); if (square(s)) { rows(b, s.f, Array.from({ length: n }, (_, i) => (i + 0.5) * w), 1.2, 2.2, base, 3.7, 8); shafts(s.f, n, high, 0.44); } else if (s.f.len < 20) rows(b, s.f, [3, 6, 9, 12].map((x) => x + 1), 1.2, 2.2, wing, 3.7, 3); }, COPPER);
  // The way in from the square: three bays of glass, lit from within.
  const a = (face.len * 2) / 7, c = (face.len * 5) / 7; b.panel('glass', face, a, c, G - 1, G + 3.3, -1.6, '#ffffff', 1, GLASS.door); sheet(b, 'leaded', face, a, c, G + 3.3, G + 8.2, 2, 1.7, -1.6); b.bays(face, a, c, G - 0.6, G + 3.3, 2.1, GLASS.door, -1.55);
  for (const [x, t] of [[a, 0.3], [c - 0.3, 0.3]]) b.bar(face, x, x + t, 5, G + 8.2, -1.6, -0.4, STONE);
  b.bar(face, a, c, G + 8, G + 8.25, -1.6, 0, STONE);
  for (const p of [...wings, tower]) for (const [t, h, o] of [[G + 8.2, 1.5, 0.35], [G + 12.9, 0.4, 0.2], [base - 0.4, 0.5, 0.4]]) b.belt(p, t, t + h, o, '#b3afa6', 1, (f) => looks(sides([[f.u, f.v], [f.u + f.du * f.len, f.v + f.dv * f.len]])[0], -nx, -nz, 0.98));
  // The top floor stands back under a flat roof that leans out.
  const attic = grow(tower, -1.5), eave = high + 2.9; for (const { f } of sides(attic)) { b.panel('stone', f, 0, f.len, high - 0.6, eave, 0, '#8a6a55', 1, PLAIN); b.bays(f, 0.8, f.len - 0.8, high + 0.5, eave - 0.3, 2.2, GLASS.bronze, 0.04); }
  const inner = walls(grow(attic, 0.25)), rim = walls(grow(attic, 1.9)); inner.forEach((f, i) => { const r = rim[i]; b.quad('stone', b.at(f, 0, eave), b.at(f, f.len, eave), b.at(r, r.len, eave + 1.5), b.at(r, 0, eave + 1.5), '#b08a5e', PLAIN, 0.85); }); b.belt(grow(attic, 1.9), eave + 1.5, eave + 1.8, 0.05, COPPER); b.cap(grow(attic, 1.9), eave + 1.75, COPPER);
  for (const [x, z] of [[1223.8, 423.2], [1200.2, 449.6]] as const) pole(b, x + nx, z + nz, wing, wing + 8);
  yield;

  const brick = (y0: number, y1: number) => (s: Side): void => { b.panel('brick', s.f, 0, s.f.len, y0, y1, 0, BRICK, 0.95); if (s.f.len > 9) rows(b, s.f, [0.25, 0.5, 0.75].map((k) => k * s.f.len), 1.2, 1.6, y1 - 11, 3.4, 3); };
  mass(b, P([1238.6, 430.4], [1251.4, 442], [1231.3, 463.9], [1213, 462.3], [1209, 463], [1226, 444]), G + 22, ROOF, brick(5, G + 22));
  mass(b, outline(669529754), 30.5, ROOF, brick(4, 30.5), COPPER);
  mass(b, P([1228, 474], [1246, 455], [1266, 470], [1262, 483], [1238, 494]), 37, ROOF, brick(29, 37), COPPER); // the stage
  b.cap(outline(1040313653), 17, '#9fb4bd');
  yield;

  // Storgata 21-23. A dark copper bay over the canopy with the name.
  const S = 5.3, shop = S + 8, top = shop + 5 * 3.4, street = (s: Side): boolean => looks(s, 0.53, 0.85, 0.96) && s.z > s.x * -0.61 + 1283.5, own = sides(outline(112054964)).filter((s) => street(s) && s.f.len > 5), mid = own.reduce((p, q) => (q.f.len > p.f.len ? q : p)).f;
  mass(b, outline(112054964), top, ROOF, (s) => {
    const { f } = s, l = f.len;
    if (!own.some((o) => o.f === f || (o.f.u === f.u && o.f.v === f.v))) { b.panel('stone', f, 0, l, 3, shop, 0, STONE, 1, PLAIN); b.panel('brick', f, 0, l, shop, top, 0, BRICK, 0.95); if (l > 9) rows(b, f, [0.25, 0.5, 0.75].map((k) => k * l), 1.2, 1.7, shop, 3.4, 5); return; }
    const main = f.u === mid.u && f.v === mid.v; piers(b, y, f, shop, main ? 5 : 3, main ? [1, 2, 3] : []); b.panel('brick', f, 0, l, shop, top, 0, BRICK);
    const pairs = main ? [1.7, l - 1.7] : [l * 0.2, l * 0.5, l * 0.8]; rows(b, f, pairs.flatMap((x) => [x - 0.72, x + 0.72]), 1.1, 1.8, shop, 3.4, 5);
    if (main) rows(b, f, [0, 1, 2, 3, 4, 5].map((i) => l / 2 - 5.5 + i * 2.2), 1.1, 1.8, shop + 4 * 3.4, 3.4, 1);
  }, COPPER);
  b.belt(outline(112054964), shop - 0.05, shop + 0.3, 0.16, '#5f6f69');
  const l = mid.len, x0 = l / 2 - 7.2, x1 = l / 2 + 7.2, t0 = shop + 0.5, t1 = shop + 4 * 3.4 - 0.1, deep = 0.95;
  b.bar(mid, x0, x1, t0, t1, 0, deep, '#39443f'); for (let k = 0; k < 4; k++) b.panel('yellow', mid, x0 + (k * 14.4) / 4, x0 + ((k + 1) * 14.4) / 4, t0, t1, deep + 0.01, '#ffffff', 1, [0.256, 0.006, 0.494, 0.244]);
  for (const [x, a0] of [[x0, 1], [x1, 0]] as const) { const q = b.at(mid, x, 0), turn = Math.atan2(-mid.du, mid.dv); b.lathe('stone', [q[0], q[2]], [[deep + 0.01, t0], [deep + 0.01, t1]], '#8fa089', 8, turn - (a0 ? Math.PI / 2 : 0), turn + (a0 ? 0 : Math.PI / 2)); b.lathe('top', [q[0], q[2]], [[deep + 0.05, t1], [0.01, t1 + 0.05]], COPPER, 8, turn - (a0 ? Math.PI / 2 : 0), turn + (a0 ? 0 : Math.PI / 2)); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const x = l / 2 - 5.75 + i * 2.3, t = t0 + 1.3 + k * 4.1; b.panel('stone', mid, x - 0.85, x + 0.85, t - 0.1, t + 2.3, deep + 0.04, SILL, 1, PLAIN); b.panel('glass', mid, x - 0.76, x + 0.76, t, t + 2.2, deep + 0.07, '#ffffff', 1, GLASS.tall); }
  // The canopy, with round ends, and lamps under it.
  const c0 = -3, c1 = l + 3, cy = shop - 0.05, far = 3.5; b.bar(mid, c0 + far, c1 - far, cy, cy + 0.65, 0.05, far, '#4d5c57');
  for (const [x, s] of [[c0 + far, 1], [c1 - far, 0]] as const) { const q = b.at(mid, x, 0), turn = Math.atan2(-mid.du, mid.dv), a0 = turn - (s ? Math.PI / 2 : 0), a1 = turn + (s ? 0 : Math.PI / 2); b.lathe('stone', [q[0], q[2]], [[0.05, cy], [far, cy], [far, cy + 0.65]], '#4d5c57', 10, a0, a1); b.lathe('top', [q[0], q[2]], [[far, cy + 0.65], [0.05, cy + 0.65]], '#4d5c57', 10, a0, a1); }
  b.panel('stone', mid, c0 + far, c1 - far, cy + 0.02, cy + 0.6, far + 0.02, '#5d6f69', 1, PLAIN);
  for (let i = 0; i < 9; i++) for (const o of [1.1, 2.4]) { const q = b.at(mid, (l * (i + 0.5)) / 9, cy - 0.08, o); b.box('stone', [q[0] - 0.1, q[2] - 0.1, q[0] + 0.1, q[2] + 0.1], cy - 0.1, cy, '#fff3d0', 1.6); }
  sign(b, 'folketeateret', mid, l / 2, cy + 0.7, 1.55, far - 0.1);
  // The arcade can be seen into for a few metres.
  const e0 = l / 5 + 0.35, e1 = (l * 4) / 5 - 0.35, end = -7, q = (x: number, t: number, o: number) => b.at(mid, x, t, o), h = (x: number, o: number): number => { const p = q(x, 0, o); return Math.max(y(p[0], -p[2]), y(q(x, 0, 0.5)[0], -q(x, 0, 0.5)[2])) + 0.04; };
  b.quad('stone', q(e0, h(e0, 0), 0), q(e1, h(e1, 0), 0), q(e1, h(e1, end), end), q(e0, h(e0, end), end), '#6f6b66', [0, 0, 3, 2]); b.quad('stone', q(e0, shop - 0.2, end), q(e1, shop - 0.2, end), q(e1, shop - 0.2, 0), q(e0, shop - 0.2, 0), '#d9cfb8', PLAIN);
  for (const [x, i, j] of [[e0, -0.45, end], [e1, end, -0.45]]) { const s: Face = { u: q(x, 0, i)[0], v: q(x, 0, i)[2], du: (q(x, 0, j)[0] - q(x, 0, i)[0]) / 6.55, dv: (q(x, 0, j)[2] - q(x, 0, i)[2]) / 6.55, len: 6.55 }; b.panel('stone', s, 0, s.len, 3, shop, 0, '#77716a', 1, PLAIN); b.bays(s, 0.4, s.len - 0.4, S + 0.5, S + 3.6, 3, GLASS.cafe, 0.05); b.bar(s, 0.2, s.len - 0.2, S + 3.9, S + 4.9, 0, 0.08, RED); sheet(b, 'leaded', s, 0.4, s.len - 0.4, S + 5.1, shop - 0.5, 1, 1.6, 0.05); }
  b.panel('stone', mid, e0, e1, 3, shop, end, '#57524c', 1, PLAIN); b.bays(mid, e0 + 0.6, e1 - 0.6, h(l / 2, end) - 0.1, S + 3.5, 1.9, GLASS.door, end + 0.04, 1.2); sheet(b, 'leaded', mid, e0 + 0.6, e1 - 0.6, S + 3.9, shop - 0.5, 2, 1.7, end + 0.04);
  mass(b, P([1261, 520.5], [1285.5, 506.5], [1281.5, 499.5], [1257, 513.5]), top + 3.2, ROOF, (s) => { b.panel('brick', s.f, 0, s.f.len, top - 0.5, top + 3.2, 0, BRICK, 0.9); if (s.nz > 0.5) b.bays(s.f, 1, s.f.len - 1, top + 0.6, top + 2.6, 2.4, GLASS.ribbon, 0.04); }, COPPER);
  for (const x of [1.2, l - 1.2]) { const p = q(x, 0, -0.5); pole(b, p[0], -p[2], top, top + 7); }
};
