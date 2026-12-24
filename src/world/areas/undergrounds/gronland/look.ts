/**
 * How Grønland looks, after public photographs: a low ceiling of cream-coloured ribs over the platforms and black over the tracks, bent
 * yellow tubes that carry the light across, square columns in white tiles, and over it a hall and an arcade in white tiles with small shops.
 */
import { rgb, type RGB, type Vec } from '../../../mesh';
import type { Dressed } from '../dressed';
import { bar, barrel, behind, close, doorway, every, facing, furnish, lodge, roof, shop, sill, spot, wide, type Top } from '../fittings';
import { apron, platformed } from '../halls';
import { across, lay, type Laid, type Strip } from '../laid';
import { STEEL, bench, gates, glow, go, hanging, onWall, roundel, sheet, toward, tubes, type Rooms } from '../parts';
import { glazed, strips, type Dress, type Style } from '../passages';
import { HALL, PLAN } from './plan';

const NAME = 'Grønland', CSS = '#1b2433', CREAM = rgb('#e6ddc4'), YELLOW = rgb('#e8b928'), TILE = rgb('#f1f0ea'), SLAB = rgb('#a9a69e'), GREY = rgb('#8d8c88'), INK = rgb('#1e2022'), WOOD = rgb('#8a5f3a'), BRICK = rgb('#6d4a3a'), BLUE = rgb('#2f5fa0');
const LOW = 4.75;

/** White tiles with triangles in blue here and there. */
const patterned: Dress = (r, p, s) => {
  glazed(TILE)(r, p, s); if (p.lintel || Math.abs(p.ha - p.hb) > 0.1) return;
  const l = p.s[1] - p.s[0], f = toward(p.a, p.b), k = p.side || 1, q = (d: number, up: number): Vec => [p.a.x + f.x * d - f.z * k * 0.012, p.a.y + up, p.a.z + f.z * d + f.x * k * 0.012];
  for (let n = Math.ceil(p.s[0] / 0.6); (n + 1) * 0.6 < p.s[1]; n++) { if (((n % 24) + 24) % 24 > 9) continue; const d = n * 0.6 - p.s[0]; if (d < 0 || d + 0.6 > l) continue; for (const up of [0.75, 1.35]) { const a = q(d, up), b = q(d + 0.6, up), c = q(d + ((n + (up > 1 ? 1 : 0)) % 2 ? 0 : 0.6), up + 0.6); r.wall.quad(a, b, c, c, BLUE); } }
};

function hall(r: Rooms, u: Laid, i: number): void {
  const h = u.halls[i], [k0, k1] = platformed(h), top: Top = (_, __, o) => (o < 1.5 ? LOW + 0.25 : LOW), west = h.dirs[8][0] * h.side < 0;
  roof(r, h, top, [0, 1.4, 1.405, 2], (o) => (o < 1.6 ? INK : rgb('#c4baa0')), { folded: true }); close(r, u.halls, i, top, TILE, rgb('#3f3f3d'), 4.7); behind(r, u, i, glazed(TILE), top, TILE); apron(r, h, SLAB);
  // Square columns between the tracks, in white tiles.
  if (i === 0) for (const q of every(h, 6)) {
    const p = spot(h, q, -wide(h, q).far), f = facing(h, q).f, c = 0.2, at = (a: number, b: number) => go(p, f, a * c, b * c);
    for (const [a, b, d, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) { const m = at(a, b), n = at(d, e); sheet(r, 'tile', [m.x, p.y - 0.4, m.z], [n.x, p.y - 0.4, n.z], [n.x, p.y + LOW + 0.25, n.z], [m.x, p.y + LOW + 0.25, m.z], TILE, [0, 0, 0.45, LOW + 0.65]); }
  }
  // The yellow tubes: out from the wall, over the platform and the train, and bent up into the ceiling at both ends.
  for (const q of every(h, 6, i ? u.halls[0] : undefined)) {
    const w = wide(h, q), line = [[w.back, 3.55], [w.back - 0.3, 3.8], [w.back - 0.62, 4.28], [w.back - 0.95, 4.4], [0.6 - w.far, 4.4], [0.35 - w.far, 4.55], [0.3 - w.far, LOW + 0.2]] as const, p = (k: number): Vec => { const s = spot(h, q, line[k][0], line[k][1]); return [s.x, s.y, s.z]; };
    for (let k = 1; k < line.length; k++) bar(r, p(k - 1), p(k), 0.13, YELLOW);
    const a = spot(h, q, w.back - 1, 4.26), b = spot(h, q, 1.9, 4.26); tubes(r, a, b, a.y, b.y, { long: 1.2, gap: 0.1, wide: 0.16 }); glow(spot(h, q, 2.8), a.y - 0.3, 1, 1.3);
  }
  // The yellow cove along the top of the wall, with light in it.
  for (let k = k0; k < k1; k += 3) { const e = Math.min(k1, k + 3), p = (q: number, o: number, up: number): Vec => { const s = spot(h, q, wide(h, q).back - o, up); return [s.x, s.y, s.z]; }; r.steel.quad(p(k, 0.02, 3.62), p(e, 0.02, 3.62), p(e, 0.3, 3.8), p(k, 0.3, 3.8), YELLOW); r.steel.quad(p(k, 0.3, 3.8), p(e, 0.3, 3.8), p(e, 0.3, 3.95), p(k, 0.3, 3.95), YELLOW); r.lamp.quad(p(k, 0.02, 3.98), p(e, 0.02, 3.98), p(e, 0.28, 3.98), p(k, 0.28, 3.98), rgb('#fff0c8')); }
  // Slanting stripes across the walls at both ends.
  for (const [k, d] of [[k0, 1], [k1, -1]] as const) { const f = facing(h, k).f, from = 2.75, to = h.back[k] - 0.05, p = (o: number, up: number): Vec => { const s = spot(h, k, o, up); return [s.x + f.x * d * 0.03, s.y, s.z + f.z * d * 0.03]; }; for (const [j, c] of [rgb('#c8372d'), YELLOW, rgb('#3f8a4d')].entries()) { const y = 1.35 + j * 0.62; r.wall.quad(p(from, y), p(to, y + 0.8), p(to, y + 1.25), p(from, y + 0.45), c); } }
  furnish(r, u, i, { name: NAME, css: CSS, seat: rgb('#caa15f'), up: LOW - 1, exits: ['Grønlands torg', 'Olafiagangen  Vaterland'], track: { no: west ? '2' : '1', to: west ? 'Vestover' : 'Østover' },
    rows: west ? [['1', 'Frognerseteren', 15, 3], ['2', 'Østerås', 15, 8], ['3', 'Kolsås', 15, 11], ['5', 'Sognsvann', 7.5, 1]] : [['1', 'Bergkrystallen', 15, 4], ['2', 'Ellingsrudåsen', 15, 8], ['3', 'Mortensrud', 15, 12], ['5', 'Vestli', 7.5, 6]] });
}

function style(s: Strip): Style {
  if (s.id.endsWith('escalators')) return { wall: glazed(TILE), floor: SLAB, roof: 'deck', ceil: CREAM, lamps: 'tubes' };
  if (s.id === 'hall') return { wall: patterned, floor: GREY, roof: 'flat', ceil: rgb('#c9cac7'), ribs: INK, lamps: 'tubes', rows: 3 };
  if (s.id === 'arcade') return { wall: glazed(TILE), floor: GREY, roof: 'flat', ceil: rgb('#34373a'), lamps: 'tubes', rows: 2 };
  if (s.id === 'west' || s.id === 'vaterlands bru') return { wall: patterned, floor: GREY, roof: 'deck', ceil: CREAM, lamps: 'tubes' };
  return { wall: glazed(TILE), floor: SLAB, roof: 'flat', ceil: rgb('#c9cac7'), lamps: 'tubes' };
}
/** Shops in the arcade: made-up names. From and to are parts of its length, 1 on the left (north) and -1 on the right. */
const SHOPS: readonly [from: number, to: number, side: 1 | -1, name: string, css: string][] = [
  [0.09, 0.19, 1, 'Torgfrukt', '#2f6a3a'], [0.21, 0.29, 1, 'Nøkkel & hæl', '#5b4630'], [0.33, 0.44, 1, 'Garnhjørnet', '#7a3560'], [0.48, 0.6, 1, 'Kaffekroken', '#4a3226'], [0.64, 0.74, 1, 'Mobilfiks', '#24508a'], [0.78, 0.92, 1, 'Krydderloftet', '#9a4a1e'],
  [0.1, 0.22, -1, 'Tekstilboden', '#21606a'], [0.26, 0.35, -1, 'Klipp & skjegg', '#26282c'], [0.39, 0.52, -1, 'Bazaren', '#8a2430'], [0.57, 0.66, -1, 'Teppestua', '#6a3b22'], [0.7, 0.8, -1, 'Brød & bolle', '#a0722a'], [0.83, 0.93, -1, 'Lampehuset', '#3a3f6a'],
];
const GOODS: readonly RGB[] = [rgb('#d0532f'), rgb('#e2b23a'), rgb('#5c9a4a'), rgb('#b8447a'), rgb('#3f7fb0'), rgb('#ece4d0'), rgb('#7a4a30')];

function draw(net: Parameters<Dressed['draw']>[0], r: Rooms): void {
  const u = lay(net, PLAN), strip = (id: string): Strip => u.strips.find((s) => s.id === id)!;
  strips(r, u, style); u.halls.forEach((_, i) => hall(r, u, i));

  const c = strip('hall'), a = strip('arcade'), f = toward(c.legs[0].a, c.legs[0].b), g = toward(a.legs[0].a, a.legs[0].b), over = HALL + 2.5;
  for (const [from, to, side, name, css] of SHOPS) shop(r, a, 0, from, to, side, name, css, GOODS);
  for (const t of [0.24, 0.62]) bench(r, across(a, 0, t, 0), g, HALL, 2, WOOD);
  for (const id of ['north escalators', 'south escalators']) { const l = strip(id).legs[2], d = toward(l.a, l.b); gates(r, go(l.b, d, 1.6), d, HALL, 4); hanging(r, go(l.b, d, 0.6), d, over, HALL + 2.95, { kind: 'exit', to: 'Grønlands torg  Vaterland', turn: 0 }, 2.5, 0.43, { kind: 'track', no: id[0] === 'n' ? '2' : '1', to: id[0] === 'n' ? 'Vestover' : 'Østover', turn: 180 }); }
  hanging(r, across(c, 0, 0.5, 0), f, over, HALL + 3.1, { kind: 'exit', to: 'Olafiagangen', turn: 0 }, 2.5, 0.43, { kind: 'exit', to: 'Vaterland', turn: 0 });
  for (const t of [0.05, 0.55]) hanging(r, across(a, 0, t, 0), g, over, HALL + 2.9, { kind: 'exit', to: 'Grønlands torg', turn: 0 }, 2.5, 0.43, { kind: 'track', no: 'T', to: 'Alle linjer', turn: 0 });
  // Machines and plans on the western wall of the hall.
  for (const [t, face, w, h] of [[0.36, { kind: 'tickets' }, 0.85, 1.7], [0.4, { kind: 'tickets' }, 0.85, 1.7], [0.48, { kind: 'lines', here: NAME }, 1.8, 1.2], [0.56, { kind: 'streets', here: NAME }, 1.3, 1.3], [0.66, { kind: 'advert', no: 2 }, 1.15, 1.65]] as const) { const p = across(c, 0, t, -c.wide / 2), n = toward(p, across(c, 0, t, 0)); onWall(r, go(p, n, 0.02), n, HALL + 1.5, face, w, h); }

  const slats = (id: string, from: number, n: number): void => { const s = strip(id), { p, f: out, half } = sill(s), q = go(p, out, 0.13); for (let i = 0; i < n; i++) r.stone.box(q.x, p.y + s.high + from + i * 0.13, q.z, out.x, out.z, 2 * half + 0.6, 0.08, 0.08, WOOD); };
  // Grønlands torg: a brown frame of brick, wood slats over the opening, and the arched roof of glass before it.
  { const s = strip('grønlands torg'), { p, f: out, half } = sill(s); doorway(r, s, BRICK, rgb('#2c4f94'), '#2c4f94', 0.7); slats(s.id, 0.78, 9); barrel(r, p, out, half + 0.5, p.y + 2.75, 3.4, 1.15, STEEL); roundel(r, go(p, out, 4.6, half + 1.2), p.y, out); }
  // Olafiagangen: a blue band with the name under slats of wood.
  { const s = strip('olafiagangen'), { p, f: out, half } = sill(s); doorway(r, s, rgb('#4b4d50'), rgb('#24489a'), '#24489a', 0.6); slats(s.id, 0.68, 6); roundel(r, go(p, out, 1.6, half + 0.9), p.y, out); }
  { const s = strip('vaterlands bru'), { p, f: out, half } = sill(s); doorway(r, s, rgb('#7d8285'), rgb('#26282c'), '#26282c', 0.6); roundel(r, go(p, out, 1.4, half + 0.8), p.y, out); }
  lodge(r, strip('vaterland'), { frame: rgb('#5b6367'), under: rgb('#d9d9d3'), css: CSS, high: 2.7 });
}
export const STATION: Dressed = { station: NAME, draw };
