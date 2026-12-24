/**
 * How Tøyen looks, after public photographs: dark green slats low over the platforms, a black vault with two round ducts over the tracks,
 * dark red-brown tiles on the wall to the north-west and green panels to the south-east. The hall for the single track is green too.
 */
import { rgb } from '../../../mesh';
import type { Dressed } from '../dressed';
import { bar, behind, between, close, duct, every, facing, furnish, lodge, panels, roof, spot, wide, type Top } from '../fittings';
import { apron, platformed } from '../halls';
import { across, lay, type Laid, type Strip } from '../laid';
import { STEEL, gates, glow, go, hanging, onWall, toward, tubes, type Rooms } from '../parts';
import { glazed, plain, strips, type Style } from '../passages';
import { HALL, PLAN } from './plan';

const NAME = 'Tøyen', CSS = '#17191c', SLATS = rgb('#3d5f4c'), ROCK = rgb('#232526'), BROWN = rgb('#6b332a'), PANEL = rgb('#5d8f72'), SLAB = rgb('#85858a'), DUCT = rgb('#4a4d4f');
/** Heights over the rails of the slats and the vault, and how far from the track the slats begin, about. */
const LOW = 4.3, HIGH = 6.2, OVER = 2.05;
const brown = glazed(BROWN), green = panels((n) => (((n % 5) + 5) % 5 === 0 ? rgb('#76a689') : PANEL), 1.2);

function hall(r: Rooms, u: Laid, i: number): void {
  // The edges in network.json: 481 is the single track, 480 the one to town.
  const h = u.halls[i], [k0] = platformed(h), single = h.edge === 481, north = h.edge === 480, edge = 1 + OVER / h.back[k0 + 3];
  // Slats over the platform; between them and the middle half a vault, or a whole one over the single track.
  const over = (q: number): number => (edge - 1) * wide(h, q).back;
  const top: Top = (s, q, o) => { const w = wide(s, q), v = (edge - 1) * w.back; if (o >= v - 1e-6) return LOW; const t = Math.max(0, (o + w.far) / (w.far + v)), a = single ? 2 * t - 1 : t; return LOW + (HIGH - LOW) * Math.sqrt(Math.max(0, 1 - a * a)); };
  roof(r, h, top, [0, 0.25, 0.5, 0.75, 1, 1 + (edge - 1) * 0.5, 1 + (edge - 1) * 0.8, 1 + (edge - 1) * 0.96, edge], () => ROCK); roof(r, h, () => LOW, [edge, 2], () => rgb('#34503f'), { folded: true });
  close(r, u.halls, i, top, rgb('#5a5c5a'), rgb('#3a3a38'), 4.8); behind(r, u, i, north ? brown : green, top, north ? BROWN : PANEL); apron(r, h, SLAB);
  if (single) duct(r, h, 0, 5.45, 0.38, DUCT); else duct(r, h, 0.2 - h.far[k0 + 5] * 0.45, 5.35, 0.42, DUCT);
  // Tubes across under the slats, close together.
  for (const q of every(h, 4)) { const w = wide(h, q), a = spot(h, q, 2.1, LOW - 0.12), b = spot(h, q, w.back - 0.3, LOW - 0.12); tubes(r, a, b, a.y, b.y, { long: 1.5, gap: 0.1, wide: 0.2 }); glow(spot(h, q, 3), a.y - 0.5, 0.75, 1.15); }
  // The steel edge of the slats over the tracks.
  for (let k = k0; h.on[k + 1]; k += 3) { const e = Math.min(k + 3, h.on.lastIndexOf(true)), a = spot(h, k, over(k), LOW - 0.05), b = spot(h, e, over(e), LOW - 0.05); bar(r, [a.x, a.y, a.z], [b.x, b.y, b.z], 0.14, STEEL); }
  if (north) for (const [j, q] of every(h, 14).entries()) between(r, spot(h, q, -wide(h, q).far), facing(h, q).f, j * 2);
  furnish(r, u, i, { name: NAME, css: CSS, seat: rgb('#9a7148'), up: LOW - 1, exits: ['Tøyen torg  Tøyen senter', 'Kampen'], track: north ? { no: '1', to: 'Sentrum' } : single ? { no: '3', to: 'Carl Berners plass' } : { no: '2', to: 'Helsfyr' },
    rows: north ? [['1', 'Frognerseteren', 15, 1], ['2', 'Østerås', 15, 6], ['3', 'Kolsås', 15, 9], ['5', 'Sognsvann', 7.5, 7]] : single ? [['5', 'Vestli', 15, 7], ['5', 'Ringen via Storo', 15, 0]] : [['1', 'Bergkrystallen', 15, 6], ['2', 'Ellingsrudåsen', 15, 10], ['3', 'Mortensrud', 15, 14]] });
}

function style(s: Strip): Style {
  if (s.id === 'escalators') return { wall: green, floor: SLAB, roof: 'deck', ceil: SLATS, lamps: 'tubes', belts: 3 };
  if (s.id === 'link' || s.id === 'stairs') return { wall: brown, floor: SLAB, roof: 'deck', ceil: SLATS, lamps: 'tubes' };
  if (s.id === 'passage') return { wall: panels((n) => (((n % 4) + 4) % 4 === 0 ? PANEL : rgb('#d9dad4')), 1.2), floor: SLAB, roof: 'deck', ceil: SLATS, lamps: 'tubes', rows: 2 };
  return { wall: s.id === 'kampen' ? glazed(rgb('#d8d6cc')) : plain(rgb('#cfcfc8')), floor: SLAB, roof: 'flat', ceil: rgb('#b9bab6'), lamps: 'tubes' };
}

function draw(net: Parameters<Dressed['draw']>[0], r: Rooms): void {
  const u = lay(net, PLAN), strip = (id: string): Strip => u.strips.find((s) => s.id === id)!;
  strips(r, u, style); u.halls.forEach((_, i) => hall(r, u, i));
  const p = strip('passage'), dir = (leg: number) => toward(p.legs[leg].a, p.legs[leg].b), y = HALL + 2.45, last = strip('stairs').legs[4], in2 = across(strip('stairs'), 4, 0.8, 0), back = toward(last.b, last.a);
  gates(r, across(p, 0, 0.55, 0), dir(0), HALL, 5); gates(r, across(strip('stairs'), 4, 0.5, 0), back, HALL, 2);
  hanging(r, across(p, 0, 0.75, 0), dir(0), y, HALL + 2.9, { kind: 'exit', to: 'Tøyen torg  Kampen', turn: 0 }, 2.4, 0.42, { kind: 'track', no: '2', to: 'Helsfyr', turn: 0 }); hanging(r, across(p, 2, 0.45, 0), dir(2), y, HALL + 2.9, { kind: 'exit', to: 'Tøyen torg', turn: 0 }, 2.4, 0.42, { kind: 'track', no: '2', to: 'Helsfyr', turn: 0 });
  hanging(r, in2, back, HALL + 2.35, HALL + 2.6, { kind: 'track', no: '1', to: 'Sentrum', turn: 0 }, 1.9, 0.33, { kind: 'exit', to: 'Tøyen torg', turn: 0 });
  for (const [leg, t, o, face, w, h] of [[2, 0.3, 1, { kind: 'lines', here: NAME }, 1.8, 1.2], [2, 0.55, -1, { kind: 'advert', no: 5 }, 1.15, 1.65], [0, 0.8, 1, { kind: 'advert', no: 0 }, 1.15, 1.65], [1, 0.4, 1, { kind: 'tickets' }, 0.85, 1.7], [1, 0.6, 1, { kind: 'streets', here: NAME }, 1.2, 1.2]] as const) { const q = across(p, leg, t, (o * p.wide) / 2), n = toward(q, across(p, leg, t, 0)); onWall(r, go(q, n, 0.03), n, HALL + 1.5, face, w, h); }
  lodge(r, strip('tøyen senter'), { frame: rgb('#33383b'), under: rgb('#8a5f3a'), css: CSS, high: 2.7, rim: 0.5 });
}
export const STATION: Dressed = { station: NAME, draw };
