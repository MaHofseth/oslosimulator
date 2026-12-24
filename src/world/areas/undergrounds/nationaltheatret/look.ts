/**
 * How Nationaltheatret looks, after public photographs: a black vault on ribs over the curved tracks, white square tiles with dark joints, a
 * long wooden shelf to sit on along the walls and spotlights in a dark tray over the platform's edge. The south-eastern end is newer: a flat
 * grey ceiling on beams with round lamps, and dark steel columns between the tracks. The northern passage has columns in dark red tiles.
 */
import { rgb } from '../../../mesh';
import type { Dressed } from '../dressed';
import { house } from '../fronts';
import { apron, arch, ends, level, platformed, spots, vault, type Roof } from '../halls';
import { across, lay, type Strip } from '../laid';
import { BLACK, WHITE, band, bench, bin, column, gates, go, hanging, onWall, toward, type Rooms } from '../parts';
import { glazed, plain, strips, type Dress, type Style } from '../passages';
import type { Face } from '../pictures';
import { off, type Side } from '../shells';
import { BRIDGE, PLAN, SLAB } from './plan';

export const ROOF: Roof = { spring: 3.4, crown: 6.1, tunnel: 6.1 };
/** The flat ceiling at the south-eastern end, over the rails, and how many samples of the track (2 m) it takes. */
const FLAT = 4.8, NEW = 14;
const NAME = 'Nationaltheatret', DARK = rgb('#4a4d50'), RIB = rgb('#1d1f21'), GREY = rgb('#a9acab'), BEAM = rgb('#8d9190'), STEEL = rgb('#3a3e42'), FLOOR = rgb('#8a8a87'), RED = rgb('#7a2a2c'), CONCRETE = rgb('#8f8f8b'), INK = '#15181c';

/** The round passage to Vika: triangles in colours on low walls that go over into the arch. */
const triangles: Dress = (r, p) => {
  const css = ['#d9822b', '#c9c5b8', '#3f7f8c', '#b8b4a7', '#b23a34', '#d6cfb8', '#d8b13c'].map((c) => rgb(c)), n = Math.max(1, Math.round(Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z) / 1.1));
  for (let i = 0; i < n; i++) { const m = (t: number, h: number): [number, number, number] => [p.a.x + (p.b.x - p.a.x) * t, p.a.y + (p.b.y - p.a.y) * t + h, p.a.z + (p.b.z - p.a.z) * t], a = m(i / n, 0), b = m((i + 1) / n, 0), c = m((i + 1) / n, p.ha), d = m(i / n, p.ha), k = (i * 3 + (p.side > 0 ? 2 : 0)) % css.length; r.wall.quad(a, b, c, c, css[k]); r.wall.quad(a, c, d, d, css[(k + 1) % css.length]); }
};

function style(s: Strip): Style {
  const way = { wall: glazed(), roof: 'flat', ceil: rgb('#2b2e30'), lamps: 'spots', rows: 2, floor: FLOOR } as const;
  if (s.id === 'north hall') return { ...way, rows: 3 };
  if (s.id === 'vika passage') return { ...way, wall: triangles, roof: 'vault', rise: 2, ceil: rgb('#b5b2a8'), lamps: 'tubes', rows: 1 };
  if (s.id === 'vika hall') return { ...way, wall: plain(rgb('#a5a49e')), ceil: rgb('#a3a29c'), rows: 3 };
  if (s.id.endsWith('escalators')) return { ...way, wall: plain(rgb('#b4b6b5')), ceil: rgb('#6d7172') };
  return way;
}

/** Which samples of a half have the vault, and which the flat ceiling: that is at the south-eastern end, where the rails lie lowest. */
function halves(h: Side): { old: [number, number]; fresh: [number, number]; edge: number } {
  const [k0, k1] = platformed(h); return h.track[k0].y < h.track[k1].y ? { old: [k0 + NEW, k1], fresh: [k0, k0 + NEW], edge: k0 + NEW } : { old: [k0, k1 - NEW], fresh: [k1 - NEW, k1], edge: k1 - NEW };
}

function draw(net: Parameters<Dressed['draw']>[0], r: Rooms): void {
  const u = lay(net, PLAN), strip = (id: string): Strip => u.strips.find((s) => s.id === id)!, bridge = strip('bridge'), over = { strip: bridge, legs: [2], by: 0, slab: BRIDGE }, dress = glazed();
  strips(r, u, style);
  const leg = bridge.legs[2], under = (p: { x: number; z: number }, by = 0.5): boolean => { const f = toward(leg.a, leg.b); return Math.abs((p.z - leg.a.z) * f.x - (p.x - leg.a.x) * f.z) < bridge.wide / 2 + by; };

  for (const [i, h] of u.halls.entries()) {
    const { old, fresh, edge } = halves(h), [k0, k1] = platformed(h), flat = (k: number): boolean => k >= fresh[0] && k <= fresh[1];
    vault(r, h, ROOF, { deck: DARK, ribs: { every: 3, deep: 0.22, col: RIB, from: u.halls[0] }, purlins: RIB, over }, old);
    level(r, h, fresh, FLAT, GREY, BEAM, { at: edge, roof: ROOF });
    // Where the other half's vault begins a little before or after this ceiling ends, the step between the two in the middle.
    for (let k = fresh[0]; k < fresh[1]; k++) { const p = off(h, k, -h.far[k]), q = off(h, k + 1, -h.far[k + 1]); r.wall.quad([p.x, p.y + FLAT - 0.1, p.z], [q.x, q.y + FLAT - 0.1, q.z], [q.x, q.y + ROOF.crown + 0.2, q.z], [p.x, p.y + ROOF.crown + 0.2, p.z], BEAM); }
    ends(r, u.halls, h, ROOF, CONCRETE, rgb('#4b4a47'), (k, o) => (flat(k) ? FLAT : arch(h, k, o, ROOF))); apron(r, h, FLOOR);
    // White tiles from the platform to the roof.
    for (const p of u.backs) if (p.of === i) { const more = (flat(p.leg) && flat(p.leg + 1) ? FLAT - 1 : ROOF.spring - 1) - 2.6; dress(r, { ...p, ha: Math.max(0, p.ha + more), hb: Math.max(0, p.hb + more) }, bridge); }
    // Over the doorway in the corner at an end, where no piece of wall is long enough for tiles.
    for (const k of [k0, k0 + 1, k1 - 2, k1 - 1]) { const a = off(h, k, h.back[k] + 0.03), b = off(h, k + 1, h.back[k + 1] + 0.03), up = flat(k) && flat(k + 1) ? FLAT : ROOF.spring; r.wall.quad([a.x, a.y + 3.55, a.z], [b.x, b.y + 3.55, b.z], [b.x, b.y + up, b.z], [a.x, a.y + up, a.z], CONCRETE); }
    // The wall goes on up to the slab of the bridge.
    for (let k = k0; k < k1; k++) { const a = off(h, k, h.back[k]), b = off(h, k + 1, h.back[k + 1]); if (under(a, 1) || under(b, 1)) r.wall.quad([a.x, a.y + ROOF.spring, a.z], [b.x, b.y + ROOF.spring, b.z], [b.x, BRIDGE, b.z], [a.x, BRIDGE, a.z], CONCRETE); }
    // The tray with spotlights over the edge of the platform.
    for (let k = old[0]; k < old[1]; k++) {
      const a = off(h, k, 2.45), b = off(h, k + 1, 2.45); if (under(a) || under(b)) continue;
      band(r.steel, a, b, a.y + 4.4, b.y + 4.4, 0.34, BLACK); const f = toward(a, b); for (const s of [-0.17, 0.17]) { const c = go(a, f, 0, s), d = go(b, f, 0, s); r.steel.quad([c.x, a.y + 4.4, c.z], [d.x, b.y + 4.4, d.z], [d.x, b.y + 4.55, d.z], [c.x, a.y + 4.55, c.z], BLACK); }
      for (const t of [0.25, 0.75]) { const c = off(h, k, 2.45, t); band(r.lamp, go(c, f, -0.11), go(c, f, 0.11), c.y + 4.385, c.y + 4.385, 0.22, WHITE); }
    }
    // Columns between the tracks in the new part.
    if (i === 0) for (let k = fresh[0] + 1; k < fresh[1]; k += 4) { const p = off(h, k, -h.far[k]); column(r.steel, p, p.y - 0.2, p.y + FLAT, 0.17, STEEL, 10); }

    const free = (p: { x: number; z: number }, by: number): boolean => u.backs.every((b) => b.of !== i || !b.lintel || Math.hypot(b.a.x - p.x, b.a.z - p.z) > by);
    for (const [j, s] of spots(h, 7).entries()) {
      if (!free(s.p, 3.4)) continue;
      const kind = j % 4, face: Face = kind === 0 || kind === 2 ? { kind: 'name', text: NAME, css: INK } : kind === 1 ? { kind: 'lines', here: NAME } : { kind: 'advert', no: j + i * 2 };
      if (kind === 0 || kind === 2) onWall(r, s.p, s.n, s.p.y + 1.95, face, 2.5, 0.42); else onWall(r, s.p, s.n, s.p.y + 1.45, face, kind === 1 ? 1.5 : 1.1, kind === 1 ? 1 : 1.55);
      if (kind !== 1) bench(r, go(s.p, s.n, 0.27), s.f, s.p.y, 4.2, rgb('#a87b4c'), true); else bin(r, go(s.p, s.n, 0.32, 1.5), s.p.y);
    }
    for (const [j, s] of spots(h, 25, 14).entries()) {
      const p = go(s.p, s.n, h.back[s.k] * 0.42); if (under(p, 1)) continue;
      const west = h.edge === 470, y = s.p.y, up = y + (flat(s.k) ? FLAT - 1 : 3.2), screen: Face = { kind: 'screen', rows: west ? [['1', 'Frognerseteren', 15, 5], ['2', 'Østerås', 15, 10], ['3', 'Kolsås', 15, 13], ['5', 'Sognsvann', 7.5, 3]] : [['1', 'Bergkrystallen', 15, 2], ['2', 'Ellingsrudåsen', 15, 6], ['3', 'Mortensrud', 15, 10], ['5', 'Vestli', 7.5, 4]] };
      if (j % 2 === 0) hanging(r, p, s.f, y + 2.7, up, screen, 1.7, 0.47); else hanging(r, p, s.f, y + 2.7, up, { kind: 'exit', to: west ? 'Johanne Dybwads plass' : 'Vika  Johanne Dybwads plass', turn: 0 }, 2.3, 0.4);
    }
  }
  // The bridge from below, wall to wall.
  { const w = bridge.wide / 2, y = BRIDGE - SLAB, q = [[0, w], [0, -w], [1, -w], [1, w]].map(([t, o]) => across(bridge, 2, t, o)); r.wall.quad([q[0].x, y, q[0].z], [q[1].x, y, q[1].z], [q[2].x, y, q[2].z], [q[3].x, y, q[3].z], CONCRETE); for (const [a, b] of [[q[0], q[3]], [q[1], q[2]], [q[0], q[1]], [q[2], q[3]]] as const) r.wall.quad([a.x, y, a.z], [b.x, y, b.z], [b.x, BRIDGE, b.z], [a.x, BRIDGE, a.z], CONCRETE); }

  // The northern passage: two rows of red columns, gates, and signs both ways.
  { const s = strip('north hall'); for (const [i, l] of s.legs.entries()) for (let k = 0, n = Math.round(l.l / 4.4); k < n; k++) for (const o of [1.75, -1.75]) { const p = across(s, i, (k + 0.5) / n, o); if (Math.hypot(p.x - 245.8, p.z - 330.6) > 2.6) column(r, p, p.y, p.y + s.high, 0.36, RED, 16); }
    const l = s.legs[1], f = toward(l.a, l.b), p = across(s, 1, 0.93, 0); gates(r, p, f, p.y, 5); const q = across(s, 1, 0.8, 0); hanging(r, q, f, q.y + 2.35, q.y + s.high, { kind: 'exit', to: 'Johanne Dybwads plass', turn: 0 }, 2.5, 0.42, { kind: 'track', no: '1', to: 'Vestover', turn: 0 }); }
  { const s = strip('main passage'), a = toward(s.legs[4].a, s.legs[4].b), p = across(s, 4, 0.6, 0), g = across(s, 4, 0.3, 0); hanging(r, p, a, p.y + 2.3, p.y + s.high, { kind: 'exit', to: 'Johanne Dybwads plass', turn: 0 }, 2.4, 0.42, { kind: 'exit', to: 'Vika', turn: 0 }); gates(r, g, a, g.y, 4);
    for (const [leg, t, face, wide, high] of [[3, 0.3, { kind: 'advert', no: 4 }, 1.1, 1.6], [3, 0.7, { kind: 'streets', here: NAME }, 1.3, 1.3], [1, 0.4, { kind: 'advert', no: 1 }, 1.1, 1.6], [4, 0.15, { kind: 'tickets' }, 0.85, 1.7]] as [number, number, Face, number, number][]) { const l = s.legs[leg], f = toward(l.a, l.b), w = across(s, leg, t, -s.wide / 2); onWall(r, w, { x: f.z, z: -f.x }, w.y + 1.45, face, wide, high); } }
  { const s = strip('vika hall'), l = s.legs[1], f = toward(l.a, l.b), p = across(s, 1, 0.5, 0); gates(r, p, f, p.y, 7); for (const [t, face] of [[0.3, { kind: 'tickets' }], [0.62, { kind: 'lines', here: NAME }]] as [number, Face][]) { const w = across(s, 1, t, s.wide / 2); onWall(r, w, { x: -f.z, z: f.x }, w.y + 1.5, face, t < 0.5 ? 0.85 : 1.5, t < 0.5 ? 1.7 : 1); } }

  // In the street.
  const granite = rgb('#8a8b89'), square = { wall: granite, up: 3.7, roof: rgb('#5d7a45'), band: rgb('#1d4f9f'), name: NAME };
  house(r, strip('north escalators'), square); house(r, strip('south escalators'), square);
  house(r, strip('vika hall'), { wall: rgb('#a9a8a2'), up: 4.3, roof: rgb('#9a9993'), band: rgb('#b3b2ab'), ink: '#22262b', name: 'Nationaltheatret stasjon', drum: true });
  house(r, strip('vika escalators'), { wall: rgb('#a9a8a2'), up: 3.5, roof: rgb('#9a9993'), band: granite, name: NAME, inner: true, glazed: true });
}
export const STATION: Dressed = { station: NAME, draw };
