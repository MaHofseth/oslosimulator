/**
 * How Stortinget looks, after public photographs: a wide vault of folded metal on black ribs over both tracks, walls in folded panels, blue
 * with an orange zigzag to the north and red with a blue one to the south, a line of tubes over each platform, and dark blue signs.
 */
import { rgb } from '../../../mesh';
import type { Dressed } from '../dressed';
import { apron, ends, lights, platformed, roofAt, spots, vault, type Roof } from '../halls';
import { across, lay, type Laid, type Piece, type Strip } from '../laid';
import { BLACK, STEEL, bench, bin, gates, go, hanging, onWall, toward, type Rooms } from '../parts';
import { folded, plain, strips, type Dress, type Style } from '../passages';
import type { Face } from '../pictures';
import { off } from '../shells';
import { HALL, PLAN, SLAB } from './plan';

export const ROOF: Roof = { spring: 3.6, crown: 7.8, tunnel: 6.3 };
const NAME = 'Stortinget', DECK = rgb('#b4b8b8'), RIB = rgb('#26282a'), BLUE = rgb('#2f6fae'), NAVY = rgb('#1c2a55'), ORANGE = rgb('#e2703a'), RED = rgb('#c2402d'), CONCRETE = rgb('#8f8f8b'), FLOOR = rgb('#77787a'), GLASS = rgb('#9fbcc2'), PALE = rgb('#8fb9d6');
const north = folded(BLUE, ORANGE, NAVY), south = folded(RED, NAVY, NAVY);

/** The walls of the ticket hall: panels, but glass over a breast wall where it looks down into the vault over the platforms. */
const crossing = (u: Laid): Dress => (r, p) => {
  const l = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z), n = Math.max(1, Math.round(l / 1.2)), inn = folded(ORANGE, PALE, NAVY);
  for (let i = 0; i < n; i++) {
    const m = (t: number): Piece['a'] => ({ x: p.a.x + (p.b.x - p.a.x) * t, y: p.a.y + (p.b.y - p.a.y) * t, z: p.a.z + (p.b.z - p.a.z) * t }), a = m(i / n), b = m((i + 1) / n), ya = p.lintel ? undefined : roofAt(u.halls, a.x, a.z, ROOF), yb = p.lintel ? undefined : roofAt(u.halls, b.x, b.z, ROOF), s: [number, number] = [p.s[0] + (l * i) / n, p.s[0] + (l * (i + 1)) / n];
    if (ya === undefined || yb === undefined || Math.min(ya, yb) < p.a.y + 1.2) { inn(r, { ...p, a, b, s }, u.strips[p.of]); continue; }
    const top = p.a.y + p.ha, ta = Math.min(top, ya), tb = Math.min(top, yb), f = toward(a, b);
    r.wall.quad([a.x, a.y, a.z], [b.x, b.y, b.z], [b.x, b.y + 1, b.z], [a.x, a.y + 1, a.z], NAVY); r.steel.box((a.x + b.x) / 2, a.y + 1, (a.z + b.z) / 2, f.x, f.z, 0.12, 0.05, l / n, STEEL);
    r.glass.quad([a.x, a.y + 1, a.z], [b.x, b.y + 1, b.z], [b.x, tb, b.z], [a.x, ta, a.z], GLASS); r.steel.box(a.x, a.y, a.z, f.x, f.z, 0.08, ta - a.y, 0.06, RIB);
    if (top - Math.min(ta, tb) > 0.02) r.wall.quad([a.x, ta, a.z], [b.x, tb, b.z], [b.x, top, b.z], [a.x, top, a.z], CONCRETE);
  }
};

function style(u: Laid): (s: Strip) => Style {
  const cross = crossing(u), corridor = { roof: 'deck', ceil: DECK, ribs: rgb('#23315e'), lamps: 'tubes', floor: FLOOR } as const;
  return (s) => {
    if (s.id === 'concourse') return { wall: cross, roof: 'vault', rise: 1.3, ceil: DECK, ribs: RIB, lamps: 'tubes', rows: 3, floor: FLOOR };
    if (s.id === 'lower' || s.id === 'hub') return { ...corridor, wall: folded(ORANGE, PALE, NAVY), rows: 2 };
    if (s.id.endsWith('escalators')) return { ...corridor, wall: plain(rgb('#a5a9aa')), rows: 1, ceil: s.id[0] === 's' ? rgb('#a9c2bd') : DECK, roof: s.id[0] === 's' ? 'vault' : 'deck', rise: 1, ribs: s.id[0] === 's' ? undefined : corridor.ribs };
    if (s.id.startsWith('north-west') || s.id === 'north corridor' || s.id === 'north stairs') return { ...corridor, wall: north };
    if (s.id.startsWith('south')) return { ...corridor, wall: south };
    return { ...corridor, wall: folded(BLUE, PALE, NAVY) };
  };
}

function draw(net: Parameters<Dressed['draw']>[0], r: Rooms): void {
  const u = lay(net, PLAN), strip = (id: string): Strip => u.strips.find((s) => s.id === id)!, over = { strip: strip('concourse'), legs: [1, 2], by: -0.01 }; // the vault goes right up to the walls of the ticket hall
  strips(r, u, style(u));

  const under = (x: number, z: number): boolean => { const s = over.strip, a = s.legs[1].a, b = s.legs[1].b, f = toward(a, b), d = Math.abs((z - a.z) * f.x - (x - a.x) * f.z); return d < s.wide / 2 + 0.6; };
  for (const [i, h] of u.halls.entries()) {
    vault(r, h, ROOF, { deck: DECK, ribs: { every: 2.4, deep: 0.34, col: RIB, holes: true, from: u.halls[0] }, purlins: RIB, over });
    ends(r, u.halls, h, ROOF, CONCRETE, rgb('#4b4a47')); apron(r, h, FLOOR);
    lights(r, h, h.back[5] * 0.52, 4.9, (p) => !under(p.x, p.z));
    const up = h.dirs[8][0] * h.side > 0 ? south : north;
    // The walls behind the platform.
    for (const p of u.backs) if (p.of === i) up(r, p, over.strip);
    // From the top of the wall to the slab, where the ticket hall crosses.
    const [k0, k1] = platformed(h); for (let k = k0; k < k1; k++) { const a = off(h, k, h.back[k]), b = off(h, k + 1, h.back[k + 1]); if (under(a.x, a.z) || under(b.x, b.z)) r.wall.quad([a.x, a.y + 3.6, a.z], [b.x, b.y + 3.6, b.z], [b.x, HALL, b.z], [a.x, HALL, a.z], CONCRETE); }
    const free = (p: { x: number; z: number }, by: number): boolean => u.strips.every((s) => s.legs.every((l) => Math.abs(l.a.y + 0.9 - (p as { y?: number }).y! - 0.9) > 1.4 || Math.hypot(l.a.x - p.x, l.a.z - p.z) > by));
    for (const [j, s] of spots(h, 9.5).entries()) {
      if (!free(s.p, 4.2)) continue;
      const face: Face = j % 3 === 0 ? { kind: 'name', text: NAME, css: '#16204a' } : j % 3 === 1 ? { kind: 'lines', here: NAME } : { kind: 'advert', no: j + i };
      onWall(r, s.p, s.n, s.p.y + (j % 3 ? 1.5 : 2.2), face, j % 3 === 0 ? 2.6 : j % 3 === 1 ? 1.5 : 1.15, j % 3 === 0 ? 0.5 : j % 3 === 1 ? 1 : 1.65);
      if (j % 2) bench(r, go(s.p, s.n, 0.42 + 0.15, 2.2), s.f, s.p.y, 2.4, rgb('#b98d56'), true); else if (j % 4 === 0) bin(r, go(s.p, s.n, 0.45, 2.4), s.p.y);
    }
    // Over the platform: the next trains, and the way out.
    for (const [j, s] of spots(h, 27, 16).entries()) {
      const p = go(s.p, s.n, h.back[s.k] * 0.45); if (under(p.x, p.z)) continue;
      const west = h.edge === 468, screen: Face = { kind: 'screen', rows: west ? [['1', 'Frognerseteren', 15, 4], ['2', 'Østerås', 15, 9], ['3', 'Kolsås', 15, 12], ['5', 'Sognsvann', 7.5, 2]] : [['1', 'Bergkrystallen', 15, 3], ['2', 'Ellingsrudåsen', 15, 7], ['3', 'Mortensrud', 15, 11], ['5', 'Vestli', 7.5, 5]] };
      if (j % 2 === 0) hanging(r, p, s.f, s.p.y + 2.75, s.p.y + 4.4, screen, 1.7, 0.47); else hanging(r, p, s.f, s.p.y + 2.75, s.p.y + 4.4, { kind: 'exit', to: 'Karl Johans gate  Akersgata', turn: 0 }, 2.3, 0.4);
    }
  }
  // The slab under the ticket hall over the tracks, from wall to wall, with its edges.
  { const s = over.strip, w = s.wide / 2 + 0.25, y = HALL - SLAB, q = [[0.02, w], [0.02, -w], [0.98, -w], [0.98, w]].map(([t, o]) => across(s, 1, t, o)); r.wall.quad([q[0].x, y, q[0].z], [q[1].x, y, q[1].z], [q[2].x, y, q[2].z], [q[3].x, y, q[3].z], CONCRETE); for (const [a, b] of [[q[0], q[3]], [q[1], q[2]]] as const) r.wall.quad([a.x, y, a.z], [b.x, y, b.z], [b.x, HALL + 0.05, b.z], [a.x, HALL + 0.05, a.z], CONCRETE); }
  hallThings(r, strip);
}

/** Gates, a counter, machines and signs in the halls for tickets. */
function hallThings(r: Rooms, strip: (id: string) => Strip): void {
  const s = strip('concourse'), mid = (leg: number, t: number, o = 0) => across(s, leg, t, o), f = toward(s.legs[2].a, s.legs[2].b), g = mid(2, 0.62), n = toward(s.legs[0].b, s.legs[0].a);
  gates(r, g, f, HALL, 8); gates(r, mid(0, 0.5), n, HALL, 8);
  hanging(r, mid(2, 0.42), f, HALL + 2.6, HALL + 4, { kind: 'exit', to: 'Karl Johans gate  Egertorget', turn: 0 }, 3, 0.52, { kind: 'track', no: '1', to: 'Østover  Vestover', turn: 0 });
  hanging(r, mid(0, 0.8), n, HALL + 2.6, HALL + 4, { kind: 'exit', to: 'Akersgata  Grensen', turn: 0 }, 3, 0.52, { kind: 'track', no: '2', to: 'Vestover  Østover', turn: 0 });
  const kiosk = mid(2, 0.25, 3.9); r.steel.box(kiosk.x, HALL, kiosk.z, f.x, f.z, 1.6, 2.5, 3, NAVY); { const q = go(kiosk, f, 0, 0.82); r.lamp.quad([q.x - f.x * 1.2, HALL + 1, q.z - f.z * 1.2], [q.x + f.x * 1.2, HALL + 1, q.z + f.z * 1.2], [q.x + f.x * 1.2, HALL + 2, q.z + f.z * 1.2], [q.x - f.x * 1.2, HALL + 2, q.z - f.z * 1.2], rgb('#e9dcb8')); }
  const hub = strip('hub'), k = toward(hub.legs[0].a, hub.legs[0].b);
  hanging(r, across(hub, 0, 0.62, 0), k, hub.legs[0].a.y + 2.55, hub.legs[0].a.y + 3, { kind: 'exit', to: 'Øvre Slottsgate  Egertorget', turn: 0 }, 2.8, 0.48, { kind: 'track', no: 'T', to: NAME, turn: 180 });
  for (const t of [0.2, 0.45]) { const w = across(hub, 0, t, hub.wide / 2 - 0.02); onWall(r, w, { x: -k.z, z: k.x }, w.y + 1.5, t < 0.3 ? { kind: 'streets', here: NAME } : { kind: 'tickets' }, t < 0.3 ? 1.4 : 0.85, t < 0.3 ? 1.4 : 1.7, BLACK); }
  // The names over the doorways in the houses.
  for (const id of ['grensen', 'akersgata']) { const d = strip(id), l = d.legs[1], e = toward(l.a, l.b), p = go(d.legs[2].b, e, 0.2); r.stone.box(p.x, l.b.y + 2.62, p.z, -e.z, e.x, 0.16, 0.62, d.wide + 0.5, rgb('#17191c')); const q = go(p, e, 0.1); r.faces.place({ kind: 'name', text: NAME, css: '#17191c' }, q.x + e.z * 0.3, l.b.y + 2.93, q.z - e.x * 0.3, e.x, e.z, 2.1, 0.4); r.faces.place({ kind: 'tee' }, q.x - e.z * 1.1, l.b.y + 2.93, q.z + e.x * 1.1, e.x, e.z, 0.46, 0.46); }
}
export const STATION: Dressed = { station: NAME, draw };
