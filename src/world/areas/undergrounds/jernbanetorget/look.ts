/**
 * How Jernbanetorget looks, after public photographs: a roof of folded concrete over the platforms that comes down to a round column
 * between the tracks every eight metres, walls in bands of glass, halls for tickets with white mushroom columns under a black grid, and
 * ways out each in a colour of its own: blue by Oslo City, dark green by Byporten, pink in Nygata, stone and coloured glass under Vaterland.
 */
import { rgb } from '../../../mesh';
import type { Dressed } from '../dressed';
import { banded, bar, behind, between, canopy, clear, close, doors, ended, every, facing, furnish, lodge, mushroom, panels, roof, shop, spot, wide, type Top } from '../fittings';
import { apron, platformed } from '../halls';
import { across, lay, type Laid, type Strip } from '../laid';
import { BLACK, STEEL, column, gates, glow, go, hanging, onWall, toward, tubes, type Rooms } from '../parts';
import { glazed, plain, strips, type Dress, type Style } from '../passages';
import type { Side } from '../shells';
import { HALL, PLAN } from './plan';

const NAME = 'Jernbanetorget', CSS = '#17191c', CONCRETE = rgb('#b3ab9f'), COLUMN = rgb('#8f8d89'), DARK = rgb('#3b3a38'), SLAB = rgb('#6b6b6c'), TERRAZZO = rgb('#c3beb4'), BROWN = rgb('#453a34'), MUSHROOM = rgb('#e6e4de'), GRID = rgb('#26282a');
const WALL = banded([[0.3, rgb('#55595b')], [0.95, rgb('#6f9a86')], [2, rgb('#dfe3df')], [2.35, rgb('#6f9a86')], [9, rgb('#33383a')]]);
const GREEN = rgb('#b9d3c2'), STONE = rgb('#8a7f74'), BLUE = rgb('#2f62b4');
const GOODS = [rgb('#c65b3a'), rgb('#d9b24a'), rgb('#4f8a5b'), rgb('#e2ddcf'), rgb('#4b6fa0'), rgb('#8a3f5c')];
/** Metres between the columns, and heights over the rails: where the folds are lowest, and how much higher they are half way. */
const BAY = 8, LOW = 4.65, RISE = 1.15;

/** How far up the fold of the roof is at a sample: 0 at the columns, 1 half way between them. */
const folds = (posts: readonly number[]) => (q: number): number => { const each = (posts[posts.length - 1] - posts[0]) / (posts.length - 1), t = (((q - posts[0]) / each) % 1 + 1) % 1; return 1 - Math.abs(2 * t - 1); };
/** Whether its trains go west: they keep to the right, with the platform on that side. */
const heading = (h: Side): boolean => h.dirs[8][0] * h.side < 0;

function hall(r: Rooms, u: Laid, i: number): void {
  const h = u.halls[i], first = u.halls[0], posts = every(h, BAY, i ? first : undefined), fold = folds(posts), each = (posts[posts.length - 1] - posts[0]) / (posts.length - 1), [k0, k1] = platformed(h);
  // Lowest by the columns and by the wall, where the shell stands on its foot.
  const top: Top = (s, q, o) => { const w = wide(s, q), t = Math.max(0, (o - 1) / (w.back - 1)); return LOW + RISE * fold(q) * (1 - 0.35 * t) - 0.5 * t * t; };
  const mids = [posts[0] - each / 2, ...posts.map((q) => q + each / 2)].filter((q) => q > k0 && q < k1);
  roof(r, h, top, [0, 0.5, 1, 1.35, 1.7, 2], (_, q) => { const v = 0.62 + 0.22 * fold(q); return CONCRETE.map((c) => Math.min(255, c * v)) as unknown as typeof CONCRETE; }, { more: [...posts, ...mids] });
  close(r, u.halls, i, top, CONCRETE, rgb('#4b4844')); behind(r, u, i, WALL, top, DARK); apron(r, h, SLAB);
  // The dark slot in the valley over each column, from the middle to the wall.
  for (const q of posts) { const w = wide(h, q), f = facing(h, q).f; for (const [a, b] of [[-w.far, 1], [1, 3.6], [3.6, w.back]] as const) { const p = spot(h, q, a, top(h, q, a) - 0.015), e = spot(h, q, b, top(h, q, b) - 0.015); r.steel.quad([p.x - f.x * 0.16, p.y, p.z - f.z * 0.16], [p.x + f.x * 0.16, p.y, p.z + f.z * 0.16], [e.x + f.x * 0.16, e.y, e.z + f.z * 0.16], [e.x - f.x * 0.16, e.y, e.z - f.z * 0.16], BLACK); } }
  if (i === 0) for (const [j, q] of posts.entries()) { const w = wide(h, q), p = spot(h, q, -w.far); column(r.wall, p, p.y - 0.4, p.y + LOW + 0.05, 0.24, COLUMN, 12); if (j % 2 === 0 && j + 1 < posts.length) { const m = q + each / 2, v = wide(h, m); between(r, spot(h, m, -v.far), facing(h, m).f, j); } }
  // Pairs of tubes across the platform on wires, half way between the columns.
  for (const q of mids) { const w = wide(h, q), a = spot(h, q, 2.1, 4.35), b = spot(h, q, w.back - 0.7, 4.35); tubes(r, a, b, a.y, b.y, { long: 1.5, gap: 0.12, wide: 0.24 }); for (const o of [2.6, w.back - 1.2]) { const e = spot(h, q, o, 4.45); r.steel.box(e.x, e.y, e.z, 1, 0, 0.02, Math.max(0.05, top(h, q, o) - 4.45), 0.02, BLACK); } glow(spot(h, q, 3.6), a.y - 0.4, 1, 1.35); }
  // A box of light that leans out over the wall.
  for (let k = k0; k + 1 <= k1; k += 2) { const e = Math.min(k1, k + 2), a = spot(h, k, wide(h, k).back - 0.02, 3.62), b = spot(h, e, wide(h, e).back - 0.02, 3.62); if (!clear(u, { ...a, y: a.y - 2.6 }, 2.6) || !clear(u, { ...b, y: b.y - 2.6 }, 2.6)) continue; const c = spot(h, e, wide(h, e).back - 0.38, 3.86), d = spot(h, k, wide(h, k).back - 0.38, 3.86); r.lamp.quad([a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z], [d.x, d.y, d.z], rgb('#e9ece4')); const g = spot(h, k, wide(h, k).back, 4), j = spot(h, e, wide(h, e).back, 4); r.steel.quad([d.x, d.y, d.z], [c.x, c.y, c.z], [j.x, j.y, j.z], [g.x, g.y, g.z], STEEL); }
  const west = heading(h);
  furnish(r, u, i, { name: NAME, css: CSS, seat: rgb('#8d6a45'), up: 4, exits: west ? ['Oslo City  Nygata', 'Oslo bussterminal'] : ['Jernbanetorget  Byporten', 'Oslo S'], track: { no: west ? '2' : '1', to: west ? 'Vestover' : 'Østover' },
    rows: west ? [['1', 'Frognerseteren', 15, 5], ['2', 'Østerås', 15, 10], ['3', 'Kolsås', 15, 13], ['5', 'Sognsvann', 7.5, 3]] : [['1', 'Bergkrystallen', 15, 2], ['2', 'Ellingsrudåsen', 15, 6], ['3', 'Mortensrud', 15, 10], ['5', 'Vestli', 7.5, 4]] });
}

const ART = panels((n) => { const k = ((n * 7) % 11 + 11) % 11; return k === 2 ? rgb('#a8322c') : k === 5 ? rgb('#c3dcc6') : k === 8 ? rgb('#d9e6dc') : STONE; }, 1.1, rgb('#4d4741'));
/** Pale pink tiles with a dark red course. */
const PINK: Dress = (r, p, s) => { const low = Math.min(1, p.ha); glazed(rgb('#e8cfcb'))(r, p, s); if (!p.lintel) { const f = toward(p.a, p.b), k = (p.side || 1) * 0.012; r.wall.quad([p.a.x - f.z * k, p.a.y + low - 0.18, p.a.z + f.x * k], [p.b.x - f.z * k, p.b.y + low - 0.18, p.b.z + f.x * k], [p.b.x - f.z * k, p.b.y + low + 0.1, p.b.z + f.x * k], [p.a.x - f.z * k, p.a.y + low + 0.1, p.a.z + f.x * k], rgb('#7d2028')); } };

function style(s: Strip): Style {
  if (s.id === 'concourse' || s.id === 'east hall') return { wall: ended(panels((n) => (n % 6 === 0 ? rgb('#dfe6e0') : GREEN), 1.2), glazed(rgb('#bcd6da'))), floor: TERRAZZO, roof: 'flat', ceil: GRID, ribs: rgb('#4a4e50'), lamps: 'tubes', rows: 3 };
  if (s.id.endsWith('escalators')) return { wall: plain(BROWN), floor: SLAB, roof: 'flat', ceil: rgb('#c9c5bb'), lamps: 'tubes', rows: 1 };
  if (s.id === 'vaterland' || s.id === 'bussterminalen') return { wall: ART, floor: rgb('#8b8783'), roof: 'deck', ceil: rgb('#84888a'), lamps: 'spots', rows: 2 };
  if (s.id === 'glass house') return { wall: panels((n) => (n % 2 ? BLUE : rgb('#2a57a2')), 0.3), floor: TERRAZZO, roof: 'flat', ceil: rgb('#c9a24a'), lamps: 'spots', rows: 2 };
  if (s.id === 'nygata') return { wall: PINK, floor: SLAB, roof: 'flat', ceil: rgb('#d8d4cc'), lamps: 'tubes' };
  if (s.id === 'byporten stairs') return { wall: glazed(rgb('#2f5a48')), floor: SLAB, roof: 'flat', ceil: rgb('#c4c4be'), lamps: 'tubes' };
  return { wall: panels(() => rgb('#d5d3cb'), 1.2), floor: TERRAZZO, roof: 'deck', ceil: rgb('#a5a8a8'), lamps: 'tubes', rows: s.wide > 4 ? 2 : 1 };
}

function draw(net: Parameters<Dressed['draw']>[0], r: Rooms): void {
  const u = lay(net, PLAN), strip = (id: string): Strip => u.strips.find((s) => s.id === id)!;
  strips(r, u, style); u.halls.forEach((_, i) => hall(r, u, i));

  // The halls for tickets: columns in two rows, gates before the escalators, machines, plans and shops.
  for (const [id, ts, o] of [['concourse', [0.12, 0.26, 0.5, 0.62, 0.86], 3.4], ['east hall', [0.3, 0.6, 0.93], 2.4]] as const) for (const t of ts) for (const k of [1, -1]) mushroom(r, across(strip(id), 0, t, o * k), HALL, HALL + strip(id).high, MUSHROOM);
  const c = strip('concourse'), e = strip('east hall'), f = toward(c.legs[0].a, c.legs[0].b), g = toward(e.legs[0].a, e.legs[0].b), over = HALL + 2.55, up = HALL + 3.1;
  for (const id of ['north-west escalators', 'south-west escalators', 'north-east escalators', 'south-east escalators']) {
    const s = strip(id), l = s.legs[2], d = toward(l.a, l.b); gates(r, go(l.b, d, 1.9), d, HALL, 4);
    hanging(r, go(l.b, d, 0.7), d, over, up, { kind: 'exit', to: id.includes('west') ? 'Oslo City  Byporten' : 'Oslo S  Bussterminalen', turn: 0 }, 2.6, 0.45, { kind: 'track', no: id.startsWith('north') ? '2' : '1', to: id.startsWith('north') ? 'Vestover' : 'Østover', turn: 180 });
  }
  hanging(r, across(c, 0, 0.18, 0), f, over, up, { kind: 'exit', to: 'Jernbanetorget  Byporten', turn: 0 }, 3, 0.52, { kind: 'exit', to: 'Oslo City  Nygata', turn: 0 }); hanging(r, across(c, 0, 0.74, 0), f, over, up, { kind: 'exit', to: 'Byporten  Europarådets plass', turn: 0 }, 3, 0.52, { kind: 'track', no: 'T', to: 'Alle linjer', turn: 0 });
  hanging(r, across(e, 0, 0.45, 0), g, over, up, { kind: 'exit', to: 'Oslo S', turn: 0 }, 2.6, 0.45, { kind: 'exit', to: 'Vaterland  Oslo bussterminal', turn: 90 });
  // What hangs on the wall of a strip: 1 is the left one.
  const wall = (s: Strip, t: number, o: 1 | -1, leg = 0) => { const p = across(s, leg, t, (o * s.wide) / 2), n = toward(p, across(s, leg, t, 0)); return { p: go(p, n, 0.03), n }; };
  for (const [t, o, face, w, h] of [[0.4, 1, { kind: 'tickets' }, 0.85, 1.7], [0.43, 1, { kind: 'tickets' }, 0.85, 1.7], [0.47, 1, { kind: 'streets', here: NAME }, 1.4, 1.4], [0.4, -1, { kind: 'lines', here: NAME }, 1.8, 1.2], [0.2, -1, { kind: 'advert', no: 1 }, 1.15, 1.65], [0.55, 1, { kind: 'advert', no: 4 }, 1.15, 1.65]] as const) { const q = wall(c, t, o); onWall(r, q.p, q.n, HALL + 1.5, face, w, h); }
  shop(r, c, 0, 0.24, 0.35, 1, 'Reisekiosken', '#7a2b2b', GOODS); shop(r, c, 0, 0.5, 0.64, -1, 'Bakst & kaffe', '#5b4630', GOODS); shop(r, e, 0, 0.7, 0.9, -1, 'Blomsterboden', '#2f5a3c', GOODS);
  for (const [t, o] of [[0.45, 1], [0.66, 1], [0.6, -1]] as const) { const q = wall(e, t, o); onWall(r, q.p, q.n, HALL + 1.5, t === 0.66 ? { kind: 'tickets' } : { kind: 'advert', no: Math.round(t * 10) }, t === 0.66 ? 0.85 : 1.15, t === 0.66 ? 1.7 : 1.65); }
  // A big window with an arch, lit from behind, at the northern end.
  { const p = go(c.legs[0].a, f, 0.05), n = 10, half = 2.6, q = (i: number): readonly [number, number, number] => { const a = (i / n) * Math.PI, w = go(p, f, 0, Math.cos(a) * half); return [w.x, HALL + 0.9 + Math.sin(a) * 1.75, w.z]; }, m: readonly [number, number, number] = [p.x, HALL + 0.9, p.z]; for (let i = 0; i < n; i++) { const a = q(i), b = q(i + 1); r.lamp.quad(a, b, m, m, rgb('#cfdfe4')); bar(r, a, b, 0.1, STEEL); if (i % 2 === 0) bar(r, a, m, 0.05, STEEL); } }
  // Showcases with light in them along the way under Vaterland.
  const v = strip('vaterland');
  for (const [leg, t, o] of [[0, 0.35, 1], [0, 0.75, -1], [1, 0.5, 1], [2, 0.25, -1], [2, 0.75, 1], [3, 0.35, -1], [3, 0.7, 1]] as const) {
    const q = wall(v, t, o, leg), w = { x: q.n.z, z: -q.n.x }, b = go(q.p, q.n, 0.12), m = go(q.p, q.n, 0.26), a = go(m, w, -0.85), d = go(m, w, 0.85);
    r.steel.box(b.x, HALL + 0.8, b.z, w.x, w.z, 0.24, 1.3, 1.9, BLACK); r.lamp.quad([a.x, HALL + 0.9, a.z], [d.x, HALL + 0.9, d.z], [d.x, HALL + 2, d.z], [a.x, HALL + 2, a.z], leg % 2 ? rgb('#d9c79a') : rgb('#a9cbd2'));
    for (const s of [-0.5, 0, 0.5]) { const x = go(go(m, w, s), q.n, 0.03); r.steel.box(x.x, HALL + 1, x.z, w.x, w.z, 0.05, 0.35 + Math.abs(s) * 0.6, 0.22, s ? rgb('#a8322c') : rgb('#33506b')); }
  }
  hanging(r, across(v, 1, 0.5, 0), toward(v.legs[1].a, v.legs[1].b), HALL + 2.4, HALL + 2.8, { kind: 'exit', to: 'Oslo bussterminal', turn: 0 }, 2.3, 0.4, { kind: 'track', no: 'T', to: NAME, turn: 0 });

  // Doors into the houses, and what stands in the street.
  doors(r, strip('oslo s'), { kind: 'exit', to: 'Oslo S', turn: 0 }); doors(r, strip('byporten'), { kind: 'exit', to: 'Byporten', turn: 0 });
  lodge(r, strip('glass house'), { frame: rgb('#6f777b'), under: rgb('#c9a24a'), css: CSS, high: 2.9 });
  canopy(r, strip('nygata'), 3.2, 2.6, 0.45, rgb('#5a5e61'), STEEL, NAME, CSS);
}
export const STATION: Dressed = { station: NAME, draw };
