/**
 * How Carl Berners plass looks, after public photographs: a vault of bare concrete with round black ducts, walls of glass panels in grey-white
 * with some in yellow, orange, red, green and dark blue, a ladder of steel over the edge of each platform that carries the lamps, a hall
 * for tickets in red tiles under white ribs, and roofs of rough concrete over the ways down in Grenseveien.
 */
import { rgb } from '../../../mesh';
import type { Dressed } from '../dressed';
import { bar, behind, canopy, close, duct, furnish, panels, roof, spot, type Top } from '../fittings';
import { apron, arch, platformed, type Roof } from '../halls';
import { across, lay, type Laid, type Strip } from '../laid';
import { BLACK, STEEL, bench, gates, glow, go, hanging, onWall, toward, tubes, type Rooms } from '../parts';
import { glazed, strips, type Style } from '../passages';
import { HALL, PLAN } from './plan';

const NAME = 'Carl Berners plass', CSS = '#17191c', CONCRETE = rgb('#a19d95'), PALE = rgb('#d8dcd8'), SLAB = rgb('#8b837a'), RED = rgb('#a8362c'), ROUGH = rgb('#9b9488');
const ROOF: Roof = { spring: 3.9, crown: 7.2, tunnel: 5 };
const GROUPS = [rgb('#e3b52c'), rgb('#dd7a2b'), rgb('#b8342c'), rgb('#4f8f56'), rgb('#22335e')];
/** Three panels of a colour, then seven pale ones, and so on through the colours. */
const wall = panels((n) => { const k = ((n % 50) + 50) % 50; return k % 10 < 3 ? GROUPS[Math.floor(k / 10)] : k % 2 ? PALE : rgb('#cdd2cf'); }, 0.9);

function hall(r: Rooms, u: Laid, i: number): void {
  const h = u.halls[i], [k0, k1] = platformed(h), top: Top = (s, q, o) => arch(s, Math.max(0, Math.min(s.track.length - 1, Math.round(q))), o, ROOF), north = h.edge === 504;
  roof(r, h, top, [0, 0.5, 1, 1.25, 1.5, 1.7, 1.85, 1.95, 2], (_, q) => (Math.floor(q / 3) % 2 ? rgb('#7d7a73') : rgb('#77746d'))); close(r, u.halls, i, top, CONCRETE, rgb('#55524d')); behind(r, u, i, wall, top, PALE); apron(r, h, SLAB);
  duct(r, h, -0.6, 5.9, 0.4, BLACK);
  // The ladder: two bars along the platform with rungs between, on hangers from the vault, and the tubes under it.
  for (let k = k0 + 1; k + 2 <= k1 - 1; k += 2) {
    const e = k + 2, p = (q: number, o: number): [number, number, number] => { const s = spot(h, q, o, 4.05); return [s.x, s.y, s.z]; };
    for (const o of [2.05, 2.75]) bar(r, p(k, o), p(e, o), 0.07, STEEL); for (const q of [k, k + 0.66, k + 1.33]) bar(r, p(q, 2.05), p(q, 2.75), 0.05, STEEL);
    if ((k - k0) % 4 === 1) { const s = spot(h, k, 2.4, 4.05); r.steel.box(s.x, s.y, s.z, 1, 0, 0.05, top(h, k, 2.4) - 4.05, 0.05, STEEL); }
    const a = spot(h, k, 2.4, 3.9), b = spot(h, e, 2.4, 3.9); tubes(r, a, b, a.y, b.y, { long: 1.5, gap: 0.3, wide: 0.24 }); if ((k - k0) % 4 === 1) glow(spot(h, k, 3), a.y - 0.4, 0.95, 1.35);
  }
  furnish(r, u, i, { name: NAME, css: CSS, seat: rgb('#8d6a45'), up: 4, exits: ['Grenseveien  Trondheimsveien'], track: north ? { no: '1', to: 'Vestli  Ringen' } : { no: '2', to: 'Sentrum' },
    rows: north ? [['5', 'Vestli', 15, 9], ['5', 'Ringen via Storo', 15, 2]] : [['5', 'Sognsvann', 15, 5], ['5', 'Ringen via sentrum', 15, 12]] });
}

function style(s: Strip): Style {
  if (s.id === 'hall') return { wall: glazed(RED), floor: SLAB, roof: 'flat', ceil: rgb('#e4e4de'), ribs: rgb('#f2f2ec'), lamps: 'tubes', rows: 3 };
  if (s.id === 'under the tracks') return { wall: panels((n) => (n % 2 ? PALE : rgb('#e3e6e2')), 1.2), floor: SLAB, roof: 'deck', ceil: rgb('#4a4c4d'), lamps: 'tubes', rows: 2 };
  if (s.id.startsWith('to track')) return { wall: panels((n) => (((n % 8) + 8) % 8 === 0 ? GROUPS[s.id.endsWith('2') ? 0 : 3] : PALE), 1.2), floor: SLAB, roof: 'deck', ceil: rgb('#4a4c4d'), lamps: 'tubes' };
  return { wall: glazed(rgb('#d9d4c8')), floor: SLAB, roof: 'flat', ceil: rgb('#d5d5cf'), lamps: 'tubes' };
}

function draw(net: Parameters<Dressed['draw']>[0], r: Rooms): void {
  const u = lay(net, PLAN), strip = (id: string): Strip => u.strips.find((s) => s.id === id)!;
  strips(r, u, style); u.halls.forEach((_, i) => hall(r, u, i));
  const c = strip('hall'), f = toward(c.legs[0].a, c.legs[0].b), y = HALL + 2.5;
  gates(r, across(c, 0, 0.72, 0), f, HALL, 6);
  hanging(r, across(c, 0, 0.6, 0), f, y, HALL + 3, { kind: 'track', no: 'T', to: 'Alle tog', turn: 0 }, 2.5, 0.43, { kind: 'exit', to: 'Grenseveien', turn: 0 });
  for (const [t, o, face, w, h] of [[0.3, 1, { kind: 'tickets' }, 0.85, 1.7], [0.35, 1, { kind: 'tickets' }, 0.85, 1.7], [0.48, 1, { kind: 'lines', here: NAME }, 1.8, 1.2], [0.45, -1, { kind: 'streets', here: NAME }, 1.3, 1.3], [0.6, -1, { kind: 'advert', no: 3 }, 1.15, 1.65]] as const) { const p = across(c, 0, t, (o * c.wide) / 2), n = toward(p, across(c, 0, t, 0)); onWall(r, go(p, n, 0.02), n, HALL + 1.5, face, w, h); }
  bench(r, across(c, 0, 0.42, 0), f, HALL, 2.2);
  const under = strip('under the tracks'), g = toward(under.legs[1].a, under.legs[1].b); hanging(r, across(under, 0, 0.8, 0), g, HALL + 2.2, HALL + 2.6, { kind: 'track', no: '1', to: 'Vestli  Ringen', turn: 0 }, 2.1, 0.36, { kind: 'exit', to: 'Grenseveien', turn: 0 });
  { const l = under.legs[1], e = toward(l.b, l.a); onWall(r, go(l.b, e, 0.03), e, HALL + 1.45, { kind: 'advert', no: 0 }, 1.3, 1.9); }
  { const s = strip('to track 2'), l = s.legs[0]; hanging(r, across(s, 0, 0.55, 0), toward(l.a, l.b), HALL + 2.3, HALL + 2.7, { kind: 'track', no: '2', to: 'Sentrum', turn: 90 }, 1.9, 0.33, { kind: 'exit', to: 'Grenseveien', turn: 0 }); }
  canopy(r, strip('grenseveien north'), 3.4, 2.05, 0.75, ROUGH, ROUGH, NAME, CSS, 1); canopy(r, strip('grenseveien south'), 2.4, 2.5, 0.75, ROUGH, ROUGH, NAME, CSS, 1);
}
export const STATION: Dressed = { station: NAME, draw };
